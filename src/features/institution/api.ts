import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { InstitutionCategory, PermissionCode } from '@/types/domain';
import type { ParsedVoterRow } from './voterParser';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Platform service is temporarily unavailable. Please try again shortly.');
  }
}

export interface InstitutionDashboardStats {
  logoUrl: string | null;
  totalVoters: number;
  eligibleVoters: number;
  pendingVoters: number;
  ineligibleVoters: number;
  totalElections: number;
  activeElections: number;
  upcomingElections: number;
  completedElections: number;
  totalCandidates: number;
  ballotsCastTotal: number;
  eligibleAssignedTotal: number;
  participationRate: number;
  votersByDepartment: { department: string; count: number }[];
  voterStatusBreakdown: { name: string; value: number; color: string }[];
  activityTrend: { label: string; voters: number; ballots: number }[];
  electionsByStatus: { status: string; count: number }[];
  upcomingSchedule: {
    id: string;
    title: string;
    reference_code: string;
    status: string;
    voting_opens_at: string;
    voting_closes_at: string;
  }[];
  recentAudit: {
    id: number;
    event_ref: string;
    event_type: string;
    resource_type: string;
    outcome: string;
    created_at: string;
  }[];
}

export interface InstitutionProfileBundle {
  institution: {
    id: string;
    name: string;
    slug: string;
    category: InstitutionCategory;
    status: string;
    official_email: string;
    official_phone: string | null;
    country_code: string;
  };
  profile: {
    institution_id: string;
    logo_url: string | null;
    banner_url: string | null;
    primary_color: string;
    website_url: string | null;
    physical_address: string | null;
    registration_authority_id: string | null;
    description: string | null;
    timezone: string;
    default_language: 'en' | 'sw';
  } | null;
}

export interface InstitutionSettingsRow {
  institution_id: string;
  sms_provider: 'none' | 'beem' | 'nextsms' | 'africastalking' | 'twilio' | 'custom_webhook' | null;
  sms_sender_id: string | null;
  email_from_name: string | null;
  email_reply_to: string | null;
  allowed_verification_channels: ('email' | 'sms' | 'institutional_sso')[];
  require_2fa_for_admins: boolean;
  default_allow_abstention: boolean;
  default_allow_skip_position: boolean;
  default_show_interim_results: boolean;
  data_retention_days: number;
}

export interface EligibleVoterRow {
  id: string;
  institution_id: string;
  register_id: string | null;
  registration_number: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  department: string | null;
  faculty: string | null;
  class_name: string | null;
  membership_category: string | null;
  eligibility_status: 'eligible' | 'pending_review' | 'ineligible' | 'suspended';
  created_at: string;
}

export interface VoterRegisterBatchRow {
  id: string;
  name: string;
  source_filename: string | null;
  total_rows: number;
  valid_rows: number;
  rejected_rows: number;
  created_at: string;
}

export interface StaffMembershipRow {
  id: string;
  institution_id: string;
  user_id: string;
  role_id: string;
  status: 'invited' | 'active' | 'suspended' | 'revoked';
  extra_permissions: PermissionCode[];
  revoked_permissions: PermissionCode[];
  created_at: string;
  user_profiles: {
    id: string;
    full_name: string;
    email: string;
    phone: string | null;
  } | null;
  roles: {
    id: string;
    code: string;
    name: string;
  } | null;
}

export interface RoleOptionRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  is_system: boolean;
}

export async function fetchInstitutionDashboard(
  institutionId: string
): Promise<InstitutionDashboardStats> {
  assertConfigured();
  const [votersRes, electionsRes, candidatesRes, auditRes, profileRes, participationRes] =
    await Promise.all([
      supabase
        .from('eligible_voters')
        .select('eligibility_status, department, faculty, created_at')
        .eq('institution_id', institutionId),
      supabase
        .from('elections')
        .select('id, title, reference_code, status, voting_opens_at, voting_closes_at')
        .eq('institution_id', institutionId)
        .order('voting_opens_at', { ascending: true }),
      supabase
        .from('candidates')
        .select('id', { count: 'exact', head: true })
        .eq('institution_id', institutionId),
      supabase
        .from('audit_logs')
        .select('id, event_ref, event_type, resource_type, outcome, created_at')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('institution_profiles')
        .select('logo_url')
        .eq('institution_id', institutionId)
        .maybeSingle(),
      supabase
        .from('election_eligible_voters')
        .select('has_voted, voted_at, is_eligible')
        .eq('institution_id', institutionId),
    ]);

  if (votersRes.error) throw votersRes.error;
  if (electionsRes.error) throw electionsRes.error;
  if (candidatesRes.error) throw candidatesRes.error;

  const voters = votersRes.data ?? [];
  const elections = electionsRes.data ?? [];
  const participation = participationRes.data ?? [];

  const deptMap = new Map<string, number>();
  for (const v of voters) {
    const key = v.department?.trim() || v.faculty?.trim() || 'General';
    deptMap.set(key, (deptMap.get(key) ?? 0) + 1);
  }

  const statusMap = new Map<string, number>();
  for (const e of elections) {
    statusMap.set(e.status, (statusMap.get(e.status) ?? 0) + 1);
  }

  // Group voter additions & ballots cast by short date label for trend chart
  const trendMap = new Map<string, { voters: number; ballots: number }>();
  const formatDay = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };
  for (const v of voters) {
    if (!v.created_at) continue;
    const key = formatDay(v.created_at);
    const cur = trendMap.get(key) ?? { voters: 0, ballots: 0 };
    cur.voters += 1;
    trendMap.set(key, cur);
  }
  for (const p of participation) {
    if (p.has_voted && p.voted_at) {
      const key = formatDay(p.voted_at);
      const cur = trendMap.get(key) ?? { voters: 0, ballots: 0 };
      cur.ballots += 1;
      trendMap.set(key, cur);
    }
  }
  const activityTrend = Array.from(trendMap.entries())
    .slice(-10)
    .map(([label, counts]) => ({ label, ...counts }));

  const eligibleVoters = voters.filter((v) => v.eligibility_status === 'eligible').length;
  const pendingVoters = voters.filter((v) => v.eligibility_status === 'pending_review').length;
  const ineligibleVoters = voters.filter(
    (v) => v.eligibility_status === 'ineligible' || v.eligibility_status === 'suspended'
  ).length;

  const eligibleAssignedTotal = participation.filter((p) => p.is_eligible).length;
  const ballotsCastTotal = participation.filter((p) => p.has_voted).length;
  const participationRate =
    eligibleAssignedTotal > 0
      ? Math.round((ballotsCastTotal / eligibleAssignedTotal) * 1000) / 10
      : 0;

  const voterStatusBreakdown = [
    { name: 'Eligible', value: eligibleVoters, color: '#133D36' },
    { name: 'Pending Review', value: pendingVoters, color: '#D97706' },
    { name: 'Suspended / Ineligible', value: ineligibleVoters, color: '#DC2626' },
  ].filter((item) => item.value > 0);

  return {
    logoUrl: profileRes.data?.logo_url ?? null,
    totalVoters: voters.length,
    eligibleVoters,
    pendingVoters,
    ineligibleVoters,
    totalElections: elections.length,
    activeElections: elections.filter((e) => e.status === 'open').length,
    upcomingElections: elections.filter((e) => ['draft', 'published'].includes(e.status)).length,
    completedElections: elections.filter((e) =>
      ['closed', 'tallied', 'results_published'].includes(e.status)
    ).length,
    totalCandidates: candidatesRes.count ?? 0,
    ballotsCastTotal,
    eligibleAssignedTotal,
    participationRate,
    votersByDepartment: Array.from(deptMap.entries())
      .map(([department, count]) => ({ department, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8),
    voterStatusBreakdown,
    activityTrend,
    electionsByStatus: Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    })),
    upcomingSchedule: elections.slice(0, 5),
    recentAudit: (auditRes.data ?? []) as InstitutionDashboardStats['recentAudit'],
  };
}

export async function fetchInstitutionProfile(
  institutionId: string
): Promise<InstitutionProfileBundle> {
  assertConfigured();
  const [{ data: inst, error: instErr }, { data: prof, error: profErr }] = await Promise.all([
    supabase
      .from('institutions')
      .select('id, name, slug, category, status, official_email, official_phone, country_code')
      .eq('id', institutionId)
      .single(),
    supabase.from('institution_profiles').select('*').eq('institution_id', institutionId).maybeSingle(),
  ]);
  if (instErr) throw instErr;
  if (profErr) throw profErr;
  return {
    institution: inst as InstitutionProfileBundle['institution'],
    profile: prof as InstitutionProfileBundle['profile'],
  };
}

export async function saveInstitutionProfile(
  institutionId: string,
  payload: {
    name: string;
    category: InstitutionCategory;
    official_email: string;
    official_phone: string | null;
    country_code: string;
    logo_url: string | null;
    primary_color: string;
    website_url: string | null;
    physical_address: string | null;
    registration_authority_id: string | null;
    description: string | null;
    timezone: string;
    default_language: 'en' | 'sw';
  }
): Promise<void> {
  assertConfigured();
  const { error: instErr } = await supabase
    .from('institutions')
    .update({
      name: payload.name,
      category: payload.category,
      official_email: payload.official_email,
      official_phone: payload.official_phone,
      country_code: payload.country_code,
    })
    .eq('id', institutionId);
  if (instErr) throw instErr;

  const { error: profErr } = await supabase.from('institution_profiles').upsert(
    {
      institution_id: institutionId,
      logo_url: payload.logo_url,
      primary_color: payload.primary_color,
      website_url: payload.website_url,
      physical_address: payload.physical_address,
      registration_authority_id: payload.registration_authority_id,
      description: payload.description,
      timezone: payload.timezone,
      default_language: payload.default_language,
    },
    { onConflict: 'institution_id' }
  );
  if (profErr) throw profErr;
}

export async function uploadInstitutionLogo(
  institutionId: string,
  file: File
): Promise<string> {
  assertConfigured();
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (PNG, JPG, WebP, or SVG).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Logo file must be 5 MB or smaller.');
  }

  const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
  const path = `${institutionId}/logo-${Date.now()}.${ext || 'png'}`;

  const { error: uploadErr } = await supabase.storage
    .from('institution-assets')
    .upload(path, file, { upsert: true, contentType: file.type });
  if (uploadErr) throw uploadErr;

  const { data: pub } = supabase.storage.from('institution-assets').getPublicUrl(path);
  const logoUrl = pub.publicUrl;

  const { error: profErr } = await supabase.from('institution_profiles').upsert(
    {
      institution_id: institutionId,
      logo_url: logoUrl,
    },
    { onConflict: 'institution_id' }
  );
  if (profErr) throw profErr;

  return logoUrl;
}

export async function removeInstitutionLogo(institutionId: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('institution_profiles')
    .upsert({ institution_id: institutionId, logo_url: null }, { onConflict: 'institution_id' });
  if (error) throw error;
}

export async function fetchInstitutionSettings(
  institutionId: string
): Promise<InstitutionSettingsRow | null> {
  assertConfigured();
  const { data, error } = await supabase
    .from('institution_settings')
    .select(
      'institution_id, sms_provider, sms_sender_id, email_from_name, email_reply_to, allowed_verification_channels, require_2fa_for_admins, default_allow_abstention, default_allow_skip_position, default_show_interim_results, data_retention_days'
    )
    .eq('institution_id', institutionId)
    .maybeSingle();
  if (error) throw error;
  return data as InstitutionSettingsRow | null;
}

export async function saveInstitutionSettings(
  institutionId: string,
  settings: Omit<InstitutionSettingsRow, 'institution_id'>
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('institution_settings')
    .upsert({ institution_id: institutionId, ...settings }, { onConflict: 'institution_id' });
  if (error) throw error;
}

export async function fetchEligibleVoters(institutionId: string): Promise<EligibleVoterRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('eligible_voters')
    .select('*')
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as EligibleVoterRow[];
}

export async function fetchVoterRegisters(institutionId: string): Promise<VoterRegisterBatchRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('voter_registers')
    .select('id, name, source_filename, total_rows, valid_rows, rejected_rows, created_at')
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []) as VoterRegisterBatchRow[];
}

export async function createSingleVoter(
  institutionId: string,
  voter: {
    registration_number: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    faculty: string | null;
    department: string | null;
    class_name: string | null;
    membership_category: string | null;
  }
): Promise<void> {
  assertConfigured();
  const { data: inserted, error } = await supabase
    .from('eligible_voters')
    .insert({
      institution_id: institutionId,
      ...voter,
      eligibility_status: 'eligible',
    })
    .select('id')
    .single();
  if (error) throw error;

  // Automatically include newly added eligible voter in active/draft/published elections
  if (inserted?.id) {
    const { data: activeElections } = await supabase
      .from('elections')
      .select('id')
      .eq('institution_id', institutionId)
      .in('status', ['draft', 'published', 'open']);
    if (activeElections && activeElections.length > 0) {
      await supabase.from('election_eligible_voters').upsert(
        activeElections.map((e) => ({
          institution_id: institutionId,
          election_id: e.id,
          eligible_voter_id: inserted.id,
          is_eligible: true,
        })),
        { onConflict: 'election_id,eligible_voter_id' }
      );
    }
  }
}

export async function updateVoterEligibilityStatus(
  voterId: string,
  eligibility_status: EligibleVoterRow['eligibility_status']
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('eligible_voters')
    .update({ eligibility_status })
    .eq('id', voterId);
  if (error) throw error;
}

export async function updateEligibleVoter(
  voterId: string,
  updates: {
    registration_number: string;
    full_name: string;
    email: string | null;
    phone: string | null;
    faculty: string | null;
    department: string | null;
    class_name: string | null;
    membership_category: string | null;
    eligibility_status: EligibleVoterRow['eligibility_status'];
  }
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('eligible_voters')
    .update(updates)
    .eq('id', voterId);
  if (error) throw error;
}

export async function commitBulkVoterImport(params: {
  institutionId: string;
  batchName: string;
  sourceFilename: string;
  totalRows: number;
  validRows: ParsedVoterRow[];
  rejectedRows: ParsedVoterRow[];
  importedBy: string | null;
}): Promise<{ registerId: string; insertedCount: number }> {
  assertConfigured();

  const { data: register, error: regErr } = await supabase
    .from('voter_registers')
    .insert({
      institution_id: params.institutionId,
      name: params.batchName,
      source_filename: params.sourceFilename,
      total_rows: params.totalRows,
      valid_rows: params.validRows.length,
      rejected_rows: params.rejectedRows.length,
      error_summary: params.rejectedRows.slice(0, 50).map((r) => ({
        row: r.rowNumber,
        registration_number: r.registration_number,
        errors: r.errors,
      })),
      imported_by: params.importedBy,
    })
    .select('id')
    .single();

  if (regErr || !register) throw regErr ?? new Error('Failed to create voter register batch');

  if (params.validRows.length > 0) {
    const records = params.validRows.map((v) => ({
      institution_id: params.institutionId,
      register_id: register.id,
      registration_number: v.registration_number,
      full_name: v.full_name,
      email: v.email,
      phone: v.phone,
      department: v.department,
      faculty: v.faculty,
      class_name: v.class_name,
      membership_category: v.membership_category,
      eligibility_status: v.eligibility_status,
    }));

    // Insert in chunks of 250 for reliability
    for (let i = 0; i < records.length; i += 250) {
      const chunk = records.slice(i, i + 250);
      const { error: insertErr } = await supabase.from('eligible_voters').insert(chunk);
      if (insertErr) throw insertErr;
    }
  }

  return { registerId: register.id, insertedCount: params.validRows.length };
}

export async function fetchInstitutionStaff(institutionId: string): Promise<StaffMembershipRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('institution_memberships')
    .select(
      'id, institution_id, user_id, role_id, status, extra_permissions, revoked_permissions, created_at, user_profiles:user_profiles!institution_memberships_user_id_fkey(id, full_name, email, phone), roles(id, code, name)'
    )
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as unknown as StaffMembershipRow[];
}

export async function fetchAvailableRoles(institutionId: string): Promise<RoleOptionRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('roles')
    .select('id, code, name, description, is_system')
    .or(`institution_id.is.null,institution_id.eq.${institutionId}`)
    .order('name', { ascending: true });
  if (error) throw error;
  return (data ?? []) as RoleOptionRow[];
}

export async function addStaffMemberByEmail(params: {
  institutionId: string;
  email: string;
  roleId: string;
  invitedBy: string | null;
}): Promise<void> {
  assertConfigured();
  const { data: user, error: userErr } = await supabase
    .from('user_profiles')
    .select('id')
    .ilike('email', params.email.trim())
    .maybeSingle();
  if (userErr) throw userErr;
  if (!user) {
    throw new Error(
      `No registered iVote account found for "${params.email}". Ask the staff member to sign up first, then assign their institutional role here.`
    );
  }

  const { error } = await supabase.from('institution_memberships').upsert(
    {
      institution_id: params.institutionId,
      user_id: user.id,
      role_id: params.roleId,
      status: 'active',
      invited_by: params.invitedBy,
    },
    { onConflict: 'institution_id,user_id,role_id' }
  );
  if (error) throw error;
}

export async function updateStaffMembership(
  membershipId: string,
  updates: {
    role_id?: string;
    status?: StaffMembershipRow['status'];
    extra_permissions?: PermissionCode[];
    revoked_permissions?: PermissionCode[];
  }
): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('institution_memberships')
    .update(updates)
    .eq('id', membershipId);
  if (error) throw error;
}
