import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useI18n } from '@/lib/i18n';

const platformFeatures = [
  {
    icon: Building2,
    title: 'Multi-Institution Isolation',
    description:
      'Every institution operates in a strictly isolated tenant boundary enforced by PostgreSQL Row Level Security and server-side authorization.',
  },
  {
    icon: Lock,
    title: 'Separated Ballot Secrecy',
    description:
      'Voter identity verification is structurally separated from ballot storage using single-use, blind-signed voting credentials.',
  },
  {
    icon: KeyRound,
    title: 'Multi-Channel Voter Verification',
    description:
      'Verify eligible voters via Email OTP, configurable institutional SMS providers and Sender IDs, or institutional accounts.',
  },
  {
    icon: FileSpreadsheet,
    title: 'Validated Bulk Voter Imports',
    description:
      'Import CSV or Excel voter registers with automated duplicate detection, missing-field checks, and preview before confirmation.',
  },
  {
    icon: ClipboardCheck,
    title: 'Tamper-Evident Audit Trail',
    description:
      'Every administrative action is recorded in an append-only, hash-chained audit ledger accessible to authorized auditors.',
  },
  {
    icon: BarChart3,
    title: 'Verified Tallying & Reports',
    description:
      'Hide interim totals during active voting by default, verify ballot integrity at close, and export official PDF, Excel, and CSV reports.',
  },
];

const workflowSteps = [
  {
    step: '01',
    title: 'Register & Verify Institution',
    description:
      'Create your institutional account, configure branding and settings, and complete verification.',
  },
  {
    step: '02',
    title: 'Configure Election & Candidates',
    description:
      'Set schedules, voting rules, tie-handling policies, unlimited positions, and approved candidate profiles.',
  },
  {
    step: '03',
    title: 'Import & Verify Eligible Voters',
    description:
      'Upload official voter registers, validate eligibility rules, and notify voters in English or Swahili.',
  },
  {
    step: '04',
    title: 'Conduct Secret Online Voting',
    description:
      'Voters authenticate with OTP, obtain an unlinkable single-use credential, cast their ballot, and receive a receipt.',
  },
  {
    step: '05',
    title: 'Tally, Audit & Publish Results',
    description:
      'Freeze ballot acceptance at close, verify ballot vault integrity, approve results, and generate downloadable reports.',
  },
];

const institutionTypes = [
  'Universities & Colleges',
  'Student Governments',
  'Corporations & Boards',
  'NGOs & Foundations',
  'SACCOs & Cooperatives',
  'Professional Associations',
  'Religious Organizations',
  'Clubs & Member Societies',
];

const faqs = [
  {
    q: 'Can an institution administrator see who a voter voted for?',
    a: 'No. iVote separates identity and eligibility from ballot storage. The identity ledger records only that an eligible voter claimed a credential, while the isolated ballot vault stores encrypted ballots with no voter foreign keys.',
  },
  {
    q: 'How does iVote prevent duplicate voting?',
    a: 'Each eligible voter can claim at most one blind-signed credential per election, enforced by a database unique constraint. When the ballot is submitted, the credential hash is atomically recorded in a single-use redemption ledger.',
  },
  {
    q: 'Can institutions use their own SMS provider and Sender ID?',
    a: 'Yes. iVote does not hardcode an SMS vendor. Institutions can configure their approved SMS provider and registered Sender ID in Institution Settings.',
  },
  {
    q: 'What happens to election records if a subscription expires?',
    a: 'Completed election records and audit logs are never automatically deleted when a subscription expires. Institutions retain archival protection and structured data export options.',
  },
];

export function HomePage() {
  const { t } = useI18n();

  return (
    <div>
      {/* 1. Hero Section */}
      <section className="border-b border-border-subtle bg-surface-card">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <Badge variant="primary" className="mb-4">
                Multi-Institution Online Voting SaaS
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-brand-navy sm:text-5xl sm:leading-[1.12]">
                {t('hero.headline')}
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                {t('hero.subtext')}
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Button size="lg" asChild>
                  <Link to="/register">
                    {t('hero.primaryCta')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="/features">{t('hero.secondaryCta')}</Link>
                </Button>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-medium text-ink-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
                  Verify the voter, protect the vote
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
                  Strict multi-tenant RLS isolation
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
                  English &amp; Swahili ready
                </span>
              </div>
            </div>

            {/* Structured Architecture Preview Card (No fake stats or invented logos) */}
            <div className="lg:col-span-5">
              <Card className="border-border-strong bg-surface-page">
                <CardContent className="space-y-4 p-6">
                  <div className="flex items-center justify-between border-b border-border-subtle pb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                      Four-Boundary Voting Security
                    </span>
                    <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                  </div>
                  <ol className="space-y-3 text-sm">
                    <li className="rounded-md border border-border-subtle bg-surface-card p-3">
                      <p className="font-semibold text-ink-primary">A. Identity &amp; Eligibility</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Validates institutional register &amp; salted OTP challenge. Records claim
                        only — never ballot choices.
                      </p>
                    </li>
                    <li className="rounded-md border border-border-subtle bg-surface-card p-3">
                      <p className="font-semibold text-ink-primary">B. Blind Voting Authorization</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Issues a single-use RFC 9474 blind-signed credential unlinkable to the
                        voter&apos;s identity.
                      </p>
                    </li>
                    <li className="rounded-md border border-border-subtle bg-surface-card p-3">
                      <p className="font-semibold text-ink-primary">C. Isolated Ballot Vault</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Separate PostgreSQL schema with zero voter foreign keys, atomic double-spend
                        prevention, and hash chaining.
                      </p>
                    </li>
                    <li className="rounded-md border border-border-subtle bg-surface-card p-3">
                      <p className="font-semibold text-ink-primary">D. Verified Tally &amp; Audit</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        Freezes voting at close, verifies chain integrity, applies tie rules, and
                        publishes auditable reports.
                      </p>
                    </li>
                  </ol>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Platform Features */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl">
            Engineered for Institutional Election Integrity
          </h2>
          <p className="mt-2 text-sm text-ink-secondary sm:text-base">
            Every layer of iVote — from voter registration to final result publication — is built
            for accountability, privacy, and operational clarity.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {platformFeatures.map((feature) => {
            const Icon = feature.icon;
            return (
              <Card key={feature.title}>
                <CardContent className="p-6">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md border border-border-subtle bg-surface-page text-brand-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-ink-primary">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 3. How iVote Works */}
      <section className="border-y border-border-subtle bg-surface-card py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl">
              How iVote Works
            </h2>
            <p className="mt-2 text-sm text-ink-secondary sm:text-base">
              A structured, auditable lifecycle from institutional setup to official results.
            </p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-5">
            {workflowSteps.map((item) => (
              <div
                key={item.step}
                className="rounded-lg border border-border-subtle bg-surface-page p-5"
              >
                <span className="font-mono text-xs font-semibold text-brand-primary">
                  STEP {item.step}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-ink-primary">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Who Can Use iVote */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="text-2xl font-bold tracking-tight text-brand-navy sm:text-3xl">
              Built for Organizations of Every Structure
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-secondary sm:text-base">
              Whether running multi-faculty university student elections, annual cooperative board
              votes, or corporate governance polls, iVote adapts to your institutional rules.
            </p>
            <div className="mt-6">
              <Button variant="outline" asChild>
                <Link to="/pricing">View Subscription Plans</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:col-span-7">
            {institutionTypes.map((label) => (
              <div
                key={label}
                className="flex items-center gap-2 rounded-md border border-border-subtle bg-surface-card px-4 py-3.5 text-sm font-medium text-ink-primary"
              >
                <Users className="h-4 w-4 shrink-0 text-brand-primary" aria-hidden="true" />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. FAQ */}
      <section className="border-t border-border-subtle bg-surface-card py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-brand-navy">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 divide-y divide-border-subtle border-y border-border-subtle">
            {faqs.map((faq) => (
              <div key={faq.q} className="py-5">
                <h3 className="text-sm font-semibold text-ink-primary">{faq.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Call to Action */}
      <section className="border-t border-border-subtle bg-brand-navy py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">
              Ready to modernize your institution&apos;s elections?
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Register your institution today and start configuring your first election securely.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" size="lg" asChild>
              <Link to="/register">Register Institution</Link>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="border-slate-600 bg-transparent text-white hover:bg-slate-800"
              asChild
            >
              <Link to="/contact">Contact Team</Link>
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
