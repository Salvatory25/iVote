-- ============================================================================
-- iVote Migration 0004: Helper Functions, Granular RBAC & Row Level Security
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Security Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_profiles
    WHERE id = auth.uid()
      AND is_super_admin = TRUE
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.user_institution_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT institution_id
  FROM public.institution_memberships
  WHERE user_id = auth.uid()
    AND status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.has_institution_permission(
  p_institution_id UUID,
  p_permission_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institution_memberships m
    JOIN public.roles r ON r.id = m.role_id
    LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
    LEFT JOIN public.permissions p ON p.id = rp.permission_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.status = 'active'
      AND NOT (p_permission_code = ANY (m.revoked_permissions))
      AND (
        p.code = p_permission_code
        OR p_permission_code = ANY (m.extra_permissions)
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.get_my_permissions(p_institution_id UUID)
RETURNS TABLE(permission_code TEXT)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH role_perms AS (
    SELECT p.code
    FROM public.institution_memberships m
    JOIN public.role_permissions rp ON rp.role_id = m.role_id
    JOIN public.permissions p ON p.id = rp.permission_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.status = 'active'
      AND NOT (p.code = ANY (m.revoked_permissions))
  ),
  extra_perms AS (
    SELECT unnest(m.extra_permissions) AS code
    FROM public.institution_memberships m
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.status = 'active'
  )
  SELECT DISTINCT code AS permission_code FROM (
    SELECT code FROM role_perms
    UNION
    SELECT code FROM extra_perms
  ) combined
  ORDER BY permission_code;
$$;

-- Safe aggregate turnout RPC (never exposes ballot choices or candidate totals)
CREATE OR REPLACE FUNCTION public.get_election_turnout(p_election_id UUID)
RETURNS TABLE(
  eligible_count BIGINT,
  verified_count BIGINT,
  credentials_claimed_count BIGINT,
  ballots_submitted_count BIGINT,
  turnout_percentage NUMERIC(5,2)
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, ballot_vault
AS $$
DECLARE
  v_institution_id UUID;
  v_eligible BIGINT := 0;
  v_verified BIGINT := 0;
  v_claimed BIGINT := 0;
  v_ballots BIGINT := 0;
BEGIN
  SELECT institution_id INTO v_institution_id
  FROM public.elections
  WHERE id = p_election_id;

  IF v_institution_id IS NULL THEN
    RAISE EXCEPTION 'Election not found';
  END IF;

  IF NOT (
    public.is_super_admin()
    OR public.has_institution_permission(v_institution_id, 'elections.monitor')
    OR public.has_institution_permission(v_institution_id, 'audit.read')
  ) THEN
    RAISE EXCEPTION 'Unauthorized to view election monitoring metrics';
  END IF;

  SELECT COUNT(*) INTO v_eligible
  FROM public.election_eligible_voters
  WHERE election_id = p_election_id AND is_eligible = TRUE;

  SELECT COUNT(DISTINCT eligible_voter_id) INTO v_verified
  FROM public.voter_verifications
  WHERE election_id = p_election_id AND verified_at IS NOT NULL;

  SELECT COUNT(*) INTO v_claimed
  FROM public.voting_credentials
  WHERE election_id = p_election_id;

  SELECT COUNT(*) INTO v_ballots
  FROM ballot_vault.encrypted_ballots
  WHERE election_id = p_election_id;

  RETURN QUERY SELECT
    v_eligible,
    v_verified,
    v_claimed,
    v_ballots,
    CASE WHEN v_eligible > 0 THEN ROUND((v_ballots::NUMERIC / v_eligible::NUMERIC) * 100, 2) ELSE 0.00 END;
END;
$$;

-- Column-level restriction: never expose encrypted private keys to API roles
REVOKE SELECT (encrypted_private_key, encrypted_ballot_key)
  ON public.election_signing_keys FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- Enable & Force Row Level Security on All Public Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.institutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.institution_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.institution_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.institution_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institution_memberships FORCE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscription_plans FORCE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices FORCE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets FORCE ROW LEVEL SECURITY;
ALTER TABLE public.elections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.elections FORCE ROW LEVEL SECURITY;
ALTER TABLE public.election_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_positions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.candidates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidates FORCE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_nominations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_nominations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.election_observers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_observers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.election_signing_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_signing_keys FORCE ROW LEVEL SECURITY;
ALTER TABLE public.voter_registers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voter_registers FORCE ROW LEVEL SECURITY;
ALTER TABLE public.eligible_voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligible_voters FORCE ROW LEVEL SECURITY;
ALTER TABLE public.election_eligible_voters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_eligible_voters FORCE ROW LEVEL SECURITY;
ALTER TABLE public.voter_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voter_verifications FORCE ROW LEVEL SECURITY;
ALTER TABLE public.voting_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voting_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE public.ballot_tally_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ballot_tally_records FORCE ROW LEVEL SECURITY;
ALTER TABLE public.election_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.election_results FORCE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_templates FORCE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- RLS Policies: Core Platform & Tenant Tables
-- ----------------------------------------------------------------------------

-- user_profiles: own profile or super admin; prevent self-escalation of is_super_admin
CREATE POLICY user_profiles_select ON public.user_profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin()
    OR EXISTS (
      SELECT 1 FROM public.institution_memberships m
      WHERE m.user_id = public.user_profiles.id
        AND m.institution_id IN (SELECT public.user_institution_ids())
    )
  );

CREATE POLICY user_profiles_update_self ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND is_super_admin = (SELECT up.is_super_admin FROM public.user_profiles up WHERE up.id = auth.uid())
  );

CREATE POLICY user_profiles_super_admin_update ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- institutions
CREATE POLICY institutions_select ON public.institutions
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR id IN (SELECT public.user_institution_ids()));

CREATE POLICY institutions_update ON public.institutions
  FOR UPDATE TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(id, 'institution.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(id, 'institution.manage'));

-- institution_profiles
CREATE POLICY institution_profiles_select ON public.institution_profiles
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR institution_id IN (SELECT public.user_institution_ids()));

CREATE POLICY institution_profiles_manage ON public.institution_profiles
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'institution.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'institution.manage'));

-- institution_settings
CREATE POLICY institution_settings_select ON public.institution_settings
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'settings.manage'));

CREATE POLICY institution_settings_manage ON public.institution_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'settings.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'settings.manage'));

-- permissions & roles (read-only catalog for authenticated; tenant-scoped custom roles)
CREATE POLICY permissions_select ON public.permissions
  FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY roles_select ON public.roles
  FOR SELECT TO authenticated
  USING (institution_id IS NULL OR public.is_super_admin() OR institution_id IN (SELECT public.user_institution_ids()));

CREATE POLICY roles_manage ON public.roles
  FOR ALL TO authenticated
  USING (
    public.is_super_admin()
    OR (institution_id IS NOT NULL AND NOT is_system AND public.has_institution_permission(institution_id, 'roles.manage'))
  )
  WITH CHECK (
    public.is_super_admin()
    OR (institution_id IS NOT NULL AND NOT is_system AND public.has_institution_permission(institution_id, 'roles.manage'))
  );

CREATE POLICY role_permissions_select ON public.role_permissions
  FOR SELECT TO authenticated USING (TRUE);

-- institution_memberships
CREATE POLICY memberships_select ON public.institution_memberships
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_super_admin()
    OR public.has_institution_permission(institution_id, 'users.read')
  );

CREATE POLICY memberships_manage ON public.institution_memberships
  FOR ALL TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'users.manage'))
  WITH CHECK (public.is_super_admin() OR public.has_institution_permission(institution_id, 'users.manage'));

-- subscriptions & plans
CREATE POLICY subscription_plans_select ON public.subscription_plans
  FOR SELECT TO anon, authenticated USING (is_active = TRUE OR public.is_super_admin());

CREATE POLICY subscription_plans_manage ON public.subscription_plans
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY subscriptions_select ON public.subscriptions
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR institution_id IN (SELECT public.user_institution_ids()));

CREATE POLICY subscriptions_manage ON public.subscriptions
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY invoices_select ON public.invoices
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR public.has_institution_permission(institution_id, 'institution.manage'));

CREATE POLICY platform_settings_select ON public.platform_settings
  FOR SELECT TO authenticated USING (public.is_super_admin());

CREATE POLICY platform_settings_manage ON public.platform_settings
  FOR ALL TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

CREATE POLICY support_tickets_select ON public.support_tickets
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR submitted_by = auth.uid()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'institution.manage'))
  );

CREATE POLICY support_tickets_insert ON public.support_tickets
  FOR INSERT TO authenticated
  WITH CHECK (submitted_by = auth.uid());

-- ----------------------------------------------------------------------------
-- RLS Policies: Elections, Positions, Candidates, Voters
-- ----------------------------------------------------------------------------
CREATE POLICY elections_select ON public.elections
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR institution_id IN (SELECT public.user_institution_ids())
  );

CREATE POLICY elections_manage ON public.elections
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'elections.manage'))
  WITH CHECK (public.has_institution_permission(institution_id, 'elections.manage'));

CREATE POLICY positions_select ON public.election_positions
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR institution_id IN (SELECT public.user_institution_ids()));

CREATE POLICY positions_manage ON public.election_positions
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'elections.manage'))
  WITH CHECK (public.has_institution_permission(institution_id, 'elections.manage'));

CREATE POLICY candidates_select ON public.candidates
  FOR SELECT TO authenticated
  USING (public.is_super_admin() OR institution_id IN (SELECT public.user_institution_ids()));

CREATE POLICY candidates_manage ON public.candidates
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'candidates.manage'))
  WITH CHECK (public.has_institution_permission(institution_id, 'candidates.manage'));

CREATE POLICY nominations_select ON public.candidate_nominations
  FOR SELECT TO authenticated
  USING (public.has_institution_permission(institution_id, 'candidates.manage') OR public.has_institution_permission(institution_id, 'audit.read'));

CREATE POLICY observers_select ON public.election_observers
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_institution_permission(institution_id, 'elections.manage'));

CREATE POLICY signing_keys_select ON public.election_signing_keys
  FOR SELECT TO authenticated
  USING (institution_id IN (SELECT public.user_institution_ids()) OR public.is_super_admin());

-- Voters (strict PII protection)
CREATE POLICY voter_registers_select ON public.voter_registers
  FOR SELECT TO authenticated
  USING (public.has_institution_permission(institution_id, 'voters.read'));

CREATE POLICY voter_registers_manage ON public.voter_registers
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'voters.import'))
  WITH CHECK (public.has_institution_permission(institution_id, 'voters.import'));

CREATE POLICY eligible_voters_select ON public.eligible_voters
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_institution_permission(institution_id, 'voters.read')
  );

CREATE POLICY eligible_voters_manage ON public.eligible_voters
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'voters.manage'))
  WITH CHECK (public.has_institution_permission(institution_id, 'voters.manage'));

CREATE POLICY election_eligible_voters_select ON public.election_eligible_voters
  FOR SELECT TO authenticated
  USING (
    public.has_institution_permission(institution_id, 'voters.read')
    OR EXISTS (
      SELECT 1 FROM public.eligible_voters ev
      WHERE ev.id = eligible_voter_id AND ev.user_id = auth.uid()
    )
  );

CREATE POLICY election_eligible_voters_manage ON public.election_eligible_voters
  FOR ALL TO authenticated
  USING (public.has_institution_permission(institution_id, 'voters.manage'))
  WITH CHECK (public.has_institution_permission(institution_id, 'voters.manage'));

-- voter_verifications & voting_credentials: managed strictly by Edge Functions (service_role)
CREATE POLICY voting_credentials_select_own ON public.voting_credentials
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.eligible_voters ev
      WHERE ev.id = eligible_voter_id AND ev.user_id = auth.uid()
    )
  );

-- Results: only visible once published, or to authorized tally reviewers after closure
CREATE POLICY tally_records_select ON public.ballot_tally_records
  FOR SELECT TO authenticated
  USING (
    public.has_institution_permission(institution_id, 'results.tally')
    OR public.has_institution_permission(institution_id, 'audit.read')
    OR EXISTS (
      SELECT 1 FROM public.elections e
      WHERE e.id = election_id AND e.status = 'results_published'
        AND e.institution_id IN (SELECT public.user_institution_ids())
    )
  );

CREATE POLICY election_results_select ON public.election_results
  FOR SELECT TO authenticated
  USING (
    (
      published_at IS NOT NULL
      AND institution_id IN (SELECT public.user_institution_ids())
    )
    OR public.has_institution_permission(institution_id, 'results.tally')
    OR public.has_institution_permission(institution_id, 'audit.read')
  );

-- Audit logs: read-only for authorized auditors/admins; inserts via Edge Functions / service_role
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'audit.read'))
  );

-- Notifications
CREATE POLICY notification_templates_select ON public.notification_templates
  FOR SELECT TO authenticated
  USING (institution_id IS NULL OR public.has_institution_permission(institution_id, 'notifications.manage'));

CREATE POLICY notification_templates_manage ON public.notification_templates
  FOR ALL TO authenticated
  USING (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'))
  WITH CHECK (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'));

CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (institution_id IS NOT NULL AND public.has_institution_permission(institution_id, 'notifications.manage'))
  );

CREATE POLICY notifications_mark_read ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
