// Supabase Edge Function: register-institution
// Creates a pending institution, initializes profile/settings/trial subscription,
// assigns the verified caller as institution_admin, and records an immutable audit event.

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

    // Verify caller JWT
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

    const body = await req.json();
    const institutionName = String(body.institution_name ?? '').trim();
    const category = String(body.category ?? 'other');
    const officialEmail = String(body.official_email ?? '').trim().toLowerCase();
    const officialPhone = String(body.official_phone ?? '').trim();
    const adminFullName = String(body.admin_full_name ?? '').trim();

    if (institutionName.length < 2 || !officialEmail.includes('@')) {
      return new Response(
        JSON.stringify({
          error: { code: 'VALIDATION_ERROR', message: 'Valid institution name and official email are required.' },
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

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

    const entryHash = await sha256Hex(
      `GENESIS|institution.registered|${institution.id}|${user.id}|${new Date().toISOString()}`
    );
    await adminClient.from('audit_logs').insert({
      institution_id: institution.id,
      actor_user_id: user.id,
      event_type: 'institution.registered',
      resource_type: 'institution',
      resource_id: institution.id,
      outcome: 'success',
      metadata: { category, status: 'pending' },
      previous_hash: 'GENESIS',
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
