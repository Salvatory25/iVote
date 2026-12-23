-- ============================================================================
-- iVote Migration 0006: Complete Super Admin Platform Oversight Policies
-- Grants Super Administrators full administrative control across all platform
-- and institutional management tables while strictly preserving ballot_vault
-- secrecy (zero access to individual secret ballots or private signing keys).
-- ============================================================================

-- Elections, Positions, Candidates
DROP POLICY IF EXISTS elections_manage ON public.elections;
CREATE POLICY elections_manage ON public.elections
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'elections.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'elections.manage'));

DROP POLICY IF EXISTS positions_manage ON public.election_positions;
CREATE POLICY positions_manage ON public.election_positions
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'elections.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'elections.manage'));

DROP POLICY IF EXISTS candidates_manage ON public.candidates;
CREATE POLICY candidates_manage ON public.candidates
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'candidates.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'candidates.manage'));

DROP POLICY IF EXISTS nominations_select ON public.candidate_nominations;
CREATE POLICY nominations_select ON public.candidate_nominations
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_institution_permission(institution_id, 'candidates.manage')
    OR public.has_institution_permission(institution_id, 'audit.read')
  );

DROP POLICY IF EXISTS observers_select ON public.election_observers;
CREATE POLICY observers_select ON public.election_observers
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.has_institution_permission(institution_id, 'elections.manage')
  );

-- Voters & Registers
DROP POLICY IF EXISTS voter_registers_select ON public.voter_registers;
CREATE POLICY voter_registers_select ON public.voter_registers
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.read'));

DROP POLICY IF EXISTS voter_registers_manage ON public.voter_registers;
CREATE POLICY voter_registers_manage ON public.voter_registers
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.import'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.import'));

DROP POLICY IF EXISTS eligible_voters_select ON public.eligible_voters;
CREATE POLICY eligible_voters_select ON public.eligible_voters
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.has_institution_permission(institution_id, 'voters.read')
  );

DROP POLICY IF EXISTS eligible_voters_manage ON public.eligible_voters;
CREATE POLICY eligible_voters_manage ON public.eligible_voters
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.manage'));

DROP POLICY IF EXISTS election_eligible_voters_select ON public.election_eligible_voters;
CREATE POLICY election_eligible_voters_select ON public.election_eligible_voters
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_institution_permission(institution_id, 'voters.read')
    OR EXISTS (
      SELECT 1 FROM public.eligible_voters ev
      WHERE ev.id = eligible_voter_id AND ev.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS election_eligible_voters_manage ON public.election_eligible_voters;
CREATE POLICY election_eligible_voters_manage ON public.election_eligible_voters
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'voters.manage'));

-- Tally records, Results & Notifications
DROP POLICY IF EXISTS tally_records_select ON public.ballot_tally_records;
CREATE POLICY tally_records_select ON public.ballot_tally_records
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR public.has_institution_permission(institution_id, 'results.tally')
    OR public.has_institution_permission(institution_id, 'audit.read')
    OR EXISTS (
      SELECT 1 FROM public.elections e
      WHERE e.id = election_id AND e.status = 'results_published'
        AND e.institution_id IN (SELECT public.user_institution_ids())
    )
  );

DROP POLICY IF EXISTS election_results_select ON public.election_results;
CREATE POLICY election_results_select ON public.election_results
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (
      published_at IS NOT NULL
      AND institution_id IN (SELECT public.user_institution_ids())
    )
    OR public.has_institution_permission(institution_id, 'results.tally')
    OR public.has_institution_permission(institution_id, 'audit.read')
  );

DROP POLICY IF EXISTS notification_templates_select ON public.notification_templates;
CREATE POLICY notification_templates_select ON public.notification_templates
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR institution_id IS NULL
    OR public.has_institution_permission(institution_id, 'notifications.manage')
  );

DROP POLICY IF EXISTS notification_templates_manage ON public.notification_templates;
CREATE POLICY notification_templates_manage ON public.notification_templates
  FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'))
  );

DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'))
  );

-- Institutions insert allowed for Super Admin directly
DROP POLICY IF EXISTS institutions_super_admin_insert ON public.institutions;
CREATE POLICY institutions_super_admin_insert ON public.institutions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

-- Support tickets management by Super Admin
DROP POLICY IF EXISTS support_tickets_super_admin_update ON public.support_tickets;
CREATE POLICY support_tickets_super_admin_update ON public.support_tickets
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Helper RPC for Super Admin to record audited platform actions (approve/suspend/plan updates)
CREATE OR REPLACE FUNCTION public.super_admin_update_institution_status(
  p_institution_id UUID,
  p_new_status public.institution_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.institutions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated public.institutions;
  v_prev_hash TEXT;
  v_entry_hash TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Super Administrator privileges required.';
  END IF;

  UPDATE public.institutions
  SET
    status = p_new_status,
    approved_by = CASE WHEN p_new_status = 'active' THEN auth.uid() ELSE approved_by END,
    approved_at = CASE WHEN p_new_status = 'active' THEN NOW() ELSE approved_at END,
    suspended_reason = CASE WHEN p_new_status = 'suspended' THEN p_reason ELSE NULL END
  WHERE id = p_institution_id
  RETURNING * INTO v_updated;

  IF v_updated.id IS NULL THEN
    RAISE EXCEPTION 'Institution not found.';
  END IF;

  SELECT COALESCE(entry_hash, 'GENESIS') INTO v_prev_hash
  FROM public.audit_logs
  ORDER BY id DESC
  LIMIT 1;

  v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  v_entry_hash := encode(
    digest(v_prev_hash || '|institution.status_changed|' || p_institution_id::TEXT || '|' || p_new_status::TEXT || '|' || NOW()::TEXT, 'sha256'),
    'hex'
  );

  INSERT INTO public.audit_logs (
    institution_id,
    actor_user_id,
    event_type,
    resource_type,
    resource_id,
    outcome,
    metadata,
    previous_hash,
    entry_hash
  ) VALUES (
    p_institution_id,
    auth.uid(),
    'institution.status_changed',
    'institution',
    p_institution_id::TEXT,
    'success',
    jsonb_build_object('new_status', p_new_status, 'reason', p_reason),
    v_prev_hash,
    v_entry_hash
  );

  RETURN v_updated;
END;
$$;
