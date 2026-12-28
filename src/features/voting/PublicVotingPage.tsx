import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  ShieldCheck,
  UserCheck,
  Vote,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { supabase } from '@/lib/supabase';
import { extractEdgeFunctionError } from '@/lib/edgeErrors';
import { formatDateTime } from '@/lib/utils';

interface PublicCandidate {
  id: string;
  position_id: string;
  full_name: string;
  registration_number: string | null;
  photo_url: string | null;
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

export function PublicVotingPage() {
  const { electionRef } = useParams<{ electionRef: string }>();

  const [stage, setStage] = useState<Stage>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<PublicElectionData | null>(null);

  // Step 1: Identify (default to SMS OTP since SMS has zero spam folder; students can switch to Email)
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

  // Volatile in-memory verification token (exchanged for anonymous credential ONLY on final ballot cast
  // so phone refresh / network drop mid-ballot never locks out a student!)
  const [verificationToken, setVerificationToken] = useState<string | null>(null);
  const [countdownText, setCountdownText] = useState<string>('');

  // Step 3: Selections (volatile memory only)
  const [selections, setSelections] = useState<Record<string, { candidateIds: string[]; abstained: boolean }>>({});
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

  // Live 60s resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  // Live voting closing countdown timer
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
        toast.error(await extractEdgeFunctionError(error, res, 'Verification request failed'));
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
          ? `Verification code sent to ${res.masked_destination}`
          : 'Verification code issued'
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
        toast.error(await extractEdgeFunctionError(verifyErr, verifyRes, 'Invalid verification code'));
        return;
      }

      // Hold verification token in memory only; entitlement is consumed atomically on Cast Secret Ballot
      setVerificationToken(verifyRes.verification_token);
      setStage('ballot');
      toast.success('Identity verified. Select your candidates below.');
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
          toast.error(`Maximum ${position.max_selections} selection(s) allowed for ${position.title}`);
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
      // Step A: Atomically claim entitlement & obtain unlinkable single-use voting credential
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
            'Voting session expired. Please verify again.'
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

      // Step B: Submit encrypted ballot on identity-stripped endpoint
      const { data: res, error } = await supabase.functions.invoke('submit-ballot', {
        body: {
          election_id: data.election.id,
          credential_token: credRes.credential_token,
          credential_signature: credRes.credential_signature,
          selections: payloadSelections,
        },
      });

      if (error || res?.error) {
        toast.error(await extractEdgeFunctionError(error, res, 'Ballot submission failed'));
        return;
      }

      // Immediately wipe verification token and selections from memory
      setVerificationToken(null);
      setSelections({});
      setReceipt({
        election_reference: res.election_reference,
        receipt_code: res.receipt_code,
        submitted_at: res.submitted_at,
        integrity_digest_prefix: res.integrity_digest_prefix,
      });
      setStage('receipt');
      toast.success('Your vote has been successfully recorded.');
    } finally {
      setSubmittingBallot(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#0E1715]">
      {/* Minimal Distraction-Free Voting Header */}
      <header className="border-b border-[#E5ECE9] bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#133D36] text-[#D9F95B]">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-base font-bold text-[#0E1715]">iVote</span>
          </Link>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 text-xs font-medium text-[#133D36] sm:inline-flex">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Secret Ballot Session
            </span>
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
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
                <Link to="/">Return to iVote Home</Link>
              </Button>
            </CardContent>
          </Card>
        ) : null}

        {data && stage !== 'loading' && stage !== 'error' ? (
          <div className="space-y-6">
            {/* Election Header Banner */}
            <div className="rounded-xl border border-[#DCE5E1] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#133D36]">
                  {data.election.institution_name}
                </span>
                <Badge variant={data.election.status === 'open' ? 'success' : 'primary'}>
                  {data.election.status.replace('_', ' ')}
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
                  Voting Window: {formatDateTime(data.election.voting_opens_at)} &rarr;{' '}
                  {formatDateTime(data.election.voting_closes_at)} ({data.election.timezone})
                </p>
                {countdownText ? (
                  <span className="rounded-md bg-[#EEF3F1] px-2.5 py-1 font-mono text-xs font-semibold text-[#133D36]">
                    {countdownText}
                  </span>
                ) : null}
              </div>
            </div>

            {/* If results are published, show Official Results */}
            {data.election.status === 'results_published' && data.published_results ? (
              <div className="space-y-5">
                <Alert variant="success" title="Official Verified Results Published">
                  Voting has concluded and official tallied results have been authorized by{' '}
                  {data.election.institution_name}.
                </Alert>
                {data.positions.map((pos) => {
                  const posRows = data.published_results!.filter(
                    (r) => r.position_id === pos.id && !r.is_abstention_row
                  );
                  const chartData = posRows.map((r) => {
                    const cand = pos.candidates.find((c) => c.id === r.candidate_id);
                    return {
                      name: cand?.full_name ?? 'Candidate',
                      votes: r.vote_count,
                      percentage: r.percentage,
                      is_winner: r.is_winner,
                      is_tie: r.is_tie,
                    };
                  });
                  return (
                    <Card key={pos.id}>
                      <CardHeader>
                        <CardTitle>{pos.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="h-52">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartData}>
                              <CartesianGrid strokeDasharray="3 3" stroke="#E5ECE9" />
                              <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                              <Tooltip />
                              <Bar dataKey="votes" fill="#133D36" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="divide-y divide-border-subtle text-sm">
                          {chartData.map((row) => (
                            <div key={row.name} className="flex items-center justify-between py-2">
                              <div className="flex items-center gap-2 font-medium">
                                <span>{row.name}</span>
                                {row.is_winner ? <Badge variant="success">Winner</Badge> : null}
                                {row.is_tie ? <Badge variant="warning">Tie</Badge> : null}
                              </div>
                              <span className="font-mono text-xs font-semibold">
                                {row.votes} votes ({row.percentage}%)
                              </span>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : data.election.status !== 'open' && stage !== 'receipt' ? (
              <Alert variant="warning" title="Voting Is Not Currently Open">
                This election is currently in <strong>{data.election.status.replace('_', ' ')}</strong>{' '}
                status. Return during the official voting window to cast your ballot.
              </Alert>
            ) : null}

            {/* STAGE 1: Registration Number Identification */}
            {data.election.status === 'open' && stage === 'identify' ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-[#133D36]" />
                    Step 1: Verify Your Eligibility
                  </CardTitle>
                  <CardDescription>
                    Enter your official institutional registration number to receive a one-time
                    verification code.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRequestOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="voter-reg">Registration / Student / Member Number</Label>
                      <Input
                        id="voter-reg"
                        required
                        value={regNumber}
                        onChange={(e) => setRegNumber(e.target.value)}
                        placeholder="e.g. SAUT-2026-001"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label>Choose How to Receive Your 6-Digit Code</Label>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label
                          className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors ${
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
                          <span>Email Address (OTP)</span>
                        </label>
                        <label
                          className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition-colors ${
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
                          <span>Phone Number (SMS OTP)</span>
                        </label>
                      </div>
                    </div>

                    <Button
                      type="submit"
                      className="w-full bg-[#133D36] hover:bg-[#0E2F2A]"
                      disabled={requestingOtp}
                    >
                      {requestingOtp ? 'Checking Register...' : 'Send Verification Code'}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {/* STAGE 2: OTP Entry */}
            {data.election.status === 'open' && stage === 'otp' ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-[#133D36]" />
                    Step 2: Enter Verification Code
                  </CardTitle>
                  <CardDescription>
                    Welcome{voterName ? `, ${voterName}` : ''}. Enter the 6-digit code sent to{' '}
                    <strong>{maskedDest}</strong>.
                    {channel === 'email'
                      ? ' If you do not see it in your Primary Inbox, check Spam/Junk or switch to SMS.'
                      : ''}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {testOtpHint ? (
                    <Alert variant="info" title="Test Verification Code (Email/SMS Gateway Not Yet Configured)">
                      Use verification code <strong className="font-mono text-base">{testOtpHint}</strong>{' '}
                      to test voting. Connect your institution&apos;s Email/SMS provider key to deliver
                      codes exclusively to student devices.
                    </Alert>
                  ) : null}

                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="otp-input">6-Digit Verification Code</Label>
                      <Input
                        id="otp-input"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="text-center font-mono text-lg tracking-[0.4em]"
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
                        {verifyingOtp ? 'Verifying...' : 'Verify & Open Secret Ballot'}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            ) : null}

            {/* STAGE 3: Secret Ballot */}
            {stage === 'ballot' ? (
              <div className="space-y-5">
                <Alert variant="info" title="Ballot Secrecy Active">
                  Your identity has been verified and separated from this ballot. Select your
                  preferred candidate(s) below.
                </Alert>

                {data.positions.map((pos, index) => {
                  const sel = selections[pos.id] ?? { candidateIds: [], abstained: false };
                  return (
                    <Card key={pos.id}>
                      <CardHeader>
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle>
                            {index + 1}. {pos.title}
                          </CardTitle>
                          <Badge variant="neutral">
                            Select up to {pos.max_selections}
                          </Badge>
                        </div>
                        {pos.description ? <CardDescription>{pos.description}</CardDescription> : null}
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          {pos.candidates.map((cand) => {
                            const selected = sel.candidateIds.includes(cand.id);
                            return (
                              <button
                                key={cand.id}
                                type="button"
                                onClick={() => toggleCandidate(pos, cand.id)}
                                className={`flex items-start gap-3 rounded-xl border p-4 text-left transition-colors ${
                                  selected
                                    ? 'border-[#133D36] bg-[#EEF3F1] ring-1 ring-[#133D36]'
                                    : 'border-border-subtle bg-white hover:bg-surface-page'
                                }`}
                              >
                                {cand.photo_url ? (
                                  <img
                                    src={cand.photo_url}
                                    alt={cand.full_name}
                                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                                  />
                                ) : (
                                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#133D36] text-sm font-bold text-[#D9F95B]">
                                    {cand.full_name.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <p className="font-semibold text-[#0E1715]">{cand.full_name}</p>
                                    {selected ? (
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#133D36]" />
                                    ) : null}
                                  </div>
                                  {cand.registration_number ? (
                                    <p className="font-mono text-[11px] text-[#5B6B67]">
                                      {cand.registration_number}
                                    </p>
                                  ) : null}
                                  {cand.manifesto ? (
                                    <p className="mt-1 line-clamp-2 text-xs text-[#5B6B67]">
                                      {cand.manifesto}
                                    </p>
                                  ) : null}
                                </div>
                              </button>
                            );
                          })}
                        </div>

                        {pos.allow_abstention || data.election.allow_abstention ? (
                          <button
                            type="button"
                            onClick={() => toggleAbstain(pos)}
                            className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                              sel.abstained
                                ? 'border-[#133D36] bg-[#133D36] text-white'
                                : 'border-border-subtle text-ink-secondary hover:bg-surface-muted'
                            }`}
                          >
                            {sel.abstained ? 'Abstaining on this position' : 'Abstain on this position'}
                          </button>
                        ) : null}
                      </CardContent>
                    </Card>
                  );
                })}

                <div className="flex justify-end">
                  <Button
                    size="lg"
                    className="bg-[#133D36] hover:bg-[#0E2F2A]"
                    onClick={() => setStage('review')}
                  >
                    Review Ballot Selections
                  </Button>
                </div>
              </div>
            ) : null}

            {/* STAGE 4: Review & Final Confirmation */}
            {stage === 'review' ? (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Vote className="h-4 w-4 text-[#133D36]" />
                    Review &amp; Confirm Your Ballot
                  </CardTitle>
                  <CardDescription>
                    Once submitted, your ballot is encrypted and sealed. You cannot edit or recast
                    your vote.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="divide-y divide-border-subtle rounded-lg border border-border-subtle">
                    {data.positions.map((pos) => {
                      const sel = selections[pos.id];
                      const chosenNames = (sel?.candidateIds ?? [])
                        .map((id) => pos.candidates.find((c) => c.id === id)?.full_name)
                        .filter(Boolean);
                      return (
                        <div key={pos.id} className="flex items-center justify-between px-4 py-3 text-sm">
                          <span className="font-medium text-ink-primary">{pos.title}</span>
                          <span className="text-ink-secondary">
                            {sel?.abstained
                              ? 'Abstained'
                              : chosenNames.length > 0
                                ? chosenNames.join(', ')
                                : 'Skipped'}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <Alert variant="warning" title="Final Submission">
                    Confirming below will permanently record your anonymous ballot and consume your
                    single-use voting credential.
                  </Alert>

                  <div className="flex justify-between gap-3">
                    <Button variant="outline" onClick={() => setStage('ballot')}>
                      Back to Edit
                    </Button>
                    <Button
                      className="bg-[#133D36] hover:bg-[#0E2F2A]"
                      disabled={submittingBallot}
                      onClick={() => void handleSubmitBallot()}
                    >
                      {submittingBallot ? 'Encrypting & Recording Vote...' : 'Cast Secret Ballot'}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* STAGE 5: Official Vote Confirmation Receipt (NEVER displays candidate choices) */}
            {stage === 'receipt' && receipt ? (
              <Card className="border-[#133D36]">
                <CardContent className="p-8 text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#D9F95B] text-[#133D36]">
                    <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
                  </div>
                  <h2 className="text-2xl font-bold text-[#0E1715]">
                    Your vote has been successfully recorded.
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#5B6B67]">
                    Save your receipt reference below. To protect ballot secrecy, candidate choices
                    are never shown on receipts.
                  </p>

                  <div className="mx-auto mt-6 max-w-md divide-y divide-border-subtle rounded-xl border border-border-subtle bg-surface-page text-left text-sm">
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Election Reference</span>
                      <span className="font-mono font-semibold">{receipt.election_reference}</span>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Confirmation Receipt</span>
                      <span className="font-mono font-bold text-[#133D36]">{receipt.receipt_code}</span>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Submission Status</span>
                      <Badge variant="success">Recorded</Badge>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Date &amp; Time</span>
                      <span className="text-xs">{formatDateTime(receipt.submitted_at)}</span>
                    </div>
                    <div className="flex justify-between px-4 py-3">
                      <span className="text-ink-secondary">Integrity Digest</span>
                      <span className="font-mono text-xs">{receipt.integrity_digest_prefix}...</span>
                    </div>
                  </div>
                  <div className="mt-6 flex justify-center">
                    <Button variant="outline" asChild>
                      <Link to={`/verify-receipt?code=${encodeURIComponent(receipt.receipt_code)}`}>
                        Verify Receipt in Public Vault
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
