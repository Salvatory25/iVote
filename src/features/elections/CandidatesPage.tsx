import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Image as ImageIcon, Plus, Upload, UserCheck, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/navigation/PageHeader';
import {
  CandidatePosterModal,
  type CandidatePosterData,
} from '@/components/elections/CandidatePosterCard';
import { fetchInstitutionProfile } from '@/features/institution/api';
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
  createCandidate,
  fetchInstitutionCandidates,
  fetchInstitutionElections,
  fetchInstitutionPositions,
  updateCandidatePhoto,
  updateCandidateStatus,
  type CandidateRow,
} from './api';

const statusVariant: Record<CandidateRow['status'], 'warning' | 'success' | 'error' | 'neutral'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'error',
  withdrawn: 'neutral',
};

export function CandidatesPage() {
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const [electionFilter, setElectionFilter] = useState('all');
  const [formElectionId, setFormElectionId] = useState('');
  const [formPositionId, setFormPositionId] = useState('');
  const [fullName, setFullName] = useState('');
  const [regNo, setRegNo] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [runningMateName, setRunningMateName] = useState('');
  const [runningMateReg, setRunningMateReg] = useState('');
  const [runningMatePhoto, setRunningMatePhoto] = useState('');
  const [uploadingMatePhoto, setUploadingMatePhoto] = useState(false);
  const [manifesto, setManifesto] = useState('');
  const [posterPreview, setPosterPreview] = useState<CandidatePosterData | null>(null);

  const profileQuery = useQuery({
    queryKey: ['institution', institutionId, 'profile'],
    queryFn: () => fetchInstitutionProfile(institutionId!),
    enabled: Boolean(institutionId),
  });

  const uploadImageToStorage = async (
    file: File,
    onDone: (url: string) => void,
    setBusy: (b: boolean) => void
  ) => {
    if (!institutionId) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please upload a JPG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be smaller than 5 MB.');
      return;
    }
    setBusy(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${institutionId}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from('candidate-photos')
        .upload(path, file, { cacheControl: '3600', upsert: false });
      if (uploadErr) throw uploadErr;
      const { data: pub } = supabase.storage.from('candidate-photos').getPublicUrl(path);
      onDone(pub.publicUrl);
      toast.success('Photo uploaded');
    } catch (err) {
      toast.error((err as Error).message || 'Photo upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadImageToStorage(file, setPhotoUrl, setUploadingPhoto);
  };

  const handleMatePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) await uploadImageToStorage(file, setRunningMatePhoto, setUploadingMatePhoto);
  };

  const electionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'elections'],
    queryFn: () => fetchInstitutionElections(institutionId!),
    enabled: Boolean(institutionId),
  });

  const positionsQuery = useQuery({
    queryKey: ['institution', institutionId, 'positions', 'all'],
    queryFn: () => fetchInstitutionPositions(institutionId!),
    enabled: Boolean(institutionId),
  });

  const candidatesQuery = useQuery({
    queryKey: ['institution', institutionId, 'candidates', electionFilter],
    queryFn: () =>
      fetchInstitutionCandidates(
        institutionId!,
        electionFilter === 'all' ? undefined : electionFilter
      ),
    enabled: Boolean(institutionId),
  });

  const editableElections = (electionsQuery.data ?? []).filter((e) =>
    ['draft', 'published'].includes(e.status)
  );
  const activeFormElection = formElectionId || editableElections[0]?.id || '';
  const formPositions = useMemo(
    () => (positionsQuery.data ?? []).filter((p) => p.election_id === activeFormElection),
    [positionsQuery.data, activeFormElection]
  );

  const createMutation = useMutation({
    mutationFn: () => {
      const targetPos = formPositionId || formPositions[0]?.id;
      if (!activeFormElection || !targetPos) {
        throw new Error('Select an election and position first.');
      }
      if (!photoUrl.trim()) {
        throw new Error('Please choose a candidate photo from your device before adding.');
      }
      if (runningMateName.trim() && !runningMatePhoto.trim()) {
        throw new Error('Please choose a photo for the Running Mate from your device.');
      }
      return createCandidate({
        institution_id: institutionId!,
        election_id: activeFormElection,
        position_id: targetPos,
        full_name: fullName.trim(),
        registration_number: regNo.trim() || null,
        photo_url: photoUrl.trim(),
        running_mate_name: runningMateName.trim() || null,
        running_mate_reg_number: runningMateReg.trim() || null,
        running_mate_photo_url: runningMatePhoto.trim() || null,
        short_bio: null,
        manifesto: manifesto.trim() || null,
        created_by: user?.id ?? null,
      });
    },
    onSuccess: () => {
      toast.success('Candidate / ticket registered');
      setFullName('');
      setRegNo('');
      setPhotoUrl('');
      setRunningMateName('');
      setRunningMateReg('');
      setRunningMatePhoto('');
      setManifesto('');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'candidates'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const statusMutation = useMutation({
    mutationFn: updateCandidateStatus,
    onSuccess: () => {
      toast.success('Candidate status updated');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'candidates'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleRowPhotoUpload = async (candidateId: string, file: File) => {
    if (!institutionId) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please choose a JPG, PNG, or WebP image from your device.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Photo must be 5 MB or smaller.');
      return;
    }
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${institutionId}/${candidateId}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from('candidate-photos')
        .upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const { data: pub } = supabase.storage.from('candidate-photos').getPublicUrl(path);
      await updateCandidatePhoto({ candidateId, photoUrl: pub.publicUrl });
      toast.success('Candidate photo updated');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'candidates'] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Photo upload failed');
    }
  };

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage candidates.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidates & Nominations"
        description="Register candidates, attach manifestos and photographs, and approve, reject, or withdraw nominations."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-brand-primary" /> Register Candidate
          </CardTitle>
        </CardHeader>
        <CardContent>
          {editableElections.length === 0 ? (
            <Alert variant="info">
              Create a draft or published election with at least one position to add candidates.
            </Alert>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!fullName.trim()) return;
                createMutation.mutate();
              }}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="c-elec">Election</Label>
                <select
                  id="c-elec"
                  value={activeFormElection}
                  onChange={(e) => {
                    setFormElectionId(e.target.value);
                    setFormPositionId('');
                  }}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {editableElections.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-pos">Position</Label>
                <select
                  id="c-pos"
                  value={formPositionId || formPositions[0]?.id || ''}
                  onChange={(e) => setFormPositionId(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {formPositions.length === 0 ? (
                    <option value="">No positions in election</option>
                  ) : (
                    formPositions.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))
                  )}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-name">Candidate Full Name</Label>
                <Input
                  id="c-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Full name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-reg">Registration No. (Optional)</Label>
                <Input id="c-reg" value={regNo} onChange={(e) => setRegNo(e.target.value)} />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="c-photo-file">Candidate Photo * (Required for all positions)</Label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-subtle bg-surface-page px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-surface-muted">
                    <Upload className="h-3.5 w-3.5 text-brand-primary" />
                    <span>{uploadingPhoto ? 'Uploading...' : photoUrl ? 'Change Photo' : 'Choose Photo from Device'}</span>
                    <input
                      id="c-photo-file"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={(e) => void handlePhotoUpload(e)}
                    />
                  </label>
                  {photoUrl ? (
                    <div className="flex items-center gap-2">
                      <img
                        src={photoUrl}
                        alt="Candidate preview"
                        className="h-11 w-11 rounded-md border border-border-subtle object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className="text-xs font-medium text-status-error hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-ink-muted">JPG, PNG, or WebP (max 5 MB)</span>
                  )}
                </div>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="c-man">Manifesto Summary</Label>
                <Input
                  id="c-man"
                  value={manifesto}
                  onChange={(e) => setManifesto(e.target.value)}
                  placeholder="Key campaign pledges"
                />
              </div>

              {/* Optional Joint Ticket: Running Mate / Vice President */}
              <div className="rounded-lg border border-border-subtle bg-surface-page p-4 sm:col-span-2 lg:col-span-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  Running Mate / Vice President (Optional — Pairs Both Leaders on One Ballot Ticket)
                </p>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label htmlFor="c-mate-name">Running Mate Full Name</Label>
                    <Input
                      id="c-mate-name"
                      value={runningMateName}
                      onChange={(e) => setRunningMateName(e.target.value)}
                      placeholder="e.g. Vice President Name"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-mate-reg">Running Mate Reg No. (Optional)</Label>
                    <Input
                      id="c-mate-reg"
                      value={runningMateReg}
                      onChange={(e) => setRunningMateReg(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="c-mate-photo-file">
                      Running Mate Photo {runningMateName.trim() ? '* (Required)' : '(Optional)'}
                    </Label>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-white px-3 py-2 text-xs font-medium hover:bg-surface-muted">
                        <Upload className="h-3.5 w-3.5" />
                        <span>{uploadingMatePhoto ? 'Uploading...' : 'Upload Photo'}</span>
                        <input
                          id="c-mate-photo-file"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          disabled={uploadingMatePhoto}
                          onChange={(e) => void handleMatePhotoUpload(e)}
                        />
                      </label>
                      {runningMatePhoto ? (
                        <img
                          src={runningMatePhoto}
                          alt="Running mate preview"
                          className="h-9 w-9 rounded border border-border-subtle object-cover"
                        />
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex justify-end sm:col-span-2 lg:col-span-4">
                <Button
                  type="submit"
                  disabled={createMutation.isPending || formPositions.length === 0}
                >
                  {createMutation.isPending ? 'Registering...' : 'Add Candidate'}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Label htmlFor="c-filter" className="text-xs text-ink-secondary">
          Filter by Election:
        </Label>
        <select
          id="c-filter"
          value={electionFilter}
          onChange={(e) => setElectionFilter(e.target.value)}
          className="rounded-md border border-border-subtle bg-surface-card px-3 py-1.5 text-sm"
        >
          <option value="all">All Elections</option>
          {(electionsQuery.data ?? []).map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
      </div>

      {candidatesQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (candidatesQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No candidates registered yet"
          description="Add candidates above or during the 7-step election creation wizard."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Position &amp; Election</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Nomination Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {(candidatesQuery.data ?? []).map((c) => {
                  const locked =
                    c.elections &&
                    ['open', 'closed', 'tallied', 'results_published'].includes(c.elections.status);
                  return (
                    <tr key={c.id}>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex -space-x-2 shrink-0">
                            {c.photo_url ? (
                              <img
                                src={c.photo_url}
                                alt={c.full_name}
                                className="h-10 w-10 rounded-lg border border-border-subtle object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-amber-400 bg-amber-50 text-[10px] font-semibold text-amber-800">
                                No Pic
                              </div>
                            )}
                            {c.running_mate_photo_url ? (
                              <img
                                src={c.running_mate_photo_url}
                                alt={c.running_mate_name ?? 'Running Mate'}
                                className="h-10 w-10 rounded-lg border-2 border-white object-cover"
                              />
                            ) : null}
                          </div>
                          <div>
                            <p className="font-medium text-ink-primary">
                              {c.full_name}
                              {c.running_mate_name ? (
                                <span className="text-brand-primary"> &amp; {c.running_mate_name} (Vice)</span>
                              ) : null}
                            </p>
                            <p className="text-xs text-ink-secondary">
                              {c.registration_number ? `${c.registration_number} • ` : ''}
                              {c.manifesto || 'No manifesto added'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">
                        <p className="font-medium text-ink-primary">
                          {c.election_positions?.title ?? '—'}
                        </p>
                        <p>{c.elections?.title ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={statusVariant[c.status]}>{c.status}</Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              setPosterPreview({
                                fullName: c.full_name,
                                runningMateName: c.running_mate_name,
                                photoUrl: c.photo_url,
                                runningMatePhotoUrl: c.running_mate_photo_url,
                                positionTitle: c.election_positions?.title ?? 'Candidate',
                                electionTitle: c.elections?.title ?? 'Official Election',
                                institutionName:
                                  profileQuery.data?.institution.name ??
                                  activeMembership?.institution.name ??
                                  'Institution',
                                institutionLogoUrl: profileQuery.data?.profile?.logo_url ?? null,
                                registrationNumber: c.registration_number,
                              })
                            }
                          >
                            <ImageIcon className="h-3.5 w-3.5 text-brand-primary" /> Poster
                          </Button>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border-subtle bg-surface-page px-2.5 py-1.5 text-xs font-medium text-ink-primary hover:bg-surface-muted">
                            <Upload className="h-3.5 w-3.5 text-brand-primary" />
                            <span>{c.photo_url ? 'Change Photo' : 'Add Photo'}</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleRowPhotoUpload(c.id, file);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          {c.status !== 'approved' ? (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={Boolean(locked) || statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({ candidateId: c.id, status: 'approved' })
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </Button>
                          ) : null}
                          {c.status !== 'withdrawn' ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={Boolean(locked) || statusMutation.isPending}
                              onClick={() =>
                                statusMutation.mutate({ candidateId: c.id, status: 'withdrawn' })
                              }
                            >
                              <XCircle className="h-3.5 w-3.5 text-status-error" /> Withdraw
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

      {posterPreview ? (
        <CandidatePosterModal
          data={posterPreview}
          onClose={() => setPosterPreview(null)}
        />
      ) : null}
    </div>
  );
}
