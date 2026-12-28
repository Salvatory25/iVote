// Supabase Edge Function: issue-voting-credential (Boundary B — Voting Authorization)
// Validates the voter's OTP verification token, atomically records their single-use entitlement claim
// in `public.voting_credentials` (ZERO link to token or ballot), and returns a signed anonymous credential.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  corsHeaders,
  errorResponse,
  hmacSignHex,
  jsonResponse,
  randomHex,
  sha256Hex,
} from '../_shared/crypto.ts';

async function ensureElectionKeys(
  admin: ReturnType<typeof createClient>,
  institutionId: string,
  electionId: string
): Promise<{ signingSecret: string; ballotKey: string }> {
  const { data: existing } = await admin
    .from('election_signing_keys')
    .select('encrypted_private_key, encrypted_ballot_key')
    .eq('election_id', electionId)
    .maybeSingle();

  if (existing) {
    return {
      signingSecret: existing.encrypted_private_key,
      ballotKey: existing.encrypted_ballot_key,
    };
  }

  const signingSecret = randomHex(32);
  const ballotKey = randomHex(32);
  const fingerprint = await sha256Hex(`pub:${electionId}:${signingSecret.slice(0, 16)}`);

  const { error } = await admin.from('election_signing_keys').insert({
    institution_id: institutionId,
    election_id: electionId,
    algorithm: 'HMAC-SHA256-UNLINKABLE-CREDENTIAL-V1',
    public_key_jwk: { kty: 'oct', alg: 'HS256', fingerprint },
    public_key_fingerprint: fingerprint,
    encrypted_private_key: signingSecret,
    encrypted_ballot_key: ballotKey,
  });

  if (error) {
    // Handle concurrent creation race by re-fetching
    const { data: retry } = await admin
      .from('election_signing_keys')
      .select('encrypted_private_key, encrypted_ballot_key')
      .eq('election_id', electionId)
      .single();
    return {
      signingSecret: retry!.encrypted_private_key,
      ballotKey: retry!.encrypted_ballot_key,
    };
  }

  return { signingSecret, ballotKey };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const electionId = String(body.election_id ?? '').trim();
    const verificationToken = String(body.verification_token ?? '').trim();

    if (!electionId || !verificationToken) {
      return errorResponse('VALIDATION_ERROR', 'Election ID and verification token are required.', 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const tokenHash = await sha256Hex(verificationToken);
    const { data: verification } = await admin
      .from('voter_verifications')
      .select('id, institution_id, election_id, eligible_voter_id, verified_at, verification_token_expires_at')
      .eq('election_id', electionId)
      .eq('verification_token_hash', tokenHash)
      .maybeSingle();

    if (!verification || !verification.verified_at) {
      return errorResponse('INVALID_TOKEN', 'Verification session is invalid.', 401);
    }

    if (
      !verification.verification_token_expires_at ||
      new Date(verification.verification_token_expires_at).getTime() < Date.now()
    ) {
      return errorResponse('TOKEN_EXPIRED', 'Verification session expired. Please verify again.', 401);
    }

    const { data: election } = await admin
      .from('elections')
      .select('id, status')
      .eq('id', electionId)
      .single();

    if (!election || election.status !== 'open') {
      return errorResponse('ELECTION_NOT_OPEN', 'Voting is no longer open for this election.', 403);
    }

    // Atomically record entitlement claim (UNIQUE(election_id, eligible_voter_id) prevents double claim!)
    // ZERO token or ballot data is stored in `voting_credentials`.
    const { error: claimErr } = await admin.from('voting_credentials').insert({
      institution_id: verification.institution_id,
      election_id: verification.election_id,
      eligible_voter_id: verification.eligible_voter_id,
      verification_id: verification.id,
    });

    if (claimErr) {
      if (claimErr.code === '23505') {
        return errorResponse(
          'ALREADY_VOTED',
          'A voting credential has already been issued for this voter in this election.',
          409
        );
      }
      throw claimErr;
    }

    // Invalidate verification token so it cannot be replayed
    await admin
      .from('voter_verifications')
      .update({ verification_token_hash: null })
      .eq('id', verification.id);

    const { signingSecret } = await ensureElectionKeys(
      admin,
      verification.institution_id,
      verification.election_id
    );

    // Issue single-use unlinkable credential (returned only to browser memory, never linked to voter_id)
    const credentialToken = randomHex(32);
    const credentialSignature = await hmacSignHex(
      signingSecret,
      `${verification.election_id}:${credentialToken}`
    );

    return jsonResponse({
      election_id: verification.election_id,
      credential_token: credentialToken,
      credential_signature: credentialSignature,
      issued_at: new Date().toISOString(),
    });
  } catch (err) {
    console.error('issue-voting-credential error:', err);
    return errorResponse('INTERNAL_ERROR', 'Could not issue voting credential.', 500);
  }
});
