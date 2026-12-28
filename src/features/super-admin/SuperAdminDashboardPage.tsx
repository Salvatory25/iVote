import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPlatformAuditLogs, fetchPlatformOverview } from './api';
import { formatDateTime } from '@/lib/utils';

const SECTOR_COLORS = ['#133D36', '#0F766E', '#65A30D', '#059669', '#D97706', '#5B6B67'];
const LIFECYCLE_COLORS: Record<string, string> = {
  open: '#16A34A',
  published: '#0F766E',
  draft: '#5B6B67',
  closed: '#D97706',
  tallied: '#65A30D',
  results_published: '#133D36',
  cancelled: '#DC2626',
};

export function SuperAdminDashboardPage() {
  const overviewQuery = useQuery({
    queryKey: ['super-admin', 'overview'],
    queryFn: fetchPlatformOverview,
    refetchInterval: 30_000,
  });

  const auditQuery = useQuery({
    queryKey: ['super-admin', 'audit-recent'],
    queryFn: fetchPlatformAuditLogs,
  });

  const stats = overviewQuery.data;

  const institutionHealthData = stats
    ? [
        { name: 'Active', value: stats.activeInstitutions, color: '#133D36' },
        { name: 'Pending Approval', value: stats.pendingInstitutions, color: '#D97706' },
        { name: 'Suspended', value: stats.suspendedInstitutions, color: '#DC2626' },
      ].filter((item) => item.value > 0)
    : [];

  return (
    <div className="space-y-6">
      {/* Executive Super Admin Hero Banner */}
      <div className="rounded-2xl bg-[#133D36] p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9F95B] px-3 py-0.5 text-[11px] font-bold text-[#133D36]">
              Platform Governance Console
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
              iVote Super Admin Overview
            </h1>
            <p className="mt-1 text-sm text-[#C8D8D4]">
              Real-time command center across all institutions, elections, subscriptions, and
              security telemetry.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              size="sm"
              className="bg-[#D9F95B] font-semibold text-[#133D36] hover:bg-[#cceb4e]"
              asChild
            >
              <Link to="/super-admin/institutions">Manage Institutions</Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              asChild
            >
              <Link to="/super-admin/subscriptions">Subscriptions</Link>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
              asChild
            >
              <Link to="/super-admin/audit">Platform Audit</Link>
            </Button>
          </div>
        </div>
      </div>

      {overviewQuery.isError ? (
        <Alert variant="error" title="Could not load platform metrics">
          {(overviewQuery.error as Error).message}
        </Alert>
      ) : null}

      {stats && stats.pendingInstitutions > 0 ? (
        <Alert variant="warning" title="Pending Institution Approvals">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>
              <strong>{stats.pendingInstitutions}</strong> institution registration(s) are awaiting
              your verification and approval.
            </span>
            <Button size="sm" variant="secondary" asChild>
              <Link to="/super-admin/institutions">Review Queue</Link>
            </Button>
          </div>
        </Alert>
      ) : null}

      {/* Modern KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewQuery.isLoading
          ? Array.from({ length: 4 }).map((_, idx) => <Skeleton key={idx} className="h-32 w-full rounded-xl" />)
          : [
              {
                label: 'Total Institutions',
                value: (stats?.totalInstitutions ?? 0).toLocaleString(),
                sub: `${stats?.activeInstitutions ?? 0} active • ${stats?.pendingInstitutions ?? 0} pending`,
                icon: Building2,
                chipBg: 'bg-emerald-50 text-[#133D36]',
                to: '/super-admin/institutions',
              },
              {
                label: 'Registered Accounts',
                value: (stats?.totalUsers ?? 0).toLocaleString(),
                sub: `${stats?.superAdmins ?? 0} Super Admin(s)`,
                icon: Users,
                chipBg: 'bg-surface-muted text-brand-primary',
                to: '/super-admin/users',
              },
              {
                label: 'Total Elections',
                value: (stats?.totalElections ?? 0).toLocaleString(),
                sub: `${stats?.activeElections ?? 0} open • ${stats?.completedElections ?? 0} completed`,
                icon: Vote,
                chipBg: 'bg-teal-50 text-teal-700',
                to: '/super-admin/analytics',
              },
              {
                label: 'Active Subscriptions',
                value: (stats?.activeSubscriptions ?? 0).toLocaleString(),
                sub: `${stats?.suspendedInstitutions ?? 0} suspended institutions`,
                icon: CreditCard,
                chipBg: 'bg-amber-50 text-amber-700',
                to: '/super-admin/subscriptions',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.label} to={item.to} className="group block">
                  <Card className="h-full rounded-xl border-border-subtle transition-all hover:border-[#133D36]/40 hover:shadow-md">
                    <CardContent className="p-5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                          {item.label}
                        </span>
                        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${item.chipBg}`}>
                          <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                        </span>
                      </div>
                      <div className="mt-3 flex items-baseline justify-between">
                        <p className="text-3xl font-bold tabular-nums tracking-tight text-brand-navy">
                          {item.value}
                        </p>
                        <ArrowUpRight className="h-4 w-4 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#133D36]" />
                      </div>
                      <p className="mt-1.5 text-xs text-ink-secondary">{item.sub}</p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
      </div>

      {/* Modern Charts Grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Donut Chart: Institution Health */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Institution Status</CardTitle>
            <CardDescription>Verified vs pending &amp; suspended tenants</CardDescription>
          </CardHeader>
          <CardContent>
            {institutionHealthData.length > 0 ? (
              <div className="flex flex-col items-center">
                <div className="relative h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={institutionHealthData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {institutionHealthData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#133D36',
                          border: 'none',
                          borderRadius: '10px',
                          color: '#FFFFFF',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: '#F8FAFC' }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold tabular-nums text-brand-navy">
                      {stats?.totalInstitutions ?? 0}
                    </span>
                    <span className="text-[11px] font-medium text-ink-secondary">Institutions</span>
                  </div>
                </div>
                <div className="mt-3 w-full space-y-2">
                  {institutionHealthData.map((item) => (
                    <div
                      key={item.name}
                      className="flex items-center justify-between rounded-lg bg-surface-page px-3 py-1.5 text-xs"
                    >
                      <span className="flex items-center gap-2 font-medium text-ink-primary">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.name}
                      </span>
                      <span className="font-mono font-semibold text-brand-navy">{item.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-52 items-center justify-center text-sm text-ink-secondary">
                No institutional records yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Horizontal Bar Chart: Institutions by Sector */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Institutions by Sector</CardTitle>
            <CardDescription>Organizations across universities, SACCOs &amp; associations</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stats && stats.institutionsByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.institutionsByCategory}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 6, bottom: 4 }}
                >
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={92}
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 500 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: '#EEF3F1' }}
                    contentStyle={{
                      backgroundColor: '#133D36',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#F8FAFC' }}
                  />
                  <Bar dataKey="count" name="Institutions" radius={[0, 8, 8, 0]} barSize={20}>
                    {stats.institutionsByCategory.map((entry, i) => (
                      <Cell key={entry.category} fill={SECTOR_COLORS[i % SECTOR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink-secondary">
                No institutional records yet.
              </div>
            )}
          </CardContent>
        </Card>

        {/* Elections Lifecycle Chart */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Elections by Stage</CardTitle>
            <CardDescription>Platform election lifecycle (zero ballot disclosure)</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stats && stats.electionsByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.electionsByStatus} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: '#EEF3F1' }}
                    contentStyle={{
                      backgroundColor: '#133D36',
                      border: 'none',
                      borderRadius: '10px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                    itemStyle={{ color: '#F8FAFC' }}
                  />
                  <Bar dataKey="count" name="Elections" radius={[8, 8, 0, 0]} barSize={32}>
                    {stats.electionsByStatus.map((entry) => (
                      <Cell
                        key={entry.status}
                        fill={LIFECYCLE_COLORS[entry.status] ?? '#133D36'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink-secondary">
                No elections created yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Security & Ballot Isolation Notice + Recent Audit */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Platform Activity</CardTitle>
              <CardDescription>Latest append-only administrative and security events</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/super-admin/audit">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {auditQuery.isLoading ? (
              <Skeleton className="h-32 w-full" />
            ) : (auditQuery.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-ink-secondary">No audit events recorded yet.</p>
            ) : (
              <div className="divide-y divide-border-subtle text-sm">
                {(auditQuery.data ?? []).slice(0, 6).map((log) => (
                  <div key={log.id} className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <p className="font-medium text-ink-primary">{log.event_type}</p>
                      <p className="text-xs text-ink-secondary">
                        {log.event_ref} • {log.resource_type}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={log.outcome === 'success' ? 'success' : 'error'}>
                        {log.outcome}
                      </Badge>
                      <span className="text-xs text-ink-secondary">
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-[#133D36]/20 bg-[#EEF3F1]/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#133D36]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Ballot Secrecy Boundary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-[#384945]">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
              <p>Full administrative control over institutions, plans, users, and platform health.</p>
            </div>
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <p>
                Individual secret ballots remain cryptographically isolated and cannot be viewed
                even by Super Administrators.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
