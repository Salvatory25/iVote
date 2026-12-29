import { isSupabaseConfigured, supabase } from '@/lib/supabase';

function assertConfigured() {
  if (!isSupabaseConfigured) {
    throw new Error('Platform service is temporarily unavailable. Please try again shortly.');
  }
}

export type ElectionCategory =
  | 'student_government'
  | 'presidential'
  | 'vice_presidential'
  | 'class_representative'
  | 'department_representative'
  | 'board'
  | 'company_leadership'
  | 'association'
  | 'cooperative'
  | 'religious'
  | 'committee'
  | 'general'
  | 'custom';

export type ElectionStatus =
  | 'draft'
  | 'published'
  | 'open'
  | 'closed'
  | 'tallied'
  | 'results_published'
  | 'cancelled';

export type VotingMethod = 'single_choice' | 'multi_choice' | 'approval';
export type TieHandlingRule =
  | 'runoff_election'
  | 'committee_resolution'
  | 'coin_toss_audited'
  | 'shared_seat';

export const ELECTION_CATEGORIES: { value: ElectionCategory; label: string }[] = [
  { value: 'student_government', label: 'Student Government Election' },
  { value: 'presidential', label: 'Presidential Election' },
  { value: 'vice_presidential', label: 'Vice Presidential Election' },
  { value: 'class_representative', label: 'Class Representative Election' },
  { value: 'department_representative', label: 'Department Representative Election' },
  { value: 'board', label: 'Board Election' },
  { value: 'company_leadership', label: 'Company Leadership Election' },
  { value: 'association', label: 'Association Election' },
  { value: 'cooperative', label: 'Cooperative / SACCO Election' },
  { value: 'religious', label: 'Religious Organization Election' },
  { value: 'committee', label: 'Committee Election' },
  { value: 'general', label: 'General Organizational Election' },
  { value: 'custom', label: 'Custom Election' },
];

export interface ElectionRow {
  id: string;
  institution_id: string;
  reference_code: string;
  title: string;
  description: string | null;
  category: ElectionCategory;
  status: ElectionStatus;
  language: 'en' | 'sw';
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  voting_opens_at: string;
  voting_closes_at: string;
  timezone: string;
  auto_open: boolean;
  auto_close: boolean;
  grace_period_minutes: number;
  voting_method: VotingMethod;
  allow_abstention: boolean;
  allow_skip_position: boolean;
  allow_ballot_review: boolean;
  allow_candidate_withdrawal: boolean;
  show_interim_results: boolean;
  tie_handling_rule: TieHandlingRule;
  result_publication_policy: 'manual_approval' | 'dual_approval';
  published_at: string | null;
  closed_at: string | null;
  created_at: string;
}

export interface PositionRow {
  id: string;
  institution_id: string;
  election_id: string;
  title: string;
  description: string | null;
  display_order: number;
  min_selections: number;
  max_selections: number;
  allow_abstention: boolean;
  elections?: { title: string; reference_code: string; status: ElectionStatus } | null;
}

export interface CandidateRow {
  id: string;
  institution_id: string;
  election_id: string;
  position_id: string;
  full_name: string;
  registration_number: string | null;
  photo_url: string | null;
  running_mate_name: string | null;
  running_mate_reg_number: string | null;
  running_mate_photo_url: string | null;
  short_bio: string | null;
  manifesto: string | null;
  ballot_order: number;
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
  withdrawal_reason: string | null;
  created_at: string;
  elections?: { title: string; reference_code: string; status: ElectionStatus } | null;
  election_positions?: { title: string } | null;
}

export interface ElectionTurnout {
  eligible_count: number;
  verified_count: number;
  credentials_claimed_count: number;
  ballots_submitted_count: number;
  turnout_percentage: number;
}

export interface WizardPositionDraft {
  tempId: string;
  title: string;
  description: string;
  min_selections: number;
  max_selections: number;
  allow_abstention: boolean;
}

export interface WizardCandidateDraft {
  tempId: string;
  positionTempId: string;
  full_name: string;
  registration_number: string;
  photo_url: string;
  running_mate_name?: string;
  running_mate_reg_number?: string;
  running_mate_photo_url?: string;
  short_bio: string;
  manifesto: string;
}

export interface CreateElectionWizardPayload {
  institutionId: string;
  createdBy: string | null;
  reference_code: string;
  title: string;
  description: string;
  category: ElectionCategory;
  language: 'en' | 'sw';
  registration_opens_at: string | null;
  registration_closes_at: string | null;
  voting_opens_at: string;
  voting_closes_at: string;
  timezone: string;
  auto_open: boolean;
  auto_close: boolean;
  grace_period_minutes: number;
  voting_method: VotingMethod;
  allow_abstention: boolean;
  allow_skip_position: boolean;
  allow_ballot_review: boolean;
  allow_candidate_withdrawal: boolean;
  show_interim_results: boolean;
  tie_handling_rule: TieHandlingRule;
  result_publication_policy: 'manual_approval' | 'dual_approval';
  publishImmediately: boolean;
  positions: WizardPositionDraft[];
  candidates: WizardCandidateDraft[];
  eligibleVoterIds: string[];
}

export async function fetchInstitutionElections(institutionId: string): Promise<ElectionRow[]> {
  assertConfigured();
  const { data, error } = await supabase
    .from('elections')
    .select('*')
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as ElectionRow[];
}

export async function fetchElectionById(electionId: string): Promise<ElectionRow> {
  assertConfigured();
  const { data, error } = await supabase.from('elections').select('*').eq('id', electionId).single();
  if (error) throw error;
  return data as ElectionRow;
}

export async function fetchElectionTurnout(electionId: string): Promise<ElectionTurnout | null> {
  assertConfigured();
  const { data, error } = await supabase.rpc('get_election_turnout', {
    p_election_id: electionId,
  });
  if (error) return null;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return null;
  return {
    eligible_count: Number(row.eligible_count ?? 0),
    verified_count: Number(row.verified_count ?? 0),
    credentials_claimed_count: Number(row.credentials_claimed_count ?? 0),
    ballots_submitted_count: Number(row.ballots_submitted_count ?? 0),
    turnout_percentage: Number(row.turnout_percentage ?? 0),
  };
}

export async function createElectionFromWizard(
  payload: CreateElectionWizardPayload
): Promise<ElectionRow> {
  assertConfigured();

  const status: ElectionStatus = payload.publishImmediately ? 'published' : 'draft';
  const { data: election, error: elecErr } = await supabase
    .from('elections')
    .insert({
      institution_id: payload.institutionId,
      reference_code: payload.reference_code.trim().toUpperCase(),
      title: payload.title.trim(),
      description: payload.description.trim() || null,
      category: payload.category,
      status,
      language: payload.language,
      registration_opens_at: payload.registration_opens_at,
      registration_closes_at: payload.registration_closes_at,
      voting_opens_at: payload.voting_opens_at,
      voting_closes_at: payload.voting_closes_at,
      timezone: payload.timezone,
      auto_open: payload.auto_open,
      auto_close: payload.auto_close,
      grace_period_minutes: payload.grace_period_minutes,
      voting_method: payload.voting_method,
      allow_abstention: payload.allow_abstention,
      allow_skip_position: payload.allow_skip_position,
      allow_ballot_review: payload.allow_ballot_review,
      allow_candidate_withdrawal: payload.allow_candidate_withdrawal,
      show_interim_results: payload.show_interim_results,
      tie_handling_rule: payload.tie_handling_rule,
      result_publication_policy: payload.result_publication_policy,
      created_by: payload.createdBy,
      published_by: payload.publishImmediately ? payload.createdBy : null,
      published_at: payload.publishImmediately ? new Date().toISOString() : null,
    })
    .select('*')
    .single();

  if (elecErr || !election) throw elecErr ?? new Error('Could not create election.');

  const positionIdMap = new Map<string, string>();
  for (let i = 0; i < payload.positions.length; i += 1) {
    const pos = payload.positions[i];
    const { data: insertedPos, error: posErr } = await supabase
      .from('election_positions')
      .insert({
        institution_id: payload.institutionId,
        election_id: election.id,
        title: pos.title.trim(),
        description: pos.description.trim() || null,
        display_order: i + 1,
        min_selections: pos.min_selections,
        max_selections: pos.max_selections,
        allow_abstention: pos.allow_abstention,
      })
      .select('id')
      .single();
    if (posErr || !insertedPos) throw posErr ?? new Error('Could not save election position.');
    positionIdMap.set(pos.tempId, insertedPos.id);
  }

  if (payload.candidates.length > 0) {
    const candidateRows = payload.candidates
      .map((c, idx) => {
        const positionId = positionIdMap.get(c.positionTempId);
        if (!positionId) return null;
        return {
          institution_id: payload.institutionId,
          election_id: election.id,
          position_id: positionId,
          full_name: c.full_name.trim(),
          registration_number: c.registration_number.trim() || null,
          photo_url: c.photo_url.trim() || null,
          running_mate_name: c.running_mate_name?.trim() || null,
          running_mate_reg_number: c.running_mate_reg_number?.trim() || null,
          running_mate_photo_url: c.running_mate_photo_url?.trim() || null,
          short_bio: c.short_bio.trim() || null,
          manifesto: c.manifesto.trim() || null,
          ballot_order: idx + 1,
          status: 'approved' as const,
          created_by: payload.createdBy,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (candidateRows.length > 0) {
      const { error: candErr } = await supabase.from('candidates').insert(candidateRows);
      if (candErr) throw candErr;
    }
  }

  if (payload.eligibleVoterIds.length > 0) {
    const voterRows = payload.eligibleVoterIds.map((voterId) => ({
      institution_id: payload.institutionId,
      election_id: election.id,
      eligible_voter_id: voterId,
      is_eligible: true,
    }));
    for (let i = 0; i < voterRows.length; i += 250) {
      const { error: vErr } = await supabase
        .from('election_eligible_voters')
        .insert(voterRows.slice(i, i + 250));
      if (vErr) throw vErr;
    }
  }

  return election as ElectionRow;
}

export async function updateElectionStatus(
  electionId: string,
  status: ElectionStatus,
  actorUserId: string | null
): Promise<void> {
  assertConfigured();
  const updates: Record<string, unknown> = { status };
  if (status === 'published') {
    updates.published_at = new Date().toISOString();
    updates.published_by = actorUserId;
  }
  if (status === 'open') {
    updates.locked_at = new Date().toISOString();
  }
  if (status === 'closed') {
    updates.closed_at = new Date().toISOString();
  }
  const { error } = await supabase.from('elections').update(updates).eq('id', electionId);
  if (error) throw error;
}

export async function fetchInstitutionPositions(
  institutionId: string,
  electionId?: string
): Promise<PositionRow[]> {
  assertConfigured();
  let query = supabase
    .from('election_positions')
    .select('*, elections(title, reference_code, status)')
    .eq('institution_id', institutionId)
    .order('display_order', { ascending: true });
  if (electionId) {
    query = query.eq('election_id', electionId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as PositionRow[];
}

export async function createPosition(input: {
  institution_id: string;
  election_id: string;
  title: string;
  description: string | null;
  min_selections: number;
  max_selections: number;
  allow_abstention: boolean;
  display_order: number;
}): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('election_positions').insert(input);
  if (error) throw error;
}

export async function deletePosition(positionId: string): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('election_positions').delete().eq('id', positionId);
  if (error) throw error;
}

export async function fetchInstitutionCandidates(
  institutionId: string,
  electionId?: string
): Promise<CandidateRow[]> {
  assertConfigured();
  let query = supabase
    .from('candidates')
    .select('*, elections(title, reference_code, status), election_positions(title)')
    .eq('institution_id', institutionId)
    .order('ballot_order', { ascending: true });
  if (electionId) {
    query = query.eq('election_id', electionId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as CandidateRow[];
}

export async function createCandidate(input: {
  institution_id: string;
  election_id: string;
  position_id: string;
  full_name: string;
  registration_number: string | null;
  photo_url: string | null;
  running_mate_name?: string | null;
  running_mate_reg_number?: string | null;
  running_mate_photo_url?: string | null;
  short_bio: string | null;
  manifesto: string | null;
  created_by: string | null;
}): Promise<void> {
  assertConfigured();
  const { error } = await supabase.from('candidates').insert({
    ...input,
    status: 'approved',
  });
  if (error) throw error;
}

export async function updateCandidateStatus(params: {
  candidateId: string;
  status: CandidateRow['status'];
  withdrawalReason?: string;
}): Promise<void> {
  assertConfigured();
  const updates: Record<string, unknown> = { status: params.status };
  if (params.status === 'withdrawn') {
    updates.withdrawn_at = new Date().toISOString();
    updates.withdrawal_reason = params.withdrawalReason?.trim() || 'Withdrawn by administrator';
  }
  const { error } = await supabase.from('candidates').update(updates).eq('id', params.candidateId);
  if (error) throw error;
}

export async function updateCandidatePhoto(params: {
  candidateId: string;
  photoUrl: string;
}): Promise<void> {
  assertConfigured();
  const { error } = await supabase
    .from('candidates')
    .update({ photo_url: params.photoUrl })
    .eq('id', params.candidateId);
  if (error) throw error;
}

export async function syncElectionEligibleVoters(
  institutionId: string,
  electionId: string,
  voterIds: string[]
): Promise<number> {
  assertConfigured();
  if (voterIds.length === 0) return 0;
  const rows = voterIds.map((id) => ({
    institution_id: institutionId,
    election_id: electionId,
    eligible_voter_id: id,
    is_eligible: true,
  }));
  for (let i = 0; i < rows.length; i += 250) {
    const { error } = await supabase
      .from('election_eligible_voters')
      .upsert(rows.slice(i, i + 250), { onConflict: 'election_id,eligible_voter_id' });
    if (error) throw error;
  }
  return rows.length;
}

export async function fetchInstitutionAuditLogs(institutionId: string) {
  assertConfigured();
  const { data, error } = await supabase
    .from('audit_logs')
    .select('id, event_ref, event_type, resource_type, resource_id, outcome, metadata, created_at')
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return data ?? [];
}

export async function fetchNotificationTemplates(institutionId: string) {
  assertConfigured();
  const { data, error } = await supabase
    .from('notification_templates')
    .select('*')
    .or(`institution_id.is.null,institution_id.eq.${institutionId}`)
    .order('code', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function fetchInstitutionNotifications(institutionId: string) {
  assertConfigured();
  const { data, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('institution_id', institutionId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}
