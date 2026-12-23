# iVote — Security Architecture & Threat Model

## 1. Security Philosophy

**Core Principle:** *Verify the voter, protect the vote.*

Security in iVote is enforced at the database and Edge Function layers — never by hiding UI elements. All sensitive workflows follow defense-in-depth, least privilege, and tamper-evident logging.

> **Certification & Audit Disclaimer:** iVote is designed using established cryptographic standards (RFC 9474, AES-256-GCM, SHA-256) and strict tenant isolation. However, this software has **not** undergone an independent third-party security audit or formal election certification. Organizations must commission an independent cryptographic and penetration review before using iVote for legally binding or high-stakes elections.

---

## 2. Cryptographic Ballot Secrecy Protocol (RFC 9474 RSABSSA)

iVote avoids the classic anti-pattern of storing `(voter_id, candidate_id, election_id)` in one table. Instead, it implements a four-boundary unlinkable credential workflow:

### Step-by-Step Protocol

1. **Key Provisioning (Election Publication)**
   - When an election is published, the backend generates an election-specific RSA-2048/3072 PSS keypair for blind signing and an AES-256-GCM ballot encryption key.
   - The public signing key is stored in `public.election_signing_keys.public_key_jwk`.
   - Private keys are envelope-encrypted using a server-side master key (`IVOTE_MASTER_KEY` stored only in Supabase Vault / Edge Function secrets) and are never exposed to PostgREST or the browser.

2. **Voter Verification (Boundary A)**
   - The voter enters their institutional registration number.
   - To prevent account enumeration, responses use generic messaging ("If your registration number matches an eligible record, a verification code has been sent").
   - A 6-digit CSPRNG OTP is generated server-side, hashed with SHA-256 + per-challenge salt, stored in `voter_verifications` with a 5-minute TTL, max 5 attempts, and 60-second resend cooldown.

3. **Blind Credential Issuance (Boundary B — `issue-voting-credential`)**
   - After OTP verification, the voter's browser generates a 32-byte random secret token `t` in **volatile memory only** (never persisted to `localStorage`, `sessionStorage`, or cookies).
   - The browser forms `m = election_id || ":" || hex(t)` and blinds `m` with a random blinding factor `r` using the election's public key -> `blinded_msg`.
   - The browser sends `blinded_msg` + authenticated voter session + verification token to `issue-voting-credential`.
   - Inside a database transaction:
     - Validates election is `open` (server UTC time).
     - Validates `eligible_voters` and `election_eligible_voters`.
     - Atomically inserts `(election_id, eligible_voter_id)` into `voting_credentials` (`UNIQUE` constraint guarantees a voter can claim at most **one** credential per election).
     - Signs `blinded_msg` with the election's private key -> `blind_sig`.
   - The browser unblinds `blind_sig` using `r` to obtain a valid signature `sig` on `m`.
   - **Unlinkability property:** The server signed `blinded_msg` without ever seeing `t` or `sig`.

4. **Anonymous Ballot Submission (Boundary C — `submit-ballot`)**
   - The voter selects candidates and confirms submission.
   - The browser submits `{ election_id, token: t, signature: sig, selections }` to `submit-ballot` **without** attaching user identity headers.
   - `submit-ballot` validates:
     - Election is `open` (server UTC time).
     - `sig` is a valid RSA-PSS signature on `election_id || ":" || hex(t)` under `election_signing_keys.public_key_jwk`.
     - `selections` conform strictly to every position's `min_selections`, `max_selections`, `allow_abstention`, `allow_skip_position`, and approved candidate list.
   - Inside a single atomic database transaction in `ballot_vault`:
     - Inserts `(election_id, SHA-256(t))` into `ballot_vault.credential_redemptions` (`PK` rejects any replay or double-spend).
     - Encrypts canonical selections with AES-256-GCM, computes hash chain `entry_hash = SHA-256(previous_hash || election_id || sequence_no || ciphertext || receipt_code)`, and inserts into `ballot_vault.encrypted_ballots` (without storing `token_hash`).
   - Returns a receipt `{ election_reference, receipt_code, submitted_at, status: "recorded" }`. **Selected candidates are never included in the receipt.**

5. **Tallying & Verification (Boundary D — `tally-election`)**
   - Allowed only after election status transitions to `closed`.
   - Verifies sequential integrity of the hash chain in `ballot_vault.encrypted_ballots`.
   - Decrypts ballots strictly inside the server-side tallying function, aggregates counts per position, applies configured tie rules, and writes immutable `ballot_tally_records` and `election_results`.

---

## 3. Threat Model & Mitigations

| Threat | Attack Vector | Mitigation |
| --- | --- | --- |
| **Duplicate Voting** | Voter attempts to vote twice via multiple tabs, replayed requests, or multiple accounts | `UNIQUE(institution_id, registration_number)` on `eligible_voters`; `UNIQUE(election_id, eligible_voter_id)` on `voting_credentials`; `PK(election_id, token_hash)` on `ballot_vault.credential_redemptions`. |
| **Ballot Secrecy Breach** | DB admin or institution admin inspects tables to see how a voter voted | Separate `ballot_vault` schema with zero voter foreign keys; RFC 9474 blind signatures prevent server correlation between credential issuance and ballot submission; encrypted ballots at rest; no candidate choices in audit logs or receipts. |
| **Network Timing / IP Correlation** | Compromised server correlates IP/timestamp of `issue-voting-credential` with `submit-ballot` | *Known residual risk* documented transparently: `submit-ballot` strips IP/user-agent from application logs and supports optional random submission jitter; full network anonymity requires mixnets/Tor outside standard SaaS HTTP. |
| **Cross-Tenant Data Leak** | Institution A queries Institution B's voters, elections, or audit logs | `FORCE ROW LEVEL SECURITY` on every table in `public`; `institution_id` validated on every Edge Function; tenant-scoped Supabase Storage bucket policies. |
| **Privilege Escalation** | Voter or Election Officer tries to publish results or modify roles | Granular permission checks (`has_institution_permission`) enforced in RLS and Edge Functions; `is_super_admin` column protected against self-update via RLS `WITH CHECK`. |
| **Post-Launch Election Tampering** | Admin adds a fake candidate or alters rules after voting starts | Database trigger blocks mutations to `elections`, `election_positions`, and `candidates` once `status` leaves `draft`/`published` (after voting opens). |
| **Audit Log Tampering** | Rogue admin deletes incriminating audit entries | `audit_logs` has `BEFORE UPDATE OR DELETE` trigger raising an exception + SHA-256 hash chaining (`previous_hash`, `entry_hash`). |
| **OTP Brute Force / Enumeration** | Attacker probes registration numbers or guesses 6-digit OTPs | Generic responses; salted SHA-256 OTP hashing; 5-minute TTL; max 5 attempts; 60s resend cooldown; per-IP and per-identifier rate limiting. |
| **XSS / Injection / Secret Leak** | Malicious candidate manifesto or CSV import injects script/SQL | React auto-escaping (no `dangerouslySetInnerHTML`), strict CSP headers, parameterized PostgreSQL queries, Zod input validation, CSV formula-injection neutralization on export, no service-role keys in frontend bundle. |

---

## 4. Security-Critical Operations Checklist

Every operation below MUST run server-side with explicit authorization and audit logging:

1. Institution registration & Super Admin approval/suspension.
2. Role assignment and permission modification.
3. Election publication, opening, and closure.
4. Bulk voter import and eligibility status changes.
5. Voter OTP generation and verification.
6. Blind-signed voting credential issuance.
7. Anonymous ballot validation and atomic vault storage.
8. Vote tallying and result publication authorization.
9. SMS/Email provider credential configuration.
