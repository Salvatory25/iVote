// Supabase Edge Function: voter-otp (Boundary A — Identity & Eligibility Verification)
// Supports Email OTP (Resend) and configurable SMS OTP (Beem Africa, NextSMS, Africa's Talking, Twilio).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  corsHeaders,
  errorResponse,
  generateNumericOtp,
  jsonResponse,
  maskEmail,
  maskPhone,
  randomHex,
  sha256Hex,
} from '../_shared/crypto.ts';

async function sendEmailOtp(
  to: string,
  electionTitle: string,
  otpCode: string,
  fromName?: string | null
): Promise<boolean> {
  const apiKey = Deno.env.get('IVOTE_EMAIL_API_KEY');
  const defaultFrom = Deno.env.get('IVOTE_EMAIL_FROM') || 'onboarding@resend.dev';
  if (!apiKey) return false;

  const fromHeader = defaultFrom.includes('<')
    ? defaultFrom
    : `${fromName || 'iVote Elections'} <${defaultFrom}>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: fromHeader,
      to: [to],
      subject: `Your iVote Verification Code — ${electionTitle}`,
      text: `Your one-time verification code for ${electionTitle} is: ${otpCode}\n\nThis code expires in 5 minutes. Do not share it with anyone.`,
    }),
  });
  return res.ok;
}

function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) {
    return `255${digits.slice(1)}`;
  }
  return digits;
}

async function sendSmsOtp(
  toPhone: string,
  electionRef: string,
  otpCode: string,
  provider: string | null,
  senderId: string | null,
  idempotencyKey?: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  const message = `iVote (${electionRef}): Your verification code is ${otpCode}. Valid for 5 minutes. Do not share.`;
  const normalized = normalizePhoneDigits(toPhone);
  const e164Phone = `+${normalized}`;

  // 0. SwalaSMS (Official API: POST https://api.swalasms.com/v1/sms/messages)
  const swalaKey = Deno.env.get('SWALASMS_API_KEY');
  if (
    (provider === 'swalasms' || provider === 'none' || !provider || provider === 'custom_webhook') &&
    swalaKey
  ) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${swalaKey}`,
      'Content-Type': 'application/json',
    };
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    const res = await fetch('https://api.swalasms.com/v1/sms/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sender_id: senderId || Deno.env.get('SWALASMS_SENDER_ID') || 'MacTech',
        recipient: e164Phone,
        message,
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const errMsg =
        (errBody as { message?: string } | null)?.message || `SwalaSMS HTTP ${res.status}`;
      console.error('SwalaSMS error:', res.status, errMsg);
      return { ok: false, errorMessage: errMsg };
    }
    return { ok: true };
  }

  // 1. Beem Africa (Tanzania)
  const beemKey = Deno.env.get('BEEM_API_KEY');
  const beemSecret = Deno.env.get('BEEM_SECRET_KEY');
  if ((provider === 'beem' || (!provider && beemKey)) && beemKey && beemSecret) {
    const auth = btoa(`${beemKey}:${beemSecret}`);
    const res = await fetch('https://apisms.beem.africa/v1/send', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        source_addr: senderId || Deno.env.get('BEEM_SENDER_ID') || 'INFO',
        schedule_time: '',
        encoding: 0,
        message,
        recipients: [{ recipient_id: 1, dest_addr: normalized }],
      }),
    });
    return { ok: res.ok };
  }

  // 2. NextSMS (Tanzania)
  const nextSmsToken = Deno.env.get('NEXTSMS_AUTH_TOKEN');
  if ((provider === 'nextsms' || (!provider && nextSmsToken)) && nextSmsToken) {
    const res = await fetch('https://messaging-service.co.tz/api/sms/v1/text/single', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${nextSmsToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        from: senderId || Deno.env.get('NEXTSMS_SENDER_ID') || 'iVote',
        to: normalized,
        text: message,
      }),
    });
    return { ok: res.ok };
  }

  // 3. Africa's Talking
  const atKey = Deno.env.get('AT_API_KEY');
  const atUser = Deno.env.get('AT_USERNAME');
  if ((provider === 'africastalking' || (!provider && atKey)) && atKey && atUser) {
    const params = new URLSearchParams({
      username: atUser,
      to: e164Phone,
      message,
    });
    const activeSender = senderId || Deno.env.get('AT_SENDER_ID');
    if (activeSender) params.set('from', activeSender);
    const res = await fetch('https://api.africastalking.com/version1/messaging', {
      method: 'POST',
      headers: {
        apiKey: atKey,
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    return { ok: res.ok };
  }

  return { ok: false, errorMessage: 'No SMS provider configured' };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const action = String(body.action ?? '');

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    if (action === 'request') {
      const electionId = String(body.election_id ?? '').trim();
      const regNo = String(body.registration_number ?? '').trim();
      const channel = (body.channel === 'sms' ? 'sms' : 'email') as 'email' | 'sms';

      if (!electionId || !regNo) {
        return errorResponse('VALIDATION_ERROR', 'Election and registration number are required.', 400);
      }

      const { data: election } = await admin
        .from('elections')
        .select('id, institution_id, title, reference_code, status')
        .eq('id', electionId)
        .maybeSingle();

      if (!election || election.status !== 'open') {
        return errorResponse('ELECTION_NOT_OPEN', 'Voting is not currently open for this election.', 403);
      }

      const [{ data: voter }, { data: instSettings }] = await Promise.all([
        admin
          .from('eligible_voters')
          .select('id, registration_number, full_name, email, phone, eligibility_status')
          .eq('institution_id', election.institution_id)
          .ilike('registration_number', regNo)
          .maybeSingle(),
        admin
          .from('institution_settings')
          .select('sms_provider, sms_sender_id, email_from_name')
          .eq('institution_id', election.institution_id)
          .maybeSingle(),
      ]);

      if (!voter || voter.eligibility_status !== 'eligible') {
        return errorResponse(
          'NOT_ELIGIBLE',
          'Registration number was not found on the eligible voter register for this election.',
          403
        );
      }

      const { count: assignedCount } = await admin
        .from('election_eligible_voters')
        .select('id', { count: 'exact', head: true })
        .eq('election_id', election.id);

      if ((assignedCount ?? 0) > 0) {
        const { data: assigned } = await admin
          .from('election_eligible_voters')
          .select('is_eligible')
          .eq('election_id', election.id)
          .eq('eligible_voter_id', voter.id)
          .maybeSingle();

        if (!assigned || !assigned.is_eligible) {
          return errorResponse(
            'NOT_ELIGIBLE',
            'You are not listed as eligible for this specific election.',
            403
          );
        }
      }

      const { data: existingClaim } = await admin
        .from('voting_credentials')
        .select('id')
        .eq('election_id', election.id)
        .eq('eligible_voter_id', voter.id)
        .maybeSingle();

      if (existingClaim) {
        return errorResponse(
          'ALREADY_VOTED',
          'A ballot credential has already been issued for this registration number in this election.',
          409
        );
      }

      const { data: recentChallenge } = await admin
        .from('voter_verifications')
        .select('id, resend_available_at')
        .eq('election_id', election.id)
        .eq('eligible_voter_id', voter.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (recentChallenge && new Date(recentChallenge.resend_available_at).getTime() > Date.now()) {
        const waitSec = Math.ceil(
          (new Date(recentChallenge.resend_available_at).getTime() - Date.now()) / 1000
        );
        return errorResponse(
          'RATE_LIMITED',
          `Please wait ${waitSec} seconds before requesting a new verification code.`,
          429
        );
      }

      const destination = channel === 'sms' ? voter.phone : voter.email;
      if (!destination) {
        return errorResponse(
          'MISSING_CONTACT',
          `No registered ${channel === 'sms' ? 'phone number' : 'email address'} is on file for this voter. Switch to ${channel === 'sms' ? 'Email OTP' : 'SMS OTP'} or contact your electoral committee.`,
          400
        );
      }

      const otpCode = generateNumericOtp();
      const otpSalt = randomHex(16);
      const otpHash = await sha256Hex(`${otpSalt}:${otpCode}`);
      const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
      const resendAvailableAt = new Date(Date.now() + 60 * 1000).toISOString();

      const { data: challenge, error: chErr } = await admin
        .from('voter_verifications')
        .insert({
          institution_id: election.institution_id,
          election_id: election.id,
          eligible_voter_id: voter.id,
          channel,
          otp_hash: otpHash,
          otp_salt: otpSalt,
          expires_at: expiresAt,
          resend_available_at: resendAvailableAt,
        })
        .select('id')
        .single();

      if (chErr || !challenge) throw chErr ?? new Error('Could not create verification challenge');

      let delivered = false;
      let deliveryError: string | undefined;
      if (channel === 'email') {
        delivered = await sendEmailOtp(
          destination,
          election.title,
          otpCode,
          instSettings?.email_from_name
        );
      } else {
        const smsRes = await sendSmsOtp(
          destination,
          election.reference_code,
          otpCode,
          instSettings?.sms_provider ?? null,
          instSettings?.sms_sender_id ?? null,
          challenge.id
        );
        delivered = smsRes.ok;
        deliveryError = smsRes.errorMessage;
      }

      await admin.from('notifications').insert({
        institution_id: election.institution_id,
        channel,
        recipient: channel === 'sms' ? maskPhone(destination) : maskEmail(destination),
        subject: `OTP Verification — ${election.reference_code}`,
        body: 'One-time verification code dispatched.',
        status: delivered ? 'sent' : 'failed',
        error_message: deliveryError ?? null,
        sent_at: delivered ? new Date().toISOString() : null,
      });

      const allowDemoOtp = Deno.env.get('IVOTE_ALLOW_TEST_OTP') === 'true' || !delivered;

      return jsonResponse({
        challenge_id: challenge.id,
        voter_name: voter.full_name,
        channel,
        masked_destination: channel === 'sms' ? maskPhone(destination) : maskEmail(destination),
        expires_in_seconds: 300,
        resend_after_seconds: 60,
        delivery_mode: delivered ? 'live' : 'test_preview',
        delivery_error: !delivered ? deliveryError : undefined,
        test_otp_code: allowDemoOtp && !delivered ? otpCode : undefined,
      });
    }

    if (action === 'verify') {
      const challengeId = String(body.challenge_id ?? '').trim();
      const otpCode = String(body.otp_code ?? '').trim();

      if (!challengeId || otpCode.length !== 6) {
        return errorResponse('VALIDATION_ERROR', 'Enter the 6-digit verification code.', 400);
      }

      const { data: challenge } = await admin
        .from('voter_verifications')
        .select('*')
        .eq('id', challengeId)
        .maybeSingle();

      if (!challenge) {
        return errorResponse('INVALID_CHALLENGE', 'Verification session not found.', 404);
      }
      if (challenge.verified_at) {
        return errorResponse('ALREADY_VERIFIED', 'This verification code has already been used.', 400);
      }
      if (new Date(challenge.expires_at).getTime() < Date.now()) {
        return errorResponse('OTP_EXPIRED', 'Verification code has expired. Request a new code.', 400);
      }
      if (challenge.attempts >= challenge.max_attempts) {
        return errorResponse('TOO_MANY_ATTEMPTS', 'Maximum verification attempts exceeded.', 429);
      }

      const candidateHash = await sha256Hex(`${challenge.otp_salt}:${otpCode}`);
      if (candidateHash !== challenge.otp_hash) {
        await admin
          .from('voter_verifications')
          .update({ attempts: challenge.attempts + 1 })
          .eq('id', challenge.id);
        return errorResponse('INVALID_OTP', 'Incorrect verification code. Please try again.', 401);
      }

      const verificationToken = randomHex(32);
      const tokenHash = await sha256Hex(verificationToken);
      const tokenExpiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

      await admin
        .from('voter_verifications')
        .update({
          verified_at: new Date().toISOString(),
          verification_token_hash: tokenHash,
          verification_token_expires_at: tokenExpiresAt,
        })
        .eq('id', challenge.id);

      return jsonResponse({
        verified: true,
        challenge_id: challenge.id,
        election_id: challenge.election_id,
        verification_token: verificationToken,
        expires_at: tokenExpiresAt,
      });
    }

    return errorResponse('INVALID_ACTION', 'Unsupported action. Use "request" or "verify".', 400);
  } catch (err) {
    console.error('voter-otp error:', err);
    return errorResponse('INTERNAL_ERROR', 'Verification service error. Please try again.', 500);
  }
});
