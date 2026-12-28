import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ExternalLink, Eye, Vote } from 'lucide-react';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import { fetchInstitutionElections } from '@/features/elections/api';
import { formatDateTime } from '@/lib/utils';

export function VoterPortalElectionsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const electionsQuery = useQuery({
    queryKey: ['voter', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  if (!institutionId) {
    return (
      <Alert variant="info">
        Have an election voting link from your institution? Open it directly to verify with your
        registration number and cast your secret ballot.
      </Alert>
    );
  }

  const visibleElections = (electionsQuery.data ?? []).filter(
    (e) => e.status !== 'draft' && e.status !== 'cancelled'
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Available Elections"
        description={`Active, upcoming, and completed elections for ${activeMembership.institution.name}.`}
      />

      {electionsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : visibleElections.length === 0 ? (
        <EmptyState
          icon={Vote}
          title="No published elections yet"
          description="Published elections for your institution will appear here automatically."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleElections.map((elec) => (
            <Card key={elec.id}>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>{elec.title}</CardTitle>
                  <Badge variant={elec.status === 'open' ? 'success' : 'primary'}>
                    {elec.status.replace('_', ' ')}
                  </Badge>
                </div>
                <CardDescription>
                  Ref: {elec.reference_code} • {formatDateTime(elec.voting_opens_at)} &rarr;{' '}
                  {formatDateTime(elec.voting_closes_at)}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex justify-end">
                <Button asChild>
                  <Link to={`/vote/${encodeURIComponent(elec.reference_code)}`}>
                    {elec.status === 'results_published'
                      ? 'View Published Results'
                      : elec.status === 'open'
                        ? 'Proceed to Verify & Vote'
                        : 'View Election Info'}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function AuditorOverviewPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;

  const electionsQuery = useQuery({
    queryKey: ['auditor', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an institution to inspect read-only election records.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Auditor Read-Only Overview"
        description="Inspect election rules, schedules, audit trails, and official reports without write access."
        actions={<Badge variant="primary">Read-Only Observer</Badge>}
      />

      {electionsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (electionsQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={Eye}
          title="No institutional elections yet"
          description="Elections created by the institution will appear here for independent observation."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Election</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3">Interim Policy</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Public Portal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {(electionsQuery.data ?? []).map((e) => (
                  <tr key={e.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-primary">{e.title}</p>
                      <p className="font-mono text-xs text-ink-secondary">{e.reference_code}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {formatDateTime(e.voting_opens_at)} &rarr; {formatDateTime(e.voting_closes_at)}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {e.show_interim_results ? 'Interim Visible' : 'Sealed Until Close'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={e.status === 'open' ? 'success' : 'primary'}>
                        {e.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/vote/${encodeURIComponent(e.reference_code)}`}>Inspect</Link>
                      </Button>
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
