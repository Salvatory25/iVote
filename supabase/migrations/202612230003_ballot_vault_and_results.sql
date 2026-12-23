-- ============================================================================
-- iVote Migration 0003: Isolated Ballot Vault, Results, Audit & Notifications
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Dedicated Isolated Schema for Secret Ballots (Boundary C)
-- Zero direct access from anon or authenticated roles.
-- Zero foreign keys to eligible_voters, user_profiles, or auth.users.
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS ballot_vault;

REVOKE ALL ON SCHEMA ballot_vault FROM PUBLIC;
REVOKE ALL ON SCHEMA ballot_vault FROM anon;
REVOKE ALL ON SCHEMA ballot_vault FROM authenticated;

CREATE TABLE ballot_vault.credential_redemptions (
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  token_hash TEXT NOT NULL,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (election_id, token_hash)
);

CREATE TABLE ballot_vault.encrypted_ballots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  sequence_no BIGINT NOT NULL,
  ciphertext TEXT NOT NULL,
  iv TEXT NOT NULL,
  auth_tag TEXT NOT NULL,
  receipt_code TEXT NOT NULL UNIQUE,
  previous_hash TEXT NOT NULL,
  entry_hash TEXT NOT NULL UNIQUE,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (election_id, sequence_no)
);

CREATE INDEX idx_encrypted_ballots_election_seq
  ON ballot_vault.encrypted_ballots(election_id, sequence_no);

-- Prevent any UPDATE or DELETE on secret ballots (append-only vault)
CREATE OR REPLACE FUNCTION ballot_vault.prevent_ballot_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Ballot records in ballot_vault.encrypted_ballots are strictly append-only and cannot be modified or deleted.';
END;
$$;

CREATE TRIGGER trg_encrypted_ballots_immutable
  BEFORE UPDATE OR DELETE ON ballot_vault.encrypted_ballots
  FOR EACH ROW EXECUTE FUNCTION ballot_vault.prevent_ballot_mutation();

CREATE TRIGGER trg_credential_redemptions_immutable
  BEFORE UPDATE OR DELETE ON ballot_vault.credential_redemptions
  FOR EACH ROW EXECUTE FUNCTION ballot_vault.prevent_ballot_mutation();

REVOKE ALL ON ALL TABLES IN SCHEMA ballot_vault FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Vote Tallying & Official Results (Boundary D)
-- ----------------------------------------------------------------------------
CREATE TABLE public.ballot_tally_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  total_eligible_voters INTEGER NOT NULL DEFAULT 0,
  total_ballots_accepted INTEGER NOT NULL DEFAULT 0,
  valid_ballots INTEGER NOT NULL DEFAULT 0,
  invalid_ballots INTEGER NOT NULL DEFAULT 0,
  hash_chain_valid BOOLEAN NOT NULL,
  tally_digest TEXT NOT NULL,
  tallied_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  tallied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  approved_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ
);

CREATE INDEX idx_tally_records_election ON public.ballot_tally_records(election_id, tallied_at DESC);

CREATE TABLE public.election_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  tally_record_id UUID NOT NULL REFERENCES public.ballot_tally_records(id) ON DELETE RESTRICT,
  position_id UUID NOT NULL REFERENCES public.election_positions(id) ON DELETE RESTRICT,
  candidate_id UUID REFERENCES public.candidates(id) ON DELETE RESTRICT,
  is_abstention_row BOOLEAN NOT NULL DEFAULT FALSE,
  vote_count INTEGER NOT NULL DEFAULT 0 CHECK (vote_count >= 0),
  percentage NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (percentage >= 0 AND percentage <= 100),
  is_winner BOOLEAN NOT NULL DEFAULT FALSE,
  is_tie BOOLEAN NOT NULL DEFAULT FALSE,
  tie_resolution_notes TEXT,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_election_results_election ON public.election_results(election_id, position_id);

-- ----------------------------------------------------------------------------
-- Tamper-Evident Append-Only Audit Logs
-- ----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_ref TEXT NOT NULL UNIQUE DEFAULT ('AUD-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 12))),
  institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  actor_user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL DEFAULT 'success' CHECK (outcome IN ('success', 'failure', 'denied')),
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  previous_hash TEXT NOT NULL DEFAULT 'GENESIS',
  entry_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_audit_logs_institution_created ON public.audit_logs(institution_id, created_at DESC);
CREATE INDEX idx_audit_logs_event_type ON public.audit_logs(event_type, created_at DESC);

CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Audit logs are strictly append-only and cannot be modified or deleted.';
END;
$$;

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- ----------------------------------------------------------------------------
-- Notifications & Bilingual Templates (en / sw)
-- ----------------------------------------------------------------------------
CREATE TABLE public.notification_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  channel public.notification_channel NOT NULL,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'sw')),
  subject TEXT,
  body TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_notif_templates_system
  ON public.notification_templates(code, channel, language) WHERE institution_id IS NULL;

CREATE UNIQUE INDEX uq_notif_templates_institution
  ON public.notification_templates(institution_id, code, channel, language) WHERE institution_id IS NOT NULL;

CREATE TRIGGER trg_notification_templates_updated_at
  BEFORE UPDATE ON public.notification_templates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  channel public.notification_channel NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT,
  body TEXT NOT NULL,
  status public.notification_status NOT NULL DEFAULT 'queued',
  provider_message_id TEXT,
  error_message TEXT,
  sent_at TIMESTAMPTZ,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notifications_user_unread ON public.notifications(user_id, created_at DESC) WHERE read_at IS NULL;
CREATE INDEX idx_notifications_institution ON public.notifications(institution_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- Election Configuration Lock Trigger (Prohibits Post-Open Tampering)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_locked_election_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_status public.election_status;
BEGIN
  IF TG_TABLE_NAME = 'elections' THEN
    IF OLD.status IN ('open', 'closed', 'tallied', 'results_published') THEN
      IF NEW.title IS DISTINCT FROM OLD.title
         OR NEW.voting_method IS DISTINCT FROM OLD.voting_method
         OR NEW.allow_abstention IS DISTINCT FROM OLD.allow_abstention
         OR NEW.allow_skip_position IS DISTINCT FROM OLD.allow_skip_position
         OR NEW.tie_handling_rule IS DISTINCT FROM OLD.tie_handling_rule
         OR NEW.voting_opens_at IS DISTINCT FROM OLD.voting_opens_at THEN
        RAISE EXCEPTION 'Core election rules cannot be modified once voting has started.';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  SELECT status INTO v_status FROM public.elections WHERE id = COALESCE(NEW.election_id, OLD.election_id);
  IF v_status IN ('open', 'closed', 'tallied', 'results_published') THEN
    RAISE EXCEPTION 'Positions and candidates cannot be modified after voting has started.';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_elections_lock_rules
  BEFORE UPDATE ON public.elections
  FOR EACH ROW EXECUTE FUNCTION public.prevent_locked_election_mutation();

CREATE TRIGGER trg_positions_lock_rules
  BEFORE INSERT OR UPDATE OR DELETE ON public.election_positions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_locked_election_mutation();

CREATE TRIGGER trg_candidates_lock_rules
  BEFORE INSERT OR UPDATE OR DELETE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.prevent_locked_election_mutation();
