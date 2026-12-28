import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  Search,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import {
  commitBulkVoterImport,
  createSingleVoter,
  fetchEligibleVoters,
  fetchVoterRegisters,
  updateEligibleVoter,
  updateVoterEligibilityStatus,
  type EligibleVoterRow,
} from './api';
import {
  generateVoterCsvTemplate,
  parseVoterSpreadsheetFile,
  type VoterImportPreview,
} from './voterParser';
import { formatDateTime } from '@/lib/utils';

const statusBadge: Record<EligibleVoterRow['eligibility_status'], 'success' | 'warning' | 'error' | 'neutral'> = {
  eligible: 'success',
  pending_review: 'warning',
  ineligible: 'neutral',
  suspended: 'error',
};

export function InstitutionVotersPage() {
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showAddSingle, setShowAddSingle] = useState(false);
  const [showImport, setShowImport] = useState(false);

  // Single voter form
  const [regNo, setRegNo] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [faculty, setFaculty] = useState('');
  const [department, setDepartment] = useState('');
  const [className, setClassName] = useState('');
  const [category, setCategory] = useState('');

  // Bulk import state
  const [batchName, setBatchName] = useState('');
  const [preview, setPreview] = useState<VoterImportPreview | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  // Edit voter modal state
  const [editingVoter, setEditingVoter] = useState<EligibleVoterRow | null>(null);
  const [editRegNo, setEditRegNo] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editFaculty, setEditFaculty] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editClassName, setEditClassName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editStatus, setEditStatus] = useState<EligibleVoterRow['eligibility_status']>('eligible');

  const openEditModal = (v: EligibleVoterRow) => {
    setEditingVoter(v);
    setEditRegNo(v.registration_number);
    setEditFullName(v.full_name);
    setEditEmail(v.email ?? '');
    setEditPhone(v.phone ?? '');
    setEditFaculty(v.faculty ?? '');
    setEditDepartment(v.department ?? '');
    setEditClassName(v.class_name ?? '');
    setEditCategory(v.membership_category ?? '');
    setEditStatus(v.eligibility_status);
  };

  const votersQuery = useQuery({
    queryKey: ['institution', institutionId, 'voters'],
    queryFn: () => fetchEligibleVoters(institutionId!),
    enabled: Boolean(institutionId),
  });

  const batchesQuery = useQuery({
    queryKey: ['institution', institutionId, 'voter-batches'],
    queryFn: () => fetchVoterRegisters(institutionId!),
    enabled: Boolean(institutionId),
  });

  const existingRegNumbers = useMemo(
    () => new Set((votersQuery.data ?? []).map((v) => v.registration_number.toLowerCase())),
    [votersQuery.data]
  );

  const addSingleMutation = useMutation({
    mutationFn: () =>
      createSingleVoter(institutionId!, {
        registration_number: regNo.trim(),
        full_name: fullName.trim(),
        email: email.trim().toLowerCase() || null,
        phone: phone.trim() || null,
        faculty: faculty.trim() || null,
        department: department.trim() || null,
        class_name: className.trim() || null,
        membership_category: category.trim() || null,
      }),
    onSuccess: () => {
      toast.success('Voter added to register');
      setShowAddSingle(false);
      setRegNo('');
      setFullName('');
      setEmail('');
      setPhone('');
      setFaculty('');
      setDepartment('');
      setClassName('');
      setCategory('');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const bulkImportMutation = useMutation({
    mutationFn: () => {
      if (!preview) throw new Error('No validated preview available');
      return commitBulkVoterImport({
        institutionId: institutionId!,
        batchName: batchName.trim() || `Import ${preview.filename}`,
        sourceFilename: preview.filename,
        totalRows: preview.totalRows,
        validRows: preview.validRows,
        rejectedRows: preview.rejectedRows,
        importedBy: user?.id ?? null,
      });
    },
    onSuccess: (res) => {
      toast.success(`Imported ${res.insertedCount} valid voter(s) into register`);
      setPreview(null);
      setBatchName('');
      setShowImport(false);
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: ({
      voterId,
      status,
    }: {
      voterId: string;
      status: EligibleVoterRow['eligibility_status'];
    }) => updateVoterEligibilityStatus(voterId, status),
    onSuccess: () => {
      toast.success('Voter eligibility status updated');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'voters'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const editVoterMutation = useMutation({
    mutationFn: () => {
      if (!editingVoter) throw new Error('No voter selected');
      return updateEligibleVoter(editingVoter.id, {
        registration_number: editRegNo.trim(),
        full_name: editFullName.trim(),
        email: editEmail.trim().toLowerCase() || null,
        phone: editPhone.trim() || null,
        faculty: editFaculty.trim() || null,
        department: editDepartment.trim() || null,
        class_name: editClassName.trim() || null,
        membership_category: editCategory.trim() || null,
        eligibility_status: editStatus,
      });
    },
    onSuccess: () => {
      toast.success('Voter details updated');
      setEditingVoter(null);
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'voters'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filteredVoters = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (votersQuery.data ?? []).filter((v) => {
      const matchStatus = statusFilter === 'all' || v.eligibility_status === statusFilter;
      const matchQuery =
        !q ||
        v.full_name.toLowerCase().includes(q) ||
        v.registration_number.toLowerCase().includes(q) ||
        (v.email ?? '').toLowerCase().includes(q) ||
        (v.department ?? '').toLowerCase().includes(q) ||
        (v.faculty ?? '').toLowerCase().includes(q);
      return matchStatus && matchQuery;
    });
  }, [votersQuery.data, search, statusFilter]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setParseError(null);
    setPreview(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const result = await parseVoterSpreadsheetFile(file, existingRegNumbers);
      setPreview(result);
      if (!batchName) {
        setBatchName(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch (err) {
      setParseError((err as Error).message);
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([generateVoterCsvTemplate()], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'ivote-voter-import-template.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage its voter register.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Voter Register & Eligibility"
        description="Maintain your institution's official voter directory with validated CSV/XLSX bulk imports and duplicate prevention."
        actions={
          <>
            <Button variant="outline" onClick={handleDownloadTemplate}>
              <Download className="h-4 w-4" aria-hidden="true" />
              CSV Template
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setShowImport((prev) => !prev);
                setShowAddSingle(false);
              }}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Bulk Import (CSV / XLSX)
            </Button>
            <Button
              onClick={() => {
                setShowAddSingle((prev) => !prev);
                setShowImport(false);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Voter
            </Button>
          </>
        }
      />

      {/* Edit Voter Details Modal */}
      {editingVoter ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-voter-title"
        >
          <Card className="w-full max-w-xl">
            <CardHeader className="flex flex-row items-start justify-between">
              <div>
                <CardTitle id="edit-voter-title">Edit Voter Details</CardTitle>
                <CardDescription>
                  Update contact details, registration number, academic unit, or eligibility status.
                </CardDescription>
              </div>
              <button
                type="button"
                onClick={() => setEditingVoter(null)}
                className="rounded p-1 text-ink-secondary hover:bg-surface-muted"
                aria-label="Close edit voter dialog"
              >
                <X className="h-4 w-4" />
              </button>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!editRegNo.trim() || !editFullName.trim()) return;
                  if (!editEmail.trim() && !editPhone.trim()) {
                    toast.error('Provide at least an email address or phone number for OTP verification');
                    return;
                  }
                  editVoterMutation.mutate();
                }}
                className="grid gap-4 sm:grid-cols-2"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="ev-reg">Registration / Member No.</Label>
                  <Input
                    id="ev-reg"
                    required
                    value={editRegNo}
                    onChange={(e) => setEditRegNo(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-name">Full Name</Label>
                  <Input
                    id="ev-name"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-email">Email Address</Label>
                  <Input
                    id="ev-email"
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-phone">Phone Number (SMS OTP)</Label>
                  <Input
                    id="ev-phone"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    placeholder="+255 7XX XXX XXX"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-faculty">Faculty / Division</Label>
                  <Input
                    id="ev-faculty"
                    value={editFaculty}
                    onChange={(e) => setEditFaculty(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-dept">Department</Label>
                  <Input
                    id="ev-dept"
                    value={editDepartment}
                    onChange={(e) => setEditDepartment(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-class">Class / Cohort</Label>
                  <Input
                    id="ev-class"
                    value={editClassName}
                    onChange={(e) => setEditClassName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ev-cat">Membership Category</Label>
                  <Input
                    id="ev-cat"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ev-status">Eligibility Status</Label>
                  <select
                    id="ev-status"
                    value={editStatus}
                    onChange={(e) =>
                      setEditStatus(e.target.value as EligibleVoterRow['eligibility_status'])
                    }
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="eligible">Eligible</option>
                    <option value="pending_review">Pending Review</option>
                    <option value="ineligible">Ineligible</option>
                    <option value="suspended">Suspended</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setEditingVoter(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" disabled={editVoterMutation.isPending}>
                    {editVoterMutation.isPending ? 'Saving...' : 'Save Changes'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* Bulk CSV / XLSX Import Panel */}
      {showImport ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-brand-primary" aria-hidden="true" />
              Bulk Voter Import (CSV / Excel XLSX)
            </CardTitle>
            <CardDescription>
              Records are validated for required fields, valid email/phone contact, and duplicate
              registration numbers before anything is written to the database.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="batch-name">Register Batch Name</Label>
                <Input
                  id="batch-name"
                  value={batchName}
                  onChange={(e) => setBatchName(e.target.value)}
                  placeholder="e.g. 2026 Undergraduate Register"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="voter-file">Upload CSV or XLSX File</Label>
                <Input
                  id="voter-file"
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileChange}
                />
              </div>
            </div>

            {parseError ? <Alert variant="error">{parseError}</Alert> : null}

            {preview ? (
              <div className="space-y-4 rounded-md border border-border-subtle bg-surface-page p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="neutral">Total Rows: {preview.totalRows}</Badge>
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Valid: {preview.validRows.length}
                    </Badge>
                    <Badge variant={preview.rejectedRows.length > 0 ? 'error' : 'neutral'}>
                      <XCircle className="h-3 w-3" /> Rejected: {preview.rejectedRows.length}
                    </Badge>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPreview(null)}>
                      Clear
                    </Button>
                    <Button
                      size="sm"
                      disabled={preview.validRows.length === 0 || bulkImportMutation.isPending}
                      onClick={() => bulkImportMutation.mutate()}
                    >
                      {bulkImportMutation.isPending
                        ? 'Importing...'
                        : `Confirm Import (${preview.validRows.length} Valid)`}
                    </Button>
                  </div>
                </div>

                {preview.rejectedRows.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-status-error">
                      Rejected Records (will NOT be imported):
                    </p>
                    <div className="max-h-40 overflow-y-auto rounded border border-red-200 bg-surface-card p-2 text-xs">
                      {preview.rejectedRows.slice(0, 20).map((r) => (
                        <div key={r.rowNumber} className="border-b border-border-subtle py-1 last:border-0">
                          <strong>Row {r.rowNumber}</strong> ({r.registration_number || 'No Reg#'} —{' '}
                          {r.full_name || 'No Name'}):{' '}
                          <span className="text-status-error">{r.errors.join('; ')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {preview.validRows.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-ink-secondary">
                      Valid Records Preview (showing first {Math.min(10, preview.validRows.length)}):
                    </p>
                    <div className="overflow-x-auto rounded border border-border-subtle bg-surface-card">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-border-subtle bg-surface-page text-ink-secondary">
                          <tr>
                            <th className="px-3 py-2">Reg Number</th>
                            <th className="px-3 py-2">Full Name</th>
                            <th className="px-3 py-2">Contact</th>
                            <th className="px-3 py-2">Faculty / Dept</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border-subtle">
                          {preview.validRows.slice(0, 10).map((r) => (
                            <tr key={r.rowNumber}>
                              <td className="px-3 py-1.5 font-mono">{r.registration_number}</td>
                              <td className="px-3 py-1.5 font-medium">{r.full_name}</td>
                              <td className="px-3 py-1.5 text-ink-secondary">
                                {[r.email, r.phone].filter(Boolean).join(' • ')}
                              </td>
                              <td className="px-3 py-1.5 text-ink-secondary">
                                {[r.faculty, r.department].filter(Boolean).join(' / ') || '—'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* Add Single Voter Panel */}
      {showAddSingle ? (
        <Card>
          <CardHeader>
            <CardTitle>Add Individual Voter</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!regNo.trim() || !fullName.trim()) return;
                if (!email.trim() && !phone.trim()) {
                  toast.error('Provide an email address or phone number for OTP verification');
                  return;
                }
                addSingleMutation.mutate();
              }}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="v-reg">Registration / Member No.</Label>
                <Input id="v-reg" required value={regNo} onChange={(e) => setRegNo(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-name">Full Name</Label>
                <Input id="v-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-email">Email Address</Label>
                <Input id="v-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-phone">Phone Number</Label>
                <Input id="v-phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+255..." />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-faculty">Faculty / Division</Label>
                <Input id="v-faculty" value={faculty} onChange={(e) => setFaculty(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-dept">Department</Label>
                <Input id="v-dept" value={department} onChange={(e) => setDepartment(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-class">Class / Cohort</Label>
                <Input id="v-class" value={className} onChange={(e) => setClassName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="v-cat">Membership Category</Label>
                <Input id="v-cat" value={category} onChange={(e) => setCategory(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="button" variant="outline" onClick={() => setShowAddSingle(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={addSingleMutation.isPending}>
                  {addSingleMutation.isPending ? 'Saving...' : 'Add Voter'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Search & Status Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, reg number, email, or department..."
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(['all', 'eligible', 'pending_review', 'ineligible', 'suspended'] as const).map((s) => (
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

      {votersQuery.isError ? (
        <Alert variant="error">{(votersQuery.error as Error).message}</Alert>
      ) : null}

      {votersQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : filteredVoters.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No voters in register"
          description="Add individual voters or upload a CSV/XLSX voter register to begin preparing eligible electorates."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Reg Number</th>
                  <th className="px-4 py-3">Voter</th>
                  <th className="px-4 py-3">Unit / Group</th>
                  <th className="px-4 py-3">Eligibility</th>
                  <th className="px-4 py-3 text-right">Update Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredVoters.map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3 font-mono text-xs font-medium text-ink-primary">
                      {v.registration_number}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink-primary">{v.full_name}</p>
                      <p className="text-xs text-ink-secondary">
                        {[v.email, v.phone].filter(Boolean).join(' • ') || 'No contact'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-secondary">
                      {[v.faculty, v.department, v.class_name].filter(Boolean).join(' / ') || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusBadge[v.eligibility_status]}>
                        {v.eligibility_status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openEditModal(v)}
                          title="Edit voter details"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </Button>
                        <select
                          aria-label={`Eligibility for ${v.full_name}`}
                          value={v.eligibility_status}
                          onChange={(e) =>
                            statusMutation.mutate({
                              voterId: v.id,
                              status: e.target.value as EligibleVoterRow['eligibility_status'],
                            })
                          }
                          className="rounded border border-border-subtle bg-surface-card px-2 py-1 text-xs"
                        >
                          <option value="eligible">Eligible</option>
                          <option value="pending_review">Pending Review</option>
                          <option value="ineligible">Ineligible</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Import History */}
      {(batchesQuery.data?.length ?? 0) > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Recent Voter Import Batches</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border-subtle text-sm">
            {(batchesQuery.data ?? []).map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-medium text-ink-primary">{b.name}</p>
                  <p className="text-xs text-ink-secondary">
                    {b.source_filename ?? 'Manual batch'} • {formatDateTime(b.created_at)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="success">{b.valid_rows} imported</Badge>
                  {b.rejected_rows > 0 ? (
                    <Badge variant="error">{b.rejected_rows} rejected</Badge>
                  ) : null}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
