import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  UserCheck,
  Vote,
} from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { ElectionResultsVisual } from '@/components/charts/ElectionResultsVisual';
import { supabase } from '@/lib/supabase';
import { extractEdgeFunctionError } from '@/lib/edgeErrors';
import { formatDateTime } from '@/lib/utils';

interface PublicCandidate {
  id: string;
  position_id: string;
  full_name: string;
  registration_number: string | null;
  photo_url: string | null;
  running_mate_name: string | null;
  running_mate_reg_number: string | null;
  running_mate_photo_url: string | null;
  short_bio: string | null;
  manifesto: string | null;
}

interface PublicPosition {
  id: string;
  title: string;
  description: string | null;
  min_selections: number;
  max_selections: number;
  allow_abstention: boolean;
  candidates: PublicCandidate[];
}

interface PublicElectionData {
  election: {
    id: string;
    reference_code: string;
    title: string;
    description: string | null;
    status: string;
    voting_opens_at: string;
    voting_closes_at: string;
    timezone: string;
    allow_abstention: boolean;
    allow_skip_position: boolean;
    allow_ballot_review: boolean;
    institution_name: string;
    institution_logo_url?: string | null;
    allowed_verification_channels: ('email' | 'sms' | 'institutional_sso')[];
  };
  positions: PublicPosition[];
  published_results:
    | {
        position_id: string;
        candidate_id: string | null;
        is_abstention_row: boolean;
        vote_count: number;
        percentage: number;
        is_winner: boolean;
        is_tie: boolean;
      }[]
    | null;
}

interface VotingReceipt {
  election_reference: string;
  receipt_code: string;
  submitted_at: string;
  integrity_digest_prefix: string;
}

type Stage = 'loading' | 'error' | 'identify' | 'otp' | 'ballot' | 'review' | 'receipt';

const STEP_LABELS = ['1. Student ID', '2. Code', '3. Choose Leaders', '4. Confirm', '5. Done'];
const STAGE_TO_STEP: Record<Stage, number> = {
  loading: 0,
  error: 0,
  identify: 0,
  otp: 1,
  ballot: 2,
  review: 3,
  receipt: 4,
};

export function PublicVotingPage() {
  const { electionRef } = useParams<{ electionRef: string }>();

  const [stage, setStage] = useState<Stage>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<PublicElectionData | null>(null);

  // Step 1: Identify (SMS default since zero spam folder; students can pick Email too)
  const [regNumber, setRegNumber] = useState('');
  const [channel, setChannel] = useState<'email' | 'sms'>('sms');
  const [requestingOtp, setRequestingOtp] = useState(false);

  // Step 2: OTP
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [voterName, setVoterName] = useState<string>('');
  const [maskedDest, setMaskedDest] = useState<string>('');
  const [testOtpHint, setTestOtpHint] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Volatile in-memory verification token (never persisted to browser storage)
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [countdownText, setCountdownText] = useState<string>('');

  // Step 3: Selections (volatile memory only)
  const [selections, setSelections] = useState<
    Record<string, { candidateIds: string[]; abstained: boolean }>
  >({});
  const [submittingBallot, setSubmittingBallot] = useState(false);

  // Step 5: Receipt (never contains candidate choices)
  const [receipt, setReceipt] = useState<VotingReceipt | null>(null);

  useEffect(() => {
    if (!electionRef) return;
    let active = true;
    (async () => {
      try {
        const { data: fnData, error } = await supabase.functions.invoke('public-election-info', {
          body: { election_ref: electionRef },
        });
        if (!active) return;
        if (error || fnData?.error) {
          setLoadError(await extractEdgeFunctionError(error, fnData, 'Could not load election.'));
          setStage('error');
          return;
        }
        setData(fnData as PublicElectionData);
        const channels = (fnData as PublicElectionData).election.allowed_verification_channels;
        if (channels.includes('sms')) setChannel('sms');
        else if (channels.includes('email')) setChannel('email');
        setStage('identify');
      } catch (err) {
        if (!active) return;
        setLoadError((err as Error).message);
        setStage('error');
      }
    })();
    return () => {
      active = false;
    };
  }, [electionRef]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (!data || data.election.status !== 'open') {
      setCountdownText('');
      return;
    }
    const updateCountdown = () => {
      const diffMs = new Date(data.election.voting_closes_at).getTime() - Date.now();
      if (diffMs <= 0) {
        setCountdownText('Voting window closing');
        return;
      }
      const totalSec = Math.floor(diffMs / 1000);
      const hrs = Math.floor(totalSec / 3600);
      const mins = Math.floor((totalSec % 3600) / 60);
      const secs = totalSec % 60;
      setCountdownText(
        `Closes in ${String(hrs).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
      );
    };
    updateCountdown();
    const timer = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [data]);

  const requestOtpChallenge = async () => {
    if (!data || !regNumber.trim()) return;
    setRequestingOtp(true);
    try {
      const { data: res, error } = await supabase.functions.invoke('voter-otp', {
        body: {
          action: 'request',
          election_id: data.election.id,
          registration_number: regNumber.trim(),
          channel,
        },
      });
      if (error || res?.error) {
        toast.error(await extractEdgeFunctionError(error, res, 'Could not send your code.'));
        return;
      }
      setChallengeId(res.challenge_id);
      setVoterName(res.voter_name ?? '');
      setMaskedDest(res.masked_destination ?? '');
      setTestOtpHint(res.test_otp_code ?? null);
      setResendCooldown(res.resend_after_seconds ?? 60);
      setStage('otp');
      toast.success(
        res.delivery_mode === 'live'
          ? `6-digit code sent to ${res.masked_destination}`
          : '6-digit code ready'
      );
    } finally {
      setRequestingOtp(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestOtpChallenge();
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !challengeId || otpCode.trim().length !== 6) return;
    setVerifyingOtp(true);
    try {
      const { data: verifyRes, error: verifyErr } = await supabase.functions.invoke('voter-otp', {
        body: {
          action: 'verify',
          challenge_id: challengeId,
          otp_code: otpCode.trim(),
        },
      });
      if (verifyErr || verifyRes?.error) {
        toast.error(
          await extractEdgeFunctionError(verifyErr, verifyRes, 'Wrong code. Please try again.')
        );
        return;
      }

      setVerificationToken(verifyRes.verification_token);
      setStage('ballot');
      toast.success('Verified! Now tap the leader(s) you want to vote for.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const toggleCandidate = (position: PublicPosition, candidateId: string) => {
    setSelections((prev) => {
      const current = prev[position.id] ?? { candidateIds: [], abstained: false };
      const exists = current.candidateIds.includes(candidateId);
      let nextIds: string[];
      if (exists) {
        nextIds = current.candidateIds.filter((id) => id !== candidateId);
      } else if (position.max_selections === 1) {
        nextIds = [candidateId];
      } else {
        if (current.candidateIds.length >= position.max_selections) {
          toast.error(`You can pick up to ${position.max_selections} for ${position.title}`);
          return prev;
        }
        nextIds = [...current.candidateIds, candidateId];
      }
      return {
        ...prev,
        [position.id]: { candidateIds: nextIds, abstained: false },
      };
    });
  };

  const toggleAbstain = (position: PublicPosition) => {
    setSelections((prev) => {
      const current = prev[position.id] ?? { candidateIds: [], abstained: false };
      return {
        ...prev,
        [position.id]: { candidateIds: [], abstained: !current.abstained },
      };
    });
  };

  const handleSubmitBallot = async () => {
    if (!data || !verificationToken) return;
    setSubmittingBallot(true);
    try {
      const { data: credRes, error: credErr } = await supabase.functions.invoke(
        'issue-voting-credential',
        {
          body: {
            election_id: data.election.id,
            verification_token: verificationToken,
          },
        }
      );
      if (credErr || credRes?.error) {
        toast.error(
          await extractEdgeFunctionError(
            credErr,
            credRes,
            'Your session timed out or you have already voted.'
          )
        );
        return;
      }

      const payloadSelections = data.positions.map((pos) => {
        const sel = selections[pos.id];
        return {
          position_id: pos.id,
          candidate_ids: sel?.abstained ? [] : (sel?.candidateIds ?? []),
          abstained: Boolean(sel?.abstained),
        };
      });

      const { data: res, error } = await supabase.functions.invoke('submit-ballot', {
        body: {
          election_id: data.election.id,
          credential_token: credRes.credential_token,
          credential_signature: credRes.credential_signature,
          selections: payloadSelections,
        },
      });

      if (error || res?.error) {
        toast.error(await extractEdgeFunctionError(error, res, 'Could not submit your vote.'));
        return;
      }

      setVerificationToken(null);
      setSelections({});
      setReceipt({
        election_reference: res.election_reference,
        receipt_code: res.receipt_code,
        submitted_at: res.submitted_at,
        integrity_digest_prefix: res.integrity_digest_prefix,
      });
      setStage('receipt');
      toast.success('Your vote has been counted! Thank you for voting.');
    } finally {
      setSubmittingBallot(false);
    }
  };

  const activeStepIndex = STAGE_TO_STEP[stage];

  return (
    <div className="min-h-screen w-full bg-surface-page text-ink-primary">
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-white/95 backdrop-blur-sm">
        <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link to="/" className="inline-flex items-center">
            <BrandLogo size="sm" />
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-brand-primary sm:inline-flex">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Private Voting
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="w-full px-3 py-5 sm:px-6 sm:py-8 lg:px-10">
        {stage === 'loading' ? (
          <div className="space-y-4">
            <Skeleton className="h-10 w-72" />
            <Skeleton className="h-56 w-full" />
          </div>
        ) : null}

        {stage === 'error' ? (
          <Card>
            <CardHeader>
              <CardTitle>Election Unavailable</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert variant="error">{loadError}</Alert>
              <Button variant="outline" asChild>
                <Link to="/">Return Home</Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {data && stage !== 'loading' && stage !== 'error' ? (
          <div className="space-y-6">
            {/* Election Header */}
            <div className="rounded-2xl border border-[#DCE5E1] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  {data.election.institution_logo_url ? (
                    <img
                      src={data.election.institution_logo_url}
                      alt={`${data.election.institution_name} Logo`}
                      className="h-11 w-11 rounded-lg border border-[#DCE5E1] bg-white object-contain p-1"
                    />
                  ) : null}
                  <span className="text-xs font-bold uppercase tracking-wider text-[#133D36]">
                    {data.election.institution_name}
                  </span>
                </div>
                <Badge variant={data.election.status === 'open' ? 'success' : 'primary'}>
                  {data.election.status === 'open' ? 'Voting Open' : data.election.status.replace('_', ' ')}
                </Badge>
              </div>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0E1715]">
                {data.election.title}
              </h1>
              {data.election.description ? (
                <p className="mt-2 text-sm text-[#5B6B67]">{data.election.description}</p>
              ) : null}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5B6B67]">
                <p className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {formatDateTime(data.election.voting_opens_at)} &rarr;{' '}
                  {formatDateTime(data.election.voting_closes_at)}
                </p>
                {countdownText ? (
                  <span className="rounded-md bg-[#EEF3F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#133D36]">
                    {countdownText}
                  </span>
                ) : null}
              </div>

              {/* Clean Step Progress Bar (shown during active voting) */}
              {data.election.status === 'open' ? (
                <div className="mt-5 grid grid-cols-5 gap-1.5 border-t border-[#EDF2F0] pt-4">
                  {STEP_LABELS.map((label, idx) => (
                    <div key={label} className="space-y-1">
                      <div
                        className={`h-1.5 rounded-full transition-colors ${
                          idx <= activeStepIndex ? 'bg-[#133D36]' : 'bg-[#E5ECE9]'
                        }`}
                      />
                      <p
                        className={`truncate text-[10px] font-semibold ${
                          idx === activeStepIndex ? 'text-[#133D36]' : 'text-[#80918D]'
                        }`}
                      >
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Official Results View (Modern Interactive Leaderboard + Donut Chart) */}
            {data.election.status === 'results_published' && data.published_results ? (
              <div className="space-y-5">
                <Alert variant="success" title="Official Election Results">
                  Voting has ended and official results have been published by{' '}
                  {data.election.institution_name}.
                </Alert>
                {data.positions.map((pos) => {
                  const posRows = data.published_results!.filter(
                    (r) => r.position_id === pos.id && !r.is_abstention_row
                  );
                  const items = posRows.map((r) => {
                    const cand = pos.candidates.find((c) => c.id === r.candidate_id);
                    return {
                      id: r.candidate_id ?? pos.id,
                      name: cand?.full_name ?? 'Candidate',
                      runningMateName: cand?.running_mate_name,
                      photoUrl: cand?.photo_url,
                      votes: r.vote_count,
                      percentage: r.percentage,
                      isWinner: r.is_winner,
                      isTie: r.is_tie,
                    };
                  });
                  return (
                    <ElectionResultsVisual key={pos.id} positionTitle={pos.title} items={items} />
                  );
                })}
              </div>
            ) : data.election.status !== 'open' && stage !== 'receipt' ? (
              <Alert variant="warning" title="Voting Is Not Open Right Now">
                This election is currently <strong>{data.election.status.replace('_', ' ')}</strong>.
                Please check back during the voting window.
              </Alert>
            ) : null}

            {/* STEP 1: Enter Registration Number */}
            {data.election.status === 'open' && stage === 'identify' ? (
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#133D36]" />
                    Step 1: Enter Your Student / Member ID
                  </CardTitle>
                  <CardDescription>
                    Type your registration number and pick how you want to receive your 6-digit
                    code. Each person can only vote once.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="voter-reg">Registration / Student Number</Label>
                      <Input
                        id="voter-reg"
                        required
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="e.g. REG-2026-001"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Where should we send your 6-digit code?</Label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                            channel === 'sms'
                              ? 'border-[#133D36] bg-[#EEF3F1] text-[#133D36]'
                              : 'border-border-subtle bg-white text-ink-primary'
                          }`}
                        >
                          <input
                            type="radio"
                            name="channel"
                            checked={channel === 'sms'}
                            onChange={() => setChannel('sms')}
                          />
                          <span>Phone Number (SMS)</span>
                        </label>
                        <label
                          className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                            channel === 'email'
                              ? 'border-[#133D36] bg-[#EEF3F1] text-[#133D36]'
                              : 'border-border-subtle bg-white text-ink-primary'
                          }`}
                        >
                          <input
                            type="radio"
                            name="channel"
                            checked={channel === 'email'}
                            onChange={() => setChannel('email')}
                          />
                          <span>Email Address</span>
                        </label>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full bg-[#133D36] hover:bg-[#0E2F2A]"
                      disabled={requestingOtp}
                    >
                      {requestingOtp ? 'Sending Code...' : 'Get My 6-Digit Code'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {/* STEP 2: Enter 6-Digit Code */}
            {data.election.status === 'open' && stage === 'otp' ? (
              <Card className="rounded-2xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#133D36]" />
                    Step 2: Type Your 6-Digit Code
                  </CardTitle>
                  <CardDescription>
                    Hello{voterName ? `, ${voterName}` : ''}! We sent a 6-digit code to{' '}
                    <strong>{maskedDest}</strong>.
                    {channel === 'email'
                      ? ' Check your Inbox (or Spam folder if you do not see it).'
                      : ''}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {testOtpHint ? (
                    <Alert variant="info" title="Test Code">
                      Use code <strong className="font-mono text-base">{testOtpHint}</strong> to
                      continue.
                    </Alert>
                  ) : null}

                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="otp-input">6-Digit Code</Label>
                      <Input
                        id="otp-input"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="text-center font-mono text-xl tracking-[0.4em]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                          setStage('identify');
                          setOtpCode('');
                        }}
                      >
                        Back
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={resendCooldown > 0 || requestingOtp}
                        onClick={() => void requestOtpChallenge()}
                      >
                        {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend Code'}
                      </Button>
                      <Button
                        type="submit"
                        className="flex-1 bg-[#133D36] hover:bg-[#0E2F2A]"
                        disabled={verifyingOtp || otpCode.length !== 6}
                      >
                        {verifyingOtp ? 'Checking...' : 'Continue to Voting'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {/* STEP 3: Choose Leaders (Joint Ticket President + Vice President Cards!) */}
            {stage === 'ballot' ? (
              <div className="space-y-5">
                <Alert variant="info" title="Your Vote Is 100% Private">
                  Tap the photo or card of the candidate (or team) you want to vote for. Nobody can
                  see who you choose.
                </Alert>

                {data.positions.map((pos, index) => {
                  const sel = selections[pos.id] ?? { candidateIds: [], abstained: false };
                  return (
                    <Card key={pos.id} className="rounded-2xl">
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>
                            {index + 1}. {pos.title}
                          </CardTitle>
                          <Badge variant="neutral">
                            {pos.max_selections === 1
                              ? 'Choose 1'
                              : `Choose up to ${pos.max_selections}`}
                          </Badge>
                        </div>
                        {pos.description ? <CardDescription>{pos.description}</CardDescription> : null}
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {pos.candidates.map((cand, cIdx) => {
                            const selected = sel.candidateIds.includes(cand.id);
                            const hasRunningMate = Boolean(cand.running_mate_name);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => toggleCandidate(pos, cand.id)}
                                className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition-all ${
                                  selected
                                    ? 'border-brand-primary bg-surface-muted ring-2 ring-brand-primary shadow-md'
                                    : 'border-border-subtle bg-white hover:border-brand-primary/50 hover:shadow-sm'
                                }`}
                              >
                                {/* Large, Unobstructed Portrait Frame (Full Clarity & Transparency) */}
                                <div className="relative w-full overflow-hidden bg-surface-muted">
                                  {hasRunningMate ? (
                                    <div className="grid grid-cols-2 gap-0.5 bg-white">
                                      <div className="relative h-56 w-full overflow-hidden bg-surface-muted sm:h-60">
                                        {cand.photo_url ? (
                                          <img
                                            src={cand.photo_url}
                                            alt={cand.full_name}
                                            loading="lazy"
                                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                                          />
                                        ) : (
                                          <div className="flex h-full w-full items-center justify-center bg-brand-primary text-2xl font-bold text-brand-accent">
                                            {cand.full_name.slice(0, 2).toUpperCase()}
                                          </div>
                                        )}
                                        <span className="absolute bottom-2 left-2 rounded bg-brand-navy/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                                          Candidate
                                        </span>
                                      </div>
                                      <div className="relative h-56 w-full overflow-hidden bg-surface-muted sm:h-60">
                                        {cand.running_mate_photo_url ? (
                                          <img
                                            src={cand.running_mate_photo_url}
                                            alt={cand.running_mate_name ?? 'Vice'}
                                            loading="lazy"
                                            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                                          />
                                        ) : (
                                          <div className="flex h-full w-full items-center justify-center bg-brand-navySoft text-2xl font-bold text-white">
                                            {(cand.running_mate_name ?? 'VP').slice(0, 2).toUpperCase()}
                                          </div>
                                        )}
                                        <span className="absolute bottom-2 left-2 rounded bg-brand-navy/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                                          Vice
                                        </span>
                                      </div>
                                    </div>
                                  ) : (
                                    <div className="relative h-64 w-full overflow-hidden bg-surface-muted sm:h-72">
                                      {cand.photo_url ? (
                                        <img
                                          src={cand.photo_url}
                                          alt={cand.full_name}
                                          loading="lazy"
                                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
                                        />
                                      ) : (
                                        <div className="flex h-full w-full items-center justify-center bg-brand-primary text-3xl font-bold text-brand-accent">
                                          {cand.full_name.slice(0, 2).toUpperCase()}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {/* Ticket Number & Selection Pill Overlay */}
                                  <span
                                    className={`absolute left-3 top-3 inline-flex items-center rounded-lg px-2.5 py-1 font-mono text-xs font-bold shadow-sm ${
                                      selected
                                        ? 'bg-brand-primary text-brand-accent'
                                        : 'bg-white/95 text-brand-primary'
                                    }`}
                                  >
                                    #{cIdx + 1}
                                  </span>
                                  {selected ? (
                                    <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-brand-primary px-3 py-1 text-xs font-semibold text-white shadow-sm">
                                      <CheckCircle2 className="h-3.5 w-3.5 text-brand-accent" />
                                      Selected
                                    </span>
                                  ) : null}
                                </div>

                                {/* Candidate Details & Action Footer */}
                                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                                  <div className="space-y-1">
                                    <p className="text-base font-bold leading-snug text-ink-primary">
                                      {cand.full_name}
                                    </p>
                                    {hasRunningMate ? (
                                      <p className="text-sm font-semibold text-brand-primary">
                                        &amp; {cand.running_mate_name}{' '}
                                        <span className="font-normal text-ink-secondary">(Vice)</span>
                                      </p>
                                    ) : null}
                                    {cand.registration_number ? (
                                      <p className="font-mono text-xs text-ink-secondary">
                                        {cand.registration_number}
                                      </p>
                                    ) : null}
                                    {cand.manifesto ? (
                                      <p className="line-clamp-3 pt-1 text-xs leading-relaxed text-ink-secondary">
                                        {cand.manifesto}
                                      </p>
                                    ) : null}
                                  </div>

                                  <div
                                    className={`mt-1 flex items-center justify-center rounded-xl py-2 text-xs font-semibold transition-colors ${
                                      selected
                                        ? 'bg-brand-primary text-brand-accent'
                                        : 'bg-surface-muted text-brand-primary group-hover:bg-brand-primary group-hover:text-white'
                                    }`}
                                  >
                                    {selected ? 'Selected for this Position ✓' : 'Tap to Choose'}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {pos.allow_abstention || data.election.allow_abstention ? (
                          <button
                            type="button"
                            onClick={() => toggleAbstain(pos)}
                            className={`w-full rounded-lg border px-3.5 py-2 text-xs font-medium sm:w-auto ${
                              sel.abstained
                                ? 'border-brand-primary bg-brand-primary text-white'
                                : 'border-border-subtle text-ink-secondary hover:bg-surface-muted'
                            }`}
                          >
                            {sel.abstained ? 'Skipping this position ✓' : 'Skip / Do not vote for this position'}
                          </button>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}

                <div className="flex justify-end">
                  <Button
                    size="lg"
                    className="w-full bg-brand-primary hover:bg-brand-primaryHover sm:w-auto"
                    onClick={() => setStage('review')}
                  >
                    Check My Choices
                  </Button>
                </div>
              </div>
            ) : null}

            {/* STEP 4: Review & Submit */}
            {stage === 'review' ? (
              <Card className="mx-auto max-w-3xl rounded-2xl">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Vote className="h-4 w-4 text-brand-primary" />
                    Step 4: Double-Check Your Choices
                  </CardTitle>
                  <CardDescription>
                    Make sure your choices are right. Once you press Submit My Vote, it is final and
                    you cannot vote again.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="divide-y divide-border-subtle rounded-xl border border-border-subtle">
                    {data.positions.map((pos) => {
                      const sel = selections[pos.id];
                      const chosenCands = (sel?.candidateIds ?? [])
                        .map((id) => pos.candidates.find((item) => item.id === id))
                        .filter((c): c is PublicCandidate => Boolean(c));
                      return (
                        <div
                          key={pos.id}
                          className="flex flex-col gap-2 px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between"
                        >
                          <span className="font-semibold text-ink-primary">{pos.title}</span>
                          {sel?.abstained ? (
                            <span className="text-ink-secondary">Skipped</span>
                          ) : chosenCands.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-3">
                              {chosenCands.map((c) => (
                                <div key={c.id} className="flex items-center gap-2">
                                  {c.photo_url ? (
                                    <img
                                      src={c.photo_url}
                                      alt={c.full_name}
                                      className="h-9 w-9 rounded-lg border border-border-subtle object-cover object-top"
                                    />
                                  ) : null}
                                  {c.running_mate_photo_url ? (
                                    <img
                                      src={c.running_mate_photo_url}
                                      alt={c.running_mate_name ?? 'Vice'}
                                      className="h-9 w-9 rounded-lg border border-border-subtle object-cover object-top"
                                    />
                                  ) : null}
                                  <span className="font-medium text-brand-primary">
                                    {c.running_mate_name
                                      ? `${c.full_name} & ${c.running_mate_name}`
                                      : c.full_name}
                                  </span>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-ink-secondary">No choice</span>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <Alert variant="warning" title="One Vote Only">
                    Once you submit, your vote is locked permanently. You will not be able to log
                    back in or vote a second time.
                  </Alert>

                  <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                    <Button variant="outline" className="w-full sm:w-auto" onClick={() => setStage('ballot')}>
                      Go Back &amp; Change
                    </Button>
                    <Button
                      size="lg"
                      className="w-full bg-brand-primary hover:bg-brand-primaryHover sm:w-auto"
                      disabled={submittingBallot}
                      onClick={() => void handleSubmitBallot()}
                    >
                      {submittingBallot ? 'Submitting Vote...' : 'Submit My Vote'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* STEP 5: Receipt */}
            {stage === 'receipt' && receipt ? (
              <Card className="rounded-2xl border-[#133D36]">
                <CardContent className="p-8 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#D9F95B] text-[#133D36]">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h2 className="text-2xl font-bold text-[#0E1715]">
                    Thank You! Your Vote Has Been Counted.
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#5B6B67]">
                    Save your receipt number below. For your privacy, who you voted for is never
                    shown on this receipt.
                  </p>

                  <div className="mx-auto mt-6 max-w-md divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-page text-left text-sm">
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Election Code</span>
                      <span className="font-mono font-semibold">{receipt.election_reference}</span>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Receipt Number</span>
                      <span className="font-mono font-bold text-[#133D36]">{receipt.receipt_code}</span>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Status</span>
                      <Badge variant="success">Counted</Badge>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Time</span>
                      <span className="text-xs">{formatDateTime(receipt.submitted_at)}</span>
                    </div>
                  </div>
                  <div className="mt-6 flex justify-center">
                    <Button variant="outline" asChild>
                      <Link to={`/verify-receipt?code=${encodeURIComponent(receipt.receipt_code)}`}>
                        Check My Receipt
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        ) : null}
      </main>
    </div>
  );
}
