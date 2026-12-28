// Supabase Edge Function: verify-receipt
// Publicly verifies that a receipt code (IVT-XXXX-XXXX-XXXX) exists in the sealed ballot vault
// without ever revealing any voter identity or candidate selections.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { corsHeaders, errorResponse, jsonResponse } from '../_shared/crypto.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const receiptCode = String(body.receipt_code ?? '').trim().toUpperCase();

    if (!/^IVT-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(receiptCode)) {
      return errorResponse(
        'INVALID_FORMAT',
        'Enter a valid receipt code in the format IVT-XXXX-XXXX-XXXX.',
        400
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const vaultClient = createClient(supabaseUrl, serviceRoleKey, {
      db: { schema: 'ballot_vault' },
    });

    const { data: ballot } = await vaultClient
      .from('encrypted_ballots')
      .select('election_id, receipt_code, submitted_at, entry_hash')
      .eq('receipt_code', receiptCode)
      .maybeSingle();

    if (!ballot) {
      return errorResponse(
        'NOT_FOUND',
        'No recorded ballot matches this receipt code. Please check the characters and try again.',
        404
      );
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: election } = await admin
      .from('elections')
      .select('reference_code, title, status, institutions(name)')
      .eq('id', ballot.election_id)
      .maybeSingle();

    return jsonResponse({
      verified: true,
      receipt_code: ballot.receipt_code,
      submitted_at: ballot.submitted_at,
      integrity_digest_prefix: ballot.entry_hash.slice(0, 16),
      election_reference: election?.reference_code ?? '—',
      election_title: election?.title ?? 'Institutional Election',
      election_status: election?.status ?? 'open',
      institution_name:
        (election?.institutions as unknown as { name?: string } | null)?.name ?? 'Institution',
    });
  } catch (err) {
    console.error('verify-receipt error:', err);
    return errorResponse('INTERNAL_ERROR', 'Unable to verify receipt right now.', 500);
  }
});
