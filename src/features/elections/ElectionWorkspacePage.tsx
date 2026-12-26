import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Lock, Play, Square, Users } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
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
  });

  const votersQuery = useQuery({
    queryKey: ['institution', institutionId, 'voters'],
    queryFn: () => fetchEligibleVoters(institutionId!),
    enabled: Boolean(institutionId),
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
          </>
        }
      />

      {isLocked ? (
        <Alert variant="info" title="Election Rules Locked">
          Core election rules, positions, and candidates are locked for integrity because voting has
          started or completed.
        </Alert>
      ) : null}

      {/* Turnout Metrics (Never exposes candidate totals while open) */}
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
            disabled={syncVotersMutation.isPending || election.status === 'closed'}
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
