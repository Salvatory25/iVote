import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import * as XLSX from 'xlsx';
import { Bell, Download, FileSpreadsheet, Printer, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { InstitutionLogoUploader } from '@/components/institution/InstitutionLogoUploader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { fetchEligibleVoters, fetchInstitutionProfile } from '@/features/institution/api';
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

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function printBrandedPdfReport(params: {
  institutionName: string;
  institutionLogoUrl: string | null;
  reportTitle: string;
  subtitle: string;
  headers: string[];
  rows: string[][];
}) {
  if (params.rows.length === 0) {
    toast.error('No records available to print');
    return;
  }
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) {
    toast.error('Please allow pop-ups in your browser to print official PDF reports.');
    return;
  }
  const ivoteLogoUrl = `${window.location.origin}/ivote-logo.png`;
  const logoHtml = params.institutionLogoUrl
    ? `<img src="${escapeHtml(params.institutionLogoUrl)}" alt="Institution Logo" style="height:64px;width:64px;object-fit:contain;border:1px solid #E2E8F0;border-radius:10px;padding:4px;background:#FFFFFF;" />`
    : '';

  const theadHtml = params.headers
    .map(
      (h) =>
        `<th style="padding:8px 10px;border:1px solid #CBD5E1;text-align:left;background:#F1F5F9;font-size:12px;">${escapeHtml(h)}</th>`
    )
    .join('');
  const tbodyHtml = params.rows
    .map(
      (r) =>
        `<tr>${r
          .map(
            (cell) =>
              `<td style="padding:7px 10px;border:1px solid #CBD5E1;font-size:12px;">${escapeHtml(cell)}</td>`
          )
          .join('')}</tr>`
    )
    .join('');

  win.document.write(`<!doctype html>
    <html>
      <head>
        <title>${escapeHtml(params.reportTitle)} — ${escapeHtml(params.institutionName)}</title>
      </head>
      <body style="font-family:Inter,Arial,sans-serif;color:#111827;padding:32px;max-width:920px;margin:0 auto;">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:16px;border-bottom:2px solid #133D36;padding-bottom:16px;margin-bottom:20px;">
          <div style="display:flex;align-items:center;gap:14px;">
            ${logoHtml}
            <div>
              <p style="margin:0;font-size:12px;letter-spacing:0.8px;text-transform:uppercase;color:#133D36;font-weight:700;">
                ${escapeHtml(params.institutionName)}
              </p>
              <h1 style="margin:4px 0 2px;font-size:22px;color:#0F172A;">${escapeHtml(params.reportTitle)}</h1>
              <p style="margin:0;font-size:12px;color:#475569;">${escapeHtml(params.subtitle)}</p>
            </div>
          </div>
          <div style="text-align:right;">
            <img src="${escapeHtml(ivoteLogoUrl)}" alt="iVote" style="height:34px;object-fit:contain;" />
            <p style="margin:4px 0 0;font-size:11px;color:#64748B;">Generated ${escapeHtml(new Date().toLocaleString())}</p>
          </div>
        </div>
        <table style="width:100%;border-collapse:collapse;">
          <thead><tr>${theadHtml}</tr></thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:44px;font-size:12px;color:#334155;">
          <div style="border-top:1px solid #334155;padding-top:8px;">Prepared &amp; Verified By (Name, Signature &amp; Date)</div>
          <div style="border-top:1px solid #334155;padding-top:8px;">Institution / Electoral Commission Stamp &amp; Approval</div>
        </div>
      </body>
    </html>`);
  win.document.close();
  win.focus();
  win.print();
}

export function InstitutionReportsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const profileQuery = useQuery({
    queryKey: ['institution', institutionId, 'profile'],
    queryFn: () => fetchInstitutionProfile(institutionId!),
    enabled: Boolean(institutionId),
  });

  const institutionName =
    profileQuery.data?.institution.name ?? activeMembership?.institution.name ?? 'Institution';
  const institutionLogoUrl = profileQuery.data?.profile?.logo_url ?? null;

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
        description="Upload your official institution logo and export branded PDF or Excel reports for voter registers, elections, and candidates. Secret ballots are never exposed."
      />

      <Card>
        <CardHeader>
          <CardTitle>Official Report Branding</CardTitle>
          <CardDescription>
            Upload your university or organization logo once — it automatically appears on every
            printable PDF report, results certificate, and student ballot page.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InstitutionLogoUploader
            institutionId={institutionId}
            institutionName={institutionName}
            compact
          />
        </CardContent>
      </Card>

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
          <CardContent className="space-y-2.5">
            <Button
              className="w-full"
              onClick={() =>
                printBrandedPdfReport({
                  institutionName,
                  institutionLogoUrl,
                  reportTitle: 'Official Eligible Voter Register',
                  subtitle: `Total Registered Voters: ${votersQuery.data?.length ?? 0}`,
                  headers: ['#', 'Reg. Number', 'Full Name', 'Department / Faculty', 'Status'],
                  rows: (votersQuery.data ?? []).map((v, i) => [
                    String(i + 1),
                    v.registration_number,
                    v.full_name,
                    [v.faculty, v.department].filter(Boolean).join(' / ') || '—',
                    v.eligibility_status,
                  ]),
                })
              }
            >
              <Printer className="h-4 w-4" /> Official PDF Report
            </Button>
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
          <CardContent className="space-y-2.5">
            <Button
              className="w-full"
              onClick={() =>
                printBrandedPdfReport({
                  institutionName,
                  institutionLogoUrl,
                  reportTitle: 'Official Elections Summary Report',
                  subtitle: `Total Elections: ${electionsQuery.data?.length ?? 0}`,
                  headers: ['Reference', 'Election Title', 'Category', 'Status', 'Voting Closes'],
                  rows: (electionsQuery.data ?? []).map((e) => [
                    e.reference_code,
                    e.title,
                    e.category,
                    e.status,
                    formatDateTime(e.voting_closes_at),
                  ]),
                })
              }
            >
              <Printer className="h-4 w-4" /> Official PDF Report
            </Button>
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
          <CardContent className="space-y-2.5">
            <Button
              className="w-full"
              onClick={() =>
                printBrandedPdfReport({
                  institutionName,
                  institutionLogoUrl,
                  reportTitle: 'Official Candidates Directory',
                  subtitle: `Total Registered Candidates / Tickets: ${candidatesQuery.data?.length ?? 0}`,
                  headers: ['Candidate / Ticket', 'Reg. Number', 'Election', 'Position', 'Status'],
                  rows: (candidatesQuery.data ?? []).map((c) => [
                    c.running_mate_name
                      ? `${c.full_name} & ${c.running_mate_name}`
                      : c.full_name,
                    c.registration_number ?? '—',
                    c.elections?.title ?? '—',
                    c.election_positions?.title ?? '—',
                    c.status,
                  ]),
                })
              }
            >
              <Printer className="h-4 w-4" /> Official PDF Report
            </Button>
            <Button
              className="w-full"
              variant="outline"
              onClick={() =>
                exportToExcel(
                  (candidatesQuery.data ?? []).map((c) => ({
                    CandidateName: c.full_name,
                    RunningMate: c.running_mate_name ?? '',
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
