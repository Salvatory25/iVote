import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarClock,
  Lock,
  Plus,
  UserCheck,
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
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { fetchInstitutionDashboard } from './api';
import { formatDateTime } from '@/lib/utils';

export function InstitutionDashboardPage() {
  const { activeMembership, profile } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const dashboardQuery = useQuery({
    queryKey: ['institution', institutionId, 'dashboard'],
    queryFn: () => fetchInstitutionDashboard(institutionId!),
    enabled: Boolean(institutionId),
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${activeMembership.institution.name} — Dashboard`}
        description="Live institutional election readiness, voter eligibility metrics, and recent administrative activity."
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/institution/voters">Manage Voters</Link>
            </Button>
            <Button asChild>
              <Link to="/institution/elections/create">
                <Plus className="h-4 w-4" aria-hidden="true" />
                New Election
              </Link>
            </Button>
          </>
        }
      />

      {dashboardQuery.isError ? (
        <Alert variant="error">{(dashboardQuery.error as Error).message}</Alert>
      ) : null}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {dashboardQuery.isLoading
          ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 w-full" />)
          : [
              {
                label: 'Registered Voters',
                value: stats?.totalVoters ?? 0,
                sub: `${stats?.eligibleVoters ?? 0} eligible • ${stats?.pendingVoters ?? 0} pending review`,
                icon: Users,
              },
              {
                label: 'Total Elections',
                value: stats?.totalElections ?? 0,
                sub: `${stats?.activeElections ?? 0} open • ${stats?.upcomingElections ?? 0} upcoming`,
                icon: Vote,
              },
              {
                label: 'Completed Elections',
                value: stats?.completedElections ?? 0,
                sub: 'Preserved in archival records',
                icon: CalendarClock,
              },
              {
                label: 'Registered Candidates',
                value: stats?.totalCandidates ?? 0,
                sub: 'Across all institutional elections',
                icon: UserCheck,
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
            <CardTitle>Voter Register by Department</CardTitle>
            <CardDescription>Distribution of registered voters across institutional units</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {stats && stats.votersByDepartment.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.votersByDepartment}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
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

        <Card>
          <CardHeader>
            <CardTitle>Election Schedules</CardTitle>
            <CardDescription>Upcoming and active institutional election windows</CardDescription>
          </CardHeader>
          <CardContent>
            {stats && stats.upcomingSchedule.length > 0 ? (
              <div className="divide-y divide-border-subtle text-sm">
                {stats.upcomingSchedule.map((elec) => (
                  <div key={elec.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-medium text-ink-primary">{elec.title}</p>
                      <p className="text-xs text-ink-secondary">
                        <code>{elec.reference_code}</code> • Opens {formatDateTime(elec.voting_opens_at)}
                      </p>
                    </div>
                    <Badge variant={elec.status === 'open' ? 'success' : 'primary'}>
                      {elec.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-ink-secondary">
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
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Administrative Activities</CardTitle>
            <CardDescription>Append-only institutional audit events</CardDescription>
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Confidentiality Policy
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-ink-secondary">
            This dashboard displays aggregate voter readiness and turnout metrics only. Individual
            ballot selections are cryptographically separated and are never exposed to institutional
            administrators.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
