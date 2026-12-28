import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  InstitutionMembership,
  PermissionCode,
  SystemRoleCode,
  UserProfile,
} from '@/types/domain';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  memberships: InstitutionMembership[];
  activeMembership: InstitutionMembership | null;
  setActiveInstitutionId: (institutionId: string) => void;
  loading: boolean;
  isConfigured: boolean;
  hasPermission: (permission: PermissionCode) => boolean;
  hasRole: (roles: SystemRoleCode[]) => boolean;
  signOut: () => Promise<void>;
  refreshAuthContext: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

interface RawMembershipRow {
  id: string;
  institution_id: string;
  status: 'invited' | 'active' | 'suspended' | 'revoked';
  roles: { code: SystemRoleCode; name: string } | null;
  institutions: {
    id: string;
    name: string;
    slug: string;
    category: InstitutionMembership['institution']['category'];
    status: InstitutionMembership['institution']['status'];
    official_email: string;
    country_code: string;
    suspended_reason: string | null;
    is_demo: boolean;
  } | null;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [memberships, setMemberships] = useState<InstitutionMembership[]>([]);
  const [activeInstitutionId, setActiveInstitutionIdState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('ivote_active_institution');
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [loadedUserId, setLoadedUserId] = useState<string | null>(null);

  const loadUserDetails = useCallback(async (currentSession: Session | null) => {
    if (!currentSession?.user || !isSupabaseConfigured) {
      setProfile(null);
      setMemberships([]);
      setLoadedUserId(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const userId = currentSession.user.id;
    try {
      const [{ data: profileData }, { data: membershipRows }] = await Promise.all([
        supabase.from('user_profiles').select('*').eq('id', userId).maybeSingle(),
        supabase
          .from('institution_memberships')
          .select(
            'id, institution_id, status, roles(code, name), institutions(id, name, slug, category, status, official_email, country_code, suspended_reason, is_demo)'
          )
          .eq('user_id', userId)
          .eq('status', 'active'),
      ]);

      const userProfile = (profileData as UserProfile | null) ?? null;
      setProfile(userProfile);

      if (userProfile?.is_super_admin) {
        const { data: allInstitutions } = await supabase
          .from('institutions')
          .select('id, name, slug, category, status, official_email, country_code, suspended_reason, is_demo')
          .order('created_at', { ascending: false });

        const superAdminMemberships: InstitutionMembership[] = (
          (allInstitutions as InstitutionMembership['institution'][] | null) ?? []
        ).map((inst) => ({
          id: `super-admin-${inst.id}`,
          institution_id: inst.id,
          role_code: 'super_admin',
          role_name: 'Super Administrator',
          status: 'active',
          institution: inst,
          permissions: [
            'institution.manage',
            'settings.manage',
            'users.read',
            'users.manage',
            'roles.manage',
            'elections.read',
            'elections.manage',
            'elections.publish',
            'elections.monitor',
            'candidates.manage',
            'voters.read',
            'voters.import',
            'voters.manage',
            'results.tally',
            'results.publish',
            'reports.read',
            'audit.read',
            'notifications.manage',
            'ballot.cast',
          ],
        }));

        setMemberships(superAdminMemberships);
        return;
      }

      let rows = (membershipRows as unknown as RawMembershipRow[] | null) ?? [];

      // If a newly verified institutional registrant signed in before register-institution ran, finalize it now
      const pendingName = currentSession.user.user_metadata?.pending_institution_name;
      if (rows.length === 0 && typeof pendingName === 'string' && pendingName.trim().length >= 2) {
        const { error: fnErr } = await supabase.functions.invoke('register-institution', {
          body: {
            institution_name: pendingName,
            category: currentSession.user.user_metadata?.pending_institution_category ?? 'other',
            official_email:
              currentSession.user.user_metadata?.pending_official_email ??
              currentSession.user.email,
            official_phone: currentSession.user.user_metadata?.phone ?? '',
            admin_full_name: currentSession.user.user_metadata?.full_name ?? '',
          },
        });
        if (!fnErr) {
          const { data: refreshedRows } = await supabase
            .from('institution_memberships')
            .select(
              'id, institution_id, status, roles(code, name), institutions(id, name, slug, category, status, official_email, country_code, suspended_reason, is_demo)'
            )
            .eq('user_id', userId)
            .eq('status', 'active');
          rows = (refreshedRows as unknown as RawMembershipRow[] | null) ?? [];
        }
      }
      const enriched: InstitutionMembership[] = await Promise.all(
        rows
          .filter((r) => r.roles && r.institutions)
          .map(async (row) => {
            const { data: perms } = await supabase.rpc('get_my_permissions', {
              p_institution_id: row.institution_id,
            });
            const permissionCodes = ((perms as { permission_code: PermissionCode }[] | null) ?? []).map(
              (p) => p.permission_code
            );
            return {
              id: row.id,
              institution_id: row.institution_id,
              role_code: row.roles!.code,
              role_name: row.roles!.name,
              status: row.status,
              institution: row.institutions!,
              permissions: permissionCodes,
            };
          })
      );

      setMemberships(enriched);
    } finally {
      setLoadedUserId(userId);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      if (data.session?.user) {
        setLoading(true);
      }
      setSession(data.session);
      void loadUserDetails(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.user) {
        setLoading(true);
      }
      setSession(nextSession);
      void loadUserDetails(nextSession);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserDetails]);

  const setActiveInstitutionId = useCallback((institutionId: string) => {
    setActiveInstitutionIdState(institutionId);
    try {
      window.localStorage.setItem('ivote_active_institution', institutionId);
    } catch {
      // ignore storage errors
    }
  }, []);

  const activeMembership = useMemo(() => {
    if (memberships.length === 0) return null;
    if (activeInstitutionId) {
      const match = memberships.find((m) => m.institution_id === activeInstitutionId);
      if (match) return match;
    }
    return memberships[0];
  }, [memberships, activeInstitutionId]);

  const hasPermission = useCallback(
    (permission: PermissionCode) => {
      if (profile?.is_super_admin) return true;
      return activeMembership?.permissions.includes(permission) ?? false;
    },
    [profile, activeMembership]
  );

  const hasRole = useCallback(
    (roles: SystemRoleCode[]) => {
      if (profile?.is_super_admin) return true;
      return activeMembership ? roles.includes(activeMembership.role_code) : false;
    },
    [profile, activeMembership]
  );

  const signOut = useCallback(async () => {
    if (isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setMemberships([]);
    setLoadedUserId(null);
  }, []);

  // Security: Automatic 30-minute idle session timeout for authenticated admin/staff sessions
  useEffect(() => {
    if (!session?.user) return;
    const IDLE_LIMIT_MS = 30 * 60 * 1000;
    let timeoutId = window.setTimeout(() => {
      toast.warning('Signed out automatically after 30 minutes of inactivity for security.');
      void signOut();
    }, IDLE_LIMIT_MS);

    const resetTimer = () => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        toast.warning('Signed out automatically after 30 minutes of inactivity for security.');
        void signOut();
      }, IDLE_LIMIT_MS);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));

    return () => {
      window.clearTimeout(timeoutId);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [session?.user, signOut]);

  const refreshAuthContext = useCallback(async () => {
    await loadUserDetails(session);
  }, [loadUserDetails, session]);

  const effectiveLoading = loading || Boolean(session?.user && loadedUserId !== session.user.id);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      profile,
      memberships,
      activeMembership,
      setActiveInstitutionId,
      loading: effectiveLoading,
      isConfigured: isSupabaseConfigured,
      hasPermission,
      hasRole,
      signOut,
      refreshAuthContext,
    }),
    [
      session,
      profile,
      memberships,
      activeMembership,
      setActiveInstitutionId,
      effectiveLoading,
      hasPermission,
      hasRole,
      signOut,
      refreshAuthContext,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
