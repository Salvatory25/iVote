# iVote — Testing & Quality Assurance Guide

## 1. Testing Pyramid

| Layer | Tools | Scope |
| --- | --- | --- |
| **Unit Tests** | Vitest + Testing Library | Zod schemas, election rule validators, CSV/XLSX voter parser, blind-signature helpers, RBAC permission logic, i18n formatting |
| **Database & RLS Tests** | pgTAP / SQL verification scripts | Cross-tenant isolation, `ballot_vault` privilege revocation, append-only triggers on `audit_logs` and `encrypted_ballots`, election lock trigger |
| **Edge Function Integration** | Deno Test / Vitest against local Supabase | OTP rate limiting & expiry, blind credential issuance, double-vote rejection, replay rejection, hash-chain tallying |
| **End-to-End (E2E)** | Playwright | Institution registration -> approval -> election wizard -> voter import -> OTP -> blind ballot cast -> closure -> tally -> result publication -> PDF/Excel export |

---

## 2. Mandatory Security Test Scenarios

Every release must pass both positive and adversarial test cases:

1. **Tenant Isolation**: Authenticated user from Institution A attempts direct PostgREST `SELECT`/`UPDATE`/`DELETE` on Institution B's `elections`, `eligible_voters`, `candidates`, and `audit_logs` -> must return `0` rows / `403`.
2. **Ballot Secrecy & Privilege Boundary**: Super Admin, Institution Admin, and Voter attempt to query `ballot_vault.encrypted_ballots` or `election_signing_keys.encrypted_private_key` -> must be denied by PostgreSQL privileges.
3. **Duplicate Voting Prevention**:
   - Same voter requests a second credential via `issue-voting-credential` -> rejected (`CREDENTIAL_ALREADY_CLAIMED`).
   - Same `(token, signature)` replayed concurrently to `submit-ballot` -> exactly one succeeds, all others fail (`TOKEN_ALREADY_REDEEMED`).
4. **Tamper-Evident Logs & Ballots**: Attempting `UPDATE` or `DELETE` on `audit_logs` or `ballot_vault.encrypted_ballots` -> rejected by database trigger.
5. **Post-Open Election Lock**: Attempting to edit `election_positions`, `candidates`, or `voting_method` while `elections.status = 'open'` -> rejected by database trigger.
6. **OTP Abuse Protection**: Exceeding 5 invalid attempts locks the challenge; requesting resend before 60s returns `429`; unknown registration numbers return identical response shape and timing.
7. **Interim Result Confidentiality**: Attempting to query `election_results` or candidate counts while election is `open` and `show_interim_results = false` -> returns no candidate totals.

---

## 3. Running Tests

```bash
# TypeScript strict check
npm run typecheck

# Unit & component tests
npm run test

# Production build check
npm run build
```
