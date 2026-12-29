import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, Vote } from 'lucide-react';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';

interface AuthShellProps {
  badge: string;
  headline: string;
  subtext: string;
  maxWidth?: 'md' | 'xl';
  /** Controls where the white logo appears in the left dark panel */
  leftLogoMode?: 'top' | 'above-badge' | 'none';
  children: ReactNode;
}

export function AuthShell({
  badge,
  headline,
  subtext,
  maxWidth = 'md',
  leftLogoMode = 'top',
  children,
}: AuthShellProps) {
  return (
    <div className="flex min-h-screen w-full bg-surface-page text-ink-primary">
      {/* Left Brand Showcase Panel (Desktop) */}
      <aside className="relative hidden w-[42%] shrink-0 flex-col justify-between overflow-hidden bg-brand-primary p-10 text-white lg:flex xl:w-[44%] xl:p-14">
        {/* Subtle geometric grid accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 1px 1px, #D9F95B 1px, transparent 0)',
            backgroundSize: '28px 28px',
          }}
        />

        <div className="relative z-10 flex items-center justify-between">
          {leftLogoMode === 'top' ? (
            <Link to="/" aria-label="iVote Home">
              <BrandLogo inverted size="lg" />
            </Link>
          ) : (
            <div />
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white/90 transition-colors hover:bg-white/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Home
          </Link>
        </div>

        <div className="relative z-10 mt-6 flex-1 pb-8">
          {leftLogoMode === 'above-badge' ? (
            <div className="mb-6">
              <Link to="/" aria-label="iVote Home" className="inline-block">
                <BrandLogo inverted size="lg" />
              </Link>
            </div>
          ) : null}

          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-accent px-3 py-1 text-xs font-bold uppercase tracking-wider text-brand-primary">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {badge}
          </span>

          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-white xl:text-4xl">
            {headline}
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/80">
            {subtext}
          </p>

          <div className="mt-8 space-y-4">
            {[
              {
                icon: Lock,
                title: 'Verify the Voter, Protect the Vote',
                desc: 'Voter identities are verified via Email or SMS OTP while ballots stay completely secret.',
              },
              {
                icon: Vote,
                title: 'One Person, One Vote — Guaranteed',
                desc: 'Once a ballot is submitted, repeat voting is permanently blocked.',
              },
              {
                icon: CheckCircle2,
                title: 'Instant Certified Reports & Posters',
                desc: 'Export institution-branded PDF certificates, Excel sheets, and candidate posters.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/5 p-3.5"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-accent/15 text-brand-accent">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-white/70">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-white/65">
          <span>&copy; {new Date().getFullYear()} iVote Voting System</span>
          <Link to="/terms" className="hover:text-brand-accent hover:underline">
            Terms &amp; Conditions
          </Link>
        </div>
      </aside>

      {/* Right Interactive Workspace */}
      <div className="flex flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-white/80 px-4 backdrop-blur-sm sm:px-8 lg:border-b-0 lg:bg-transparent">
          <div className="flex items-center gap-3 lg:hidden">
            <Link to="/" aria-label="iVote Home">
              <BrandLogo size="sm" />
            </Link>
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="text-xs font-medium text-ink-secondary hover:text-brand-primary lg:hidden"
            >
              Home
            </Link>
            <LanguageSwitcher />
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8">
          <div className={`w-full ${maxWidth === 'xl' ? 'max-w-2xl' : 'max-w-md'}`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
