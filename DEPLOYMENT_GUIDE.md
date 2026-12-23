# iVote — Deployment, Backup & Disaster Recovery Guide

## 1. Environment Variables

### Frontend (`.env.local` / Hosting Provider)
Only public, client-safe variables may use the `VITE_` prefix:
```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<publishable-anon-key>
VITE_APP_ENV=development
VITE_DEFAULT_LANGUAGE=en
```

### Backend (Supabase Edge Function Secrets — NEVER in frontend)
```bash
supabase secrets set \
  IVOTE_MASTER_KEY=<32-byte-base64-aes256-key> \
  IVOTE_OTP_PEPPER=<32-byte-random-hex> \
  IVOTE_EMAIL_API_KEY=<provider-api-key> \
  IVOTE_EMAIL_FROM="iVote <noreply@yourdomain.com>"
```
SMS provider credentials (e.g., Beem Africa, NextSMS, Africa's Talking, Twilio) are configured **per institution** in `institution_settings` (encrypted using `IVOTE_MASTER_KEY`) and never hardcoded.

---

## 2. Database Deployment

1. Create a dedicated Supabase project for iVote (do not reuse unrelated projects).
2. Link the CLI:
   ```bash
   supabase link --project-ref <project-ref>
   ```
3. Push migrations in order:
   ```bash
   supabase db push
   ```
4. Deploy Edge Functions:
   ```bash
   supabase functions deploy register-institution
   supabase functions deploy voter-otp
   supabase functions deploy issue-voting-credential
   supabase functions deploy submit-ballot --no-verify-jwt
   supabase functions deploy tally-election
   supabase functions deploy send-notification
   ```
   > Notice `--no-verify-jwt` is used **only** on `submit-ballot` because ballot submission is intentionally identity-stripped and authorized cryptographically via the RFC 9474 blind signature.

---

## 3. Backup & Data Recovery Strategy

### Automated Backups
- **PostgreSQL PITR (Point-in-Time Recovery)**: Enable Supabase PITR (continuous WAL archiving) in production so the database can be restored to any second prior to an incident.
- **Daily Encrypted Logical Backups**: Scheduled daily `pg_dump --format=custom` of both `public` and `ballot_vault` schemas encrypted with GPG/KMS and replicated to geo-redundant object storage (separate cloud region/account).
- **Supabase Storage Backups**: Daily sync of institutional logos, candidate photos, and generated official PDF reports to versioned object storage.

### Retention & Offboarding Policy
- Completed election records (`elections`, `ballot_tally_records`, `election_results`, `audit_logs`, `ballot_vault.encrypted_ballots`) are **never deleted** when a subscription expires.
- Minimum recommended retention: **7 years** (configurable per institution in `institution_settings.data_retention_days`, floor 365 days).
- Institutional offboarding exports a signed archive bundle (ZIP containing CSV/JSON/PDF results and audit trail, excluding raw decrypted ballots) before transitioning the institution to `archived`.

### Backup Verification & Restoration Runbook
1. Monthly automated restore drill into an isolated staging PostgreSQL instance.
2. Verify row counts, `audit_logs` hash chain integrity, and `ballot_vault.encrypted_ballots` hash chain integrity.
3. Document Recovery Point Objective (RPO < 5 minutes with PITR) and Recovery Time Objective (RTO < 30 minutes).
