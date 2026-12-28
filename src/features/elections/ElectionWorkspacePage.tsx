import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Lock,
  Play,
  Printer,
  Share2,
  Square,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { extractEdgeFunctionError } from '@/lib/edgeErrors';
import { fetchEligibleVoters } from '@/features/institution/api';
import {
  fetchElectionById,
  fetchElectionTurnout,
  fetchInstitutionCandidates,
  fetchInstitutionPositions,
  syncElectionEligibleVoters,
  updateElectionStatus,
  type ElectionStatus,
} from './api';
import { formatDateTime } from '@/lib/utils';

export function ElectionWorkspacePage() {
  const { id: electionId } = useParams<{ id: string }>();
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const electionQuery = useQuery({
    queryKey: ['election', electionId],
    queryFn: () => fetchElectionById(electionId!),
    enabled: Boolean(electionId),
  });

  const positionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'positions', electionId],
    queryFn: () => fetchInstitutionPositions(institutionId!, electionId),
    enabled: Boolean(institutionId && electionId),
  });

  const candidatesQuery = useQuery({
    queryKey: ['institution', institutionId, 'candidates', electionId],
    queryFn: () => fetchInstitutionCandidates(institutionId!, electionId),
    enabled: Boolean(institutionId && electionId),
  });

  const turnoutQuery = useQuery({
    queryKey: ['election', electionId, 'turnout'],
    queryFn: () => fetchElectionTurnout(electionId!),
    enabled: Boolean(electionId),
    refetchInterval: electionQuery.data?.status === 'open' ? 15_000 : false,
  });

  const votersQuery = useQuery({
    queryKey: ['institution', institutionId, 'voters'],
    queryFn: () => fetchEligibleVoters(institutionId!),
    enabled: Boolean(institutionId),
  });

  const resultsQuery = useQuery({
    queryKey: ['election', electionId, 'results'],
    queryFn: async () => {
      const [{ data: tally }, { data: results }] = await Promise.all([
        supabase
          .from('ballot_tally_records')
          .select('*')
          .eq('election_id', electionId!)
          .order('tallied_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from('election_results')
          .select('*')
          .eq('election_id', electionId!)
          .order('vote_count', { ascending: false }),
      ]);
      return { tally, results: results ?? [] };
    },
    enabled: Boolean(electionId),
  });

  const statusMutation = useMutation({
    mutationFn: (status: ElectionStatus) =>
      updateElectionStatus(electionId!, status, user?.id ?? null),
    onSuccess: (_d, status) => {
      toast.success(`Election transitioned to ${status.replace('_', ' ')}`);
      void queryClient.invalidateQueries({ queryKey: ['election', electionId] });
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const syncVotersMutation = useMutation({
    mutationFn: () => {
      const eligibleIds = (votersQuery.data ?? [])
        .filter((v) => v.eligibility_status === 'eligible')
        .map((v) => v.id);
      return syncElectionEligibleVoters(institutionId!, electionId!, eligibleIds);
    },
    onSuccess: (count) => {
      toast.success(`Synced ${count} eligible voter(s) to this election`);
      void queryClient.invalidateQueries({ queryKey: ['election', electionId, 'turnout'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const tallyMutation = useMutation({
    mutationFn: async (action: 'tally' | 'publish') => {
      const { data, error } = await supabase.functions.invoke('tally-election', {
        body: { election_id: electionId, action },
      });
      if (error || data?.error) {
        throw new Error(await extractEdgeFunctionError(error, data, 'Tally operation failed'));
      }
      return data;
    },
    onSuccess: (_data, action) => {
      toast.success(
        action === 'publish'
          ? 'Official results published!'
          : 'Verified vote tally completed successfully.'
      );
      void queryClient.invalidateQueries({ queryKey: ['election', electionId] });
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (electionQuery.isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (electionQuery.isError || !electionQuery.data) {
    return (
      <Alert variant="error">
        {(electionQuery.error as Error | null)?.message ?? 'Election not found.'}
      </Alert>
    );
  }

  const election = electionQuery.data;
  const turnout = turnoutQuery.data;
  const isLocked = ['open', 'closed', 'tallied', 'results_published'].includes(election.status);
  const votingUrl = `${window.location.origin}/vote/${encodeURIComponent(election.reference_code)}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(votingUrl);
    toast.success('Student voting link copied to clipboard');
  };

  const handlePrintPdfCertificate = () => {
    const positions = positionsQuery.data ?? [];
    const candidates = candidatesQuery.data ?? [];
    const results = resultsQuery.data?.results ?? [];
    const tally = resultsQuery.data?.tally;
    if (results.length === 0) {
      toast.error('Run verified tally before printing official results certificate.');
      return;
    }

    const sectionsHtml = positions
      .map((pos) => {
        const posRows = results.filter((r) => r.position_id === pos.id && !r.is_abstention_row);
        const rowsHtml = posRows
          .map((r) => {
            const c = candidates.find((item) => item.id === r.candidate_id);
            const outcome = r.is_winner ? 'WINNER' : r.is_tie ? 'TIE' : '—';
            return `<tr>
              <td style="padding:8px;border:1px solid #CBD5E1;">${c?.full_name ?? 'Candidate'}</td>
              <td style="padding:8px;border:1px solid #CBD5E1;text-align:right;font-family:monospace;">${r.vote_count}</td>
              <td style="padding:8px;border:1px solid #CBD5E1;text-align:right;font-family:monospace;">${r.percentage}%</td>
              <td style="padding:8px;border:1px solid #CBD5E1;font-weight:600;">${outcome}</td>
            </tr>`;
          })
          .join('');
        return `<h3 style="margin:20px 0 8px;color:#0F172A;">${pos.title}</h3>
          <table style="width:100%;border-collapse:collapse;font-size:13px;">
            <thead>
              <tr style="background:#F1F5F9;">
                <th style="padding:8px;border:1px solid #CBD5E1;text-align:left;">Candidate</th>
                <th style="padding:8px;border:1px solid #CBD5E1;text-align:right;">Votes</th>
                <th style="padding:8px;border:1px solid #CBD5E1;text-align:right;">Share</th>
                <th style="padding:8px;border:1px solid #CBD5E1;text-align:left;">Outcome</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>`;
      })
      .join('');

    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      toast.error('Allow pop-ups to print the official PDF certificate.');
      return;
    }
    win.document.write(`<!doctype html>
      <html>
        <head><title>Official Election Results — ${election.reference_code}</title></head>
        <body style="font-family:Inter,Arial,sans-serif;color:#111827;padding:36px;max-width:820px;margin:0 auto;">
          <div style="border-bottom:2px solid #133D36;padding-bottom:14px;margin-bottom:20px;">
            <p style="margin:0;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#133D36;font-weight:700;">
              ${activeMembership?.institution.name ?? 'Institution'} — Official Certified Election Results
            </p>
            <h1 style="margin:6px 0 4px;font-size:24px;">${election.title}</h1>
            <p style="margin:0;font-size:13px;color:#475569;">
              Reference: <strong>${election.reference_code}</strong> &bull;
              Ballots Verified: <strong>${tally?.total_ballots_accepted ?? 0}</strong> &bull;
              Hash Chain Integrity: <strong>${tally?.hash_chain_valid ? 'VERIFIED VALID' : 'CHECK REQUIRED'}</strong>
            </p>
          </div>
          ${sectionsHtml}
          <div style="margin-top:28px;padding:12px;background:#F8FAFC;border:1px solid #CBD5E1;font-size:11px;color:#475569;">
            <strong>Verification Digest:</strong> <code>${tally?.tally_digest ?? '—'}</code><br/>
            Generated on ${new Date().toLocaleString()} via iVote Platform.
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:48px;font-size:12px;">
            <div style="border-top:1px solid #334155;padding-top:8px;">Electoral Commission Chairperson (Signature &amp; Date)</div>
            <div style="border-top:1px solid #334155;padding-top:8px;">Returning Officer / Dean of Students (Signature &amp; Date)</div>
          </div>
        </body>
      </html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  const handleDownloadQrSvg = () => {
    const svg = document.getElementById('ivote-election-qr');
    if (!svg) return;
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${election.reference_code}-voting-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Campus QR Code downloaded');
  };

  const handleExportResults = () => {
    const rows = (resultsQuery.data?.results ?? []).map((r) => {
      const pos = (positionsQuery.data ?? []).find((p) => p.id === r.position_id);
      const cand = (candidatesQuery.data ?? []).find((c) => c.id === r.candidate_id);
      return {
        Election: election.title,
        Reference: election.reference_code,
        Position: pos?.title ?? r.position_id,
        Candidate: r.is_abstention_row ? 'Abstentions' : (cand?.full_name ?? r.candidate_id),
        Votes: r.vote_count,
        Percentage: `${r.percentage}%`,
        Outcome: r.is_winner ? 'Winner' : r.is_tie ? 'Tie' : '',
      };
    });
    if (rows.length === 0) {
      toast.error('No tallied results to export yet');
      return;
    }
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'OfficialResults');
    XLSX.writeFile(wb, `${election.reference_code}-official-results.xlsx`);
    toast.success('Official results Excel report downloaded');
  };

  return (
    <div className="space-y-6">
      <div className="mb-2">
        <Link
          to="/institution/elections"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Elections
        </Link>
      </div>

      <PageHeader
        title={election.title}
        description={`Ref: ${election.reference_code} • ${formatDateTime(election.voting_opens_at)} to ${formatDateTime(election.voting_closes_at)} (${election.timezone})`}
        actions={
          <>
            <Badge variant={election.status === 'open' ? 'success' : 'primary'}>
              {election.status.replace('_', ' ')}
            </Badge>
            {election.status === 'draft' ? (
              <Button onClick={() => statusMutation.mutate('published')} disabled={statusMutation.isPending}>
                Publish Election
              </Button>
            ) : null}
            {election.status === 'published' ? (
              <Button onClick={() => statusMutation.mutate('open')} disabled={statusMutation.isPending}>
                <Play className="h-4 w-4" /> Open Voting
              </Button>
            ) : null}
            {election.status === 'open' ? (
              <Button
                variant="danger"
                onClick={() => statusMutation.mutate('closed')}
                disabled={statusMutation.isPending}
              >
                <Square className="h-4 w-4" /> Close Voting
              </Button>
            ) : null}
            {election.status === 'closed' || election.status === 'tallied' ? (
              <Button
                variant="secondary"
                onClick={() => tallyMutation.mutate('tally')}
                disabled={tallyMutation.isPending}
              >
                <Calculator className="h-4 w-4" />
                {tallyMutation.isPending ? 'Tallying...' : 'Run Verified Tally'}
              </Button>
            ) : null}
            {election.status === 'tallied' ? (
              <Button
                onClick={() => tallyMutation.mutate('publish')}
                disabled={tallyMutation.isPending}
              >
                <CheckCircle2 className="h-4 w-4" /> Publish Official Results
              </Button>
            ) : null}
          </>
        }
      />

      {/* Shareable Student Voting Link + Campus QR Code */}
      {election.status !== 'draft' ? (
        <Card className="border-[#133D36]/30 bg-[#F7FAF8]">
          <CardContent className="flex flex-col justify-between gap-5 p-5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#133D36]">
                <Share2 className="h-3.5 w-3.5" />
                Direct Voter Access Link &amp; Campus QR Code
              </p>
              <p className="mt-1 truncate font-mono text-sm font-medium text-[#0E1715]">
                {votingUrl}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary">
                Share this link or print the QR code for campus posters. Eligible voters verify
                with their registration number and SMS/Email OTP — no password required.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => void handleCopyLink()}>
                  <Copy className="h-3.5 w-3.5" /> Copy Link
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownloadQrSvg}>
                  <Download className="h-3.5 w-3.5" /> Download QR Code
                </Button>
                <Button size="sm" asChild>
                  <a href={votingUrl} target="_blank" rel="noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" /> Open Portal
                  </a>
                </Button>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-center rounded-lg border border-border-subtle bg-white p-3">
              <QRCodeSVG
                id="ivote-election-qr"
                value={votingUrl}
                size={104}
                fgColor="#133D36"
                level="M"
              />
              <span className="mt-1.5 font-mono text-[10px] font-semibold text-ink-secondary">
                {election.reference_code}
              </span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isLocked ? (
        <Alert variant="info" title="Election Rules Locked">
          Core election rules, positions, and candidates are locked for integrity because voting has
          started or completed.
        </Alert>
      ) : null}

      {/* Live Aggregate Turnout Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['Eligible Voters', turnout?.eligible_count ?? 0],
          ['Verified Voters', turnout?.verified_count ?? 0],
          ['Ballots Submitted', turnout?.ballots_submitted_count ?? 0],
          ['Turnout', `${turnout?.turnout_percentage ?? 0}%`],
        ].map(([label, val]) => (
          <Card key={label as string}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-ink-secondary">{label}</p>
              <p className="mt-1.5 text-2xl font-bold text-brand-navy">{val}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Verified Tally & Results Section (visible after tallying) */}
      {(election.status === 'tallied' || election.status === 'results_published') &&
      resultsQuery.data &&
      resultsQuery.data.results.length > 0 ? (
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Verified Election Results</CardTitle>
              <CardDescription>
                {resultsQuery.data.tally?.total_ballots_accepted ?? 0} ballot(s) verified • Chain
                Integrity:{' '}
                <strong>
                  {resultsQuery.data.tally?.hash_chain_valid ? 'VALID' : 'CHECK REQUIRED'}
                </strong>
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={handlePrintPdfCertificate}>
                <Printer className="h-4 w-4" /> Print Official PDF Certificate
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportResults}>
                <Download className="h-4 w-4" /> Download Excel Report
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {(positionsQuery.data ?? []).map((pos) => {
              const rows = resultsQuery.data!.results.filter(
                (r) => r.position_id === pos.id && !r.is_abstention_row
              );
              const chartData = rows.map((r) => {
                const cand = (candidatesQuery.data ?? []).find((c) => c.id === r.candidate_id);
                return {
                  name: cand?.full_name ?? 'Candidate',
                  votes: r.vote_count,
                  percentage: r.percentage,
                  is_winner: r.is_winner,
                  is_tie: r.is_tie,
                };
              });
              return (
                <div key={pos.id} className="space-y-3 border-t border-border-subtle pt-4 first:border-0 first:pt-0">
                  <h3 className="text-base font-semibold text-ink-primary">{pos.title}</h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="votes" fill="#133D36" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="divide-y divide-border-subtle rounded-md border border-border-subtle text-sm">
                    {chartData.map((row) => (
                      <div key={row.name} className="flex items-center justify-between px-4 py-2.5">
                        <div className="flex items-center gap-2 font-medium">
                          <span>{row.name}</span>
                          {row.is_winner ? <Badge variant="success">Winner</Badge> : null}
                          {row.is_tie ? <Badge variant="warning">Tie — Apply Tie Rule</Badge> : null}
                        </div>
                        <span className="font-mono text-xs font-semibold">
                          {row.votes} votes ({row.percentage}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      ) : null}

      {/* Eligible Voters Sync */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-brand-primary" />
              Election Voter Eligibility
            </CardTitle>
            <CardDescription>
              Sync eligible voters from your institutional register into this election.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={syncVotersMutation.isPending || ['closed', 'tallied', 'results_published'].includes(election.status)}
            onClick={() => syncVotersMutation.mutate()}
          >
            {syncVotersMutation.isPending ? 'Syncing...' : 'Sync Eligible Register'}
          </Button>
        </CardHeader>
      </Card>

      {/* Positions & Candidates Summary */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Positions ({positionsQuery.data?.length ?? 0})</CardTitle>
              <CardDescription>Configured seats and selection limits</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/institution/positions">Manage Positions</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle text-sm">
            {(positionsQuery.data ?? []).length === 0 ? (
              <p className="text-ink-secondary">No positions configured yet.</p>
            ) : (
              (positionsQuery.data ?? []).map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-ink-primary">{p.title}</p>
                    {p.description ? (
                      <p className="text-xs text-ink-secondary">{p.description}</p>
                    ) : null}
                  </div>
                  <Badge variant="neutral">Max {p.max_selections}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Candidates ({candidatesQuery.data?.length ?? 0})</CardTitle>
              <CardDescription>Nominations assigned to this election</CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to="/institution/candidates">Manage Candidates</Link>
            </Button>
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle text-sm">
            {(candidatesQuery.data ?? []).length === 0 ? (
              <p className="text-ink-secondary">No candidates registered yet.</p>
            ) : (
              (candidatesQuery.data ?? []).map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <p className="font-medium text-ink-primary">{c.full_name}</p>
                    <p className="text-xs text-ink-secondary">
                      {c.election_positions?.title ?? 'Position'}
                    </p>
                  </div>
                  <Badge variant={c.status === 'approved' ? 'success' : 'warning'}>{c.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex items-center gap-3 p-4 text-xs text-ink-secondary">
          <Lock className="h-4 w-4 shrink-0 text-brand-primary" />
          <span>
            Interim candidate vote totals are{' '}
            <strong>{election.show_interim_results ? 'enabled' : 'sealed'}</strong> by this
            election&apos;s confidentiality rule. Tie-handling rule:{' '}
            <strong>{election.tie_handling_rule.replace('_', ' ')}</strong>.
          </span>
        </CardContent>
      </Card>
    </div>
  );
}
