import * as React from 'react';
import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Clock, LogOut, Menu, RefreshCw, ShieldBan, X } from 'lucide-react';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';

export interface SidebarNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export function DashboardLayout({
  portalLabel,
  navItems,
}: {
  portalLabel: string;
  navItems: SidebarNavItem[];
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const {
    profile,
    activeMembership,
    memberships,
    setActiveInstitutionId,
    signOut,
    refreshAuthContext,
  } = useAuth();

  const isNonSuperAdminInstitutionPortal =
    !profile?.is_super_admin &&
    portalLabel !== 'Super Admin' &&
    activeMembership &&
    activeMembership.institution.status !== 'active';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-brand-navy text-white/85">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" className="flex items-center gap-2">
          <BrandLogo inverted size="sm" />
        </Link>
        <button
          type="button"
          className="rounded p-1 text-white/70 hover:text-white lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="border-b border-white/10 px-5 py-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-accent">
          {portalLabel}
        </p>
        {memberships.length > 1 ? (
          <select
            aria-label="Active institution"
            value={activeMembership?.institution_id ?? ''}
            onChange={(e) => setActiveInstitutionId(e.target.value)}
            className="mt-2 w-full rounded-lg border border-white/15 bg-brand-navySoft px-2.5 py-1.5 text-xs text-white"
          >
            {memberships.map((m) => (
              <option key={m.id} value={m.institution_id}>
                {m.institution.name}
              </option>
            ))}
          </select>
        ) : activeMembership ? (
          <p className="mt-1 truncate text-sm font-semibold text-white">
            {activeMembership.institution.name}
          </p>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Portal navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-brand-accent font-semibold text-brand-navy'
                    : 'text-white/80 hover:bg-brand-navySoft hover:text-white'
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3">
          <p className="truncate text-sm font-medium text-white">
            {profile?.full_name || profile?.email || 'Authenticated User'}
          </p>
          <p className="truncate text-xs text-white/65">{profile?.email}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="w-full border-white/20 bg-transparent text-white/90 hover:bg-brand-navySoft hover:text-white"
          onClick={() => void signOut()}
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-page">
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shrink-0">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border-subtle bg-surface-card px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md border border-border-subtle p-2 text-ink-secondary lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-4 w-4" />
            </button>
            <Badge variant="primary">{portalLabel}</Badge>
            {activeMembership?.institution.is_demo ? (
              <Badge variant="warning">DEMO TENANT</Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            {profile?.is_super_admin ? (
              <div className="hidden items-center gap-1 rounded-md border border-border-subtle bg-surface-page p-1 text-xs md:flex">
                <Link
                  to="/super-admin/dashboard"
                  className="rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary"
                >
                  Super Admin
                </Link>
                <Link
                  to="/institution/dashboard"
                  className="rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary"
                >
                  Institution
                </Link>
                <Link
                  to="/voter/dashboard"
                  className="rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary"
                >
                  Voter
                </Link>
                <Link
                  to="/auditor/dashboard"
                  className="rounded px-2 py-1 font-medium text-ink-secondary hover:bg-surface-card hover:text-ink-primary"
                >
                  Auditor
                </Link>
              </div>
            ) : null}
            <LanguageSwitcher />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          {isNonSuperAdminInstitutionPortal ? (
            <div className="mx-auto mt-10 max-w-xl rounded-lg border border-border-subtle bg-surface-card p-8 text-center">
              {activeMembership.institution.status === 'pending' ? (
                <>
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-amber-50 text-status-warning">
                    <Clock className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <Badge variant="warning">Pending Super Admin Verification</Badge>
                  <h1 className="mt-3 text-xl font-semibold text-brand-navy">
                    {activeMembership.institution.name} is Awaiting Approval
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    Your institutional registration has been received. For election security and
                    platform integrity, the iVote Super Administrator must verify and activate your
                    institution before you can create elections, import voters, or publish ballots.
                  </p>
                </>
              ) : (
                <>
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-md bg-red-50 text-status-error">
                    <ShieldBan className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <Badge variant="error">
                    Institution {activeMembership.institution.status}
                  </Badge>
                  <h1 className="mt-3 text-xl font-semibold text-brand-navy">
                    Institutional Access Suspended
                  </h1>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                    {activeMembership.institution.name} is currently{' '}
                    <strong>{activeMembership.institution.status}</strong> by the platform Super
                    Administrator. Completed election records remain preserved.
                  </p>
                  {activeMembership.institution.suspended_reason ? (
                    <div className="mt-4 rounded-md border border-red-200 bg-red-50/70 p-3 text-left text-xs text-ink-primary">
                      <strong>Reason:</strong> {activeMembership.institution.suspended_reason}
                    </div>
                  ) : null}
                </>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button variant="outline" onClick={() => void refreshAuthContext()}>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Check Status
                </Button>
                <Button variant="secondary" onClick={() => void signOut()}>
                  Sign Out
                </Button>
              </div>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
