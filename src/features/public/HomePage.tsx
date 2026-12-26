import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
  Vote,
} from 'lucide-react';
import { useI18n } from '@/lib/i18n';

const sectorTags = [
  'UNIVERSITIES',
  'CORPORATIONS',
  'COOPERATIVES',
  'SACCOS',
  'ASSOCIATIONS',
  'NGOs & CLUBS',
];

const faqs = [
  {
    q: 'Can an institution administrator see who a voter voted for?',
    a: 'No. iVote separates voter identity verification from ballot storage. The identity database records only that an eligible voter claimed a credential, while the isolated ballot_vault schema stores encrypted ballots with zero voter foreign keys.',
  },
  {
    q: 'How does iVote prevent duplicate voting?',
    a: 'Each eligible voter can claim at most one blind-signed voting credential per election via a database unique constraint. When submitted, the unblinded token hash is atomically redeemed once in ballot_vault.credential_redemptions.',
  },
  {
    q: 'Can our institution use its own SMS provider and Sender ID?',
    a: 'Yes. iVote never hardcodes an SMS vendor. Institutions configure their own approved SMS gateway (such as Beem Africa, NextSMS, Africa’s Talking, or Twilio) and registered Sender ID in Institution Settings.',
  },
  {
    q: 'Are completed election records kept if a subscription expires?',
    a: 'Yes. Completed election records, tallies, and append-only audit logs are protected against automatic deletion when a subscription lapses, with structured export options for institutional offboarding.',
  },
];

export function HomePage() {
  const { t, language } = useI18n();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="bg-white text-[#0E1715]">
      {/* 1. Asymmetric 2-Column Hero (Inspired by reference) */}
      <section className="border-b border-[#E5ECE9] bg-[#F7FAF8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Copy Column */}
            <div className="lg:col-span-6">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#DCE5E1] bg-white px-3.5 py-1 text-xs font-semibold text-[#133D36]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Multi-Institution Online Voting SaaS</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[#0E1715] sm:text-5xl sm:leading-[1.12]">
                {language === 'en' ? (
                  <>
                    Every Vote{' '}
                    <span className="inline-block rounded-lg bg-[#D9F95B] px-2.5 py-0.5 text-[#133D36]">
                      Matters.
                    </span>
                    <br />
                    Every Voice Counts.
                  </>
                ) : (
                  t('hero.headline')
                )}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5B6B67]">
                {t('hero.subtext')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#133D36] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0E2F2A]"
                >
                  {t('hero.primaryCta')}
                </Link>
                <Link
                  to="/features"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4DFDA] bg-white px-6 py-3 text-sm font-semibold text-[#0E1715] transition-colors hover:bg-[#EEF3F1]"
                >
                  {t('hero.secondaryCta')}
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#5B6B67]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  Verify the voter, protect the vote
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  Isolated PostgreSQL ballot vault
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  English &amp; Kiswahili
                </span>
              </div>
            </div>

            {/* Right Clean Bento-Card Cluster (Real iVote Voting Engine Preview) */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-12">
                  {/* Main Ballot Card */}
                  <div className="rounded-xl border border-[#DCE5E1] bg-white p-5 sm:col-span-7">
                    <div className="flex items-center justify-between border-b border-[#EDF2F0] pb-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B67]">
                          Secret Ballot Workflow
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#0E1715]">
                          Blind-Signed Credential
                        </p>
                      </div>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#133D36] text-[#D9F95B]">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">1. OTP Identity Check</span>
                        <span className="rounded bg-[#D9F95B] px-2 py-0.5 font-semibold text-[#133D36]">
                          Verified
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">2. RFC 9474 Blind Token</span>
                        <span className="rounded bg-[#E5ECE9] px-2 py-0.5 font-semibold text-[#133D36]">
                          Unlinkable
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">3. Atomic Vault Write</span>
                        <span className="rounded bg-[#E5ECE9] px-2 py-0.5 font-semibold text-[#133D36]">
                          Single-Use
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Floating Dark-Green & Lime Status Cards */}
                  <div className="flex flex-col justify-between gap-4 sm:col-span-5">
                    <div className="rounded-xl bg-[#133D36] p-4 text-white">
                      <div className="flex items-center justify-between">
                        <span className="rounded-md bg-[#D9F95B] px-2 py-0.5 text-[11px] font-bold text-[#133D36]">
                          BALLOT VAULT
                        </span>
                        <KeyRound className="h-4 w-4 text-[#D9F95B]" aria-hidden="true" />
                      </div>
                      <p className="mt-4 text-lg font-bold tracking-tight text-[#D9F95B]">
                        Zero Voter IDs
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#B5CAC5]">
                        No foreign keys link voters to candidate choices.
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#DCE5E1] bg-white p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B67]">
                        Tamper-Evident Receipt
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#0E1715]">
                        IVT-8K4P-92MX
                      </p>
                      <p className="mt-1 text-[11px] text-[#5B6B67]">
                        Confirms acceptance without revealing selections.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Institutional Sectors Strip (Honest categories — zero invented customer logos) */}
      <section className="border-b border-[#EDF2F0] bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-[#5B6B67]">
            Built for Independent Institutions Across Every Sector
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
            {sectorTags.map((sector) => (
              <span
                key={sector}
                className="text-sm font-bold tracking-wider text-[#80918D]"
              >
                {sector}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Asymmetric Bento Showcase Grid (Matching reference middle section) */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Large Feature Card */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-6 sm:p-8 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-[#133D36]">
                <Vote className="h-3.5 w-3.5" aria-hidden="true" />
                Live Election Monitoring
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#0E1715] sm:text-3xl">
                Monitor turnout in real time without exposing interim results.
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#5B6B67]">
                Authorized officers track eligible voters, OTP verifications, and aggregate ballot
                submission progress while candidate totals stay sealed until official closure.
              </p>
            </div>

            <div className="mt-8 rounded-xl border border-[#DCE5E1] bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#5B6B67]">Confidentiality Default</p>
                  <p className="mt-0.5 text-lg font-bold text-[#0E1715]">
                    Interim Tallies Sealed
                  </p>
                </div>
                <span className="rounded-md bg-[#133D36] px-2.5 py-1 text-xs font-semibold text-[#D9F95B]">
                  Hash-Chained
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#EDF2F0] pt-4 text-center">
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">Boundary A</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">Voter Register</p>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">Boundary B</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">Blind Credential</p>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">Boundary C</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">Ballot Vault</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Stacked Dark-Green + Soft-Sage Cards */}
          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="flex flex-1 flex-col justify-between rounded-2xl bg-[#133D36] p-7 text-white">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#245A51] text-[#D9F95B]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/security"
                  aria-label="Read Security Architecture"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#245A51] text-white transition-colors hover:bg-[#1D4E46]"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-8">
                <p className="text-4xl font-bold tracking-tight text-[#D9F95B]">4 Layers</p>
                <p className="mt-2 text-sm text-[#C8D8D4]">
                  Separated security boundaries between identity, authorization, encrypted ballot
                  storage, and verified tallying.
                </p>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-7">
              <p className="text-4xl font-bold tracking-tight text-[#0E1715]">100% RLS</p>
              <p className="mt-2 text-sm text-[#5B6B67]">
                Strict PostgreSQL Row Level Security isolating every institution&apos;s voters,
                elections, candidates, and audit trails.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 3-Column Bento Tools Section (Matching "Unlock smart tools" section in reference) */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#133D36]">
            COMPLETE ELECTION LIFECYCLE
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0E1715] sm:text-4xl">
            Unlock purpose-built tools for transparent institutional elections.
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {/* Card 1: Soft Sage */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#133D36]">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/features"
                  aria-label="Explore Voter Management"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0E1715] transition-colors hover:bg-[#133D36] hover:text-white"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#0E1715]">
                Validated CSV &amp; Excel Voter Imports
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6B67]">
                Upload institutional voter registers with automated duplicate detection, contact
                validation, preview summaries, and error reporting.
              </p>
            </div>
            <div className="mt-6 rounded-xl bg-white p-3.5 text-xs text-[#5B6B67]">
              Supports CSV &amp; XLSX • Duplicate prevention • Eligibility groups
            </div>
          </div>

          {/* Card 2: Clean Light */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#F7FAF8] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#133D36] text-[#D9F95B]">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/how-it-works"
                  aria-label="Explore Multi-Institution Management"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0E1715] transition-colors hover:bg-[#133D36] hover:text-white"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#0E1715]">
                Multi-Role &amp; Auditor Governance
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6B67]">
                Assign Institution Admins, Election Managers, Officers, and read-only Auditors with
                granular permissions and append-only audit logs.
              </p>
            </div>
            <div className="mt-6 rounded-xl border border-[#E5ECE9] bg-white p-3.5 text-xs text-[#5B6B67]">
              19 granular permissions • Read-only Auditor portal • Hash-chained logs
            </div>
          </div>

          {/* Card 3: Deep Forest Green Featured CTA Card (with Lime button) */}
          <div className="flex flex-col justify-between rounded-2xl bg-[#133D36] p-6 text-white">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-[#1D4E46] px-2.5 py-1 text-xs font-semibold text-[#D9F95B]">
                  GET STARTED
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D9F95B] text-[#133D36]">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-white">
                Launch Your Institution Account Now
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B5CAC5]">
                Register your organization, complete Super Admin verification, configure custom SMS
                Sender IDs, and conduct your next election with confidence.
              </p>
            </div>
            <div className="mt-6">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#D9F95B] px-4 py-2.5 text-sm font-bold text-[#133D36] transition-colors hover:bg-[#CBEB49]"
              >
                Register Institution
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Clean Interactive FAQ Accordion */}
      <section className="border-t border-[#E5ECE9] bg-[#F7FAF8] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#133D36]">FAQ</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0E1715] sm:text-3xl">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-[#DCE5E1] bg-white transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#0E1715]"
                    aria-expanded={isOpen}
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5B6B67] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-[#EDF2F0] px-5 py-4 text-sm leading-relaxed text-[#5B6B67]">
                      {faq.a}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Final Deep-Green CTA Card Banner (Matching bottom of reference) */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#133D36] px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to conduct verifiable, secret institutional elections?
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#B5CAC5]">
              Start with a 14-day institutional trial. Every election record and audit log stays
              protected.
            </p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-lg bg-[#D9F95B] px-6 py-3 text-sm font-bold text-[#133D36] transition-colors hover:bg-[#CBEB49]"
              >
                Get Started
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center rounded-lg border border-[#2B6359] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4E46]"
              >
                Contact Support
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
