-- ============================================================================
-- iVote Migration 0008: Institution Verification/Suspension Enforcement
-- 1. Fixes search_path to include `extensions` for pgcrypto digest()
-- 2. Enforces that pending/suspended/archived institutions cannot operate
--    (create/edit elections, candidates, voters) until verified by Super Admin
-- 3. Adds audited super_admin_create_institution RPC
-- ============================================================================

-- Helper: returns TRUE only when an institution is verified & active
CREATE OR REPLACE FUNCTION public.is_institution_active(p_institution_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institutions
    WHERE id = p_institution_id
      AND status = 'active'
  );
$$;

-- Update has_institution_permission so operational permissions require an ACTIVE institution
-- (Read-only profile/status viewing still works via user_institution_ids())
CREATE OR REPLACE FUNCTION public.has_institution_permission(
  p_institution_id UUID,
  p_permission_code TEXT
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.institution_memberships m
    JOIN public.institutions i ON i.id = m.institution_id
    JOIN public.roles r ON r.id = m.role_id
    LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
    LEFT JOIN public.permissions p ON p.id = rp.permission_id
    WHERE m.user_id = auth.uid()
      AND m.institution_id = p_institution_id
      AND m.status = 'active'
      AND i.status = 'active'
      AND NOT (p_permission_code = ANY (m.revoked_permissions))
      AND (
        p.code = p_permission_code
        OR p_permission_code = ANY (m.extra_permissions)
      )
  );
$$;

-- Fix super_admin_update_institution_status search_path to include `extensions` for digest()
CREATE OR REPLACE FUNCTION public.super_admin_update_institution_status(
  p_institution_id UUID,
  p_new_status public.institution_status,
  p_reason TEXT DEFAULT NULL
)
RETURNS public.institutions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_updated public.institutions;
  v_prev_hash TEXT;
  v_entry_hash TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Super Administrator privileges required.';
  END IF;

  UPDATE public.institutions
  SET
    status = p_new_status,
    approved_by = CASE WHEN p_new_status = 'active' THEN auth.uid() ELSE approved_by END,
    approved_at = CASE WHEN p_new_status = 'active' THEN NOW() ELSE approved_at END,
    suspended_reason = CASE
      WHEN p_new_status = 'suspended' THEN COALESCE(NULLIF(trim(p_reason), ''), 'Suspended by Super Administrator')
      ELSE NULL
    END
  WHERE id = p_institution_id
  RETURNING * INTO v_updated;

  IF v_updated.id IS NULL THEN
    RAISE EXCEPTION 'Institution not found.';
  END IF;

  SELECT COALESCE(entry_hash, 'GENESIS') INTO v_prev_hash
  FROM public.audit_logs
  ORDER BY id DESC
  LIMIT 1;

  v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  v_entry_hash := encode(
    digest(
      v_prev_hash || '|institution.status_changed|' || p_institution_id::TEXT || '|' || p_new_status::TEXT || '|' || NOW()::TEXT,
      'sha256'
    ),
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
    p_institution_id,
    auth.uid(),
    'institution.status_changed',
    'institution',
    p_institution_id::TEXT,
    'success',
    jsonb_build_object('new_status', p_new_status, 'reason', v_updated.suspended_reason),
    v_prev_hash,
    v_entry_hash
  );

  RETURN v_updated;
END;
$$;

-- Audited RPC for Super Admin to provision an institution (with profile, settings, trial plan & audit log)
CREATE OR REPLACE FUNCTION public.super_admin_create_institution(
  p_name TEXT,
  p_slug TEXT,
  p_category public.institution_category,
  p_official_email TEXT,
  p_official_phone TEXT DEFAULT NULL,
  p_country_code TEXT DEFAULT 'TZ',
  p_initial_status public.institution_status DEFAULT 'active'
)
RETURNS public.institutions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_inst public.institutions;
  v_plan_id UUID;
  v_prev_hash TEXT;
  v_entry_hash TEXT;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Super Administrator privileges required.';
  END IF;

  INSERT INTO public.institutions (
    name,
    slug,
    category,
    status,
    official_email,
    official_phone,
    country_code,
    approved_by,
    approved_at
  ) VALUES (
    trim(p_name),
    lower(trim(p_slug)),
    p_category,
    p_initial_status,
    lower(trim(p_official_email)),
    NULLIF(trim(COALESCE(p_official_phone, '')), ''),
    COALESCE(NULLIF(trim(p_country_code), ''), 'TZ'),
    CASE WHEN p_initial_status = 'active' THEN auth.uid() ELSE NULL END,
    CASE WHEN p_initial_status = 'active' THEN NOW() ELSE NULL END
  )
  RETURNING * INTO v_inst;

  INSERT INTO public.institution_profiles (institution_id) VALUES (v_inst.id);

  INSERT INTO public.institution_settings (institution_id, sms_provider, email_from_name)
  VALUES (v_inst.id, 'none', v_inst.name);

  SELECT id INTO v_plan_id FROM public.subscription_plans WHERE code = 'free_trial' LIMIT 1;
  IF v_plan_id IS NOT NULL THEN
    INSERT INTO public.subscriptions (institution_id, plan_id, status, current_period_end)
    VALUES (v_inst.id, v_plan_id, 'trialing', NOW() + INTERVAL '14 days');
  END IF;

  SELECT COALESCE(entry_hash, 'GENESIS') INTO v_prev_hash
  FROM public.audit_logs
  ORDER BY id DESC
  LIMIT 1;

  v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
  v_entry_hash := encode(
    digest(v_prev_hash || '|institution.provisioned|' || v_inst.id::TEXT || '|' || NOW()::TEXT, 'sha256'),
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
    v_inst.id,
    auth.uid(),
    'institution.provisioned',
    'institution',
    v_inst.id::TEXT,
    'success',
    jsonb_build_object('category', p_category, 'status', p_initial_status),
    v_prev_hash,
    v_entry_hash
  );

  RETURN v_inst;
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_institution_active(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.super_admin_update_institution_status(UUID, public.institution_status, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.super_admin_create_institution(TEXT, TEXT, public.institution_category, TEXT, TEXT, TEXT, public.institution_status) TO authenticated, service_role;
