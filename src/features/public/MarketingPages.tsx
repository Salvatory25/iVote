import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCircle2, Lock, Minus, Plus, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert } from '@/components/ui/alert';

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
    ['Multi-Tenant Architecture', 'Strict institutional isolation protecting every organization’s voters, elections, candidates, and audit logs.'],
    ['7-Step Election Wizard', 'Configure schedules, timezone rules, voting methods, skip-position options, tie-handling rules, positions, candidates, and eligible voter groups.'],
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
              Secret ballots are stored in a dedicated, encrypted ballot vault with zero direct
              links to voter profiles and no direct administrative read access.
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

const CONTACT_FAQS = [
  {
    q: 'Which institutions can use iVote?',
    a: 'Universities, colleges, student governments, SACCOs, cooperatives, professional associations, NGOs, religious organizations, and corporate boards can all run isolated, secure elections on iVote.',
  },
  {
    q: 'How do students or members vote on election day?',
    a: 'Voters open their official voting link or scan the campus QR code, enter their registration number, verify with a 6-digit Email or SMS OTP, select their leaders, and receive a private confirmation receipt — no app download required.',
  },
  {
    q: 'Can anyone see who a voter voted for or vote twice?',
    a: 'No. Voter identity verification is strictly separated from secret ballot storage, and once a voter submits their ballot, their voting entitlement is permanently locked so duplicate voting is impossible.',
  },
  {
    q: 'Can we customize reports and posters with our institution logo?',
    a: 'Yes. Upload your official institution logo once in Reports or Institution Profile, and iVote automatically brands your printable PDF election certificates, voter reports, student ballot header, and candidate posters.',
  },
];

export function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="bg-surface-page">
      {/* Two-Column Split Hero */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          {/* Left Column: Editorial Headline + Clean Info Dividers */}
          <div className="lg:col-span-5">
            <h1 className="text-4xl font-bold leading-[1.1] tracking-tight text-ink-primary sm:text-5xl">
              Let&rsquo;s Talk
              <br />
              Elections
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-secondary sm:text-base">
              Whether you&rsquo;re running a university student government ballot, SACCO AGM, or
              organizational election, our team is ready to help you launch smoothly.
            </p>

            <div className="mt-8 divide-y divide-border-subtle border-y border-border-subtle">
              <div className="py-4">
                <p className="text-xs font-semibold text-ink-primary">Email</p>
                <a
                  href="mailto:ivotesystemtz@gmail.com"
                  className="mt-1 inline-block text-sm text-ink-secondary transition-colors hover:text-brand-primary"
                >
                  ivotesystemtz@gmail.com
                </a>
              </div>

              <div className="py-4">
                <p className="text-xs font-semibold text-ink-primary">Support Desk</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Institutional Onboarding &amp; Live Election Day Desk
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-semibold text-ink-primary">Office Hours</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Monday &ndash; Saturday, 8:00 AM &ndash; 6:00 PM (EAT)
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-semibold text-ink-primary">Region</p>
                <p className="mt-1 text-sm text-ink-secondary">
                  Arusha &amp; Dar es Salaam, Tanzania
                  <br />
                  Serving institutions across East Africa
                </p>
              </div>

              <div className="py-4">
                <p className="text-xs font-semibold text-ink-primary">Quick Actions</p>
                <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold">
                  <Link
                    to="/register"
                    className="rounded-lg bg-brand-primary px-3 py-1.5 text-white transition-colors hover:bg-brand-primaryHover"
                  >
                    Register Institution
                  </Link>
                  <Link
                    to="/pricing"
                    className="rounded-lg border border-border-subtle bg-white px-3 py-1.5 text-ink-primary transition-colors hover:bg-surface-muted"
                  >
                    View Pricing
                  </Link>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Deep Forest Green "Send Us a Message" Card */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden rounded-3xl bg-brand-primary p-7 text-white shadow-xl sm:p-10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-brand-accent/15 blur-3xl"
              />

              <div className="relative z-10">
                <h2 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
                  Send Us a Message
                </h2>
                <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
                  Have a question or want to schedule a live walkthrough for your electoral
                  committee? Fill out the form below and we&rsquo;ll get back to you promptly.
                </p>

                {submitted ? (
                  <div className="mt-8 rounded-2xl border border-brand-accent/30 bg-white/10 p-6 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-accent text-brand-primary">
                      <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-lg font-bold text-white">Message Received</h3>
                    <p className="mt-1.5 text-sm text-white/80">
                      Thank you, <strong>{name || 'friend'}</strong>. Our team will reply to{' '}
                      <strong>{email}</strong> shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setName('');
                        setEmail('');
                        setMessage('');
                        setSubmitted(false);
                      }}
                      className="mt-5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                    >
                      Send Another Message
                    </button>
                  </div>
                ) : (
                  <form
                    className="mt-7 space-y-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      setSubmitted(true);
                    }}
                  >
                    <div>
                      <label htmlFor="contact-name" className="sr-only">
                        Name
                      </label>
                      <input
                        id="contact-name"
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Name"
                        className="h-12 w-full rounded-xl border border-white/20 bg-white/5 px-4 text-sm text-white placeholder:text-white/55 transition-colors focus:border-brand-accent focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="contact-email" className="sr-only">
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Email Address"
                        className="h-12 w-full rounded-xl border border-white/20 bg-white/5 px-4 text-sm text-white placeholder:text-white/55 transition-colors focus:border-brand-accent focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="contact-msg" className="sr-only">
                        Message
                      </label>
                      <textarea
                        id="contact-msg"
                        rows={5}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell us about your institution, election date, and approximate number of voters..."
                        className="w-full rounded-xl border border-white/20 bg-white/5 p-4 text-sm text-white placeholder:text-white/55 transition-colors focus:border-brand-accent focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      className="h-12 w-full rounded-xl bg-brand-accent text-sm font-bold text-brand-primary shadow-sm transition-colors hover:bg-brand-accentHover"
                    >
                      Submit
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive FAQs Section */}
      <section className="mx-auto max-w-4xl px-4 pb-20 pt-4 sm:px-6">
        <div className="text-center">
          <h2 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">FAQs</h2>
          <p className="mt-2 text-sm text-ink-secondary">
            Quick answers about launching secure, transparent institutional elections with iVote.
          </p>
        </div>

        <div className="mt-8 space-y-3">
          {CONTACT_FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-border-subtle bg-white transition-shadow hover:shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left"
                >
                  <span className="text-sm font-semibold text-ink-primary sm:text-base">
                    {item.q}
                  </span>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-muted text-brand-primary">
                    {isOpen ? (
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </button>
                {isOpen ? (
                  <div className="px-6 pb-5 pt-0 text-sm leading-relaxed text-ink-secondary">
                    {item.a}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
