-- ============================================================================
-- iVote Migration 0005: Canonical Permissions, System Roles, Plans & Templates
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Granular Permission Catalog
-- ----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('institution.manage', 'institution', 'Edit institution profile, branding, and core details'),
  ('settings.manage', 'settings', 'Configure SMS/email providers, security, and retention defaults'),
  ('users.read', 'users', 'View institution staff and members'),
  ('users.manage', 'users', 'Invite, suspend, and assign roles to institution users'),
  ('roles.manage', 'roles', 'Create and edit custom institutional roles and permissions'),
  ('elections.read', 'elections', 'View institutional elections and configurations'),
  ('elections.manage', 'elections', 'Create and edit draft elections, schedules, and positions'),
  ('elections.publish', 'elections', 'Publish, open, and close elections'),
  ('elections.monitor', 'elections', 'View live election turnout and monitoring metrics'),
  ('candidates.manage', 'candidates', 'Register, approve, reject, and withdraw candidates'),
  ('voters.read', 'voters', 'View eligible voter registers'),
  ('voters.import', 'voters', 'Bulk import CSV/XLSX voter registers'),
  ('voters.manage', 'voters', 'Add, edit, suspend, or verify voter eligibility'),
  ('results.tally', 'results', 'Execute vote tallying after election closure'),
  ('results.publish', 'results', 'Authorize publication of official election results'),
  ('reports.read', 'reports', 'View and download official PDF/Excel/CSV election reports'),
  ('audit.read', 'audit', 'View immutable institutional audit logs'),
  ('notifications.manage', 'notifications', 'Manage notification templates and send announcements'),
  ('ballot.cast', 'voter', 'Verify identity and cast an authorized ballot in eligible elections')
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- System Roles (institution_id IS NULL)
-- ----------------------------------------------------------------------------
INSERT INTO public.roles (institution_id, code, name, description, is_system) VALUES
  (NULL, 'institution_admin', 'Institution Administrator', 'Full administrative control over an institution, its elections, staff, and results.', TRUE),
  (NULL, 'election_manager', 'Election Manager', 'Manages assigned elections, positions, candidates, schedules, and voter registers.', TRUE),
  (NULL, 'election_officer', 'Election Officer', 'Reviews voter eligibility, monitors live elections, and handles operational tasks.', TRUE),
  (NULL, 'auditor', 'Auditor / Observer', 'Read-only transparency access to election configurations, audit trails, and reports.', TRUE),
  (NULL, 'voter', 'Voter', 'Eligible institutional member authorized to verify identity and cast ballots.', TRUE)
ON CONFLICT DO NOTHING;

-- Map permissions to system roles
WITH mappings(role_code, perm_code) AS (
  VALUES
    -- institution_admin (all institutional permissions)
    ('institution_admin', 'institution.manage'),
    ('institution_admin', 'settings.manage'),
    ('institution_admin', 'users.read'),
    ('institution_admin', 'users.manage'),
    ('institution_admin', 'roles.manage'),
    ('institution_admin', 'elections.read'),
    ('institution_admin', 'elections.manage'),
    ('institution_admin', 'elections.publish'),
    ('institution_admin', 'elections.monitor'),
    ('institution_admin', 'candidates.manage'),
    ('institution_admin', 'voters.read'),
    ('institution_admin', 'voters.import'),
    ('institution_admin', 'voters.manage'),
    ('institution_admin', 'results.tally'),
    ('institution_admin', 'results.publish'),
    ('institution_admin', 'reports.read'),
    ('institution_admin', 'audit.read'),
    ('institution_admin', 'notifications.manage'),

    -- election_manager
    ('election_manager', 'elections.read'),
    ('election_manager', 'elections.manage'),
    ('election_manager', 'elections.monitor'),
    ('election_manager', 'candidates.manage'),
    ('election_manager', 'voters.read'),
    ('election_manager', 'voters.import'),
    ('election_manager', 'voters.manage'),
    ('election_manager', 'reports.read'),
    ('election_manager', 'notifications.manage'),

    -- election_officer
    ('election_officer', 'elections.read'),
    ('election_officer', 'elections.monitor'),
    ('election_officer', 'voters.read'),
    ('election_officer', 'voters.manage'),
    ('election_officer', 'reports.read'),

    -- auditor (strictly read-only)
    ('auditor', 'elections.read'),
    ('auditor', 'elections.monitor'),
    ('auditor', 'reports.read'),
    ('auditor', 'audit.read'),

    -- voter
    ('voter', 'elections.read'),
    ('voter', 'ballot.cast')
)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM mappings m
JOIN public.roles r ON r.code = m.role_code AND r.institution_id IS NULL
JOIN public.permissions p ON p.code = m.perm_code
ON CONFLICT DO NOTHING;

-- ----------------------------------------------------------------------------
-- Default Subscription Plans
-- ----------------------------------------------------------------------------
INSERT INTO public.subscription_plans
  (code, name, description, billing_interval, price_cents, currency, max_elections, max_voters, max_admins, storage_mb, support_level, features)
VALUES
  (
    'free_trial',
    'Free Trial',
    'Evaluate iVote with a full-featured 14-day trial for small institutional elections.',
    'trial',
    0,
    'USD',
    2,
    250,
    3,
    256,
    'email',
    '["Email OTP verification", "Blind-signed ballot vault", "CSV/Excel voter import", "PDF & Excel reports"]'::JSONB
  ),
  (
    'starter_monthly',
    'Standard Monthly',
    'Built for associations, clubs, cooperatives, and growing organizations.',
    'monthly',
    7900,
    'USD',
    12,
    2500,
    10,
    2048,
    'priority_email',
    '["Email & custom SMS OTP", "Unlimited positions & candidates", "Auditor read-only portal", "Tamper-evident audit trail", "English & Swahili UI"]'::JSONB
  ),
  (
    'institution_annual',
    'Institution Annual',
    'Comprehensive annual plan for universities, colleges, SACCOs, and enterprises.',
    'annual',
    79000,
    'USD',
    60,
    25000,
    30,
    10240,
    'dedicated',
    '["Custom institutional branding", "Multi-department eligibility rules", "Configurable SMS Sender ID", "Dual-approval result publication", "7-year archival retention"]'::JSONB
  ),
  (
    'enterprise_custom',
    'Enterprise Custom',
    'Tailored capacity, SLA, and onboarding for national unions and large multi-campus institutions.',
    'custom',
    0,
    'USD',
    500,
    250000,
    100,
    102400,
    'dedicated_sla',
    '["Custom voter & election limits", "SSO / Identity Provider integration", "Dedicated compliance & audit exports", "Custom onboarding & training"]'::JSONB
  )
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Default Platform Settings
-- ----------------------------------------------------------------------------
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('maintenance_mode', 'false'::JSONB, 'When true, non-admin access is paused for scheduled maintenance.'),
  ('require_institution_approval', 'true'::JSONB, 'New institutional registrations require Super Admin approval before publishing elections.'),
  ('default_trial_days', '14'::JSONB, 'Duration in days for new institutional trial subscriptions.'),
  ('supported_languages', '["en", "sw"]'::JSONB, 'Active interface languages.')
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- Default Bilingual Notification Templates (English & Swahili)
-- ----------------------------------------------------------------------------
INSERT INTO public.notification_templates (institution_id, code, channel, language, subject, body) VALUES
  (NULL, 'voter_otp', 'email', 'en', 'Your iVote Verification Code', 'Your one-time verification code for {{election_title}} is {{otp_code}}. It expires in 5 minutes. Do not share this code.'),
  (NULL, 'voter_otp', 'email', 'sw', 'Namba yako ya Uthibitisho ya iVote', 'Namba yako ya uthibitisho kwa uchaguzi wa {{election_title}} ni {{otp_code}}. Itaisha muda baada ya dakika 5. Usimpe mtu mwingine.'),
  (NULL, 'voter_otp', 'sms', 'en', NULL, 'iVote: Your verification code for {{election_reference}} is {{otp_code}}. Valid for 5 minutes.'),
  (NULL, 'voter_otp', 'sms', 'sw', NULL, 'iVote: Namba yako ya uthibitisho kwa {{election_reference}} ni {{otp_code}}. Inatumika kwa dakika 5.'),
  (NULL, 'ballot_receipt', 'email', 'en', 'Ballot Recorded — {{election_title}}', 'Your vote has been successfully recorded for {{election_title}} ({{election_reference}}). Receipt Reference: {{receipt_code}}. Timestamp: {{submitted_at}}.'),
  (NULL, 'ballot_receipt', 'email', 'sw', 'Kura Yako Imerekodiwa — {{election_title}}', 'Kura yako imerekodiwa kikamilifu katika {{election_title}} ({{election_reference}}). Namba ya Risiti: {{receipt_code}}. Muda: {{submitted_at}}.'),
  (NULL, 'results_published', 'email', 'en', 'Official Results Published — {{election_title}}', 'Official verified results for {{election_title}} have been published by {{institution_name}}. Sign in to iVote to view the certified summary.'),
  (NULL, 'results_published', 'email', 'sw', 'Matokeo Rasmi Yametangazwa — {{election_title}}', 'Matokeo rasmi ya {{election_title}} yametangazwa na {{institution_name}}. Ingia kwenye iVote kuona muhtasari wa matokeo.')
ON CONFLICT DO NOTHING;
