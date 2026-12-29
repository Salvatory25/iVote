import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import {
  createPosition,
  deletePosition,
  fetchInstitutionElections,
  fetchInstitutionPositions,
} from './api';

export function PositionsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const [selectedElection, setSelectedElection] = useState<string>('all');
  const [formElectionId, setFormElectionId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [maxSelections, setMaxSelections] = useState(1);
  const [allowAbstention, setAllowAbstention] = useState(true);

  const electionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  const positionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'positions', selectedElection],
    queryFn: () =>
      fetchInstitutionPositions(
        institutionId!,
        selectedElection === 'all' ? undefined : selectedElection
      ),
    enabled: Boolean(institutionId),
  });

  const editableElections = (electionsQuery.data ?? []).filter((e) =>
    ['draft', 'published'].includes(e.status)
  );

  const createMutation = useMutation({
    mutationFn: () => {
      const targetElection = formElectionId || editableElections[0]?.id;
      if (!targetElection) throw new Error('Create a draft or published election first.');
      return createPosition({
        institution_id: institutionId!,
        election_id: targetElection,
        title: title.trim(),
        description: description.trim() || null,
        min_selections: 0,
        max_selections: Math.max(1, maxSelections),
        allow_abstention: allowAbstention,
        display_order: (positionsQuery.data?.length ?? 0) + 1,
      });
    },
    onSuccess: () => {
      toast.success('Position added');
      setTitle('');
      setDescription('');
      setMaxSelections(1);
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'positions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: deletePosition,
    onSuccess: () => {
      toast.success('Position removed');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'positions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage election positions.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Election Positions"
        description="Set up election positions, how many candidates voters can pick, and whether voters can skip a position."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-primary" /> Add Position
          </CardTitle>
        </CardHeader>
        <CardContent>
          {editableElections.length === 0 ? (
            <Alert variant="info">
              Create a draft or published election first before adding positions.
            </Alert>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!title.trim()) return;
                createMutation.mutate();
              }}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="pos-elec">Election</Label>
                <select
                  id="pos-elec"
                  value={formElectionId || editableElections[0]?.id || ''}
                  onChange={(e) => setFormElectionId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {editableElections.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title} ({e.reference_code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-title">Position Title</Label>
                <Input
                  id="pos-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Secretary General"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pos-max">Max Selections</Label>
                <Input
                  id="pos-max"
                  type="number"
                  min={1}
                  max={20}
                  value={maxSelections}
                  onChange={(e) => setMaxSelections(Number(e.target.value))}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" className="w-full" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Adding...' : 'Add Position'}
                </Button>
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="pos-desc">Description (Optional)</Label>
                <Input
                  id="pos-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief duties and eligibility note"
                />
              </div>
              <label className="flex items-center gap-2 pt-5 text-sm">
                <input
                  type="checkbox"
                  checked={allowAbstention}
                  onChange={(e) => setAllowAbstention(e.target.checked)}
                />
                Voters can skip this position
              </label>
            </form>
          )}
        </CardContent>
      </Card>

      {/* Filter by election */}
      <div className="flex items-center gap-3">
        <Label htmlFor="filter-elec" className="text-xs text-ink-secondary">
          Filter by Election:
        </Label>
        <select
          id="filter-elec"
          value={selectedElection}
          onChange={(e) => setSelectedElection(e.target.value)}
          className="rounded-md border border-border-subtle bg-surface-card px-3 py-1.5 text-sm"
        >
          <option value="all">All Elections</option>
          {(electionsQuery.data ?? []).map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} ({e.reference_code})
            </option>
          ))}
        </select>
      </div>

      {positionsQuery.isError ? (
        <Alert variant="error">{(positionsQuery.error as Error).message}</Alert>
      ) : null}

      {positionsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (positionsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No positions configured yet"
          description="Add positions above or via the 7-step election creation wizard."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Position</th>
                  <th className="px-4 py-3">Election</th>
                  <th className="px-4 py-3">Rules</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {(positionsQuery.data ?? []).map((p) => {
                  const locked =
                    p.elections &&
                    ['open', 'closed', 'tallied', 'results_published'].includes(p.elections.status);
                  return (
                    <tr key={p.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink-primary">{p.title}</p>
                        {p.description ? (
                          <p className="text-xs text-ink-secondary">{p.description}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">
                        {p.elections?.title ?? '—'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="neutral">Max {p.max_selections}</Badge>
                          <Badge variant={p.allow_abstention ? 'primary' : 'neutral'}>
                            {p.allow_abstention ? 'Can Skip' : 'Must Vote'}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={Boolean(locked) || deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(p.id)}
                          title={locked ? 'Locked after voting starts' : 'Delete position'}
                        >
                          <Trash2 className="h-4 w-4 text-status-error" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
