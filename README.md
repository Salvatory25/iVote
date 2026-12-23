# iVote — Multi-Institution Online Voting Management SaaS

> **Every Vote Matters. Every Voice Counts.**

iVote is a multi-tenant, security-first online voting management SaaS platform built for universities, colleges, corporations, NGOs, religious organizations, associations, cooperatives, SACCOs, and clubs.

**Core Product Principle:** *Verify the voter, protect the vote.*

---

## Key Capabilities

- **Multi-Tenant Institutional Isolation**: Each institution operates in a strictly isolated tenant boundary enforced by PostgreSQL Row Level Security (RLS) and server-side Edge Function authorization.
- **Granular Role-Based Access Control (RBAC)**: Supports Super Administrators, Institution Administrators, Election Managers, Election Officers, Auditors/Observers, and Voters with granular permission checks.
- **Cryptographic Ballot Secrecy Architecture**: Separates voter identity and eligibility from ballot storage using four distinct security boundaries and single-use, unlinkable blind-signed voting credentials (RFC 9474 RSABSSA).
- **Complete Election Lifecycle**: 7-step election creation wizard, configurable positions and rules, candidate nominations, bulk CSV/XLSX voter imports with validation, OTP voter verification (Email + configurable SMS providers), real-time monitoring (with interim results hidden by default), tamper-evident vote tallying, and PDF/Excel/CSV reporting.
- **Bilingual Support**: English and Swahili (`en`, `sw`) with extensible i18n architecture.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript (strict), Vite, Tailwind CSS, Radix UI primitives (shadcn/ui pattern), Lucide React |
| Routing & State | React Router v7, TanStack Query v5, React Hook Form, Zod |
| Analytics & Reporting | Recharts, SheetJS (`xlsx`), jsPDF (server/client export) |
| Backend & Data | Supabase (PostgreSQL 17, Auth, RLS, Edge Functions, Storage, Realtime) |
| Testing | Vitest, Testing Library, Playwright (E2E) |

---

## Documentation Index

- [PROJECT_ARCHITECTURE.md](./PROJECT_ARCHITECTURE.md) — System architecture, module boundaries, frontend structure, and dependencies.
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — Normalized PostgreSQL schema, `ballot_vault` separation, indexes, and RLS design.
- [SECURITY_ARCHITECTURE.md](./SECURITY_ARCHITECTURE.md) — Threat model, RFC 9474 blind-signature voting engine, OTP security, and audit integrity.
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Supabase Edge Functions, RPC contracts, and error codes.
- [IMPLEMENTATION_PROGRESS.md](./IMPLEMENTATION_PROGRESS.md) — Phased implementation roadmap and verification checklist.
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Environment configuration, Supabase deployment, backups, and disaster recovery.
- [TESTING_GUIDE.md](./TESTING_GUIDE.md) — Unit, integration, RLS policy, security, and E2E testing strategy.

---

## Local Development Quickstart

### Prerequisites

- Node.js `>= 20` (tested on Node 24)
- npm `>= 10`
- Supabase CLI (optional for local PostgreSQL + Edge Functions stack)

### Setup

1. Clone or open the workspace and install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and configure your Supabase project URL and publishable (anon) key:
   ```bash
   cp .env.example .env.local
   ```
   > **Security Notice:** Never place `SUPABASE_SERVICE_ROLE_KEY` or any private signing/encryption secrets in `.env.local` or any `VITE_*` variable.
3. Apply database migrations to your Supabase project (see [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)).
4. Start the development server:
   ```bash
   npm run dev
   ```
5. Run type-checking and tests:
   ```bash
   npm run typecheck
   npm run test
   npm run build
   ```

---

## Security & Certification Notice

iVote is engineered with defense-in-depth and cryptographic unlinkability principles. **It is not claimed to be independently audited or election-certified.** Before conducting legally binding or high-stakes institutional elections, organizations must complete an independent third-party security and cryptographic review as outlined in [SECURITY_ARCHITECTURE.md](./SECURITY_ARCHITECTURE.md).
