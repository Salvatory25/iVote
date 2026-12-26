// Supabase Edge Function: register-institution
// Idempotently creates a `pending` institution for the verified caller, initializes
// profile/settings/trial subscription, assigns `institution_admin`, and records an audit log.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
  const suffix = crypto.randomUUID().slice(0, 6);
  return `${base || 'institution'}-${suffix}`;
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Missing authorization header.' } }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Invalid or expired session.' } }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Idempotency check: if caller already has an institutional membership, return that institution
    const { data: existingMembership } = await adminClient
      .from('institution_memberships')
      .select('institution_id, institutions(id, slug, status)')
      .eq('user_id', user.id)
      .limit(1)
      .maybeSingle();

    if (existingMembership?.institutions) {
      const existing = existingMembership.institutions as unknown as {
        id: string;
        slug: string;
        status: string;
      };
      return new Response(
        JSON.stringify({
          institution_id: existing.id,
          slug: existing.slug,
          status: existing.status,
          already_registered: true,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let body: Record<string, unknown> = {};
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }

    const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const institutionName = String(
      body.institution_name ?? meta.pending_institution_name ?? ''
    ).trim();
    const category = String(body.category ?? meta.pending_institution_category ?? 'other');
    const officialEmail = String(
      body.official_email ?? meta.pending_official_email ?? user.email ?? ''
    )
      .trim()
      .toLowerCase();
    const officialPhone = String(body.official_phone ?? meta.phone ?? '').trim();
    const adminFullName = String(body.admin_full_name ?? meta.full_name ?? '').trim();

    if (institutionName.length < 2 || !officialEmail.includes('@')) {
      return new Response(
        JSON.stringify({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Valid institution name and official email are required.',
          },
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (adminFullName) {
      await adminClient
        .from('user_profiles')
        .update({ full_name: adminFullName, phone: officialPhone || null })
        .eq('id', user.id);
    }

    const slug = toSlug(institutionName);
    const { data: institution, error: instError } = await adminClient
      .from('institutions')
      .insert({
        name: institutionName,
        slug,
        category,
        status: 'pending',
        official_email: officialEmail,
        official_phone: officialPhone || null,
      })
      .select('id, slug, status')
      .single();

    if (instError || !institution) {
      throw instError ?? new Error('Failed to create institution');
    }

    await adminClient.from('institution_profiles').insert({
      institution_id: institution.id,
    });

    await adminClient.from('institution_settings').insert({
      institution_id: institution.id,
      sms_provider: 'none',
      email_from_name: institutionName,
    });

    const { data: adminRole } = await adminClient
      .from('roles')
      .select('id')
      .eq('code', 'institution_admin')
      .is('institution_id', null)
      .single();

    if (adminRole) {
      await adminClient.from('institution_memberships').insert({
        institution_id: institution.id,
        user_id: user.id,
        role_id: adminRole.id,
        status: 'active',
      });
    }

    const { data: trialPlan } = await adminClient
      .from('subscription_plans')
      .select('id')
      .eq('code', 'free_trial')
      .single();

    if (trialPlan) {
      const periodEnd = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await adminClient.from('subscriptions').insert({
        institution_id: institution.id,
        plan_id: trialPlan.id,
        status: 'trialing',
        current_period_end: periodEnd,
      });
    }

    // Clear pending metadata now that institution has been created
    await adminClient.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...meta,
        pending_institution_name: null,
        pending_institution_category: null,
        pending_official_email: null,
      },
    });

    // Chain audit log from previous latest entry
    const { data: lastAudit } = await adminClient
      .from('audit_logs')
      .select('entry_hash')
      .order('id', { ascending: false })
      .limit(1)
      .maybeSingle();

    const prevHash = lastAudit?.entry_hash ?? 'GENESIS';
    const entryHash = await sha256Hex(
      `${prevHash}|institution.registered|${institution.id}|${user.id}|${new Date().toISOString()}`
    );

    await adminClient.from('audit_logs').insert({
      institution_id: institution.id,
      actor_user_id: user.id,
      event_type: 'institution.registered',
      resource_type: 'institution',
      resource_id: institution.id,
      outcome: 'success',
      metadata: { category, status: 'pending', institution_name: institutionName },
      previous_hash: prevHash,
      entry_hash: entryHash,
    });

    return new Response(
      JSON.stringify({
        institution_id: institution.id,
        slug: institution.slug,
        status: institution.status,
      }),
      { status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    console.error('register-institution error:', err);
    return new Response(
      JSON.stringify({
        error: { code: 'INTERNAL_ERROR', message: 'Could not complete institutional registration.' },
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
