import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { InstitutionCategory, InstitutionStatus } from '@/types/domain';

export interface PlatformOverviewStats {
  totalInstitutions: number;
  activeInstitutions: number;
  pendingInstitutions: number;
  suspendedInstitutions: number;
  totalUsers: number;
  superAdmins: number;
  totalElections: number;
  activeElections: number;
  completedElections: number;
  activeSubscriptions: number;
  institutionsByCategory: { category: string; count: number }[];
  electionsByStatus: { status: string; count: number }[];
}

export interface InstitutionRow {
  id: string;
  name: string;
  slug: string;
  category: InstitutionCategory;
  status: InstitutionStatus;
  official_email: string;
  official_phone: string | null;
  country_code: string;
  approved_at: string | null;
  suspended_reason: string | null;
  is_demo: boolean;
  created_at: string;
  institution_memberships?: {
    user_profiles: { full_name: string; email: string; phone: string | null } | null;
    roles: { code: string; name: string } | null;
  }[];
  subscriptions?: {
    status: string;
    subscription_plans: { name: string } | null;
  }[];
}

export interface SubscriptionPlanRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  billing_interval: 'trial' | 'monthly' | 'annual' | 'custom';
  price_cents: number;
  currency: string;
  max_elections: number;
  max_voters: number;
  max_admins: number;
  storage_mb: number;
  support_level: string;
  is_active: boolean;
}

export interface InstitutionSubscriptionRow {
  id: string;
  institution_id: string;
  plan_id: string;
  status: 'trialing' | 'active' | 'past_due' | 'cancelled' | 'expired';
  current_period_start: string;
  current_period_end: string;
  institutions: { name: string; status: InstitutionStatus } | null;
  subscription_plans: { name: string; code: string; billing_interval: string } | null;
}

export interface PlatformUserRow {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  is_super_admin: boolean;
  is_active: boolean;
  created_at: string;
}

export interface AuditLogRow {
  id: number;
  event_ref: string;
  institution_id: string | null;
  actor_user_id: string | null;
  event_type: string;
  resource_type: string;
  resource_id: string | null;
  outcome: 'success' | 'failure' | 'denied';
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface PlatformSettingRow {
  key: string;
  value: unknown;
  description: string | null;
  updated_at: string;
}

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Platform service is temporarily unavailable. Please try again shortly.');
  }
}

export async function fetchPlatformOverview(): Promise<PlatformOverviewStats> {
  assertConfigured();
  const [instRes, userRes, elecRes, subRes] = await Promise.all([
    supabase.from('institutions').select('status, category'),
    supabase.from('user_profiles').select('is_super_admin'),
    supabase.from('elections').select('status'),
    supabase.from('subscriptions').select('status'),
  ]);

  if (instRes.error) throw instRes.error;
  if (userRes.error) throw userRes.error;
  if (elecRes.error) throw elecRes.error;
  if (subRes.error) throw subRes.error;

  const institutions = instRes.data ?? [];
  const users = userRes.data ?? [];
  const elections = elecRes.data ?? [];
  const subs = subRes.data ?? [];

  const catMap = new Map<string, number>();
  for (const i of institutions) {
    catMap.set(i.category, (catMap.get(i.category) ?? 0) + 1);
  }

  const elecMap = new Map<string, number>();
  for (const e of elections) {
    elecMap.set(e.status, (elecMap.get(e.status) ?? 0) + 1);
  }

  return {
    totalInstitutions: institutions.length,
    activeInstitutions: institutions.filter((i) => i.status === 'active').length,
    pendingInstitutions: institutions.filter((i) => i.status === 'pending').length,
    suspendedInstitutions: institutions.filter((i) => i.status === 'suspended').length,
    totalUsers: users.length,
    superAdmins: users.filter((u) => u.is_super_admin).length,
    totalElections: elections.length,
    activeElections: elections.filter((e) => e.status === 'open').length,
    completedElections: elections.filter((e) =>
      ['closed', 'tallied', 'results_published'].includes(e.status)
    ).length,
    activeSubscriptions: subs.filter((s) => ['active', 'trialing'].includes(s.status)).length,
    institutionsByCategory: Array.from(catMap.entries()).map(([category, count]) => ({
      category,
      count,
    })),
    electionsByStatus: Array.from(elecMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
  };
}

export async function fetchAllInstitutions(): Promise<InstitutionRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('institutions')
    .select(
      '*, institution_memberships(user_profiles:user_profiles!institution_memberships_user_id_fkey(full_name, email, phone), roles(code, name)), subscriptions(status, subscription_plans(name))'
    )
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as InstitutionRow[];
}

export async function updateInstitutionDetails(
  institutionId: string,
  updates: {
    name: string;
    category: InstitutionCategory;
    official_email: string;
    official_phone: string | null;
    country_code: string;
  }
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('institutions')
    .update(updates)
    .eq('id', institutionId);
  if (error) throw error;
}

export async function updateInstitutionStatus(params: {
  institutionId: string;
  status: InstitutionStatus;
  reason?: string;
}): Promise<InstitutionRow> {
  assertConfigured();
  const { data, error } = await supabase.rpc('super_admin_update_institution_status', {
    p_institution_id: params.institutionId,
    p_new_status: params.status,
    p_reason: params.reason ?? null,
  });
  if (!error && data) {
    return data as InstitutionRow;
  }

  // Fallback to direct RLS-authorized update if RPC migration 0008 is not yet applied on remote DB
  const updatePayload: Record<string, unknown> = {
    status: params.status,
    suspended_reason:
      params.status === 'suspended'
        ? params.reason?.trim() || 'Suspended by Super Administrator'
        : null,
  };
  if (params.status === 'active') {
    updatePayload.approved_at = new Date().toISOString();
  }

  const { data: fallbackData, error: fallbackError } = await supabase
    .from('institutions')
    .update(updatePayload)
    .eq('id', params.institutionId)
    .select('*')
    .single();
  if (fallbackError) throw fallbackError;
  return fallbackData as InstitutionRow;
}

export async function createInstitutionDirect(input: {
  name: string;
  slug: string;
  category: InstitutionCategory;
  official_email: string;
  official_phone?: string;
  country_code?: string;
  initial_status?: InstitutionStatus;
}): Promise<InstitutionRow> {
  assertConfigured();
  const { data, error } = await supabase.rpc('super_admin_create_institution', {
    p_name: input.name,
    p_slug: input.slug,
    p_category: input.category,
    p_official_email: input.official_email,
    p_official_phone: input.official_phone ?? null,
    p_country_code: input.country_code ?? 'TZ',
    p_initial_status: input.initial_status ?? 'active',
  });
  if (!error && data) {
    return data as InstitutionRow;
  }

  // Fallback to direct RLS-authorized inserts if RPC migration 0008 is not yet applied on remote DB
  const initialStatus = input.initial_status ?? 'active';
  const { data: inst, error: instErr } = await supabase
    .from('institutions')
    .insert({
      name: input.name,
      slug: input.slug,
      category: input.category,
      status: initialStatus,
      official_email: input.official_email,
      official_phone: input.official_phone || null,
      country_code: input.country_code || 'TZ',
      approved_at: initialStatus === 'active' ? new Date().toISOString() : null,
    })
    .select('*')
    .single();
  if (instErr) throw instErr;

  await supabase.from('institution_profiles').insert({ institution_id: inst.id });
  await supabase.from('institution_settings').insert({
    institution_id: inst.id,
    sms_provider: 'none',
    email_from_name: input.name,
  });

  const { data: trialPlan } = await supabase
    .from('subscription_plans')
    .select('id')
    .eq('code', 'free_trial')
    .maybeSingle();

  if (trialPlan?.id) {
    await supabase.from('subscriptions').insert({
      institution_id: inst.id,
      plan_id: trialPlan.id,
      status: 'trialing',
      current_period_end: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    });
  }

  return inst as InstitutionRow;
}

export async function fetchSubscriptionPlans(): Promise<SubscriptionPlanRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('subscription_plans')
    .select('*')
    .order('price_cents', { ascending: true });
  if (error) throw error;
  return (data ?? []) as SubscriptionPlanRow[];
}

export async function updateSubscriptionPlan(
  id: string,
  updates: Partial<Pick<SubscriptionPlanRow, 'max_elections' | 'max_voters' | 'max_admins' | 'price_cents' | 'is_active'>>
): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('subscription_plans').update(updates).eq('id', id);
  if (error) throw error;
}

export async function fetchInstitutionSubscriptions(): Promise<InstitutionSubscriptionRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('subscriptions')
    .select('id, institution_id, plan_id, status, current_period_start, current_period_end, institutions(name, status), subscription_plans(name, code, billing_interval)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as InstitutionSubscriptionRow[];
}

export async function assignInstitutionPlan(params: {
  subscriptionId: string;
  planId: string;
  status: InstitutionSubscriptionRow['status'];
}): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('subscriptions')
    .update({ plan_id: params.planId, status: params.status })
    .eq('id', params.subscriptionId);
  if (error) throw error;
}

export async function fetchPlatformUsers(): Promise<PlatformUserRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id, full_name, email, phone, is_super_admin, is_active, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as PlatformUserRow[];
}

export async function updatePlatformUser(
  userId: string,
  updates: Partial<Pick<PlatformUserRow, 'is_super_admin' | 'is_active'>>
): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('user_profiles').update(updates).eq('id', userId);
  if (error) throw error;
}

export async function fetchPlatformAuditLogs(): Promise<AuditLogRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, event_ref, institution_id, actor_user_id, event_type, resource_type, resource_id, outcome, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as AuditLogRow[];
}

export async function fetchPlatformSettings(): Promise<PlatformSettingRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('platform_settings')
    .select('*')
    .order('key', { ascending: true });
  if (error) throw error;
  return (data ?? []) as PlatformSettingRow[];
}

export async function updatePlatformSetting(key: string, value: unknown): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('platform_settings')
    .update({ value, updated_at: new Date().toISOString() })
    .eq('key', key);
  if (error) throw error;
}
