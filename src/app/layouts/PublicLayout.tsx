import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/lib/i18n';

export function PublicLayout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { t } = useI18n();

  const navItems = [
    { to: '/features', label: t('nav.features') },
    { to: '/how-it-works', label: t('nav.howItWorks') },
    { to: '/security', label: t('nav.security') },
    { to: '/pricing', label: t('nav.pricing') },
    { to: '/about', label: t('nav.about') },
    { to: '/contact', label: t('nav.contact') },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-surface-page text-ink-primary">
      <header className="sticky top-0 z-40 border-b border-border-subtle bg-surface-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="iVote Home">
            <BrandLogo />
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? 'text-sm font-semibold text-brand-primary'
                    : 'text-sm font-medium text-ink-secondary hover:text-ink-primary'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LanguageSwitcher />
            <Button variant="ghost" size="sm" asChild>
              <Link to="/login">{t('nav.signIn')}</Link>
            </Button>
            <Button variant="primary" size="sm" asChild>
              <Link to="/register">{t('nav.getStarted')}</Link>
            </Button>
          </div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-md border border-border-subtle p-2 text-ink-secondary md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-border-subtle bg-surface-card px-4 py-4 md:hidden">
            <nav className="flex flex-col space-y-2.5" aria-label="Mobile navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-md px-2 py-1.5 text-sm font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink-primary"
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="flex items-center gap-2 pt-3 border-t border-border-subtle">
                <LanguageSwitcher />
                <Button variant="outline" size="sm" className="flex-1" asChild>
                  <Link to="/login" onClick={() => setMobileOpen(false)}>
                    {t('nav.signIn')}
                  </Link>
                </Button>
                <Button variant="primary" size="sm" className="flex-1" asChild>
                  <Link to="/register" onClick={() => setMobileOpen(false)}>
                    {t('nav.getStarted')}
                  </Link>
                </Button>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-border-subtle bg-brand-navy text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <BrandLogo inverted />
            <p className="text-sm text-slate-400">
              {t('brand.tagline')} Built for universities, companies, associations, cooperatives,
              SACCOs, and institutions.
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Platform</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/features" className="hover:text-white">Features</Link></li>
              <li><Link to="/how-it-works" className="hover:text-white">How It Works</Link></li>
              <li><Link to="/security" className="hover:text-white">Security &amp; Privacy</Link></li>
              <li><Link to="/pricing" className="hover:text-white">Pricing</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Institution Access</h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/register" className="hover:text-white">Register Institution</Link></li>
              <li><Link to="/login" className="hover:text-white">Admin &amp; Voter Sign In</Link></li>
              <li><Link to="/about" className="hover:text-white">About iVote</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Support</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">Governance Notice</h3>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Core principle: Verify the voter, protect the vote. Ballot secrecy is engineered via
              separated identity and ballot storage boundaries. Independent third-party security
              review is recommended prior to legally binding elections.
            </p>
          </div>
        </div>
        <div className="border-t border-slate-800">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-slate-400 sm:flex-row sm:px-6 lg:px-8">
            <p>&copy; {new Date().getFullYear()} iVote Platform. All rights reserved.</p>
            <p>Multi-Institution Online Voting Management SaaS</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
