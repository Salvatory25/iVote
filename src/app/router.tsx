import { createBrowserRouter, Navigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  CreditCard,
  Eye,
  FileText,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  UserCheck,
  Users,
  Vote,
} from 'lucide-react';
import { PublicLayout } from '@/app/layouts/PublicLayout';
import { DashboardLayout, type SidebarNavItem } from '@/app/layouts/DashboardLayout';
import { ProtectedRoute } from '@/components/navigation/ProtectedRoute';
import { PortalModuleShell } from '@/components/feedback/PortalModuleShell';
import { HomePage } from '@/features/public/HomePage';
import {
  AboutPage,
  ContactPage,
  FeaturesPage,
  HowItWorksPage,
  PricingPage,
  SecurityPage,
} from '@/features/public/MarketingPages';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ForgotPasswordPage, VerifyEmailPage } from '@/features/auth/RecoveryPages';
import { SuperAdminDashboardPage } from '@/features/super-admin/SuperAdminDashboardPage';
import { SuperAdminInstitutionsPage } from '@/features/super-admin/SuperAdminInstitutionsPage';
import { SuperAdminSubscriptionsPage } from '@/features/super-admin/SuperAdminSubscriptionsPage';
import { SuperAdminUsersPage } from '@/features/super-admin/SuperAdminUsersPage';
import {
  SuperAdminAnalyticsPage,
  SuperAdminAuditPage,
  SuperAdminSettingsPage,
} from '@/features/super-admin/SuperAdminSettingsAndAuditPages';

const superAdminNav: SidebarNavItem[] = [
  { to: '/super-admin/dashboard', label: 'Platform Overview', icon: LayoutDashboard },
  { to: '/super-admin/institutions', label: 'Institutions', icon: Building2 },
  { to: '/super-admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
  { to: '/super-admin/users', label: 'Platform Users', icon: Users },
  { to: '/super-admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/super-admin/audit', label: 'Platform Audit', icon: ShieldCheck },
  { to: '/super-admin/settings', label: 'Platform Settings', icon: Settings },
];

const institutionNav: SidebarNavItem[] = [
  { to: '/institution/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/institution/elections', label: 'Elections', icon: Vote },
  { to: '/institution/positions', label: 'Positions', icon: ClipboardList },
  { to: '/institution/candidates', label: 'Candidates', icon: UserCheck },
  { to: '/institution/voters', label: 'Voters', icon: Users },
  { to: '/institution/users', label: 'Staff & Roles', icon: ShieldCheck },
  { to: '/institution/reports', label: 'Reports', icon: FileText },
  { to: '/institution/audit', label: 'Audit Logs', icon: Activity },
  { to: '/institution/notifications', label: 'Notifications', icon: Bell },
  { to: '/institution/profile', label: 'Institution Profile', icon: Building2 },
  { to: '/institution/settings', label: 'Settings', icon: Settings },
];

const voterNav: SidebarNavItem[] = [
  { to: '/voter/dashboard', label: 'Voter Dashboard', icon: LayoutDashboard },
  { to: '/voter/elections', label: 'My Elections', icon: Vote },
  { to: '/voter/notifications', label: 'Notifications', icon: Bell },
  { to: '/voter/profile', label: 'My Profile', icon: UserCheck },
];

const auditorNav: SidebarNavItem[] = [
  { to: '/auditor/dashboard', label: 'Auditor Overview', icon: Eye },
  { to: '/auditor/elections', label: 'Elections', icon: Vote },
  { to: '/auditor/audit', label: 'Audit Trail', icon: ShieldCheck },
  { to: '/auditor/reports', label: 'Reports', icon: FileText },
];

export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/about', element: <AboutPage /> },
      { path: '/features', element: <FeaturesPage /> },
      { path: '/how-it-works', element: <HowItWorksPage /> },
      { path: '/security', element: <SecurityPage /> },
      { path: '/pricing', element: <PricingPage /> },
      { path: '/contact', element: <ContactPage /> },
    ],
  },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/verify-email', element: <VerifyEmailPage /> },

  // Super Admin Portal
  {
    path: '/super-admin',
    element: (
      <ProtectedRoute allowedRoles={['super_admin']}>
        <DashboardLayout portalLabel="Super Admin" navItems={superAdminNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/super-admin/dashboard" replace /> },
      { path: 'dashboard', element: <SuperAdminDashboardPage /> },
      { path: 'institutions', element: <SuperAdminInstitutionsPage /> },
      { path: 'subscriptions', element: <SuperAdminSubscriptionsPage /> },
      { path: 'users', element: <SuperAdminUsersPage /> },
      { path: 'analytics', element: <SuperAdminAnalyticsPage /> },
      { path: 'audit', element: <SuperAdminAuditPage /> },
      { path: 'settings', element: <SuperAdminSettingsPage /> },
    ],
  },

  // Institution Portal
  {
    path: '/institution',
    element: (
      <ProtectedRoute
        allowedRoles={['super_admin', 'institution_admin', 'election_manager', 'election_officer']}
      >
        <DashboardLayout portalLabel="Institution Console" navItems={institutionNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/institution/dashboard" replace /> },
      {
        path: 'dashboard',
        element: (
          <PortalModuleShell
            title="Institution Dashboard"
            description="Live election status, voter eligibility metrics, and institutional activity."
            phaseLabel="Phase 3 Target"
          />
        ),
      },
      {
        path: 'profile',
        element: (
          <PortalModuleShell
            title="Institution Profile"
            description="Official institutional identity, logo, timezone, and default language."
            phaseLabel="Phase 3 Target"
          />
        ),
      },
      {
        path: 'elections',
        element: (
          <PortalModuleShell
            title="Elections"
            description="Create, schedule, monitor, close, and publish institutional elections."
            phaseLabel="Phase 4 Target"
          />
        ),
      },
      {
        path: 'elections/create',
        element: (
          <PortalModuleShell
            title="Create Election"
            description="7-step guided election creation wizard."
            phaseLabel="Phase 4 Target"
          />
        ),
      },
      {
        path: 'elections/:id',
        element: (
          <PortalModuleShell
            title="Election Workspace"
            description="Positions, candidates, live turnout monitoring, and verified tallying."
            phaseLabel="Phase 4–6 Target"
          />
        ),
      },
      {
        path: 'positions',
        element: (
          <PortalModuleShell
            title="Election Positions"
            description="Configure seats, selection limits, and abstention policies."
            phaseLabel="Phase 4 Target"
          />
        ),
      },
      {
        path: 'candidates',
        element: (
          <PortalModuleShell
            title="Candidates"
            description="Register, approve, reject, or withdraw election candidates."
            phaseLabel="Phase 4 Target"
          />
        ),
      },
      {
        path: 'voters',
        element: (
          <PortalModuleShell
            title="Voter Register"
            description="Import CSV/Excel voter lists, validate records, and manage eligibility."
            phaseLabel="Phase 3 Target"
          />
        ),
      },
      {
        path: 'users',
        element: (
          <PortalModuleShell
            title="Staff & Role Management"
            description="Invite election managers, officers, and auditors with granular permissions."
            phaseLabel="Phase 3 Target"
          />
        ),
      },
      {
        path: 'reports',
        element: (
          <PortalModuleShell
            title="Reports"
            description="Generate official PDF, Excel, and CSV election and participation reports."
            phaseLabel="Phase 6 Target"
          />
        ),
      },
      {
        path: 'audit',
        element: (
          <PortalModuleShell
            title="Institutional Audit Trail"
            description="Tamper-evident log of all institutional administrative events."
            phaseLabel="Phase 7 Target"
          />
        ),
      },
      {
        path: 'notifications',
        element: (
          <PortalModuleShell
            title="Notifications"
            description="Manage bilingual Email, SMS, and in-app election announcements."
            phaseLabel="Phase 7 Target"
          />
        ),
      },
      {
        path: 'settings',
        element: (
          <PortalModuleShell
            title="Institution Settings"
            description="Configure SMS provider, Sender ID, email sender, security, and retention."
            phaseLabel="Phase 3 Target"
          />
        ),
      },
    ],
  },

  // Voter Portal
  {
    path: '/voter',
    element: (
      <ProtectedRoute allowedRoles={['voter', 'institution_admin', 'super_admin']}>
        <DashboardLayout portalLabel="Voter Portal" navItems={voterNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/voter/dashboard" replace /> },
      {
        path: 'dashboard',
        element: (
          <PortalModuleShell
            title="Voter Dashboard"
            description="View active, upcoming, and completed elections assigned to you."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'elections',
        element: (
          <PortalModuleShell
            title="My Elections"
            description="Eligible elections and participation status."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'elections/:id',
        element: (
          <PortalModuleShell
            title="Election Details"
            description="Review rules, voting schedule, and candidate manifestos."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'elections/:id/verify',
        element: (
          <PortalModuleShell
            title="Voter Identity Verification"
            description="Complete OTP verification to obtain your single-use blind voting credential."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'elections/:id/ballot',
        element: (
          <PortalModuleShell
            title="Secret Ballot"
            description="Cast your ballot securely. Selections are never stored in local storage."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'elections/:id/confirmation',
        element: (
          <PortalModuleShell
            title="Vote Confirmation"
            description="Your vote receipt without revealing ballot choices."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'profile',
        element: (
          <PortalModuleShell
            title="Voter Profile"
            description="View your institutional registration details."
            phaseLabel="Phase 5 Target"
          />
        ),
      },
      {
        path: 'notifications',
        element: (
          <PortalModuleShell
            title="Voter Notifications"
            description="Election notices, reminders, and published result alerts."
            phaseLabel="Phase 7 Target"
          />
        ),
      },
    ],
  },

  // Auditor Portal (Strictly Read-Only)
  {
    path: '/auditor',
    element: (
      <ProtectedRoute allowedRoles={['auditor', 'institution_admin', 'super_admin']}>
        <DashboardLayout portalLabel="Auditor (Read-Only)" navItems={auditorNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/auditor/dashboard" replace /> },
      {
        path: 'dashboard',
        element: (
          <PortalModuleShell
            title="Auditor Overview"
            description="Read-only transparency access to authorized elections and verification trails."
            phaseLabel="Phase 6–7 Target"
          />
        ),
      },
      {
        path: 'elections',
        element: (
          <PortalModuleShell
            title="Audited Elections"
            description="Inspect election rules, schedules, and aggregate turnout."
            phaseLabel="Phase 6 Target"
          />
        ),
      },
      {
        path: 'audit',
        element: (
          <PortalModuleShell
            title="Audit Trail"
            description="Search and verify hash-chained administrative audit logs."
            phaseLabel="Phase 7 Target"
          />
        ),
      },
      {
        path: 'reports',
        element: (
          <PortalModuleShell
            title="Official Reports"
            description="Access published election result summaries and integrity reports."
            phaseLabel="Phase 6 Target"
          />
        ),
      },
    ],
  },

  { path: '*', element: <Navigate to="/" replace /> },
]);
