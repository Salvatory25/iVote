import { Link } from 'react-router-dom';
import { Check, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { useState } from 'react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-brand-navy">About iVote</h1>
      <p className="mt-4 text-base leading-relaxed text-ink-secondary">
        iVote is a multi-institution online voting management SaaS platform designed to help
        universities, colleges, companies, NGOs, religious organizations, cooperatives, SACCOs, and
        member associations conduct transparent, accessible, and auditable elections.
      </p>
      <div className="mt-8 grid gap-5 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Our Guiding Principle</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-ink-secondary">
            <strong>Verify the voter, protect the vote.</strong> Eligibility is verified against
            official institutional registers, while secret ballots are stored in an isolated vault
            with no direct foreign keys linking voters to their choices.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Built for Accountability</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-ink-secondary">
            Role-based access control, read-only auditor views, append-only audit trails, and
            downloadable official reports give institutions clear oversight without compromising
            ballot secrecy.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function FeaturesPage() {
  const modules = [
    ['Multi-Tenant Architecture', 'Strict PostgreSQL Row Level Security isolating every institution’s voters, elections, candidates, and audit logs.'],
    ['7-Step Election Wizard', 'Configure schedules, timezone rules, voting methods, abstentions, tie-handling rules, positions, candidates, and eligible voter groups.'],
    ['Bulk Voter Import', 'Upload CSV or XLSX registers with duplicate detection, missing-field validation, preview, and structured error reporting.'],
    ['Configurable OTP Verification', 'Email OTP plus institution-configurable SMS providers and Sender IDs with attempt limits, expiry, and resend cooldowns.'],
    ['Secure Voting Engine', 'Four-boundary architecture with RFC 9474 blind-signed single-use credentials and an append-only encrypted ballot vault.'],
    ['Live Monitoring & Results', 'Track aggregate turnout in real time with interim candidate totals hidden by default; generate PDF, Excel, and CSV result reports.'],
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-brand-navy">Platform Features</h1>
      <p className="mt-3 max-w-2xl text-base text-ink-secondary">
        Complete end-to-end election management built for security, clarity, and scale.
      </p>
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {modules.map(([title, desc]) => (
          <Card key={title}>
            <CardHeader>
              <CardTitle>{title}</CardTitle>
            </CardHeader>
            <CardContent className="text-sm leading-relaxed text-ink-secondary">{desc}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function HowItWorksPage() {
  const phases = [
    ['1. Institution Onboarding', 'Register your institution, verify administrator email, and receive account approval.'],
    ['2. Election Configuration', 'Define schedules, rules, positions, approved candidates, and eligible voter registers.'],
    ['3. Voter Identity Verification', 'Eligible voters receive OTP verification through Email or the institution’s configured SMS provider.'],
    ['4. Unlinkable Ballot Casting', 'Browser blinds a single-use token, obtains an authorized signature, and submits the ballot to an identity-stripped endpoint.'],
    ['5. Closing, Tallying & Reporting', 'Ballot acceptance freezes at close, hash-chain integrity is verified, and authorized administrators publish official results.'],
  ];
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-brand-navy">How iVote Works</h1>
      <p className="mt-3 text-base text-ink-secondary">
        Every election follows a controlled, auditable sequence enforced on the backend.
      </p>
      <div className="mt-8 space-y-4">
        {phases.map(([title, desc]) => (
          <Card key={title}>
            <CardContent className="p-5">
              <h2 className="text-base font-semibold text-ink-primary">{title}</h2>
              <p className="mt-1.5 text-sm text-ink-secondary">{desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function SecurityPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <div className="flex items-center gap-2 text-brand-primary">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        <span className="text-xs font-semibold uppercase tracking-wider">Security &amp; Privacy</span>
      </div>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-brand-navy">
        Verify the Voter. Protect the Vote.
      </h1>
      <p className="mt-3 text-base text-ink-secondary">
        iVote enforces tenant isolation, ballot secrecy, and tamper-evident auditing at the database
        and server layers — never by hiding buttons in the browser.
      </p>
      <div className="mt-8 space-y-5">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Structural Ballot Secrecy
            </CardTitle>
            <CardDescription>Four isolated security boundaries</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-ink-secondary">
            <p>
              Secret ballots are stored in a dedicated PostgreSQL <code>ballot_vault</code> schema
              with zero foreign keys to voter profiles and zero direct PostgREST access.
            </p>
            <p>
              Single-use RFC 9474 blind-signed voting credentials prevent duplicate voting without
              linking voter identities to ballot selections. Receipts confirm submission without
              revealing candidate choices.
            </p>
          </CardContent>
        </Card>
        <Alert variant="info" title="Transparency & Independent Review">
          iVote uses established cryptographic standards and strict database policies. We do not
          claim formal election certification unless an independent third-party cryptographic and
          security audit has been completed for your deployment.
        </Alert>
      </div>
    </div>
  );
}

export function PricingPage() {
  const plans = [
    {
      name: 'Free Trial',
      price: '$0',
      cadence: '14 days',
      limits: 'Up to 2 elections • 250 voters • 3 admins',
      features: ['Email OTP verification', 'Blind-signed ballot vault', 'CSV/Excel import', 'PDF & Excel reports'],
    },
    {
      name: 'Standard Monthly',
      price: '$79',
      cadence: 'per month',
      limits: 'Up to 12 elections • 2,500 voters • 10 admins',
      features: ['Email & custom SMS OTP', 'Unlimited positions & candidates', 'Auditor read-only portal', 'English & Swahili UI'],
    },
    {
      name: 'Institution Annual',
      price: '$790',
      cadence: 'per year',
      limits: 'Up to 60 elections • 25,000 voters • 30 admins',
      features: ['Custom branding & Sender ID', 'Dual-approval publication', 'Multi-department rules', '7-year archival retention'],
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-brand-navy">Transparent Pricing</h1>
      <p className="mt-3 max-w-2xl text-base text-ink-secondary">
        Flexible institutional plans with archival preservation — completed election records are
        never deleted if a subscription lapses.
      </p>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.name} className="flex flex-col">
            <CardHeader>
              <CardTitle>{plan.name}</CardTitle>
              <CardDescription>{plan.limits}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col justify-between space-y-6">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-bold text-brand-navy">{plan.price}</span>
                  <span className="text-xs text-ink-secondary">{plan.cadence}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-ink-secondary">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-4 w-4 text-status-success" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Button variant="primary" className="w-full" asChild>
                <Link to="/register">Start with {plan.name}</Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight text-brand-navy">Contact iVote</h1>
      <p className="mt-2 text-sm text-ink-secondary">
        Reach out for enterprise institutional onboarding, custom voter limits, or security
        documentation.
      </p>
      <Card className="mt-8">
        <CardContent className="p-6">
          {submitted ? (
            <Alert variant="success" title="Inquiry Noted">
              Thank you for contacting iVote. Connect your Supabase backend to route inquiries
              directly into the Super Admin support ticket queue.
            </Alert>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                setSubmitted(true);
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="contact-name">Full Name</Label>
                <Input id="contact-name" required placeholder="e.g. Amina Hassan" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-org">Institution Name</Label>
                <Input id="contact-org" required placeholder="e.g. University Electoral Commission" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Official Email</Label>
                <Input id="contact-email" type="email" required placeholder="elections@institution.org" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-msg">Message</Label>
                <textarea
                  id="contact-msg"
                  rows={4}
                  required
                  className="w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none"
                  placeholder="Tell us about your upcoming election timeline and voter count..."
                />
              </div>
              <Button type="submit">Send Message</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
