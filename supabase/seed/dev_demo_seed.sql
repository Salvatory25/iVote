-- ============================================================================
-- iVote Development-Only Demo Seed (NEVER execute in production)
-- All records are explicitly flagged with is_demo = TRUE.
-- ============================================================================

INSERT INTO public.institutions (id, name, slug, category, status, official_email, official_phone, country_code, is_demo)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  '[DEMO] East Africa Institute of Technology',
  'demo-eait',
  'university',
  'active',
  'elections@demo-eait.example.org',
  '+255700000001',
  'TZ',
  TRUE
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.institution_profiles (institution_id, primary_color, timezone, default_language, description)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  '#1D4ED8',
  'Africa/Dar_es_Salaam',
  'en',
  'Development-only sample institution for end-to-end testing of iVote.'
)
ON CONFLICT (institution_id) DO NOTHING;

INSERT INTO public.institution_settings (institution_id, sms_provider, email_from_name)
VALUES (
  '11111111-1111-4111-8111-111111111111',
  'none',
  'EAIT Demo Electoral Commission'
)
ON CONFLICT (institution_id) DO NOTHING;
