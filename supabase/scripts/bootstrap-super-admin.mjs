#!/usr/bin/env node
/**
 * iVote Secure Super Admin Bootstrap Script (Server-Side / CLI Only)
 *
 * Usage (PowerShell):
 *   $env:SUPABASE_URL="https://<project-ref>.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="<service-role-key>"
 *   $env:SUPER_ADMIN_EMAIL="admin@example.com"
 *   $env:SUPER_ADMIN_PASSWORD="<strong-password>"
 *   $env:SUPER_ADMIN_NAME="Platform Super Administrator"
 *   node supabase/scripts/bootstrap-super-admin.mjs
 *
 * Security: Credentials are read ONLY from environment variables and never hardcoded.
 */

import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD;
const fullName = process.env.SUPER_ADMIN_NAME?.trim() || 'Platform Super Administrator';

if (!url || !serviceRoleKey || !email || !password) {
  console.error(
    'Missing required environment variables: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPER_ADMIN_EMAIL, SUPER_ADMIN_PASSWORD'
  );
  process.exit(1);
}

const admin = createClient(url, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function main() {
  // Check if user already exists
  const { data: listData, error: listErr } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (listErr) throw listErr;

  let user = listData.users.find((u) => u.email?.toLowerCase() === email);

  if (!user) {
    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createErr) throw createErr;
    user = created.user;
    console.log(`Created auth user for ${email} (${user.id})`);
  } else {
    const { error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (updateErr) throw updateErr;
    console.log(`Updated existing auth user for ${email} (${user.id})`);
  }

  const { error: profileErr } = await admin.from('user_profiles').upsert(
    {
      id: user.id,
      email,
      full_name: fullName,
      is_super_admin: true,
      is_active: true,
    },
    { onConflict: 'id' }
  );
  if (profileErr) throw profileErr;

  console.log(`Super Administrator privileges granted to ${email}.`);
}

main().catch((err) => {
  console.error('Bootstrap failed:', err.message ?? err);
  process.exit(1);
});
