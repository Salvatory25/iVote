-- ============================================================================
-- iVote Migration 0001: Foundation Schema (Multi-Tenant Core, RBAC, Billing)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- ----------------------------------------------------------------------------
-- Domain Enum Types
-- ----------------------------------------------------------------------------
CREATE TYPE public.institution_category AS ENUM (
  'university',
  'college',
  'company',
  'ngo',
  'religious',
  'association',
  'cooperative',
  'sacco',
  'club',
  'other'
);

CREATE TYPE public.institution_status AS ENUM (
  'pending',
  'active',
  'suspended',
  'archived'
);

CREATE TYPE public.subscription_status AS ENUM (
  'trialing',
  'active',
  'past_due',
  'cancelled',
  'expired'
);

CREATE TYPE public.billing_interval AS ENUM (
  'trial',
  'monthly',
  'annual',
  'custom'
);

CREATE TYPE public.election_category AS ENUM (
  'student_government',
  'presidential',
  'vice_presidential',
  'class_representative',
  'department_representative',
  'board',
  'company_leadership',
  'association',
  'cooperative',
  'religious',
  'committee',
  'general',
  'custom'
);

CREATE TYPE public.election_status AS ENUM (
  'draft',
  'published',
  'open',
  'closed',
  'tallied',
  'results_published',
  'cancelled'
);

CREATE TYPE public.voting_method AS ENUM (
  'single_choice',
  'multi_choice',
  'approval'
);

CREATE TYPE public.tie_handling_rule AS ENUM (
  'runoff_election',
  'committee_resolution',
  'coin_toss_audited',
  'shared_seat'
);

CREATE TYPE public.candidate_status AS ENUM (
  'pending',
  'approved',
  'rejected',
  'withdrawn'
);

CREATE TYPE public.voter_eligibility_status AS ENUM (
  'eligible',
  'pending_review',
  'ineligible',
  'suspended'
);

CREATE TYPE public.verification_channel AS ENUM (
  'email',
  'sms',
  'institutional_sso'
);

CREATE TYPE public.notification_channel AS ENUM (
  'email',
  'sms',
  'in_app'
);

CREATE TYPE public.notification_status AS ENUM (
  'queued',
  'sent',
  'failed',
  'read'
);

-- ----------------------------------------------------------------------------
-- Shared Utility Trigger: updated_at
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- Institutions (Tenant Root)
-- ----------------------------------------------------------------------------
CREATE TABLE public.institutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  slug TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$'),
  category public.institution_category NOT NULL DEFAULT 'other',
  status public.institution_status NOT NULL DEFAULT 'pending',
  official_email CITEXT NOT NULL,
  official_phone TEXT,
  country_code TEXT NOT NULL DEFAULT 'TZ',
  approved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  suspended_reason TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_institutions_updated_at
  BEFORE UPDATE ON public.institutions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.institution_profiles (
  institution_id UUID PRIMARY KEY REFERENCES public.institutions(id) ON DELETE RESTRICT,
  logo_url TEXT,
  banner_url TEXT,
  primary_color TEXT NOT NULL DEFAULT '#1D4ED8' CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  website_url TEXT,
  physical_address TEXT,
  registration_authority_id TEXT,
  description TEXT,
  timezone TEXT NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  default_language TEXT NOT NULL DEFAULT 'en' CHECK (default_language IN ('en', 'sw')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_institution_profiles_updated_at
  BEFORE UPDATE ON public.institution_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.institution_settings (
  institution_id UUID PRIMARY KEY REFERENCES public.institutions(id) ON DELETE RESTRICT,
  sms_provider TEXT CHECK (sms_provider IN ('none', 'beem', 'nextsms', 'africastalking', 'twilio', 'custom_webhook')),
  sms_sender_id TEXT,
  sms_config_encrypted TEXT,
  email_from_name TEXT,
  email_reply_to CITEXT,
  allowed_verification_channels public.verification_channel[] NOT NULL DEFAULT ARRAY['email']::public.verification_channel[],
  require_2fa_for_admins BOOLEAN NOT NULL DEFAULT TRUE,
  default_allow_abstention BOOLEAN NOT NULL DEFAULT TRUE,
  default_allow_skip_position BOOLEAN NOT NULL DEFAULT TRUE,
  default_show_interim_results BOOLEAN NOT NULL DEFAULT FALSE,
  data_retention_days INTEGER NOT NULL DEFAULT 2555 CHECK (data_retention_days >= 365),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_institution_settings_updated_at
  BEFORE UPDATE ON public.institution_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- User Profiles & Granular RBAC
-- ----------------------------------------------------------------------------
CREATE TABLE public.user_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email CITEXT NOT NULL,
  phone TEXT,
  avatar_url TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'sw')),
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_user_profiles_email ON public.user_profiles(email);

CREATE TRIGGER trg_user_profiles_updated_at
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE TABLE public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX uq_roles_system_code
  ON public.roles(code) WHERE institution_id IS NULL;

CREATE UNIQUE INDEX uq_roles_institution_code
  ON public.roles(institution_id, code) WHERE institution_id IS NOT NULL;

CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE public.institution_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended', 'revoked')),
  assigned_election_ids UUID[] NOT NULL DEFAULT '{}'::UUID[],
  extra_permissions TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  revoked_permissions TEXT[] NOT NULL DEFAULT '{}'::TEXT[],
  invited_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (institution_id, user_id, role_id)
);

CREATE INDEX idx_memberships_user ON public.institution_memberships(user_id, status);
CREATE INDEX idx_memberships_institution ON public.institution_memberships(institution_id, status);

CREATE TRIGGER trg_institution_memberships_updated_at
  BEFORE UPDATE ON public.institution_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Subscriptions, Plans, Invoices, Platform Settings, Support
-- ----------------------------------------------------------------------------
CREATE TABLE public.subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  billing_interval public.billing_interval NOT NULL,
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  max_elections INTEGER NOT NULL CHECK (max_elections > 0),
  max_voters INTEGER NOT NULL CHECK (max_voters > 0),
  max_admins INTEGER NOT NULL CHECK (max_admins > 0),
  storage_mb INTEGER NOT NULL DEFAULT 512 CHECK (storage_mb > 0),
  support_level TEXT NOT NULL DEFAULT 'standard',
  features JSONB NOT NULL DEFAULT '[]'::JSONB,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_subscription_plans_updated_at
  BEFORE UPDATE ON public.subscription_plans
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES public.subscription_plans(id) ON DELETE RESTRICT,
  status public.subscription_status NOT NULL DEFAULT 'trialing',
  current_period_start TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  current_period_end TIMESTAMPTZ NOT NULL,
  cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
  external_provider TEXT,
  external_subscription_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_subscriptions_institution ON public.subscriptions(institution_id, status);

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID NOT NULL REFERENCES public.institutions(id) ON DELETE RESTRICT,
  subscription_id UUID REFERENCES public.subscriptions(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL UNIQUE,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  currency TEXT NOT NULL DEFAULT 'USD',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'paid', 'void', 'uncollectible')),
  due_date TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  payment_provider TEXT,
  external_reference TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_invoices_institution ON public.invoices(institution_id, status);

CREATE TABLE public.platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT,
  updated_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE public.support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_id UUID REFERENCES public.institutions(id) ON DELETE RESTRICT,
  submitted_by UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  assigned_to UUID REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_support_tickets_institution ON public.support_tickets(institution_id, status);

CREATE TRIGGER trg_support_tickets_updated_at
  BEFORE UPDATE ON public.support_tickets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
