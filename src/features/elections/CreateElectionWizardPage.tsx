import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Check, ChevronLeft, ChevronRight, Plus, Trash2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { useAuth } from '@/hooks/useAuth';
import { fetchEligibleVoters } from '@/features/institution/api';
import {
  createElectionFromWizard,
  ELECTION_CATEGORIES,
  type ElectionCategory,
  type TieHandlingRule,
  type VotingMethod,
  type WizardCandidateDraft,
  type WizardPositionDraft,
} from './api';

const STEP_TITLES = [
  'Basic Info',
  'Schedule',
  'Rules',
  'Positions',
  'Candidates',
  'Eligible Voters',
  'Review & Publish',
];

function defaultDateTimeLocal(hoursAhead: number): string {
  const d = new Date(Date.now() + hoursAhead * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CreateElectionWizardPage() {
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [step, setStep] = useState(0);

  // Step 1: Basic Info
  const [title, setTitle] = useState('');
  const [referenceCode, setReferenceCode] = useState(
    `EL-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`
  );
  const [category, setCategory] = useState<ElectionCategory>('student_government');
  const [language, setLanguage] = useState<'en' | 'sw'>('en');
  const [description, setDescription] = useState('');

  // Step 2: Schedule
  const [regOpens, setRegOpens] = useState('');
  const [regCloses, setRegCloses] = useState('');
  const [votingOpens, setVotingOpens] = useState(() => defaultDateTimeLocal(1));
  const [votingCloses, setVotingCloses] = useState(() => defaultDateTimeLocal(25));
  const [timezone, setTimezone] = useState('Africa/Dar_es_Salaam');
  const [autoOpen, setAutoOpen] = useState(true);
  const [autoClose, setAutoClose] = useState(true);
  const [gracePeriod, setGracePeriod] = useState(0);

  // Step 3: Rules
  const [votingMethod, setVotingMethod] = useState<VotingMethod>('single_choice');
  const [allowAbstention, setAllowAbstention] = useState(true);
  const [allowSkipPosition, setAllowSkipPosition] = useState(true);
  const [allowBallotReview, setAllowBallotReview] = useState(true);
  const [allowWithdrawal, setAllowWithdrawal] = useState(true);
  const [showInterim, setShowInterim] = useState(false);
  const [tieRule, setTieRule] = useState<TieHandlingRule>('runoff_election');
  const [pubPolicy, setPubPolicy] = useState<'manual_approval' | 'dual_approval'>('manual_approval');

  // Step 4: Positions
  const [positions, setPositions] = useState<WizardPositionDraft[]>([
    {
      tempId: 'pos-1',
      title: 'President',
      description: 'Leads the executive council and represents all members.',
      min_selections: 0,
      max_selections: 1,
      allow_abstention: true,
    },
  ]);

  // Step 5: Candidates
  const [candidates, setCandidates] = useState<WizardCandidateDraft[]>([]);
  const [candPosId, setCandPosId] = useState('pos-1');
  const [candName, setCandName] = useState('');
  const [candMateName, setCandMateName] = useState('');
  const [candMatePhoto, setCandMatePhoto] = useState('');
  const [candReg, setCandReg] = useState('');
  const [candPhoto, setCandPhoto] = useState('');
  const [uploadingCandPhoto, setUploadingCandPhoto] = useState(false);
  const [uploadingMatePhoto, setUploadingMatePhoto] = useState(false);
  const [candBio, setCandBio] = useState('');
  const [candManifesto, setCandManifesto] = useState('');

  const uploadCandidateFile = async (
    file: File,
    prefix: 'cand' | 'mate',
    onUrl: (url: string) => void,
    setBusy: (busy: boolean) => void
  ) => {
    if (!institutionId) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Please choose a JPG, PNG, or WebP image from your device.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5 MB or smaller.');
      return;
    }
    setBusy(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `${institutionId}/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from('candidate-photos')
        .upload(path, file, { upsert: false, contentType: file.type });
      if (error) throw error;
      const { data: pub } = supabase.storage.from('candidate-photos').getPublicUrl(path);
      onUrl(pub.publicUrl);
      toast.success('Photo uploaded from device');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setBusy(false);
    }
  };

  // Step 6: Eligible Voters
  const votersQuery = useQuery({
    queryKey: ['institution', institutionId, 'voters'],
    queryFn: () => fetchEligibleVoters(institutionId!),
    enabled: Boolean(institutionId),
  });
  const [includeAllEligible, setIncludeAllEligible] = useState(true);
  const [departmentFilter, setDepartmentFilter] = useState('all');

  const eligibleVoters = useMemo(
    () => (votersQuery.data ?? []).filter((v) => v.eligibility_status === 'eligible'),
    [votersQuery.data]
  );

  const departments = useMemo(() => {
    const set = new Set<string>();
    eligibleVoters.forEach((v) => {
      if (v.department) set.add(v.department);
    });
    return Array.from(set).sort();
  }, [eligibleVoters]);

  const selectedVoterIds = useMemo(() => {
    if (includeAllEligible || departmentFilter === 'all') {
      return eligibleVoters.map((v) => v.id);
    }
    return eligibleVoters.filter((v) => v.department === departmentFilter).map((v) => v.id);
  }, [eligibleVoters, includeAllEligible, departmentFilter]);

  // Step 7: Publish mode
  const [publishImmediately, setPublishImmediately] = useState(false);

  const createMutation = useMutation({
    mutationFn: () =>
      createElectionFromWizard({
        institutionId: institutionId!,
        createdBy: user?.id ?? null,
        reference_code: referenceCode,
        title,
        description,
        category,
        language,
        registration_opens_at: regOpens ? new Date(regOpens).toISOString() : null,
        registration_closes_at: regCloses ? new Date(regCloses).toISOString() : null,
        voting_opens_at: new Date(votingOpens).toISOString(),
        voting_closes_at: new Date(votingCloses).toISOString(),
        timezone,
        auto_open: autoOpen,
        auto_close: autoClose,
        grace_period_minutes: gracePeriod,
        voting_method: votingMethod,
        allow_abstention: allowAbstention,
        allow_skip_position: allowSkipPosition,
        allow_ballot_review: allowBallotReview,
        allow_candidate_withdrawal: allowWithdrawal,
        show_interim_results: showInterim,
        tie_handling_rule: tieRule,
        result_publication_policy: pubPolicy,
        publishImmediately,
        positions,
        candidates,
        eligibleVoterIds: selectedVoterIds,
      }),
    onSuccess: (created) => {
      toast.success(
        publishImmediately
          ? 'Election created and published successfully'
          : 'Election saved as draft'
      );
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
      navigate(`/institution/elections/${created.id}`);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to create an election.</Alert>;
  }

  const canAdvance = () => {
    if (step === 0) return title.trim().length >= 3 && referenceCode.trim().length >= 2;
    if (step === 1) return Boolean(votingOpens && votingCloses && new Date(votingCloses) > new Date(votingOpens));
    if (step === 3) return positions.length > 0 && positions.every((p) => p.title.trim().length >= 2);
    return true;
  };

  const handleAddPosition = () => {
    const nextId = `pos-${Date.now()}`;
    setPositions((prev) => [
      ...prev,
      {
        tempId: nextId,
        title: '',
        description: '',
        min_selections: 0,
        max_selections: 1,
        allow_abstention: allowAbstention,
      },
    ]);
  };

  const handleAddCandidate = () => {
    if (!candName.trim()) {
      toast.error('Enter candidate full name');
      return;
    }
    if (!candPhoto.trim()) {
      toast.error('Please choose a candidate photo from your device before adding.');
      return;
    }
    if (candMateName.trim() && !candMatePhoto.trim()) {
      toast.error('Please choose a photo for the Running Mate from your device.');
      return;
    }
    const targetPos = candPosId || positions[0]?.tempId;
    if (!targetPos) {
      toast.error('Create at least one position first');
      return;
    }
    setCandidates((prev) => [
      ...prev,
      {
        tempId: `cand-${Date.now()}`,
        positionTempId: targetPos,
        full_name: candName.trim(),
        running_mate_name: candMateName.trim() || undefined,
        running_mate_photo_url: candMatePhoto.trim() || undefined,
        registration_number: candReg.trim(),
        photo_url: candPhoto.trim(),
        short_bio: candBio.trim(),
        manifesto: candManifesto.trim(),
      },
    ]);
    setCandName('');
    setCandMateName('');
    setCandMatePhoto('');
    setCandReg('');
    setCandPhoto('');
    setCandBio('');
    setCandManifesto('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create Election"
        description="Guided 7-step election configuration wizard. Sensitive rules lock automatically once voting opens."
      />

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {STEP_TITLES.map((label, idx) => (
          <button
            key={label}
            type="button"
            onClick={() => idx <= step && setStep(idx)}
            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
              idx === step
                ? 'border-brand-primary bg-surface-muted text-brand-primary'
                : idx < step
                  ? 'border-green-200 bg-green-50/70 text-status-success'
                  : 'border-border-subtle bg-surface-card text-ink-secondary'
            }`}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current text-[10px] font-bold">
              {idx < step ? <Check className="h-3 w-3" /> : idx + 1}
            </span>
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            Step {step + 1}: {STEP_TITLES[step]}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* STEP 1: Basic Info */}
          {step === 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="el-title">Election Title</Label>
                <Input
                  id="el-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. 2026 Student Government General Election"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-ref">Election Reference Number</Label>
                <Input
                  id="el-ref"
                  value={referenceCode}
                  onChange={(e) => setReferenceCode(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-cat">Election Category</Label>
                <select
                  id="el-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ElectionCategory)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {ELECTION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-lang">Election Language</Label>
                <select
                  id="el-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'en' | 'sw')}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  <option value="en">English</option>
                  <option value="sw">Kiswahili</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="el-desc">Election Description &amp; Voter Instructions</Label>
                <textarea
                  id="el-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions displayed to eligible voters before casting their ballot..."
                  className="w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                />
              </div>
            </div>
          ) : null}

          {/* STEP 2: Schedule */}
          {step === 1 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="el-vopen">Voting Start Date &amp; Time</Label>
                <Input
                  id="el-vopen"
                  type="datetime-local"
                  value={votingOpens}
                  onChange={(e) => setVotingOpens(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-vclose">Voting Closing Date &amp; Time</Label>
                <Input
                  id="el-vclose"
                  type="datetime-local"
                  value={votingCloses}
                  onChange={(e) => setVotingCloses(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-ropen">Registration Opens (Optional)</Label>
                <Input
                  id="el-ropen"
                  type="datetime-local"
                  value={regOpens}
                  onChange={(e) => setRegOpens(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-rclose">Registration Closes (Optional)</Label>
                <Input
                  id="el-rclose"
                  type="datetime-local"
                  value={regCloses}
                  onChange={(e) => setRegCloses(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-tz">Time Zone</Label>
                <select
                  id="el-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  <option value="Africa/Dar_es_Salaam">Africa/Dar_es_Salaam (UTC+3)</option>
                  <option value="Africa/Nairobi">Africa/Nairobi (UTC+3)</option>
                  <option value="Africa/Kampala">Africa/Kampala (UTC+3)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="el-grace">Grace Period (Minutes, 0–60)</Label>
                <Input
                  id="el-grace"
                  type="number"
                  min={0}
                  max={60}
                  value={gracePeriod}
                  onChange={(e) => setGracePeriod(Number(e.target.value))}
                />
              </div>
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={autoOpen} onChange={(e) => setAutoOpen(e.target.checked)} />
                  Automatic Opening at Scheduled Start
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={autoClose} onChange={(e) => setAutoClose(e.target.checked)} />
                  Automatic Closing at Scheduled End
                </label>
              </div>
            </div>
          ) : null}

          {/* STEP 3: Rules */}
          {step === 2 ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="el-method">Voting Method</Label>
                  <select
                    id="el-method"
                    value={votingMethod}
                    onChange={(e) => setVotingMethod(e.target.value as VotingMethod)}
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="single_choice">Single Choice (First Past the Post)</option>
                    <option value="multi_choice">Multi-Choice (Up to Position Max)</option>
                    <option value="approval">Approval Voting</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="el-tie">Tie-Handling Rule</Label>
                  <select
                    id="el-tie"
                    value={tieRule}
                    onChange={(e) => setTieRule(e.target.value as TieHandlingRule)}
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="runoff_election">Conduct Runoff Election</option>
                    <option value="committee_resolution">Electoral Committee Resolution</option>
                    <option value="coin_toss_audited">Audited Public Draw</option>
                    <option value="shared_seat">Shared Seat</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="el-pub">Result Publication Policy</Label>
                  <select
                    id="el-pub"
                    value={pubPolicy}
                    onChange={(e) =>
                      setPubPolicy(e.target.value as 'manual_approval' | 'dual_approval')
                    }
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="manual_approval">Authorized Admin Approval</option>
                    <option value="dual_approval">Dual Officer Approval</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Allow Skipping a Position', allowAbstention, setAllowAbstention],
                  ['Allow Skipping Positions', allowSkipPosition, setAllowSkipPosition],
                  ['Require Ballot Review Before Submit', allowBallotReview, setAllowBallotReview],
                  ['Allow Candidate Withdrawal Before Open', allowWithdrawal, setAllowWithdrawal],
                  ['Show Interim Candidate Totals (Not Recommended)', showInterim, setShowInterim],
                ].map(([label, checked, setter]) => (
                  <label
                    key={label as string}
                    className="flex items-center gap-2.5 rounded-md border border-border-subtle p-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={checked as boolean}
                      onChange={(e) => (setter as (v: boolean) => void)(e.target.checked)}
                    />
                    <span>{label as string}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          {/* STEP 4: Positions */}
          {step === 3 ? (
            <div className="space-y-4">
              {positions.map((pos, idx) => (
                <div
                  key={pos.tempId}
                  className="grid gap-3 rounded-md border border-border-subtle bg-surface-page p-4 sm:grid-cols-12"
                >
                  <div className="space-y-1 sm:col-span-4">
                    <Label>Position Title #{idx + 1}</Label>
                    <Input
                      value={pos.title}
                      onChange={(e) =>
                        setPositions((prev) =>
                          prev.map((p) => (p.tempId === pos.tempId ? { ...p, title: e.target.value } : p))
                        )
                      }
                      placeholder="e.g. Vice President"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-4">
                    <Label>Description</Label>
                    <Input
                      value={pos.description}
                      onChange={(e) =>
                        setPositions((prev) =>
                          prev.map((p) =>
                            p.tempId === pos.tempId ? { ...p, description: e.target.value } : p
                          )
                        )
                      }
                      placeholder="Role summary"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label>Max Votes</Label>
                    <Input
                      type="number"
                      min={1}
                      max={20}
                      value={pos.max_selections}
                      onChange={(e) =>
                        setPositions((prev) =>
                          prev.map((p) =>
                            p.tempId === pos.tempId
                              ? { ...p, max_selections: Math.max(1, Number(e.target.value)) }
                              : p
                          )
                        )
                      }
                    />
                  </div>
                  <div className="flex items-end justify-end sm:col-span-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={positions.length <= 1}
                      onClick={() =>
                        setPositions((prev) => prev.filter((p) => p.tempId !== pos.tempId))
                      }
                    >
                      <Trash2 className="h-4 w-4 text-status-error" />
                    </Button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="outline" onClick={handleAddPosition}>
                <Plus className="h-4 w-4" /> Add Another Position
              </Button>
            </div>
          ) : null}

          {/* STEP 5: Candidates */}
          {step === 4 ? (
            <div className="space-y-5">
              <div className="grid gap-3 rounded-md border border-border-subtle bg-surface-page p-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Position</Label>
                  <select
                    value={candPosId || positions[0]?.tempId || ''}
                    onChange={(e) => setCandPosId(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    {positions.map((p) => (
                      <option key={p.tempId} value={p.tempId}>
                        {p.title || 'Untitled Position'}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Candidate Full Name</Label>
                  <Input
                    value={candName}
                    onChange={(e) => setCandName(e.target.value)}
                    placeholder="e.g. Neema Juma (President)"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Running Mate / Vice President (Optional)</Label>
                  <Input
                    value={candMateName}
                    onChange={(e) => setCandMateName(e.target.value)}
                    placeholder="e.g. John Mushi (Vice President)"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Registration / Member No. (Optional)</Label>
                  <Input value={candReg} onChange={(e) => setCandReg(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Candidate Photo * (Required for all positions)</Label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-subtle bg-white px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-muted">
                      <Upload className="h-3.5 w-3.5 text-brand-primary" />
                      <span>{uploadingCandPhoto ? 'Uploading...' : candPhoto ? 'Change Photo' : 'Choose Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingCandPhoto}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void uploadCandidateFile(file, 'cand', setCandPhoto, setUploadingCandPhoto);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {candPhoto ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={candPhoto}
                          alt="Candidate preview"
                          className="h-10 w-10 rounded-md border border-border-subtle object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setCandPhoto('')}
                          className="rounded p-1 text-ink-secondary hover:bg-surface-muted hover:text-status-error"
                          aria-label="Remove candidate photo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-ink-muted">JPG, PNG, or WebP (max 5 MB)</span>
                    )}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>
                    Running Mate Photo {candMateName.trim() ? '* (Required)' : '(Optional — Choose from Device)'}
                  </Label>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-subtle bg-white px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-muted">
                      <Upload className="h-3.5 w-3.5 text-brand-primary" />
                      <span>{uploadingMatePhoto ? 'Uploading...' : candMatePhoto ? 'Change Photo' : 'Choose Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingMatePhoto}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void uploadCandidateFile(file, 'mate', setCandMatePhoto, setUploadingMatePhoto);
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {candMatePhoto ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={candMatePhoto}
                          alt="Running mate preview"
                          className="h-10 w-10 rounded-md border border-border-subtle object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => setCandMatePhoto('')}
                          className="rounded p-1 text-ink-secondary hover:bg-surface-muted hover:text-status-error"
                          aria-label="Remove running mate photo"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-ink-muted">Optional joint-ticket photo</span>
                    )}
                  </div>
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label>Short Bio / Manifesto</Label>
                  <textarea
                    rows={2}
                    value={candManifesto}
                    onChange={(e) => setCandManifesto(e.target.value)}
                    className="w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <Button type="button" variant="secondary" onClick={handleAddCandidate}>
                    <Plus className="h-4 w-4" /> Add Candidate to Ballot
                  </Button>
                </div>
              </div>

              {candidates.length > 0 ? (
                <div className="divide-y divide-border-subtle rounded-md border border-border-subtle">
                  {candidates.map((c) => {
                    const pos = positions.find((p) => p.tempId === c.positionTempId);
                    return (
                      <div key={c.tempId} className="flex items-center justify-between px-4 py-3 text-sm">
                        <div className="flex items-center gap-3">
                          {c.photo_url ? (
                            <img
                              src={c.photo_url}
                              alt={c.full_name}
                              className="h-10 w-10 rounded-lg border border-border-subtle object-cover"
                            />
                          ) : null}
                          <div>
                            <p className="font-medium text-ink-primary">
                              {c.full_name}
                              {c.running_mate_name ? ` & ${c.running_mate_name} (Vice)` : ''}
                            </p>
                            <p className="text-xs text-ink-secondary">
                              {pos?.title ?? 'Position'} {c.registration_number ? `• ${c.registration_number}` : ''}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setCandidates((prev) => prev.filter((item) => item.tempId !== c.tempId))
                          }
                        >
                          <Trash2 className="h-4 w-4 text-status-error" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-ink-secondary">
                  You can add candidates now or manage nominations later from the Candidates module.
                </p>
              )}
            </div>
          ) : null}

          {/* STEP 6: Eligible Voters */}
          {step === 5 ? (
            <div className="space-y-4">
              <Alert variant="info" title="Institutional Voter Register">
                Found <strong>{eligibleVoters.length}</strong> eligible voter(s) in your
                institution&apos;s register. You can also import more voters at any time before
                voting closes.
              </Alert>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={includeAllEligible}
                  onChange={(e) => setIncludeAllEligible(e.target.checked)}
                />
                Include all eligible institutional voters ({eligibleVoters.length})
              </label>

              {!includeAllEligible && departments.length > 0 ? (
                <div className="max-w-xs space-y-1.5">
                  <Label>Filter by Department</Label>
                  <select
                    value={departmentFilter}
                    onChange={(e) => setDepartmentFilter(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="all">All Departments</option>
                    {departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              <p className="text-sm text-ink-secondary">
                Voters assigned to this election: <strong className="text-ink-primary">{selectedVoterIds.length}</strong>
              </p>
            </div>
          ) : null}

          {/* STEP 7: Review & Publish */}
          {step === 6 ? (
            <div className="space-y-4 text-sm">
              <div className="grid gap-4 rounded-md border border-border-subtle bg-surface-page p-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs text-ink-secondary">Election Title</p>
                  <p className="font-semibold text-ink-primary">{title}</p>
                  <p className="text-xs text-ink-secondary">Ref: {referenceCode}</p>
                </div>
                <div>
                  <p className="text-xs text-ink-secondary">Voting Window ({timezone})</p>
                  <p className="font-medium text-ink-primary">
                    {votingOpens} &rarr; {votingCloses}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-secondary">Positions &amp; Candidates</p>
                  <p className="font-medium text-ink-primary">
                    {positions.length} position(s) • {candidates.length} candidate(s)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-ink-secondary">Eligible Voters Assigned</p>
                  <p className="font-medium text-ink-primary">{selectedVoterIds.length} voter(s)</p>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-md border border-border-subtle p-3.5">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                />
                <span>
                  <strong className="block text-ink-primary">Publish Election Immediately</strong>
                  <span className="text-xs text-ink-secondary">
                    Leave unchecked to save as a Draft so you can review candidates and voter lists
                    before publication.
                  </span>
                </span>
              </label>

              <div className="flex items-center gap-2">
                <Badge variant="primary">Interim Results: {showInterim ? 'Visible' : 'Sealed'}</Badge>
                <Badge variant="neutral">Tie Rule: {tieRule.replace('_', ' ')}</Badge>
              </div>
            </div>
          ) : null}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
            <Button
              type="button"
              variant="outline"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ChevronLeft className="h-4 w-4" /> Previous
            </Button>

            {step < STEP_TITLES.length - 1 ? (
              <Button
                type="button"
                disabled={!canAdvance()}
                onClick={() => setStep((s) => Math.min(STEP_TITLES.length - 1, s + 1))}
              >
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending
                  ? 'Saving Election...'
                  : publishImmediately
                    ? 'Confirm & Publish Election'
                    : 'Create Draft Election'}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
