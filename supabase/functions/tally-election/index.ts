// Supabase Edge Function: tally-election (Boundary D — Verified Vote Tallying & Publication)
// Runs ONLY after election is closed. Verifies the SHA-256 hash chain of `ballot_vault.encrypted_ballots`,
// decrypts ballots inside the server runtime, tallies votes per position, flags ties (never auto-resolves),
// and publishes official results upon authorized approval.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  corsHeaders,
  decryptBallotPayload,
  errorResponse,
  jsonResponse,
  sha256Hex,
} from '../_shared/crypto.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return errorResponse('UNAUTHORIZED', 'Authentication required.', 401);
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authErr,
    } = await userClient.auth.getUser();
    if (authErr || !user) {
      return errorResponse('UNAUTHORIZED', 'Invalid session.', 401);
    }

    const body = await req.json();
    const electionId = String(body.election_id ?? '').trim();
    const action = String(body.action ?? 'tally');
    if (!electionId) {
      return errorResponse('VALIDATION_ERROR', 'Election ID is required.', 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const { data: election } = await admin
      .from('elections')
      .select('id, institution_id, title, reference_code, status')
      .eq('id', electionId)
      .maybeSingle();

    if (!election) {
      return errorResponse('NOT_FOUND', 'Election not found.', 404);
    }

    // Authorize: Super Admin OR Institution Admin / results.tally / results.publish
    const { data: profile } = await admin
      .from('user_profiles')
      .select('is_super_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile?.is_super_admin) {
      const { data: perms } = await userClient.rpc('get_my_permissions', {
        p_institution_id: election.institution_id,
      });
      const codes = new Set(
        ((perms as { permission_code: string }[] | null) ?? []).map((p) => p.permission_code)
      );
      const required = action === 'publish' ? 'results.publish' : 'results.tally';
      if (!codes.has(required)) {
        return errorResponse('FORBIDDEN', 'You do not have permission for this action.', 403);
      }
    }

    if (action === 'publish') {
      if (election.status !== 'tallied' && election.status !== 'results_published') {
        return errorResponse('NOT_TALLIED', 'Run the verified vote tally before publishing results.', 400);
      }

      const now = new Date().toISOString();
      await admin
        .from('election_results')
        .update({ published_at: now })
        .eq('election_id', election.id);

      await admin
        .from('ballot_tally_records')
        .update({ approved_by: user.id, approved_at: now })
        .eq('election_id', election.id);

      await admin
        .from('elections')
        .update({ status: 'results_published' })
        .eq('id', election.id);

      return jsonResponse({
        status: 'results_published',
        published_at: now,
      });
    }

    // Action === 'tally'
    if (!['closed', 'tallied'].includes(election.status)) {
      return errorResponse(
        'ELECTION_NOT_CLOSED',
        'Close voting before running the official tally.',
        400
      );
    }

    const vaultClient = createClient(supabaseUrl, serviceRoleKey, {
      db: { schema: 'ballot_vault' },
    });

    const [{ data: ballots }, { data: keys }, { data: positions }, { data: candidates }, { count: eligibleCount }] =
      await Promise.all([
        vaultClient
          .from('encrypted_ballots')
          .select('sequence_no, ciphertext, iv, auth_tag, receipt_code, previous_hash, entry_hash')
          .eq('election_id', election.id)
          .order('sequence_no', { ascending: true }),
        admin
          .from('election_signing_keys')
          .select('encrypted_ballot_key')
          .eq('election_id', election.id)
          .maybeSingle(),
        admin
          .from('election_positions')
          .select('id, title')
          .eq('election_id', election.id),
        admin
          .from('candidates')
          .select('id, position_id, full_name')
          .eq('election_id', election.id)
          .eq('status', 'approved'),
        admin
          .from('election_eligible_voters')
          .select('id', { count: 'exact', head: true })
          .eq('election_id', election.id)
          .eq('is_eligible', true),
      ]);

    const ballotList = ballots ?? [];
    let expectedPrev = 'GENESIS';
    let hashChainValid = true;
    let validBallots = 0;
    let invalidBallots = 0;

    // Count maps
    const candidateVotes = new Map<string, number>();
    const positionAbstentions = new Map<string, number>();

    for (const c of candidates ?? []) {
      candidateVotes.set(c.id, 0);
    }
    for (const p of positions ?? []) {
      positionAbstentions.set(p.id, 0);
    }

    for (const b of ballotList) {
      const recomputed = await sha256Hex(
        `${b.previous_hash}|${election.id}|${b.sequence_no}|${b.ciphertext}|${b.receipt_code}`
      );
      if (b.previous_hash !== expectedPrev || recomputed !== b.entry_hash) {
        hashChainValid = false;
      }
      expectedPrev = b.entry_hash;

      if (!keys?.encrypted_ballot_key) {
        invalidBallots += 1;
        continue;
      }

      try {
        const plain = await decryptBallotPayload(
          keys.encrypted_ballot_key,
          b.ciphertext,
          b.iv,
          b.auth_tag
        );
        const parsed = JSON.parse(plain) as {
          selections: { position_id: string; candidate_ids: string[]; abstained?: boolean }[];
        };
        for (const sel of parsed.selections ?? []) {
          if (sel.abstained) {
            positionAbstentions.set(sel.position_id, (positionAbstentions.get(sel.position_id) ?? 0) + 1);
          } else {
            for (const cid of sel.candidate_ids ?? []) {
              if (candidateVotes.has(cid)) {
                candidateVotes.set(cid, (candidateVotes.get(cid) ?? 0) + 1);
              }
            }
          }
        }
        validBallots += 1;
      } catch {
        invalidBallots += 1;
      }
    }

    const tallyDigest = await sha256Hex(
      `${election.id}|${ballotList.length}|${validBallots}|${expectedPrev}|${JSON.stringify(Array.from(candidateVotes.entries()))}`
    );

    const { data: tallyRecord, error: tallyErr } = await admin
      .from('ballot_tally_records')
      .insert({
        institution_id: election.institution_id,
        election_id: election.id,
        total_eligible_voters: eligibleCount ?? 0,
        total_ballots_accepted: ballotList.length,
        valid_ballots: validBallots,
        invalid_ballots: invalidBallots,
        hash_chain_valid: hashChainValid,
        tally_digest: tallyDigest,
        tallied_by: user.id,
      })
      .select('id')
      .single();

    if (tallyErr || !tallyRecord) throw tallyErr ?? new Error('Failed to save tally record');

    // Clear previous unpublished results for this election before inserting fresh tally
    await admin
      .from('election_results')
      .delete()
      .eq('election_id', election.id)
      .is('published_at', null);

    const resultRows: Record<string, unknown>[] = [];
    for (const pos of positions ?? []) {
      const posCands = (candidates ?? []).filter((c) => c.position_id === pos.id);
      const abstentions = positionAbstentions.get(pos.id) ?? 0;
      const totalPosVotes = posCands.reduce((sum, c) => sum + (candidateVotes.get(c.id) ?? 0), 0);
      const maxVotes = posCands.reduce((max, c) => Math.max(max, candidateVotes.get(c.id) ?? 0), 0);
      const topCandidates = posCands.filter(
        (c) => (candidateVotes.get(c.id) ?? 0) === maxVotes && maxVotes > 0
      );
      const isTie = topCandidates.length > 1;

      for (const cand of posCands) {
        const count = candidateVotes.get(cand.id) ?? 0;
        const pct = totalPosVotes > 0 ? Number(((count / totalPosVotes) * 100).toFixed(2)) : 0;
        const isTop = count === maxVotes && maxVotes > 0;
        resultRows.push({
          institution_id: election.institution_id,
          election_id: election.id,
          tally_record_id: tallyRecord.id,
          position_id: pos.id,
          candidate_id: cand.id,
          is_abstention_row: false,
          vote_count: count,
          percentage: pct,
          is_winner: isTop && !isTie,
          is_tie: isTop && isTie,
        });
      }

      if (abstentions > 0) {
        resultRows.push({
          institution_id: election.institution_id,
          election_id: election.id,
          tally_record_id: tallyRecord.id,
          position_id: pos.id,
          candidate_id: null,
          is_abstention_row: true,
          vote_count: abstentions,
          percentage: 0,
          is_winner: false,
          is_tie: false,
        });
      }
    }

    if (resultRows.length > 0) {
      const { error: resErr } = await admin.from('election_results').insert(resultRows);
      if (resErr) throw resErr;
    }

    await admin.from('elections').update({ status: 'tallied' }).eq('id', election.id);

    return jsonResponse({
      tally_id: tallyRecord.id,
      total_ballots_verified: ballotList.length,
      valid_ballots: validBallots,
      invalid_ballots: invalidBallots,
      hash_chain_valid: hashChainValid,
      tally_digest: tallyDigest,
      status: 'tallied',
    });
  } catch (err) {
    console.error('tally-election error:', err);
    return errorResponse('INTERNAL_ERROR', 'Failed to tally election.', 500);
  }
});
