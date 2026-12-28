import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Activity,
  ArrowUpRight,
  Building2,
  CalendarClock,
  FileBarChart2,
  Lock,
  Plus,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react';
import {
  Area,
  AreaChart,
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
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { fetchInstitutionDashboard } from './api';
import { formatDateTime } from '@/lib/utils';

const DEPT_COLORS = ['#133D36', '#0F766E', '#15803D', '#65A30D', '#0D9488', '#059669', '#4D7C0F', '#5B6B67'];

function TurnoutRadialGauge({ percentage, ballotsCast, totalEligible }: { percentage: number; ballotsCast: number; totalEligible: number }) {
  const clamped = Math.min(100, Math.max(0, percentage));
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm">
      <div className="relative h-20 w-20 shrink-0">
        <svg className="h-20 w-20 -rotate-90" viewBox="0 0 92 92">
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="8"
          />
          <circle
            cx="46"
            cy="46"
            r={radius}
            fill="none"
            stroke="#D9F95B"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-bold tabular-nums text-white">{clamped}%</span>
        </div>
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-[#D9F95B]">
          Live Participation
        </p>
        <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
          {ballotsCast.toLocaleString()} / {totalEligible.toLocaleString()} Ballots
        </p>
        <p className="text-[11px] text-[#C8D8D4]">Secret &amp; verified turnout</p>
      </div>
    </div>
  );
}

export function InstitutionDashboardPage() {
  const { activeMembership, profile } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const dashboardQuery = useQuery({
    queryKey: ['institution', institutionId, 'dashboard'],
    queryFn: () => fetchInstitutionDashboard(institutionId!),
    enabled: Boolean(institutionId),
    refetchInterval: 30_000,
  });

  if (!institutionId) {
    return (
      <EmptyState
        icon={Building2}
        title="No Active Institution Selected"
        description={
          profile?.is_super_admin
            ? 'Provision or approve an institution in Super Admin first, then select it from the sidebar.'
            : 'Your account is not yet assigned to an active institution.'
        }
        action={
          profile?.is_super_admin ? (
            <Button asChild>
              <Link to="/super-admin/institutions">Go to Super Admin Institutions</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  const stats = dashboardQuery.data;
  const eligibilityPct =
    stats && stats.totalVoters > 0
      ? Math.round((stats.eligibleVoters / stats.totalVoters) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Executive Hero Banner */}
      <div className="rounded-2xl bg-[#133D36] p-6 text-white shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/20 bg-white p-1.5">
              {stats?.logoUrl ? (
                <img
                  src={stats.logoUrl}
                  alt={activeMembership.institution.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <Building2 className="h-7 w-7 text-[#133D36]" aria-hidden="true" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#D9F95B] px-2.5 py-0.5 text-[11px] font-bold text-[#133D36]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#133D36]" />
                  {stats && stats.activeElections > 0
                    ? `${stats.activeElections} Live Election${stats.activeElections > 1 ? 's' : ''}`
                    : 'Console Ready'}
                </span>
                <span className="text-xs text-[#A8BEB9]">Institution Control Center</span>
              </div>
              <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-white">
                {activeMembership.institution.name}
              </h1>
              <p className="mt-1 text-sm text-[#C8D8D4]">
                Real-time voter readiness, election participation analytics, and audit oversight.
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Button
                  size="sm"
                  className="bg-[#D9F95B] font-semibold text-[#133D36] hover:bg-[#cceb4e]"
                  asChild
                >
                  <Link to="/institution/elections/create">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    New Election
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  asChild
                >
                  <Link to="/institution/voters">Manage Voters</Link>
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                  asChild
                >
                  <Link to="/institution/reports">
                    <FileBarChart2 className="h-4 w-4" aria-hidden="true" />
                    Official Reports
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          <TurnoutRadialGauge
            percentage={stats?.participationRate ?? 0}
            ballotsCast={stats?.ballotsCastTotal ?? 0}
            totalEligible={stats?.eligibleAssignedTotal ?? 0}
          />
        </div>
      </div>

      {dashboardQuery.isError ? (
        <Alert variant="error">{(dashboardQuery.error as Error).message}</Alert>
      ) : null}

      {/* Modern KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardQuery.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
          : [
              {
                label: 'Registered Voters',
                value: (stats?.totalVoters ?? 0).toLocaleString(),
                sub: `${eligibilityPct}% verified eligible (${stats?.eligibleVoters ?? 0})`,
                icon: Users,
                chipBg: 'bg-emerald-50 text-[#133D36]',
                to: '/institution/voters',
              },
              {
                label: 'Total Elections',
                value: (stats?.totalElections ?? 0).toLocaleString(),
                sub: `${stats?.activeElections ?? 0} open now • ${stats?.upcomingElections ?? 0} upcoming`,
                icon: Vote,
                chipBg: 'bg-surface-muted text-brand-primary',
                to: '/institution/elections',
              },
              {
                label: 'Registered Candidates',
                value: (stats?.totalCandidates ?? 0).toLocaleString(),
                sub: 'Approved & competing across ballots',
                icon: UserCheck,
                chipBg: 'bg-teal-50 text-teal-700',
                to: '/institution/candidates',
              },
              {
                label: 'Completed Elections',
                value: (stats?.completedElections ?? 0).toLocaleString(),
                sub: 'Sealed & archived for audit',
                icon: CalendarClock,
                chipBg: 'bg-slate-100 text-slate-700',
                to: '/institution/reports',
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

      {/* Primary Modern Graphs Row: Smooth Area Trend + Eligibility Donut */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="h-4.5 w-4.5 text-[#133D36]" aria-hidden="true" />
                Voter Registration &amp; Ballot Activity Trend
              </CardTitle>
              <CardDescription>
                Daily momentum of voter onboarding and verified ballot submissions
              </CardDescription>
            </div>
            <div className="hidden items-center gap-3 text-xs sm:flex">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                <span className="h-2.5 w-2.5 rounded-full bg-[#133D36]" /> Voters Added
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-ink-secondary">
                <span className="h-2.5 w-2.5 rounded-full bg-[#65A30D]" /> Ballots Cast
              </span>
            </div>
          </CardHeader>
          <CardContent className="h-72">
            {stats && stats.activityTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.activityTrend} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="ivoteVotersGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#133D36" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#133D36" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="ivoteBallotsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#65A30D" stopOpacity={0.32} />
                      <stop offset="95%" stopColor="#65A30D" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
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
                  <Area
                    type="monotone"
                    dataKey="voters"
                    name="Voters Added"
                    stroke="#133D36"
                    strokeWidth={2.5}
                    fill="url(#ivoteVotersGrad)"
                    activeDot={{ r: 5, fill: '#D9F95B', stroke: '#133D36', strokeWidth: 2 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="ballots"
                    name="Ballots Cast"
                    stroke="#65A30D"
                    strokeWidth={2.5}
                    fill="url(#ivoteBallotsGrad)"
                    activeDot={{ r: 5, fill: '#D9F95B', stroke: '#133D36', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-ink-secondary">
                <p>Import voters or open an election to see live activity trends.</p>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/institution/voters">Import Voter Register</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Interactive Donut Chart: Voter Eligibility */}
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Voter Eligibility Health</CardTitle>
            <CardDescription>Verified register readiness breakdown</CardDescription>
          </CardHeader>
          <CardContent>
            {stats && stats.voterStatusBreakdown.length > 0 ? (
              <div className="flex flex-col items-center">
                <div className="relative h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={stats.voterStatusBreakdown}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={78}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {stats.voterStatusBreakdown.map((entry) => (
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
                      {stats.totalVoters.toLocaleString()}
                    </span>
                    <span className="text-[11px] font-medium text-ink-secondary">Total Voters</span>
                  </div>
                </div>
                <div className="mt-3 w-full space-y-2">
                  {stats.voterStatusBreakdown.map((item) => {
                    const pct =
                      stats.totalVoters > 0
                        ? Math.round((item.value / stats.totalVoters) * 100)
                        : 0;
                    return (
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
                        <span className="font-mono font-semibold text-brand-navy">
                          {item.value.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex h-56 items-center justify-center text-sm text-ink-secondary">
                No voter records yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Secondary Row: Horizontal Department Bar Chart + Active Election Schedule */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="rounded-xl">
          <CardHeader>
            <CardTitle>Voter Distribution by Department / Faculty</CardTitle>
            <CardDescription>Top institutional units ranked by registered voters</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {stats && stats.votersByDepartment.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.votersByDepartment}
                  layout="vertical"
                  margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                >
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="department"
                    width={110}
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
                  <Bar dataKey="count" name="Voters" radius={[0, 8, 8, 0]} barSize={20}>
                    {stats.votersByDepartment.map((entry, idx) => (
                      <Cell key={entry.department} fill={DEPT_COLORS[idx % DEPT_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-ink-secondary">
                <p>No voters imported yet.</p>
                <Button size="sm" variant="outline" asChild>
                  <Link to="/institution/voters">Import Voter Register</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Election Schedules</CardTitle>
              <CardDescription>Click any election to open live monitoring &amp; tally</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/institution/elections">View All</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {stats && stats.upcomingSchedule.length > 0 ? (
              <div className="space-y-2.5">
                {stats.upcomingSchedule.map((elec) => (
                  <Link
                    key={elec.id}
                    to={`/institution/elections/${elec.id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-page/70 p-3.5 transition-colors hover:border-[#133D36]/40 hover:bg-white"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink-primary">{elec.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        <code className="font-mono">{elec.reference_code}</code> • Closes{' '}
                        {formatDateTime(elec.voting_closes_at)}
                      </p>
                    </div>
                    <Badge variant={elec.status === 'open' ? 'success' : 'primary'}>
                      {elec.status.replace('_', ' ')}
                    </Badge>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex h-52 flex-col items-center justify-center gap-2 text-sm text-ink-secondary">
                <p>No elections scheduled yet.</p>
                <Button size="sm" asChild>
                  <Link to="/institution/elections/create">Create First Election</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity & Ballot Secrecy Assurance */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="rounded-xl lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Administrative Activities</CardTitle>
              <CardDescription>Tamper-evident institutional audit events</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/institution/audit">Full Audit Trail</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {stats && stats.recentAudit.length > 0 ? (
              <div className="divide-y divide-border-subtle text-sm">
                {stats.recentAudit.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium text-ink-primary">{item.event_type}</p>
                      <p className="text-xs text-ink-secondary">
                        {item.event_ref} • {item.resource_type}
                      </p>
                    </div>
                    <span className="text-xs text-ink-secondary">
                      {formatDateTime(item.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-secondary">No administrative audit events recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-xl border-[#133D36]/20 bg-[#EEF3F1]/60">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#133D36]">
              <Lock className="h-4 w-4" aria-hidden="true" />
              Ballot Secrecy Guarantee
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm leading-relaxed text-[#384945]">
            <p>
              This dashboard displays aggregate turnout and voter readiness only. Individual ballot
              choices are permanently separated from voter identities.
            </p>
            <p className="text-xs font-medium text-[#133D36]">
              Verify the voter. Protect the vote.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
