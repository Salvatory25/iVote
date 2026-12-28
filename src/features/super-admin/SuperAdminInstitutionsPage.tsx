import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldBan,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  updateInstitutionDetails,
  updateInstitutionStatus,
  type InstitutionRow,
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

  // Suspend modal state
  const [suspendTarget, setSuspendTarget] = useState<InstitutionRow | null>(null);
  const [suspendReason, setSuspendReason] = useState('');

  // Edit institution modal state
  const [editTarget, setEditTarget] = useState<InstitutionRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState<InstitutionCategory>('university');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCountry, setEditCountry] = useState('TZ');

  const openEditInstitution = (inst: InstitutionRow) => {
    setEditTarget(inst);
    setEditName(inst.name);
    setEditCategory(inst.category);
    setEditEmail(inst.official_email);
    setEditPhone(inst.official_phone ?? '');
    setEditCountry(inst.country_code || 'TZ');
  };

  // Create form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState<InstitutionCategory>('university');
  const [officialEmail, setOfficialEmail] = useState('');
  const [officialPhone, setOfficialPhone] = useState('');
  const [initialStatus, setInitialStatus] = useState<'active' | 'pending'>('active');

  const institutionsQuery = useQuery({
    queryKey: ['super-admin', 'institutions'],
    queryFn: fetchAllInstitutions,
  });

  const statusMutation = useMutation({
    mutationFn: updateInstitutionStatus,
    onSuccess: (_data, vars) => {
      const label =
        vars.status === 'active'
          ? 'Institution verified and activated'
          : vars.status === 'suspended'
            ? 'Institution suspended'
            : `Institution status updated to ${vars.status}`;
      toast.success(label);
      setSuspendTarget(null);
      setSuspendReason('');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const editMutation = useMutation({
    mutationFn: () => {
      if (!editTarget) throw new Error('No institution selected');
      return updateInstitutionDetails(editTarget.id, {
        name: editName.trim(),
        category: editCategory,
        official_email: editEmail.trim().toLowerCase(),
        official_phone: editPhone.trim() || null,
        country_code: editCountry.trim().toUpperCase() || 'TZ',
      });
    },
    onSuccess: () => {
      toast.success('Institution details updated');
      setEditTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createMutation = useMutation({
    mutationFn: createInstitutionDirect,
    onSuccess: () => {
      toast.success('Institution provisioned successfully');
      setShowCreate(false);
      setName('');
      setOfficialEmail('');
      setOfficialPhone('');
      void queryClient.invalidateQueries({ queryKey: ['super-admin'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const counts = useMemo(() => {
    const all = institutionsQuery.data ?? [];
    return {
      all: all.length,
      pending: all.filter((i) => i.status === 'pending').length,
      active: all.filter((i) => i.status === 'active').length,
      suspended: all.filter((i) => i.status === 'suspended').length,
      archived: all.filter((i) => i.status === 'archived').length,
    };
  }, [institutionsQuery.data]);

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
      initial_status: initialStatus,
    });
  };

  const handleConfirmSuspend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    statusMutation.mutate({
      institutionId: suspendTarget.id,
      status: 'suspended',
      reason: suspendReason.trim() || 'Suspended by Super Administrator',
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutions Verification & Management"
        description="Verify newly registered institutions before they can operate, suspend non-compliant tenants, or provision new institutions."
        actions={
          <Button onClick={() => setShowCreate((prev) => !prev)}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {showCreate ? 'Close Form' : 'Provision Institution'}
          </Button>
        }
      />

      {counts.pending > 0 ? (
        <Alert variant="warning" title={`${counts.pending} Institution(s) Awaiting Verification`}>
          Newly registered institutions cannot create elections, import voters, or publish ballots
          until you verify and approve them below.
        </Alert>
      ) : null}

      {/* Edit Institution Details Modal */}
      {editTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-inst-dialog-title"
        >
          <Card className="w-full max-w-lg">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle id="edit-inst-dialog-title">Edit Institution Details</CardTitle>
                <CardDescription>
                  Update the name, category, or official contact details for{' '}
                  <strong>{editTarget.name}</strong>.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="rounded p-1 text-ink-secondary hover:bg-surface-muted"
                aria-label="Close edit institution dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editName.trim() || !editEmail.trim()) return;
                  editMutation.mutate();
                }}
                className="grid gap-4 sm:grid-cols-2"
              >
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ei-name">Institution Name</Label>
                  <Input
                    id="ei-name"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ei-cat">Category</Label>
                  <select
                    id="ei-cat"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as InstitutionCategory)}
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
                  <Label htmlFor="ei-country">Country Code</Label>
                  <Input
                    id="ei-country"
                    maxLength={3}
                    value={editCountry}
                    onChange={(e) => setEditCountry(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ei-email">Official Email</Label>
                  <Input
                    id="ei-email"
                    type="email"
                    required
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ei-phone">Official Phone</Label>
                  <Input
                    id="ei-phone"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                  />
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={editMutation.isPending}>
                    {editMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Suspend Confirmation Modal */}
      {suspendTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="suspend-dialog-title"
        >
          <Card className="w-full max-w-md">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle id="suspend-dialog-title">Suspend Institution</CardTitle>
                <CardDescription>
                  Immediately blocks operational access for <strong>{suspendTarget.name}</strong>.
                  Completed election records remain preserved.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSuspendTarget(null);
                  setSuspendReason('');
                }}
                className="rounded p-1 text-ink-secondary hover:bg-surface-muted"
                aria-label="Close dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleConfirmSuspend} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="suspend-reason">Suspension Reason (recorded in audit log)</Label>
                  <textarea
                    id="suspend-reason"
                    rows={3}
                    required
                    value={suspendReason}
                    onChange={(e) => setSuspendReason(e.target.value)}
                    placeholder="e.g. Pending verification of institutional charter / policy violation"
                    className="w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSuspendTarget(null);
                      setSuspendReason('');
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="danger" disabled={statusMutation.isPending}>
                    {statusMutation.isPending ? 'Suspending...' : 'Confirm Suspension'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {showCreate ? (
        <Card>
          <CardHeader>
            <CardTitle>Provision New Institution</CardTitle>
            <CardDescription>
              Creates the institution, profile, default settings, 14-day trial subscription, and
              audit trail entry.
            </CardDescription>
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
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="inst-initial-status">Initial Verification Status</Label>
                <select
                  id="inst-initial-status"
                  value={initialStatus}
                  onChange={(e) => setInitialStatus(e.target.value as 'active' | 'pending')}
                  className="flex h-10 w-full max-w-xs rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  <option value="active">Verified &amp; Active Immediately</option>
                  <option value="pending">Pending Verification</option>
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreate(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Institution'}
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
              {status.charAt(0).toUpperCase() + status.slice(1)} ({counts[status]})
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
                  <th className="px-4 py-3">Primary Admin</th>
                  <th className="px-4 py-3">Category &amp; Plan</th>
                  <th className="px-4 py-3">Verification Status</th>
                  <th className="px-4 py-3">Registered</th>
                  <th className="px-4 py-3 text-right">Super Admin Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((inst) => {
                  const primaryAdmin =
                    inst.institution_memberships?.find((m) => m.roles?.code === 'institution_admin')
                      ?.user_profiles ?? inst.institution_memberships?.[0]?.user_profiles;
                  const activeSub = inst.subscriptions?.[0];
                  return (
                  <tr key={inst.id} className="hover:bg-surface-page/50">
                    <td className="px-4 py-3.5">
                      <div className="font-medium text-ink-primary">
                        {inst.name}{' '}
                        {inst.is_demo ? <Badge variant="warning">DEMO</Badge> : null}
                      </div>
                      <div className="text-xs text-ink-secondary">
                        {inst.official_email}
                        {inst.official_phone ? ` • ${inst.official_phone}` : ''} •{' '}
                        <code>{inst.slug}</code>
                      </div>
                      {inst.status === 'suspended' && inst.suspended_reason ? (
                        <p className="mt-1 text-xs text-status-error">
                          Suspended: {inst.suspended_reason}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5">
                      {primaryAdmin ? (
                        <div>
                          <p className="text-xs font-medium text-ink-primary">
                            {primaryAdmin.full_name || 'Administrator'}
                          </p>
                          <p className="text-xs text-ink-secondary">{primaryAdmin.email}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-muted">Unassigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="capitalize text-ink-primary">{inst.category}</p>
                      <p className="text-xs text-ink-secondary">
                        {activeSub?.subscription_plans?.name ?? 'No plan'}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusBadgeVariant[inst.status]}>{inst.status}</Badge>
                      {inst.approved_at ? (
                        <p className="mt-1 text-[11px] text-ink-secondary">
                          Verified {formatDateTime(inst.approved_at)}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {formatDateTime(inst.created_at)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditInstitution(inst)}
                          title="Edit institution name and details"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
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
                            Verify &amp; Approve
                          </Button>
                        ) : null}
                        {inst.status === 'active' || inst.status === 'pending' ? (
                          <Button
                            size="sm"
                            variant="danger"
                            disabled={statusMutation.isPending}
                            onClick={() => {
                              setSuspendTarget(inst);
                              setSuspendReason('');
                            }}
                          >
                            <ShieldBan className="h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        ) : null}
                        {inst.status === 'suspended' || inst.status === 'archived' ? (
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
                        {inst.status !== 'archived' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ institutionId: inst.id, status: 'archived' })
                            }
                            title="Archive institution (preserves completed election records)"
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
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
