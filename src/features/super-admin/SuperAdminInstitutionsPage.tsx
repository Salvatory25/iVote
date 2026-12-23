import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, CheckCircle2, Plus, Search, ShieldBan, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createInstitutionDirect,
  fetchAllInstitutions,
  updateInstitutionStatus,
} from './api';
import {
  INSTITUTION_CATEGORIES,
  type InstitutionCategory,
  type InstitutionStatus,
} from '@/types/domain';
import { formatDateTime, slugify } from '@/lib/utils';

const statusBadgeVariant: Record<InstitutionStatus, 'warning' | 'success' | 'error' | 'neutral'> = {
  pending: 'warning',
  active: 'success',
  suspended: 'error',
  archived: 'neutral',
};

export function SuperAdminInstitutionsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreate, setShowCreate] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InstitutionCategory>('university');
  const [officialEmail, setOfficialEmail] = useState('');
  const [officialPhone, setOfficialPhone] = useState('');

  const institutionsQuery = useQuery({
    queryKey: ['super-admin', 'institutions'],
    queryFn: fetchAllInstitutions,
  });

  const statusMutation = useMutation({
    mutationFn: updateInstitutionStatus,
    onSuccess: (_data, vars) => {
      toast.success(`Institution status updated to ${vars.status}`);
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createMutation = useMutation({
    mutationFn: createInstitutionDirect,
    onSuccess: () => {
      toast.success('Institution created and activated');
      setShowCreate(false);
      setName('');
      setOfficialEmail('');
      setOfficialPhone('');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (institutionsQuery.data ?? []).filter((inst) => {
      const matchesStatus = statusFilter === 'all' || inst.status === statusFilter;
      const matchesQuery =
        !q ||
        inst.name.toLowerCase().includes(q) ||
        inst.official_email.toLowerCase().includes(q) ||
        inst.slug.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [institutionsQuery.data, search, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !officialEmail.trim()) return;
    createMutation.mutate({
      name: name.trim(),
      slug: `${slugify(name)}-${Math.random().toString(36).slice(2, 6)}`,
      category,
      official_email: officialEmail.trim().toLowerCase(),
      official_phone: officialPhone.trim() || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutions Management"
        description="Approve pending registrations, suspend non-compliant accounts, or provision new institutions."
        actions={
          <Button onClick={() => setShowCreate((prev) => !prev)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showCreate ? 'Close Form' : 'Provision Institution'}
          </Button>
        }
      />

      {showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Provision New Institution (Immediate Activation)</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="inst-name">Institution Name</Label>
                <Input
                  id="inst-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mzumbe University"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inst-cat">Category</Label>
                <select
                  id="inst-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InstitutionCategory)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {INSTITUTION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inst-email">Official Email</Label>
                <Input
                  id="inst-email"
                  type="email"
                  required
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                  placeholder="elections@institution.ac.tz"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="inst-phone">Official Phone</Label>
                <Input
                  id="inst-phone"
                  value={officialPhone}
                  onChange={(e) => setOfficialPhone(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                />
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create & Activate'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {institutionsQuery.isError ? (
        <Alert variant="error">{(institutionsQuery.error as Error).message}</Alert>
      ) : null}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search institutions by name, slug, or email..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'pending', 'active', 'suspended', 'archived'] as const).map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'secondary' : 'outline'}
              onClick={() => setStatusFilter(status)}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </Button>
          ))}
        </div>
      </div>

      {institutionsQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No matching institutions"
          description="No institutional accounts match your current filter criteria."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Institution</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((inst) => (
                  <tr key={inst.id} className="hover:bg-surface-page/50">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-ink-primary">
                        {inst.name}{' '}
                        {inst.is_demo ? <Badge variant="warning">DEMO</Badge> : null}
                      </div>
                      <div className="text-xs text-ink-secondary">
                        {inst.official_email} • <code>{inst.slug}</code>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 capitalize text-ink-secondary">{inst.category}</td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant[inst.status]}>{inst.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {formatDateTime(inst.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end gap-2">
                        {inst.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="primary"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ institutionId: inst.id, status: 'active' })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </Button>
                        ) : null}
                        {inst.status === 'active' ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={statusMutation.isPending}
                            onClick={() => {
                              const reason = window.prompt(
                                `Enter suspension reason for ${inst.name}:`,
                                'Compliance review required'
                              );
                              if (reason !== null) {
                                statusMutation.mutate({
                                  institutionId: inst.id,
                                  status: 'suspended',
                                  reason,
                                });
                              }
                            }}
                          >
                            <ShieldBan className="h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        ) : null}
                        {inst.status === 'suspended' ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ institutionId: inst.id, status: 'active' })
                            }
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Reactivate
                          </Button>
                        ) : null}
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
