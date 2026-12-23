# iVote — Database Schema Architecture

## 1. Design Principles

1. **Strict Multi-Tenancy**: Every institutional table carries `institution_id UUID NOT NULL REFERENCES public.institutions(id)` with Row Level Security (RLS) enabled and forced.
2. **Logical & Technical Ballot Separation**: Secret ballots live in a dedicated `ballot_vault` schema. There is **no foreign key** and **no column** linking `ballot_vault.encrypted_ballots` or `ballot_vault.credential_redemptions` to `eligible_voters`, `voter_registers`, `user_profiles`, or `auth.users`.
3. **Append-Only Integrity**: Both `ballot_vault.encrypted_ballots` and `public.audit_logs` are protected by database triggers that reject `UPDATE` and `DELETE` operations, combined with SHA-256 hash chaining.
4. **Retention Protection**: Completed election records and audit logs are protected by `ON DELETE RESTRICT` foreign keys so expiring subscriptions or offboarding never silently delete historical election evidence.

---

## 2. Schema Entity Overview

### A. Platform & Multi-Tenant Core (`public`)

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `institutions` | Tenant root record (`name`, `slug`, `category`, `status`: `pending`/`active`/`suspended`/`archived`, `verified_at`) | `UNIQUE(slug)` |
| `institution_profiles` | Extended branding & official contact info (`logo_url`, `primary_color`, `address`, `country`, `timezone`, `default_language`) | `PK/FK(institution_id)` |
| `institution_settings` | Tenant-level SMS provider config (encrypted ref), email sender, security policies, election defaults, retention days | `PK/FK(institution_id)` |
| `user_profiles` | Mirrors `auth.users` (`full_name`, `email`, `phone`, `avatar_url`, `preferred_language`, `is_super_admin`, `status`) | `PK(id) -> auth.users(id)` |
| `roles` | System roles (`institution_admin`, `election_manager`, `election_officer`, `auditor`, `voter`) + custom institution roles | `UNIQUE(institution_id, code)` |
| `permissions` | Canonical granular permission catalog (`code`, `module`, `description`) | `UNIQUE(code)` |
| `role_permissions` | Many-to-many mapping of `role_id` to `permission_id` | `PK(role_id, permission_id)` |
| `institution_memberships` | Binds `user_id` to `institution_id` and `role_id`, plus optional `assigned_election_ids UUID[]` and `extra_permissions JSONB` | `UNIQUE(institution_id, user_id, role_id)` |
| `subscription_plans` | Platform plans (`free_trial`, `monthly`, `annual`, `custom`) with quotas (`max_elections`, `max_voters`, `max_admins`, `storage_mb`) | `UNIQUE(code)` |
| `subscriptions` | Institution's active/trial/past-due subscription linking to `subscription_plans` | `INDEX(institution_id, status)` |
| `invoices` | Billing & invoice records (modular payment provider reference) | `UNIQUE(invoice_number)` |
| `platform_settings` | Singleton platform configuration (maintenance mode, default trial days, supported languages) | `PK(key)` |
| `support_tickets` | Institutional support requests tracked by Super Admins | `INDEX(institution_id, status)` |

### B. Election & Candidate Management (`public`)

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `elections` | Core election configuration: `reference_code`, `title`, `description`, `category`, `status` (`draft`/`published`/`open`/`closed`/`tallied`/`results_published`/`cancelled`), schedule (`registration_opens_at`, `registration_closes_at`, `voting_opens_at`, `voting_closes_at`, `timezone`, `auto_open`, `auto_close`, `grace_period_minutes`), rules (`voting_method`, `allow_abstention`, `allow_skip_position`, `allow_ballot_review`, `show_interim_results` default `false`, `tie_handling_rule`, `result_publication_policy`), `locked_at` | `UNIQUE(institution_id, reference_code)`, `CHECK(voting_closes_at > voting_opens_at)` |
| `election_positions` | Configurable seats/offices (`title`, `description`, `display_order`, `max_selections`, `min_selections`, `allow_abstention`, `eligible_group_filter JSONB`) | `CHECK(max_selections >= 1)` |
| `candidates` | Candidate records (`full_name`, `registration_number`, `photo_url`, `bio`, `manifesto`, `status`: `pending`/`approved`/`rejected`/`withdrawn`) | `INDEX(institution_id, election_id, position_id)` |
| `candidate_nominations` | Tracks nomination submission, reviewer, decision reason, and withdrawal audit trail | `FK(candidate_id)` |
| `election_observers` | Explicitly authorizes Auditor/Observer accounts for specific elections | `UNIQUE(election_id, user_id)` |
| `election_signing_keys` | Stores election's RFC 9474 RSA public key (`public_key_jwk`), key fingerprint, and envelope-encrypted private key (`encrypted_private_key`, accessible ONLY to service role) | `UNIQUE(election_id)` |

### C. Voter Register & Verification — Boundary A (`public`)

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `voter_registers` | Named institutional registers / import batches (`name`, `source_filename`, `total_rows`, `valid_rows`, `rejected_rows`, `imported_by`) | `INDEX(institution_id)` |
| `eligible_voters` | Official voter directory (`registration_number`, `full_name`, `email`, `phone`, `department`, `faculty`, `class_name`, `membership_category`, `eligibility_status`, `user_id` nullable) | `UNIQUE(institution_id, registration_number)` |
| `election_eligible_voters` | Explicit eligibility mapping for an election (`election_id`, `eligible_voter_id`, `is_eligible`, `ineligibility_reason`) | `UNIQUE(election_id, eligible_voter_id)` |
| `voter_verifications` | OTP verification challenges (`channel`: `email`/`sms`, `otp_hash`, `expires_at`, `attempts`, `max_attempts`, `verified_at`, `resend_available_at`) | Never stores plaintext OTP |
| `voting_credentials` | **Entitlement Claim Ledger** (`election_id`, `eligible_voter_id`, `claimed_at`, `verification_id`). Records ONLY that a voter claimed a blind-signed credential. **Zero link to token or ballot.** | `UNIQUE(election_id, eligible_voter_id)` |

### D. Anonymous Ballot Vault — Boundary C (`ballot_vault`)

> **Zero direct access** for `anon` and `authenticated` roles. Only accessible via Edge Functions using service role / dedicated `SECURITY DEFINER` procedures.

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `ballot_vault.credential_redemptions` | Consumed single-use tokens (`election_id`, `token_hash` SHA-256, `redeemed_at`). Prevents double voting and replay attacks without knowing voter identity. | `PK(election_id, token_hash)` |
| `ballot_vault.encrypted_ballots` | Encrypted ballot payloads (`id`, `election_id`, `institution_id`, `sequence_no`, `ciphertext`, `iv`, `auth_tag`, `receipt_code`, `previous_hash`, `entry_hash`, `submitted_at`). **No `voter_id`, no `user_id`, no `token_hash`.** | `UNIQUE(election_id, sequence_no)`, `UNIQUE(receipt_code)`, Append-only trigger |

### E. Results, Auditing & Notifications (`public`)

| Table | Purpose | Key Constraints |
| --- | --- | --- |
| `ballot_tally_records` | Raw verified tally run metadata (`election_id`, `total_ballots_verified`, `hash_chain_valid`, `tallied_by`, `tallied_at`, `tally_digest`) | `INDEX(election_id)` |
| `election_results` | Position & candidate totals (`election_id`, `position_id`, `candidate_id`, `vote_count`, `percentage`, `is_winner`, `is_tie`, `abstention_count`, `published_at`, `approved_by`) | `UNIQUE(election_id, position_id, candidate_id)` |
| `audit_logs` | Tamper-evident append-only audit trail (`event_ref`, `institution_id`, `actor_user_id`, `event_type`, `resource_type`, `resource_id`, `outcome`, `metadata JSONB`, `previous_hash`, `entry_hash`, `created_at`) | Append-only trigger; never stores ballot choices |
| `notification_templates` | Reusable bilingual (`en`, `sw`) templates for Email, SMS, and in-app notifications | `UNIQUE(institution_id, code, channel, language)` |
| `notifications` | Notification queue & in-app inbox (`user_id`, `recipient`, `channel`, `subject`, `body`, `status`, `sent_at`, `read_at`) | `INDEX(user_id, read_at)` |

---

## 3. Row Level Security (RLS) Strategy

1. Every table in `public` has `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`.
2. Core SQL helper functions (marked `STABLE SECURITY DEFINER`, `SET search_path = public`):
   - `is_super_admin()`: checks `user_profiles.is_super_admin = true` for `auth.uid()`.
   - `user_institution_ids()`: returns `institution_id`s where `auth.uid()` holds an active `institution_memberships` row.
   - `has_institution_permission(p_institution_id UUID, p_permission TEXT)`: checks if `auth.uid()` has an active membership in `p_institution_id` whose role grants `p_permission` (or explicit membership override).
3. **Super Admin Ballot Exclusion**: Even Super Administrators have zero PostgREST access to `ballot_vault.*` and `election_signing_keys.encrypted_private_key`.
4. **Election Immutability**: A database trigger `prevent_locked_election_mutation()` blocks edits to `elections`, `election_positions`, and `candidates` once `elections.status IN ('open', 'closed', 'tallied', 'results_published')`.
