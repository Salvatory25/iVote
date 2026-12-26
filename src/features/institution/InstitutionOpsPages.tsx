import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { Bell, Download, FileSpreadsheet, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { fetchEligibleVoters } from '@/features/institution/api';
import {
  fetchInstitutionAuditLogs,
  fetchInstitutionCandidates,
  fetchInstitutionElections,
  fetchInstitutionNotifications,
  fetchNotificationTemplates,
} from '@/features/elections/api';
import { formatDateTime } from '@/lib/utils';

function exportToExcel(rows: Record<string, unknown>[], sheetName: string, filename: string) {
  if (rows.length === 0) {
    toast.error('No records available to export');
    return;
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
  toast.success(`Downloaded ${filename}`);
}

export function InstitutionReportsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const votersQuery = useQuery({
    queryKey: ['institution', institutionId, 'voters'],
    queryFn: () => fetchEligibleVoters(institutionId!),
    enabled: Boolean(institutionId),
  });

  const electionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  const candidatesQuery = useQuery({
    queryKey: ['institution', institutionId, 'candidates', 'all'],
    queryFn: () => fetchInstitutionCandidates(institutionId!),
    enabled: Boolean(institutionId),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to generate reports.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Reports"
        description="Export verified Excel and CSV reports for voter registers, elections, and candidate directories. Secret ballots are never exposed."
      />

      <div className="grid gap-5 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-brand-primary" />
              Voter Register Report
            </CardTitle>
            <CardDescription>
              {votersQuery.data?.length ?? 0} registered institutional voter(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              variant="outline"
              onClick={() =>
                exportToExcel(
                  (votersQuery.data ?? []).map((v) => ({
                    RegistrationNumber: v.registration_number,
                    FullName: v.full_name,
                    Email: v.email ?? '',
                    Phone: v.phone ?? '',
                    Faculty: v.faculty ?? '',
                    Department: v.department ?? '',
                    Class: v.class_name ?? '',
                    Status: v.eligibility_status,
                  })),
                  'Voters',
                  'ivote-voter-register.xlsx'
                )
              }
            >
              <Download className="h-4 w-4" /> Export Excel (.xlsx)
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-brand-primary" />
              Elections Summary
            </CardTitle>
            <CardDescription>
              {electionsQuery.data?.length ?? 0} institutional election(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              variant="outline"
              onClick={() =>
                exportToExcel(
                  (electionsQuery.data ?? []).map((e) => ({
                    Reference: e.reference_code,
                    Title: e.title,
                    Category: e.category,
                    Status: e.status,
                    VotingOpens: e.voting_opens_at,
                    VotingCloses: e.voting_closes_at,
                    TieRule: e.tie_handling_rule,
                  })),
                  'Elections',
                  'ivote-elections-report.xlsx'
                )
              }
            >
              <Download className="h-4 w-4" /> Export Excel (.xlsx)
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-brand-primary" />
              Candidates Directory
            </CardTitle>
            <CardDescription>
              {candidatesQuery.data?.length ?? 0} registered candidate(s)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              className="w-full"
              variant="outline"
              onClick={() =>
                exportToExcel(
                  (candidatesQuery.data ?? []).map((c) => ({
                    CandidateName: c.full_name,
                    RegistrationNumber: c.registration_number ?? '',
                    Election: c.elections?.title ?? '',
                    Position: c.election_positions?.title ?? '',
                    Status: c.status,
                  })),
                  'Candidates',
                  'ivote-candidates-report.xlsx'
                )
              }
            >
              <Download className="h-4 w-4" /> Export Excel (.xlsx)
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function InstitutionAuditPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const [search, setSearch] = useState('');

  const auditQuery = useQuery({
    queryKey: ['institution', institutionId, 'audit'],
    queryFn: () => fetchInstitutionAuditLogs(institutionId!),
    enabled: Boolean(institutionId),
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

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to inspect audit logs.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Audit Trail"
        description="Tamper-evident, append-only record of all institutional administrative and security activities."
      />

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by event reference, type, or resource..."
          className="pl-9"
        />
      </div>

      {auditQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No institutional audit events yet"
          description="Audit events are automatically recorded for election creation, approvals, and administrative updates."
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
                {filtered.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-3 font-mono text-xs text-ink-secondary">{a.event_ref}</td>
                    <td className="px-4 py-3 font-medium text-ink-primary">{a.event_type}</td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">{a.resource_type}</td>
                    <td className="px-4 py-3">
                      <Badge variant={a.outcome === 'success' ? 'success' : 'error'}>
                        {a.outcome}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {formatDateTime(a.created_at)}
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

export function InstitutionNotificationsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const templatesQuery = useQuery({
    queryKey: ['institution', institutionId, 'notification-templates'],
    queryFn: () => fetchNotificationTemplates(institutionId!),
    enabled: Boolean(institutionId),
  });

  const logsQuery = useQuery({
    queryKey: ['institution', institutionId, 'notifications'],
    queryFn: () => fetchInstitutionNotifications(institutionId!),
    enabled: Boolean(institutionId),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage notifications.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications & Bilingual Templates"
        description="Review English and Swahili Email/SMS templates for voter OTPs, receipts, and result announcements."
      />

      <Card>
        <CardHeader>
          <CardTitle>Active Notification Templates (EN &amp; SW)</CardTitle>
          <CardDescription>
            Confidential ballot selections are never transmitted in notifications.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {templatesQuery.isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <div className="divide-y divide-border-subtle text-sm">
              {(templatesQuery.data ?? []).map((tpl) => (
                <div key={tpl.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-ink-primary">
                      {tpl.code}
                    </span>
                    <Badge variant="primary">{tpl.channel.toUpperCase()}</Badge>
                    <Badge variant="neutral">{tpl.language.toUpperCase()}</Badge>
                  </div>
                  {tpl.subject ? (
                    <p className="mt-1 text-xs font-medium text-ink-primary">{tpl.subject}</p>
                  ) : null}
                  <p className="mt-1 text-xs text-ink-secondary">{tpl.body}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-brand-primary" />
            Recent Dispatched Notifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(logsQuery.data?.length ?? 0) === 0 ? (
            <p className="text-sm text-ink-secondary">No notifications dispatched yet.</p>
          ) : (
            <div className="divide-y divide-border-subtle text-sm">
              {(logsQuery.data ?? []).map((n) => (
                <div key={n.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-ink-primary">{n.subject || n.channel}</p>
                    <p className="text-xs text-ink-secondary">{n.recipient}</p>
                  </div>
                  <Badge variant={n.status === 'sent' ? 'success' : 'neutral'}>{n.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
