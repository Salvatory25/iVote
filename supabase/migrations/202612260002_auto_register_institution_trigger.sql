-- ============================================================================
-- iVote Migration 0009: Automatic Pending Institution Creation on Sign-Up
-- Ensures EVERY institution registered via /register appears IMMEDIATELY in
-- Super Admin -> Institutions (status = 'pending') even before email confirmation,
-- and backfills any already-registered users with pending_institution_name metadata.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.provision_pending_institution_for_user(
  p_user_id UUID,
  p_user_email TEXT,
  p_meta JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_inst_name TEXT;
  v_category public.institution_category;
  v_official_email TEXT;
  v_official_phone TEXT;
  v_slug TEXT;
  v_inst_id UUID;
  v_role_id UUID;
  v_plan_id UUID;
  v_prev_hash TEXT;
  v_entry_hash TEXT;
BEGIN
  v_inst_name := NULLIF(trim(COALESCE(p_meta ->> 'pending_institution_name', '')), '');
  IF v_inst_name IS NULL OR char_length(v_inst_name) < 2 THEN
    RETURN;
  END IF;

  -- Idempotency: skip if user already has a membership
  IF EXISTS (SELECT 1 FROM public.institution_memberships WHERE user_id = p_user_id) THEN
    RETURN;
  END IF;

  BEGIN
    v_category := COALESCE(NULLIF(p_meta ->> 'pending_institution_category', ''), 'other')::public.institution_category;
  EXCEPTION WHEN OTHERS THEN
    v_category := 'other'::public.institution_category;
  END;

  v_official_email := lower(trim(COALESCE(NULLIF(p_meta ->> 'pending_official_email', ''), p_user_email, '')));
  v_official_phone := NULLIF(trim(COALESCE(p_meta ->> 'phone', '')), '');

  v_slug := regexp_replace(lower(v_inst_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(BOTH '-' FROM v_slug);
  v_slug := left(COALESCE(NULLIF(v_slug, ''), 'institution'), 50) || '-' || substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 6);

  INSERT INTO public.institutions (
    name,
    slug,
    category,
    status,
    official_email,
    official_phone
  ) VALUES (
    v_inst_name,
    v_slug,
    v_category,
    'pending',
    v_official_email,
    v_official_phone
  )
  RETURNING id INTO v_inst_id;

  INSERT INTO public.institution_profiles (institution_id) VALUES (v_inst_id)
  ON CONFLICT (institution_id) DO NOTHING;

  INSERT INTO public.institution_settings (institution_id, sms_provider, email_from_name)
  VALUES (v_inst_id, 'none', v_inst_name)
  ON CONFLICT (institution_id) DO NOTHING;

  SELECT id INTO v_role_id
  FROM public.roles
  WHERE code = 'institution_admin' AND institution_id IS NULL
  LIMIT 1;

  IF v_role_id IS NOT NULL THEN
    INSERT INTO public.institution_memberships (institution_id, user_id, role_id, status)
    VALUES (v_inst_id, p_user_id, v_role_id, 'active')
    ON CONFLICT DO NOTHING;
  END IF;

  SELECT id INTO v_plan_id
  FROM public.subscription_plans
  WHERE code = 'free_trial'
  LIMIT 1;

  IF v_plan_id IS NOT NULL THEN
    INSERT INTO public.subscriptions (institution_id, plan_id, status, current_period_end)
    VALUES (v_inst_id, v_plan_id, 'trialing', NOW() + INTERVAL '14 days');
  END IF;

  SELECT COALESCE(entry_hash, 'GENESIS') INTO v_prev_hash
  FROM public.audit_logs
  ORDER BY id DESC
  LIMIT 1;

  v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  v_entry_hash := encode(
    digest(v_prev_hash || '|institution.registered|' || v_inst_id::TEXT || '|' || p_user_id::TEXT || '|' || NOW()::TEXT, 'sha256'),
    'hex'
  );

  INSERT INTO public.audit_logs (
    institution_id,
    actor_user_id,
    event_type,
    resource_type,
    resource_id,
    outcome,
    metadata,
    previous_hash,
    entry_hash
  ) VALUES (
    v_inst_id,
    p_user_id,
    'institution.registered',
    'institution',
    v_inst_id::TEXT,
    'success',
    jsonb_build_object('institution_name', v_inst_name, 'category', v_category, 'status', 'pending'),
    v_prev_hash,
    v_entry_hash
  );
END;
$$;

-- Update auth.users trigger so every new institutional signup creates the pending institution immediately
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
BEGIN
  INSERT INTO public.user_profiles (id, full_name, email, phone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    COALESCE(NEW.email, ''),
    NEW.raw_user_meta_data ->> 'phone'
  )
  ON CONFLICT (id) DO NOTHING;

  PERFORM public.provision_pending_institution_for_user(
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data, '{}'::JSONB)
  );

  RETURN NEW;
END;
$$;

-- Backfill any already-registered auth users who submitted /register before this migration
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT id, email, raw_user_meta_data
    FROM auth.users
    WHERE raw_user_meta_data ? 'pending_institution_name'
      AND NULLIF(trim(raw_user_meta_data ->> 'pending_institution_name'), '') IS NOT NULL
  LOOP
    PERFORM public.provision_pending_institution_for_user(rec.id, rec.email, rec.raw_user_meta_data);
  END LOOP;
END;
$$;
