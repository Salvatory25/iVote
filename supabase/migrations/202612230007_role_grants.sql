-- ============================================================================
-- iVote Migration 0007: Explicit PostgreSQL Role Grants (Least Privilege)
-- ============================================================================

-- 1. Service role (Edge Functions & server-side admin operations)
GRANT USAGE ON SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

GRANT USAGE ON SCHEMA ballot_vault TO service_role;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA ballot_vault TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA ballot_vault TO service_role;

-- 2. Authenticated role (every table in public is protected by FORCE ROW LEVEL SECURITY)
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- 3. Anon role (strictly public catalog reads only)
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON public.subscription_plans TO anon;

-- 4. Re-assert strict column & schema revocations (defense in depth)
REVOKE SELECT (encrypted_private_key, encrypted_ballot_key)
  ON public.election_signing_keys FROM anon, authenticated;

REVOKE ALL ON SCHEMA ballot_vault FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL TABLES IN SCHEMA ballot_vault FROM PUBLIC, anon, authenticated;
