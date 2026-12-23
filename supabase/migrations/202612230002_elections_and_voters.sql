-- ============================================================================
-- iVote Migration 0002: Elections, Positions, Candidates, Voters & Verification
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Elections & Positions
-- ----------------------------------------------------------------------------
CREATE TABLE public.elections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  reference_code TEXT NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
  description TEXT,
  category public.election_category NOT NULL DEFAULT 'general',
  status public.election_status NOT NULL DEFAULT 'draft',
  banner_url TEXT,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'sw')),

  -- Schedule (enforced against server UTC clock)
  registration_opens_at TIMESTAMPTZ,
  registration_closes_at TIMESTAMPTZ,
  voting_opens_at TIMESTAMPTZ NOT NULL,
  voting_closes_at TIMESTAMPTZ NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  auto_open BOOLEAN NOT NULL DEFAULT TRUE,
  auto_close BOOLEAN NOT NULL DEFAULT TRUE,
  grace_period_minutes INTEGER NOT NULL DEFAULT 0 CHECK (grace_period_minutes >= 0 AND grace_period_minutes <= 60),

  -- Rules
  voting_method public.voting_method NOT NULL DEFAULT 'single_choice',
  allow_abstention BOOLEAN NOT NULL DEFAULT TRUE,
  allow_skip_position BOOLEAN NOT NULL DEFAULT TRUE,
  allow_ballot_review BOOLEAN NOT NULL DEFAULT TRUE,
  allow_candidate_withdrawal BOOLEAN NOT NULL DEFAULT TRUE,
  show_interim_results BOOLEAN NOT NULL DEFAULT FALSE,
  tie_handling_rule public.tie_handling_rule NOT NULL DEFAULT 'runoff_election',
  result_publication_policy TEXT NOT NULL DEFAULT 'manual_approval' CHECK (result_publication_policy IN ('manual_approval', 'dual_approval')),
  eligible_voter_filter JSONB NOT NULL DEFAULT '{}'::JSONB,

  -- Lifecycle audit metadata
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  published_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  published_at TIMESTAMPTZ,
  locked_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (institution_id, reference_code),
  CHECK (voting_closes_at > voting_opens_at),
  CHECK (
    registration_opens_at IS NULL
    OR registration_closes_at IS NULL
    OR registration_closes_at > registration_opens_at
  )
);

CREATE INDEX idx_elections_institution_status ON public.elections(institution_id, status);
CREATE INDEX idx_elections_schedule ON public.elections(status, voting_opens_at, voting_closes_at);

CREATE TRIGGER trg_elections_updated_at
  BEFORE UPDATE ON public.elections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.election_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
  description TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  min_selections INTEGER NOT NULL DEFAULT 0 CHECK (min_selections >= 0),
  max_selections INTEGER NOT NULL DEFAULT 1 CHECK (max_selections >= 1),
  allow_abstention BOOLEAN NOT NULL DEFAULT TRUE,
  eligible_group_filter JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (min_selections <= max_selections)
);

CREATE INDEX idx_positions_election ON public.election_positions(election_id, display_order);

CREATE TRIGGER trg_election_positions_updated_at
  BEFORE UPDATE ON public.election_positions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Candidates & Nominations
-- ----------------------------------------------------------------------------
CREATE TABLE public.candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  position_id UUID NOT NULL REFERENCES public.election_positions(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
  registration_number TEXT,
  photo_url TEXT,
  short_bio TEXT,
  manifesto TEXT,
  ballot_order INTEGER NOT NULL DEFAULT 0,
  status public.candidate_status NOT NULL DEFAULT 'pending',
  withdrawn_at TIMESTAMPTZ,
  withdrawal_reason TEXT,
  created_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_candidates_election_position ON public.candidates(election_id, position_id, status);
CREATE INDEX idx_candidates_institution ON public.candidates(institution_id);

CREATE TRIGGER trg_candidates_updated_at
  BEFORE UPDATE ON public.candidates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.candidate_nominations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  candidate_id UUID NOT NULL REFERENCES public.candidates(id) ON DELETE CASCADE,
  submitted_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reviewed_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  decision public.candidate_status NOT NULL DEFAULT 'pending',
  decision_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_nominations_candidate ON public.candidate_nominations(candidate_id);

-- ----------------------------------------------------------------------------
-- Election Observers & Cryptographic Signing Keys
-- ----------------------------------------------------------------------------
CREATE TABLE public.election_observers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  granted_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (election_id, user_id)
);

CREATE TABLE public.election_signing_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL UNIQUE REFERENCES public.elections(id) ON DELETE RESTRICT,
  algorithm TEXT NOT NULL DEFAULT 'RSABSSA-SHA384-PSS-Randomized',
  public_key_jwk JSONB NOT NULL,
  public_key_fingerprint TEXT NOT NULL,
  -- Envelope-encrypted private signing key + ballot encryption key (service_role ONLY)
  encrypted_private_key TEXT NOT NULL,
  encrypted_ballot_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- Voter Register, Eligibility & OTP Verification (Boundary A)
-- ----------------------------------------------------------------------------
CREATE TABLE public.voter_registers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  source_filename TEXT,
  total_rows INTEGER NOT NULL DEFAULT 0,
  valid_rows INTEGER NOT NULL DEFAULT 0,
  rejected_rows INTEGER NOT NULL DEFAULT 0,
  error_summary JSONB NOT NULL DEFAULT '[]'::JSONB,
  imported_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_voter_registers_institution ON public.voter_registers(institution_id);

CREATE TABLE public.eligible_voters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  register_id UUID REFERENCES public.voter_registers(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  registration_number TEXT NOT NULL,
  full_name TEXT NOT NULL,
  email CITEXT,
  phone TEXT,
  department TEXT,
  faculty TEXT,
  class_name TEXT,
  membership_category TEXT,
  eligibility_status public.voter_eligibility_status NOT NULL DEFAULT 'eligible',
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institution_id, registration_number)
);

CREATE INDEX idx_eligible_voters_institution_status ON public.eligible_voters(institution_id, eligibility_status);
CREATE INDEX idx_eligible_voters_user ON public.eligible_voters(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_eligible_voters_groups ON public.eligible_voters(institution_id, faculty, department, class_name);

CREATE TRIGGER trg_eligible_voters_updated_at
  BEFORE UPDATE ON public.eligible_voters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.election_eligible_voters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  eligible_voter_id UUID NOT NULL REFERENCES public.eligible_voters(id) ON DELETE RESTRICT,
  is_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  ineligibility_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (election_id, eligible_voter_id)
);

CREATE INDEX idx_election_voters_election ON public.election_eligible_voters(election_id, is_eligible);

CREATE TABLE public.voter_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE CASCADE,
  eligible_voter_id UUID NOT NULL REFERENCES public.eligible_voters(id) ON DELETE RESTRICT,
  channel public.verification_channel NOT NULL,
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 5,
  expires_at TIMESTAMPTZ NOT NULL,
  resend_available_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  verification_token_hash TEXT,
  verification_token_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_voter_verifications_lookup ON public.voter_verifications(election_id, eligible_voter_id, created_at DESC);

-- Entitlement Claim Ledger (Boundary A/B handoff):
-- Records ONLY that an eligible voter claimed their blind-signed credential.
-- Contains ZERO references to the unblinded token or any ballot record.
CREATE TABLE public.voting_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  election_id UUID NOT NULL REFERENCES public.elections(id) ON DELETE RESTRICT,
  eligible_voter_id UUID NOT NULL REFERENCES public.eligible_voters(id) ON DELETE RESTRICT,
  verification_id UUID REFERENCES public.voter_verifications(id) ON DELETE SET NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (election_id, eligible_voter_id)
);

CREATE INDEX idx_voting_credentials_election ON public.voting_credentials(election_id);
