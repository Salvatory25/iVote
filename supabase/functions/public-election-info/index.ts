// Supabase Edge Function: public-election-info
// Returns safe public election metadata, positions, and approved candidates
// for the student voting portal (/vote/:electionRef). Never exposes voter PII or interim tallies.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { corsHeaders, errorResponse, jsonResponse } from '../_shared/crypto.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const refOrId = String(body.election_ref ?? body.election_id ?? '').trim();
    if (!refOrId) {
      return errorResponse('VALIDATION_ERROR', 'Election reference or ID is required.', 400);
    }

    const admin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    let query = admin
      .from('elections')
      .select(
        'id, institution_id, reference_code, title, description, category, status, language, voting_opens_at, voting_closes_at, timezone, voting_method, allow_abstention, allow_skip_position, allow_ballot_review, institutions(name, status), institution_settings:institutions(institution_settings(allowed_verification_channels))'
      );

    if (UUID_RE.test(refOrId)) {
      query = query.eq('id', refOrId);
    } else {
      query = query.ilike('reference_code', refOrId);
    }

    const { data: election, error: elecErr } = await query.maybeSingle();
    if (elecErr) throw elecErr;
    if (!election) {
      return errorResponse('NOT_FOUND', 'Election not found. Check your voting link.', 404);
    }

    if (election.status === 'draft' || election.status === 'cancelled') {
      return errorResponse('ELECTION_UNAVAILABLE', 'This election is not publicly available.', 403);
    }

    const [{ data: positions }, { data: candidates }, { data: settings }, { data: instProfile }] = await Promise.all([
      admin
        .from('election_positions')
        .select('id, title, description, display_order, min_selections, max_selections, allow_abstention')
        .eq('election_id', election.id)
        .order('display_order', { ascending: true }),
      admin
        .from('candidates')
        .select(
          'id, position_id, full_name, registration_number, photo_url, short_bio, manifesto, ballot_order, running_mate_name, running_mate_reg_number, running_mate_photo_url'
        )
        .eq('election_id', election.id)
        .eq('status', 'approved')
        .order('ballot_order', { ascending: true }),
      admin
        .from('institution_settings')
        .select('allowed_verification_channels')
        .eq('institution_id', election.institution_id)
        .maybeSingle(),
      admin
        .from('institution_profiles')
        .select('logo_url')
        .eq('institution_id', election.institution_id)
        .maybeSingle(),
    ]);

    let publishedResults = null;
    if (election.status === 'results_published') {
      const { data: resRows } = await admin
        .from('election_results')
        .select('position_id, candidate_id, is_abstention_row, vote_count, percentage, is_winner, is_tie')
        .eq('election_id', election.id)
        .not('published_at', 'is', null);
      publishedResults = resRows ?? [];
    }

    return jsonResponse({
      election: {
        id: election.id,
        reference_code: election.reference_code,
        title: election.title,
        description: election.description,
        category: election.category,
        status: election.status,
        language: election.language,
        voting_opens_at: election.voting_opens_at,
        voting_closes_at: election.voting_closes_at,
        timezone: election.timezone,
        voting_method: election.voting_method,
        allow_abstention: election.allow_abstention,
        allow_skip_position: election.allow_skip_position,
        allow_ballot_review: election.allow_ballot_review,
        institution_name: (election.institutions as unknown as { name?: string } | null)?.name ?? 'Institution',
        institution_logo_url: instProfile?.logo_url ?? null,
        allowed_verification_channels: settings?.allowed_verification_channels ?? ['email'],
      },
      positions: (positions ?? []).map((p) => ({
        ...p,
        candidates: (candidates ?? []).filter((c) => c.position_id === p.id),
      })),
      published_results: publishedResults,
    });
  } catch (err) {
    console.error('public-election-info error:', err);
    return errorResponse('INTERNAL_ERROR', 'Unable to load election information.', 500);
  }
});
