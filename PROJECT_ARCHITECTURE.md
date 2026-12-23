# iVote — Project Architecture

## 1. Architectural Overview

iVote is a multi-tenant SaaS application built on a **React + TypeScript SPA** frontend and a **Supabase (PostgreSQL + Auth + Edge Functions + Storage + Realtime)** backend.

All security-critical operations — tenant creation, institution approval, voter OTP issuance/verification, blind-signed voting credential issuance, anonymous ballot submission, vote tallying, and result publication — are executed strictly on the backend (PostgreSQL `SECURITY DEFINER` functions and Supabase Edge Functions). The frontend never holds privileged credentials and never enforces security boundaries alone.

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         iVote Frontend (React + Vite)                     │
│  ┌───────────┐  ┌──────────────┐  ┌─────────────┐  ┌────────┐  ┌───────┐ │
│  │  Public   │  │ Super Admin  │  │ Institution │  │ Voter  │  │Auditor│ │
│  │  Portal   │  │  Dashboard   │  │   Console   │  │ Portal │  │ View  │ │
│  └─────┬─────┘  └──────┬───────┘  └──────┬──────┘  └───┬────┘  └───┬───┘ │
│        └───────────────┴─────────────────┴─────────────┴───────────┘     │
│                      TanStack Query + Zod + i18n                         │
└──────────────────────────────────┬────────────────────────────────────────┘
                                   │ HTTPS (TLS 1.3)
          ┌────────────────────────┴────────────────────────┐
          ▼                                                 ▼
┌──────────────────────────────┐        ┌───────────────────────────────────┐
│   Supabase PostgREST / Auth  │        │     Supabase Edge Functions       │
│  • JWT Session Auth          │        │  • register-institution           │
│  • Strict Row Level Security │        │  • voter-otp-request / verify     │
│  • Realtime Turnout Channels │        │  • issue-voting-credential (Blind)│
│  • Storage (Logos, Photos)   │        │  • submit-ballot (Unauthenticated)│
└──────────────┬───────────────┘        │  • tally-election & publish       │
               │                        │  • send-notification (Email/SMS)  │
               └───────────┬────────────┴───────────────────────────────────┘
                           ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                      PostgreSQL 17 (Two Isolated Schemas)                 │
│                                                                           │
│   ┌─────────────────────────────────┐  ┌──────────────────────────────┐   │
│   │       public schema             │  │     ballot_vault schema      │   │
│   │  • Institutions & Subscriptions │  │  • credential_redemptions    │   │
│   │  • Users, Roles & Permissions   │  │  • encrypted_ballots         │   │
│   │  • Elections, Positions, Cands  │  │    (NO voter_id / user_id)   │   │
│   │  • Voter Registers & Claims     │  │    (Append-only hash chain)  │   │
│   │  • Audit Logs & Notifications   │  │    (Zero direct client RLS)  │   │
│   └─────────────────────────────────┘  └──────────────────────────────┘   │
└───────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Four Security Boundaries of the Voting Engine

To uphold *"Verify the voter, protect the vote"*, the voting lifecycle is partitioned into four non-overlapping boundaries:

1. **Boundary A — Identity & Eligibility**: Manages institutional voter registers, eligibility rules, OTP verification, and `voter_entitlement_claims` (records *that* a voter claimed a credential for an election, never *what* they voted).
2. **Boundary B — Voting Authorization**: Issues a single-use, blind-signed voting credential (RFC 9474 RSABSSA) after verifying eligibility and atomically recording the entitlement claim.
3. **Boundary C — Ballot Storage (`ballot_vault`)**: Accepts an unblinded `(token, signature, selections)` payload on an identity-stripped endpoint, verifies the RSA signature against the election's public key, atomically records `SHA-256(token)` in `credential_redemptions`, and appends the encrypted ballot into `encrypted_ballots` with a tamper-evident hash chain.
4. **Boundary D — Tallying & Publication**: Freezes ballot acceptance once the election closes, verifies the ballot hash chain, decrypts and tallies votes per position, applies predefined tie-handling rules, and publishes immutable results upon authorized institutional approval.

---

## 3. Frontend Directory Structure

```text
src/
├── app/
│   ├── App.tsx                  # Root providers (QueryClient, Auth, Tenant, i18n, Toaster)
│   ├── router.tsx               # Complete route table with role & permission guards
│   └── layouts/
│       ├── PublicLayout.tsx     # Marketing header + footer
│       ├── DashboardLayout.tsx  # Responsive sidebar + topbar for Super Admin, Institution, Auditor
│       └── VoterLayout.tsx      # Distraction-free, accessible voter portal layout
├── components/
│   ├── ui/                      # Design system primitives (Button, Card, Input, Badge, Dialog, Table, Skeleton, Tabs, Select, Alert)
│   ├── feedback/                # EmptyState, ErrorState, LoadingScreen, ConfirmDialog
│   └── navigation/              # Sidebar, MobileNav, PageHeader, TenantSwitcher, LanguageSwitcher
├── features/
│   ├── public/                  # Marketing pages (Home, About, Features, How It Works, Security, Pricing, Contact)
│   ├── auth/                    # Login, Institution Registration, Forgot Password, Verify Email
│   ├── super-admin/             # Platform dashboard, Institutions, Subscriptions, Users, Analytics, Audit, Settings
│   ├── institution/             # Dashboard, Profile, Elections, Wizard, Positions, Candidates, Voters, Users, Reports, Audit, Notifications, Settings
│   ├── voter/                   # Voter dashboard, Elections, Verification (OTP), Ballot, Confirmation, Profile, Notifications
│   └── auditor/                 # Read-only Auditor dashboard, Elections, Audit logs, Reports
├── lib/
│   ├── supabase.ts              # Typed Supabase client (anon key only, env-validated)
│   ├── queryClient.ts           # TanStack Query client with retry & error defaults
│   ├── i18n/                    # English & Swahili translation dictionaries and hook
│   ├── crypto/                  # Client-side RFC 9474 blind-signature helpers (in-memory only)
│   └── utils.ts                 # Class merging (`cn`), formatters, date/timezone helpers
├── hooks/
│   ├── useAuth.tsx              # Session, user profile, memberships, active role & permissions
│   ├── useTenant.tsx            # Active institution context & switcher
│   └── usePermission.ts         # Granular permission guard hook
├── types/
│   ├── database.ts              # Generated/strict TypeScript database types
│   └── domain.ts                # Domain enums, election rules, RBAC permission codes
└── styles/
    └── index.css                # Tailwind CSS + iVote design tokens
```

---

## 4. Backend Directory Structure (`supabase/`)

```text
supabase/
├── config.toml                  # Local Supabase CLI configuration
├── migrations/
│   ├── 202612230001_foundation_schema.sql      # Institutions, RBAC, users, subscriptions, settings
│   ├── 202612230002_elections_and_voters.sql   # Elections, positions, candidates, voter registers, verifications
│   ├── 202612230003_ballot_vault_and_results.sql # Isolated ballot_vault schema, tally records, results, audit, notifications
│   ├── 202612230004_rls_and_functions.sql      # Helper functions, triggers, append-only guards, RLS policies
│   └── 202612230005_seed_defaults.sql          # System roles, granular permissions, default plans, notification templates
├── seed/
│   └── dev_demo_seed.sql        # Development-only clearly labelled sample data (never run in prod)
└── functions/
    ├── _shared/                 # CORS, JWT/role validation, crypto helpers, audit logger
    ├── register-institution/    # Creates institution (pending approval) + primary admin membership
    ├── voter-otp/               # Generates hashed OTP, enforces rate limits, dispatches Email/SMS
    ├── issue-voting-credential/ # Verifies voter + OTP, records entitlement claim, blind-signs token
    ├── submit-ballot/           # Identity-stripped ballot submission, verifies blind signature, atomic redemption
    ├── tally-election/          # Closes election, verifies hash chain, tallies ballots, stores results
    └── send-notification/       # Provider-agnostic Email & SMS dispatch (Swahili/English templates)
```

---

## 5. Module Dependencies & Design Decisions

| Decision | Choice | Rationale |
| --- | --- | --- |
| CSS & Components | Tailwind CSS v3 + Radix UI primitives | Full control over the understated Deep Navy / Royal Blue design system without bloated template styles; accessible keyboard/ARIA behavior out of the box. |
| Validation | Zod + React Hook Form | Single source of truth for schema validation shared between forms and API payload parsing. |
| Server State | TanStack Query v5 | Deterministic caching, automatic refetching on mutations, clean loading/error states, tenant-keyed cache isolation. |
| Ballot Vault | Separate PostgreSQL `ballot_vault` schema | Prevents accidental joins or PostgREST exposure of ballots; allows revoking all direct table privileges from `authenticated` and `anon`. |
| Blind Signatures | RFC 9474 RSABSSA-SHA384-PSS | Standardized IETF blind signature protocol with mature audited implementations (`@cloudflare/blindrsa-ts` / WebCrypto), avoiding any homemade cryptography. |
| Time Enforcement | PostgreSQL `NOW()` / Edge Function UTC clock | Client clocks are never trusted for election open/close windows or OTP expiry. |
