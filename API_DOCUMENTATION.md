# iVote — API & Edge Functions Documentation

All standard CRUD operations scoped to a tenant use Supabase PostgREST protected by strict PostgreSQL Row Level Security (RLS). All security-critical workflows execute through Supabase Edge Functions (`supabase/functions/`) or `SECURITY DEFINER` PostgreSQL RPCs.

---

## 1. Conventions

- **Base URL**: `https://<project-ref>.supabase.co/functions/v1`
- **Content-Type**: `application/json`
- **Authentication**:
  - Authenticated endpoints require `Authorization: Bearer <supabase_access_token>`.
  - `POST /submit-ballot` is **intentionally unauthenticated** (identity-stripped) and authorizes via the RFC 9474 blind-signed voting credential `(token, signature)`.
- **Error Envelope**:
  ```json
  {
    "error": {
      "code": "ELECTION_NOT_OPEN",
      "message": "Voting is not currently open for this election.",
      "request_id": "req_01J..."
    }
  }
  ```

---

## 2. Edge Function Endpoints

### A. `POST /register-institution`
Creates a new institution in `pending` status, initializes `institution_profiles` and `institution_settings`, assigns a Free Trial subscription, and links the verified user as `institution_admin`.
- **Auth**: Verified Supabase Auth user JWT.
- **Request**: `{ institution_name, category, official_email, phone, country, timezone, admin_full_name }`
- **Response (`201`)**: `{ institution_id, slug, status: "pending" }`
- **Audit Event**: `institution.registered`

### B. `POST /voter-otp`
Handles both OTP request (`action: "request"`) and OTP verification (`action: "verify"`).
- **Auth**: Public or authenticated voter session.
- **Request (`action: "request"`)**: `{ election_id, registration_number, channel: "email" | "sms" }`
- **Response (`200`)**: `{ challenge_id, masked_destination, resend_after_seconds: 60 }` (generic message on unknown registration numbers to prevent enumeration).
- **Request (`action: "verify"`)**: `{ challenge_id, otp_code }`
- **Response (`200`)**: `{ verification_token, expires_at, election_public_key_jwk }`

### C. `POST /issue-voting-credential` (Boundary B)
Atomically records the voter's entitlement claim and blind-signs their voting token.
- **Auth**: Valid `verification_token` from `/voter-otp` (and optional authenticated voter JWT).
- **Request**: `{ election_id, verification_token, blinded_message_b64 }`
- **Validations**: Election open (server UTC), voter eligible, no prior row in `voting_credentials`.
- **Response (`200`)**: `{ blind_signature_b64, claimed_at }`
- **Audit Event**: `voting.credential_issued` (records only aggregate/actor event, never token data).

### D. `POST /submit-ballot` (Boundary C — Identity-Stripped)
Verifies the unblinded voting credential, validates selections against election rules, atomically records token redemption, and appends encrypted ballot to `ballot_vault.encrypted_ballots`.
- **Auth**: None (JWT stripped/ignored). Authorized strictly by `(token_b64, signature_b64)`.
- **Request**:
  ```json
  {
    "election_id": "uuid",
    "token_b64": "base64-32-bytes",
    "signature_b64": "base64-rsa-pss-sig",
    "selections": [
      { "position_id": "uuid", "candidate_ids": ["uuid"], "abstained": false }
    ]
  }
  ```
- **Response (`201`)**:
  ```json
  {
    "status": "recorded",
    "election_reference": "EL-2026-001",
    "receipt_code": "IVT-8K4P-92MX-Q7L1",
    "submitted_at": "2026-12-23T15:30:00Z",
    "integrity_digest_prefix": "a9f4c21e..."
  }
  ```
  > Never returns candidate selections.

### E. `POST /tally-election` (Boundary D)
Freezes a closed election, verifies the `ballot_vault.encrypted_ballots` hash chain, decrypts and tallies votes, flags ties per `tie_handling_rule`, and writes `ballot_tally_records` + `election_results`.
- **Auth**: Institution Admin or authorized Election Manager with `results.tally` permission.
- **Request**: `{ election_id, action: "tally" | "publish" }`
- **Response (`200`)**: `{ tally_id, total_ballots_verified, hash_chain_valid, status }`

### F. `POST /send-notification`
Dispatches bilingual (`en`/`sw`) Email, SMS (via institution's configured provider), or in-app notifications using `notification_templates`.
- **Auth**: Authorized institutional role with `notifications.send` permission or internal service call.

---

## 3. PostgreSQL RPC Functions (`public`)

| RPC | Caller | Purpose |
| --- | --- | --- |
| `get_my_permissions(p_institution_id UUID)` | `authenticated` | Returns effective permission codes for the current user in an institution. |
| `get_election_turnout(p_election_id UUID)` | Authorized staff / Auditor | Returns aggregate counts (`eligible_count`, `verified_count`, `ballots_submitted_count`, `turnout_percentage`) without exposing any voter choices or candidate tallies. |
| `search_institution_records(p_institution_id UUID, p_query TEXT)` | Authorized staff | Tenant- and RLS-respecting global search across elections, candidates, voters, users, and audit events. |
