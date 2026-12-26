export type AppLanguage = 'en' | 'sw';

export type InstitutionCategory =
  | 'university'
  | 'college'
  | 'company'
  | 'ngo'
  | 'religious'
  | 'association'
  | 'cooperative'
  | 'sacco'
  | 'club'
  | 'other';

export type InstitutionStatus = 'pending' | 'active' | 'suspended' | 'archived';

export type SystemRoleCode =
  | 'super_admin'
  | 'institution_admin'
  | 'election_manager'
  | 'election_officer'
  | 'auditor'
  | 'voter';

export type PermissionCode =
  | 'institution.manage'
  | 'settings.manage'
  | 'users.read'
  | 'users.manage'
  | 'roles.manage'
  | 'elections.read'
  | 'elections.manage'
  | 'elections.publish'
  | 'elections.monitor'
  | 'candidates.manage'
  | 'voters.read'
  | 'voters.import'
  | 'voters.manage'
  | 'results.tally'
  | 'results.publish'
  | 'reports.read'
  | 'audit.read'
  | 'notifications.manage'
  | 'ballot.cast';

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  preferred_language: AppLanguage;
  is_super_admin: boolean;
  is_active: boolean;
}

export interface InstitutionSummary {
  id: string;
  name: string;
  slug: string;
  category: InstitutionCategory;
  status: InstitutionStatus;
  official_email: string;
  country_code: string;
  suspended_reason?: string | null;
  is_demo: boolean;
}

export interface InstitutionMembership {
  id: string;
  institution_id: string;
  role_code: SystemRoleCode;
  role_name: string;
  status: 'invited' | 'active' | 'suspended' | 'revoked';
  institution: InstitutionSummary;
  permissions: PermissionCode[];
}

export const INSTITUTION_CATEGORIES: { value: InstitutionCategory; label: string }[] = [
  { value: 'university', label: 'University' },
  { value: 'college', label: 'College / Institute' },
  { value: 'company', label: 'Company / Corporate' },
  { value: 'ngo', label: 'NGO / Non-Profit' },
  { value: 'religious', label: 'Religious Organization' },
  { value: 'association', label: 'Professional Association' },
  { value: 'cooperative', label: 'Cooperative' },
  { value: 'sacco', label: 'SACCO' },
  { value: 'club', label: 'Club / Society' },
  { value: 'other', label: 'Other Institution' },
];
