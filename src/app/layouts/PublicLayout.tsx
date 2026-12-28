import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, ShieldCheck, X } from 'lucide-react';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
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
    <div className="flex min-h-screen flex-col bg-[#F9FBFA] text-[#0E1715]">
      <header className="sticky top-0 z-40 border-b border-[#E5ECE9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="iVote Home" className="inline-flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#133D36] text-[#D9F95B]">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-[#0E1715]">iVote</span>
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  isActive
                    ? 'text-sm font-semibold text-[#133D36]'
                    : 'text-sm font-medium text-[#5B6B67] transition-colors hover:text-[#0E1715]'
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <LanguageSwitcher />
            <Link
              to="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-[#0E1715] transition-colors hover:bg-[#EEF3F1]"
            >
              {t('nav.signIn')}
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-[#133D36] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#0E2F2A]"
            >
              {t('nav.getStarted')}
            </Link>
          </div>

          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg border border-[#DCE5E1] p-2 text-[#5B6B67] md:hidden"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen ? (
          <div className="border-t border-[#E5ECE9] bg-white px-4 py-4 md:hidden">
            <nav className="flex flex-col space-y-2" aria-label="Mobile navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#5B6B67] hover:bg-[#EEF3F1] hover:text-[#0E1715]"
                >
                  {item.label}
                </NavLink>
              ))}
              <div className="flex items-center gap-2 border-t border-[#E5ECE9] pt-3">
                <LanguageSwitcher />
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg border border-[#DCE5E1] px-3 py-2 text-center text-sm font-medium text-[#0E1715]"
                >
                  {t('nav.signIn')}
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 rounded-lg bg-[#133D36] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  {t('nav.getStarted')}
                </Link>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t border-[#1D4E46] bg-[#133D36] text-[#C8D8D4]">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#D9F95B] text-[#133D36]">
                <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <span className="text-base font-bold tracking-tight text-white">iVote</span>
            </div>
            <p className="text-sm leading-relaxed text-[#A8BEB9]">
              {t('brand.tagline')} {t('footer.desc')}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('footer.platform')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/features" className="hover:text-[#D9F95B]">{t('nav.features')}</Link></li>
              <li><Link to="/how-it-works" className="hover:text-[#D9F95B]">{t('nav.howItWorks')}</Link></li>
              <li><Link to="/security" className="hover:text-[#D9F95B]">{t('nav.security')}</Link></li>
              <li><Link to="/pricing" className="hover:text-[#D9F95B]">{t('nav.pricing')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('footer.access')}
            </h3>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link to="/register" className="hover:text-[#D9F95B]">{t('footer.registerInst')}</Link></li>
              <li><Link to="/login" className="hover:text-[#D9F95B]">{t('footer.adminSignIn')}</Link></li>
              <li><Link to="/verify-receipt" className="hover:text-[#D9F95B]">Verify Ballot Receipt</Link></li>
              <li><Link to="/about" className="hover:text-[#D9F95B]">{t('footer.about')}</Link></li>
              <li><Link to="/terms" className="hover:text-[#D9F95B]">Terms &amp; Conditions</Link></li>
              <li><Link to="/contact" className="hover:text-[#D9F95B]">{t('footer.contactSupport')}</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('footer.governance')}
            </h3>
            <p className="mt-3 text-xs leading-relaxed text-[#A8BEB9]">
              {t('footer.governanceText')}
            </p>
          </div>
        </div>
        <div className="border-t border-[#1D4E46]">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#9BB4AE] sm:flex-row sm:px-6 lg:px-8">
            <p>&copy; {new Date().getFullYear()} {t('footer.rights')}</p>
            <p>{t('footer.subtitle')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
