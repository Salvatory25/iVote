-- ============================================================================
-- iVote Migration 0013: Service-Role-Only Ballot Vault RPCs
-- Keeps `ballot_vault` schema completely hidden from PostgREST while enabling
-- atomic, race-free ballot submission, tallying, and receipt verification
-- strictly via Edge Functions running with `service_role`.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. Atomically redeem single-use credential & append hash-chained encrypted ballot
CREATE OR REPLACE FUNCTION public.vault_submit_ballot(
  p_institution_id UUID,
  p_election_id UUID,
  p_token_hash TEXT,
  p_ciphertext TEXT,
  p_iv TEXT,
  p_auth_tag TEXT,
  p_receipt_code TEXT
)
RETURNS TABLE (
  receipt_code TEXT,
  submitted_at TIMESTAMPTZ,
  entry_hash TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, ballot_vault, extensions
AS $$
DECLARE
  v_prev_hash TEXT;
  v_next_seq BIGINT;
  v_entry_hash TEXT;
  v_submitted_at TIMESTAMPTZ;
BEGIN
  -- Serialize hash-chain appends per election so concurrent voters never collide on sequence_no
  PERFORM pg_advisory_xact_lock(hashtext(p_election_id::TEXT));

  -- Atomically redeem single-use token hash (raises unique_violation 23505 on replay)
  INSERT INTO ballot_vault.credential_redemptions (election_id, token_hash)
  VALUES (p_election_id, p_token_hash);

  SELECT b.sequence_no, b.entry_hash
  INTO v_next_seq, v_prev_hash
  FROM ballot_vault.encrypted_ballots b
  WHERE b.election_id = p_election_id
  ORDER BY b.sequence_no DESC
  LIMIT 1;

  v_next_seq := COALESCE(v_next_seq, 0) + 1;
  v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  v_entry_hash := encode(
    extensions.digest(
      (v_prev_hash || '|' || p_election_id::TEXT || '|' || v_next_seq::TEXT || '|' || p_ciphertext || '|' || p_receipt_code)::BYTEA,
      'sha256'
    ),
    'hex'
  );

  INSERT INTO ballot_vault.encrypted_ballots (
    institution_id,
    election_id,
    sequence_no,
    ciphertext,
    iv,
    auth_tag,
    receipt_code,
    previous_hash,
    entry_hash
  )
  VALUES (
    p_institution_id,
    p_election_id,
    v_next_seq,
    p_ciphertext,
    p_iv,
    p_auth_tag,
    p_receipt_code,
    v_prev_hash,
    v_entry_hash
  )
  RETURNING ballot_vault.encrypted_ballots.submitted_at
  INTO v_submitted_at;

  RETURN QUERY SELECT p_receipt_code, v_submitted_at, v_entry_hash;
END;
$$;

-- 2. Fetch encrypted ballots for authorized tallying
CREATE OR REPLACE FUNCTION public.vault_fetch_ballots(
  p_election_id UUID
)
RETURNS TABLE (
  sequence_no BIGINT,
  ciphertext TEXT,
  iv TEXT,
  auth_tag TEXT,
  receipt_code TEXT,
  previous_hash TEXT,
  entry_hash TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, ballot_vault
AS $$
  SELECT
    b.sequence_no,
    b.ciphertext,
    b.iv,
    b.auth_tag,
    b.receipt_code,
    b.previous_hash,
    b.entry_hash
  FROM ballot_vault.encrypted_ballots b
  WHERE b.election_id = p_election_id
  ORDER BY b.sequence_no ASC;
$$;

-- 3. Verify a ballot receipt code without exposing any ballot contents
CREATE OR REPLACE FUNCTION public.vault_verify_receipt(
  p_receipt_code TEXT
)
RETURNS TABLE (
  election_id UUID,
  receipt_code TEXT,
  submitted_at TIMESTAMPTZ,
  entry_hash TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, ballot_vault
AS $$
  SELECT
    b.election_id,
    b.receipt_code,
    b.submitted_at,
    b.entry_hash
  FROM ballot_vault.encrypted_ballots b
  WHERE b.receipt_code = p_receipt_code
  LIMIT 1;
$$;

-- Lock down execution strictly to service_role (Edge Functions only)
REVOKE ALL ON FUNCTION public.vault_submit_ballot(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vault_submit_ballot(UUID, UUID, TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.vault_fetch_ballots(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vault_fetch_ballots(UUID) TO service_role;

REVOKE ALL ON FUNCTION public.vault_verify_receipt(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.vault_verify_receipt(TEXT) TO service_role;
