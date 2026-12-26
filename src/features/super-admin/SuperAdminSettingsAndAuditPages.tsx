import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  fetchPlatformAuditLogs,
  fetchPlatformOverview,
  fetchPlatformSettings,
  updatePlatformSetting,
} from './api';
import { formatDateTime } from '@/lib/utils';

export function SuperAdminAuditPage() {
  const [search, setSearch] = useState('');
  const auditQuery = useQuery({
    queryKey: ['super-admin', 'audit-logs'],
    queryFn: fetchPlatformAuditLogs,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (auditQuery.data ?? []).filter(
      (a) =>
        !q ||
        a.event_type.toLowerCase().includes(q) ||
        a.event_ref.toLowerCase().includes(q) ||
        a.resource_type.toLowerCase().includes(q)
    );
  }, [auditQuery.data, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Audit Logs"
        description="Tamper-evident, append-only record of administrative and security events across iVote."
      />

      {auditQuery.isError ? (
        <Alert variant="error">{(auditQuery.error as Error).message}</Alert>
      ) : null}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by event type, ref, or resource..."
          className="pl-9"
        />
      </div>

      {auditQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No audit events found"
          description="Platform audit events will appear here as administrative actions occur."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Event Type</th>
                  <th className="px-4 py-3">Resource</th>
                  <th className="px-4 py-3">Outcome</th>
                  <th className="px-4 py-3">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((log) => (
                  <tr key={log.id}>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">
                      {log.event_ref}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink-primary">{log.event_type}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {log.resource_type}
                      {log.resource_id ? ` (${log.resource_id.slice(0, 8)}...)` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={log.outcome === 'success' ? 'success' : 'error'}>
                        {log.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {formatDateTime(log.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

export function SuperAdminSettingsPage() {
  const queryClient = useQueryClient();
  const settingsQuery = useQuery({
    queryKey: ['super-admin', 'settings'],
    queryFn: fetchPlatformSettings,
  });

  const updateMutation = useMutation({
    mutationFn: ({ key, value }: { key: string; value: unknown }) =>
      updatePlatformSetting(key, value),
    onSuccess: () => {
      toast.success('Platform setting saved');
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'settings'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Settings"
        description="Global operational controls managed exclusively by Super Administrators."
      />

      {settingsQuery.isError ? (
        <Alert variant="error">{(settingsQuery.error as Error).message}</Alert>
      ) : null}

      {settingsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="space-y-4">
          {(settingsQuery.data ?? []).map((setting) => {
            const isBool = typeof setting.value === 'boolean';
            const isNum = typeof setting.value === 'number';
            return (
              <Card key={setting.key}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div>
                    <p className="font-mono text-sm font-semibold text-ink-primary">{setting.key}</p>
                    {setting.description ? (
                      <p className="mt-1 text-xs text-ink-secondary">{setting.description}</p>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-3">
                    {isBool ? (
                      <Button
                        size="sm"
                        variant={setting.value ? 'primary' : 'outline'}
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({ key: setting.key, value: !setting.value })
                        }
                      >
                        {setting.value ? 'Enabled' : 'Disabled'}
                      </Button>
                    ) : isNum ? (
                      <form
                        className="flex items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const formData = new FormData(e.currentTarget);
                          const nextVal = Number(formData.get('numVal'));
                          if (!Number.isNaN(nextVal) && nextVal >= 1) {
                            updateMutation.mutate({ key: setting.key, value: nextVal });
                          }
                        }}
                      >
                        <Input
                          name="numVal"
                          type="number"
                          min={1}
                          defaultValue={setting.value as number}
                          className="h-8 w-24 text-xs"
                        />
                        <Button type="submit" size="sm" variant="outline" disabled={updateMutation.isPending}>
                          Save
                        </Button>
                      </form>
                    ) : (
                      <code className="rounded border border-border-subtle bg-surface-page px-3 py-1.5 text-xs">
                        {JSON.stringify(setting.value)}
                      </code>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function SuperAdminAnalyticsPage() {
  const overviewQuery = useQuery({
    queryKey: ['super-admin', 'overview'],
    queryFn: fetchPlatformOverview,
  });

  const stats = overviewQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Analytics"
        description="Aggregate non-ballot SaaS metrics across all active institutions."
      />

      {overviewQuery.isError ? (
        <Alert variant="error">{(overviewQuery.error as Error).message}</Alert>
      ) : null}

      {overviewQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Institutional Health</CardTitle>
              <CardDescription>Active vs pending vs suspended</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Active</span>
                <strong>{stats?.activeInstitutions ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Pending Approval</span>
                <strong>{stats?.pendingInstitutions ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Suspended</span>
                <strong>{stats?.suspendedInstitutions ?? 0}</strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Election Throughput</CardTitle>
              <CardDescription>Lifecycle totals platform-wide</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Total Created</span>
                <strong>{stats?.totalElections ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Currently Open</span>
                <strong>{stats?.activeElections ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Completed / Published</span>
                <strong>{stats?.completedElections ?? 0}</strong>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Account Coverage</CardTitle>
              <CardDescription>Registered platform identities</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-ink-secondary">Total Users</span>
                <strong>{stats?.totalUsers ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Super Administrators</span>
                <strong>{stats?.superAdmins ?? 0}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-secondary">Active Subscriptions</span>
                <strong>{stats?.activeSubscriptions ?? 0}</strong>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
