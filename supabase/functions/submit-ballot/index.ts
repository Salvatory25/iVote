// Supabase Edge Function: submit-ballot (Boundary C — Identity-Stripped Anonymous Ballot Vault)
// Accepts ONLY { election_id, credential_token, credential_signature, selections }.
// Never reads user JWTs, never logs voter IP/identity, atomically prevents double-redemption,
// and appends an AES-256-GCM encrypted, SHA-256 hash-chained ballot into `ballot_vault.encrypted_ballots`.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  corsHeaders,
  encryptBallotPayload,
  errorResponse,
  generateReceiptCode,
  hmacVerifyHex,
  jsonResponse,
  sha256Hex,
} from '../_shared/crypto.ts';

interface BallotSelectionInput {
  position_id: string;
  candidate_ids: string[];
  abstained?: boolean;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const electionId = String(body.election_id ?? '').trim();
    const token = String(body.credential_token ?? '').trim();
    const signature = String(body.credential_signature ?? '').trim();
    const selections = (Array.isArray(body.selections) ? body.selections : []) as BallotSelectionInput[];

    if (!electionId || !token || !signature) {
      return errorResponse('VALIDATION_ERROR', 'Missing required voting credential fields.', 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const [{ data: election }, { data: keys }] = await Promise.all([
      admin
        .from('elections')
        .select('id, institution_id, reference_code, status, allow_abstention, allow_skip_position')
        .eq('id', electionId)
        .maybeSingle(),
      admin
        .from('election_signing_keys')
        .select('encrypted_private_key, encrypted_ballot_key')
        .eq('election_id', electionId)
        .maybeSingle(),
    ]);

    if (!election || election.status !== 'open') {
      return errorResponse('ELECTION_NOT_OPEN', 'Voting is closed for this election.', 403);
    }

    if (!keys) {
      return errorResponse('KEY_MISSING', 'Election cryptographic keys are not initialized.', 500);
    }

    // 1. Cryptographically verify the voting credential signature
    const validSig = await hmacVerifyHex(
      keys.encrypted_private_key,
      `${election.id}:${token}`,
      signature
    );
    if (!validSig) {
      return errorResponse('INVALID_CREDENTIAL', 'Voting credential signature is invalid.', 401);
    }

    // 2. Validate every ballot selection against authoritative server-side position & candidate rules
    const [{ data: positions }, { data: approvedCandidates }] = await Promise.all([
      admin
        .from('election_positions')
        .select('id, min_selections, max_selections, allow_abstention')
        .eq('election_id', election.id),
      admin
        .from('candidates')
        .select('id, position_id')
        .eq('election_id', election.id)
        .eq('status', 'approved'),
    ]);

    const positionMap = new Map((positions ?? []).map((p) => [p.id, p]));
    const validCandidatesByPosition = new Map<string, Set<string>>();
    for (const c of approvedCandidates ?? []) {
      const set = validCandidatesByPosition.get(c.position_id) ?? new Set<string>();
      set.add(c.id);
      validCandidatesByPosition.set(c.position_id, set);
    }

    const normalizedSelections: { position_id: string; candidate_ids: string[]; abstained: boolean }[] = [];
    const seenPositions = new Set<string>();

    for (const sel of selections) {
      const pos = positionMap.get(sel.position_id);
      if (!pos) {
        return errorResponse('INVALID_POSITION', 'Ballot contains an unknown position.', 400);
      }
      if (seenPositions.has(pos.id)) {
        return errorResponse('DUPLICATE_POSITION', 'Duplicate position entry in ballot.', 400);
      }
      seenPositions.add(pos.id);

      const abstained = Boolean(sel.abstained);
      const uniqueCands = Array.from(new Set(Array.isArray(sel.candidate_ids) ? sel.candidate_ids : []));

      if (abstained) {
        if (!pos.allow_abstention && !election.allow_abstention) {
          return errorResponse('ABSTENTION_NOT_ALLOWED', 'Abstention is not permitted for this position.', 400);
        }
        normalizedSelections.push({ position_id: pos.id, candidate_ids: [], abstained: true });
        continue;
      }

      if (uniqueCands.length > pos.max_selections) {
        return errorResponse(
          'TOO_MANY_SELECTIONS',
          `Maximum ${pos.max_selections} selection(s) allowed for this position.`,
          400
        );
      }

      const allowedSet = validCandidatesByPosition.get(pos.id) ?? new Set<string>();
      for (const cid of uniqueCands) {
        if (!allowedSet.has(cid)) {
          return errorResponse('INVALID_CANDIDATE', 'Selected candidate is not approved for this position.', 400);
        }
      }

      normalizedSelections.push({
        position_id: pos.id,
        candidate_ids: uniqueCands,
        abstained: false,
      });
    }

    // 3. Atomically redeem the single-use credential in ballot_vault.credential_redemptions
    const vaultClient = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { db: { schema: 'ballot_vault' } }
    );

    const tokenHash = await sha256Hex(token);
    const { error: redeemErr } = await vaultClient.from('credential_redemptions').insert({
      election_id: election.id,
      token_hash: tokenHash,
    });

    if (redeemErr) {
      if (redeemErr.code === '23505') {
        return errorResponse(
          'TOKEN_ALREADY_REDEEMED',
          'This voting credential has already been used to cast a ballot.',
          409
        );
      }
      throw redeemErr;
    }

    // 4. Encrypt canonical ballot & append to hash-chained ballot_vault.encrypted_ballots
    const { data: latestBallot } = await vaultClient
      .from('encrypted_ballots')
      .select('sequence_no, entry_hash')
      .eq('election_id', election.id)
      .order('sequence_no', { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextSeq = Number(latestBallot?.sequence_no ?? 0) + 1;
    const previousHash = latestBallot?.entry_hash ?? 'GENESIS';
    const receiptCode = generateReceiptCode();

    const canonicalPayload = JSON.stringify({
      election_id: election.id,
      selections: normalizedSelections,
    });

    const { ciphertext, iv, authTag } = await encryptBallotPayload(
      keys.encrypted_ballot_key,
      canonicalPayload
    );

    const entryHash = await sha256Hex(
      `${previousHash}|${election.id}|${nextSeq}|${ciphertext}|${receiptCode}`
    );

    const { data: stored, error: storeErr } = await vaultClient
      .from('encrypted_ballots')
      .insert({
        institution_id: election.institution_id,
        election_id: election.id,
        sequence_no: nextSeq,
        ciphertext,
        iv,
        auth_tag: authTag,
        receipt_code: receiptCode,
        previous_hash: previousHash,
        entry_hash: entryHash,
      })
      .select('receipt_code, submitted_at, entry_hash')
      .single();

    if (storeErr || !stored) throw storeErr ?? new Error('Failed to store encrypted ballot');

    // Return receipt WITHOUT any candidate choices!
    return jsonResponse(
      {
        status: 'recorded',
        message: 'Your vote has been successfully recorded.',
        election_reference: election.reference_code,
        receipt_code: stored.receipt_code,
        submitted_at: stored.submitted_at,
        integrity_digest_prefix: stored.entry_hash.slice(0, 16),
      },
      201
    );
  } catch (err) {
    console.error('submit-ballot error:', err);
    return errorResponse('INTERNAL_ERROR', 'Could not record ballot. Please try again.', 500);
  }
});
