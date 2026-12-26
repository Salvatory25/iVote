import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  Users,
  Vote,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPlatformAuditLogs, fetchPlatformOverview } from './api';
import { formatDateTime } from '@/lib/utils';

export function SuperAdminDashboardPage() {
  const overviewQuery = useQuery({
    queryKey: ['super-admin', 'overview'],
    queryFn: fetchPlatformOverview,
  });

  const auditQuery = useQuery({
    queryKey: ['super-admin', 'audit-recent'],
    queryFn: fetchPlatformAuditLogs,
  });

  const stats = overviewQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Super Admin Platform Overview"
        description="Complete platform governance across institutions, subscriptions, elections, and security."
        actions={
          <Button asChild>
            <Link to="/super-admin/institutions">Manage Institutions</Link>
          </Button>
        }
      />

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

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {overviewQuery.isLoading
          ? Array.from({ length: 4 }).map((_, idx) => <Skeleton key={idx} className="h-28 w-full" />)
          : [
              {
                label: 'Total Institutions',
                value: stats?.totalInstitutions ?? 0,
                sub: `${stats?.activeInstitutions ?? 0} active • ${stats?.pendingInstitutions ?? 0} pending`,
                icon: Building2,
              },
              {
                label: 'Registered Accounts',
                value: stats?.totalUsers ?? 0,
                sub: `${stats?.superAdmins ?? 0} Super Admin(s)`,
                icon: Users,
              },
              {
                label: 'Total Elections',
                value: stats?.totalElections ?? 0,
                sub: `${stats?.activeElections ?? 0} open • ${stats?.completedElections ?? 0} completed`,
                icon: Vote,
              },
              {
                label: 'Active Subscriptions',
                value: stats?.activeSubscriptions ?? 0,
                sub: `${stats?.suspendedInstitutions ?? 0} suspended institutions`,
                icon: CreditCard,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label}>
                  <CardContent className="p-5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-ink-secondary">{item.label}</span>
                      <Icon className="h-4 w-4 text-brand-primary" aria-hidden="true" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-brand-navy">{item.value}</p>
                    <p className="mt-1 text-xs text-ink-secondary">{item.sub}</p>
                  </CardContent>
                </Card>
              );
            })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Institutions by Category</CardTitle>
            <CardDescription>Distribution of registered organizations across sectors</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stats && stats.institutionsByCategory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.institutionsByCategory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-ink-secondary">
                No institutional records yet.
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Elections by Lifecycle Status</CardTitle>
            <CardDescription>Aggregate platform election volume (zero ballot disclosure)</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stats && stats.electionsByStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.electionsByStatus}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="status" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#0F172A" radius={[4, 4, 0, 0]} />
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
        <Card className="lg:col-span-2">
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Ballot Secrecy Boundary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-ink-secondary">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-status-success" />
              <p>Full administrative control over institutions, plans, users, and platform health.</p>
            </div>
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-status-warning" />
              <p>
                Individual secret ballots remain cryptographically isolated in the protected ballot
                vault and cannot be viewed even by Super Administrators.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
