import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Play, Plus, Search, Square, Vote } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import {
  fetchInstitutionElections,
  updateElectionStatus,
  type ElectionStatus,
} from './api';
import { formatDateTime } from '@/lib/utils';

const statusBadge: Record<ElectionStatus, 'neutral' | 'primary' | 'success' | 'warning' | 'error'> = {
  draft: 'neutral',
  published: 'primary',
  open: 'success',
  closed: 'warning',
  tallied: 'primary',
  results_published: 'success',
  cancelled: 'error',
};

export function ElectionsListPage() {
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const electionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  const statusMutation = useMutation({
    mutationFn: ({ electionId, status }: { electionId: string; status: ElectionStatus }) =>
      updateElectionStatus(electionId, status, user?.id ?? null),
    onSuccess: (_data, vars) => {
      toast.success(`Election status updated to ${vars.status.replace('_', ' ')}`);
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (electionsQuery.data ?? []).filter((e) => {
      const matchStatus = statusFilter === 'all' || e.status === statusFilter;
      const matchQuery =
        !q ||
        e.title.toLowerCase().includes(q) ||
        e.reference_code.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [electionsQuery.data, search, statusFilter]);

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to view elections.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Elections"
        description="Create, configure, publish, open, and close institutional elections."
        actions={
          <Button asChild>
            <Link to="/institution/elections/create">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Election
            </Link>
          </Button>
        }
      />

      {electionsQuery.isError ? (
        <Alert variant="error">{(electionsQuery.error as Error).message}</Alert>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search elections by title or reference code..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'draft', 'published', 'open', 'closed', 'results_published'] as const).map((s) => (
            <Button
              key={s}
              size="sm"
              variant={statusFilter === s ? 'secondary' : 'outline'}
              onClick={() => setStatusFilter(s)}
            >
              {s.replace('_', ' ')}
            </Button>
          ))}
        </div>
      </div>

      {electionsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Vote}
          title="No elections found"
          description="Use the 7-step election creation wizard to configure positions, candidates, schedules, and eligible voters."
          action={
            <Button asChild>
              <Link to="/institution/elections/create">Create First Election</Link>
            </Button>
          }
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Election</th>
                  <th className="px-4 py-3">Voting Window</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((elec) => (
                  <tr key={elec.id} className="hover:bg-surface-page/50">
                    <td className="px-4 py-3.5">
                      <Link
                        to={`/institution/elections/${elec.id}`}
                        className="font-semibold text-ink-primary hover:text-brand-primary"
                      >
                        {elec.title}
                      </Link>
                      <p className="text-xs text-ink-secondary">
                        <code>{elec.reference_code}</code> • {elec.category.replace('_', ' ')}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      <div>Opens: {formatDateTime(elec.voting_opens_at)}</div>
                      <div>Closes: {formatDateTime(elec.voting_closes_at)}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadge[elec.status]}>
                        {elec.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-2">
                        {elec.status === 'draft' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ electionId: elec.id, status: 'published' })
                            }
                          >
                            Publish
                          </Button>
                        ) : null}
                        {elec.status === 'published' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ electionId: elec.id, status: 'open' })
                            }
                          >
                            <Play className="h-3.5 w-3.5" /> Open Voting
                          </Button>
                        ) : null}
                        {elec.status === 'open' ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ electionId: elec.id, status: 'closed' })
                            }
                          >
                            <Square className="h-3.5 w-3.5" /> Close Voting
                          </Button>
                        ) : null}
                        <Button size="sm" variant="ghost" asChild>
                          <Link to={`/institution/elections/${elec.id}`}>
                            Manage <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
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
