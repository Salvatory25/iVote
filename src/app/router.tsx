import { lazy, Suspense, type ComponentType, type ReactNode } from 'react';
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
import {
  isChunkLoadError,
  RouteErrorBoundary,
  triggerSafeChunkReload,
} from '@/components/feedback/RouteErrorBoundary';
import { Skeleton } from '@/components/ui/skeleton';
import { HomePage } from '@/features/public/HomePage';

function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (err) {
      if (isChunkLoadError(err) && triggerSafeChunkReload()) {
        // Reload in progress — keep Suspense fallback visible briefly
        return new Promise<{ default: T }>(() => {});
      }
      throw err;
    }
  });
}

// Lazy-loaded routes for fast mobile loading on campus 3G networks
const AboutPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.AboutPage })));
const FeaturesPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.FeaturesPage })));
const HowItWorksPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.HowItWorksPage })));
const SecurityPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.SecurityPage })));
const PricingPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.PricingPage })));
const ContactPage = lazyWithRetry(() => import('@/features/public/MarketingPages').then((m) => ({ default: m.ContactPage })));
const TermsPage = lazyWithRetry(() => import('@/features/public/TermsPage').then((m) => ({ default: m.TermsPage })));

const LoginPage = lazyWithRetry(() => import('@/features/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazyWithRetry(() => import('@/features/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazyWithRetry(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.ForgotPasswordPage })));
const VerifyEmailPage = lazyWithRetry(() => import('@/features/auth/RecoveryPages').then((m) => ({ default: m.VerifyEmailPage })));

const PublicVotingPage = lazyWithRetry(() => import('@/features/voting/PublicVotingPage').then((m) => ({ default: m.PublicVotingPage })));
const VerifyReceiptPage = lazyWithRetry(() => import('@/features/voting/VerifyReceiptPage').then((m) => ({ default: m.VerifyReceiptPage })));
const VoterPortalElectionsPage = lazyWithRetry(() => import('@/features/voting/VoterAndAuditorPages').then((m) => ({ default: m.VoterPortalElectionsPage })));
const AuditorOverviewPage = lazyWithRetry(() => import('@/features/voting/VoterAndAuditorPages').then((m) => ({ default: m.AuditorOverviewPage })));

const SuperAdminDashboardPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminDashboardPage').then((m) => ({ default: m.SuperAdminDashboardPage })));
const SuperAdminInstitutionsPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminInstitutionsPage').then((m) => ({ default: m.SuperAdminInstitutionsPage })));
const SuperAdminSubscriptionsPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminSubscriptionsPage').then((m) => ({ default: m.SuperAdminSubscriptionsPage })));
const SuperAdminUsersPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminUsersPage').then((m) => ({ default: m.SuperAdminUsersPage })));
const SuperAdminAnalyticsPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminSettingsAndAuditPages').then((m) => ({ default: m.SuperAdminAnalyticsPage })));
const SuperAdminAuditPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminSettingsAndAuditPages').then((m) => ({ default: m.SuperAdminAuditPage })));
const SuperAdminSettingsPage = lazyWithRetry(() => import('@/features/super-admin/SuperAdminSettingsAndAuditPages').then((m) => ({ default: m.SuperAdminSettingsPage })));

const InstitutionDashboardPage = lazyWithRetry(() => import('@/features/institution/InstitutionDashboardPage').then((m) => ({ default: m.InstitutionDashboardPage })));
const InstitutionProfilePage = lazyWithRetry(() => import('@/features/institution/InstitutionProfilePage').then((m) => ({ default: m.InstitutionProfilePage })));
const InstitutionSettingsPage = lazyWithRetry(() => import('@/features/institution/InstitutionSettingsPage').then((m) => ({ default: m.InstitutionSettingsPage })));
const InstitutionUsersPage = lazyWithRetry(() => import('@/features/institution/InstitutionUsersPage').then((m) => ({ default: m.InstitutionUsersPage })));
const InstitutionVotersPage = lazyWithRetry(() => import('@/features/institution/InstitutionVotersPage').then((m) => ({ default: m.InstitutionVotersPage })));
const InstitutionReportsPage = lazyWithRetry(() => import('@/features/institution/InstitutionOpsPages').then((m) => ({ default: m.InstitutionReportsPage })));
const InstitutionAuditPage = lazyWithRetry(() => import('@/features/institution/InstitutionOpsPages').then((m) => ({ default: m.InstitutionAuditPage })));
const InstitutionNotificationsPage = lazyWithRetry(() => import('@/features/institution/InstitutionOpsPages').then((m) => ({ default: m.InstitutionNotificationsPage })));

const ElectionsListPage = lazyWithRetry(() => import('@/features/elections/ElectionsListPage').then((m) => ({ default: m.ElectionsListPage })));
const CreateElectionWizardPage = lazyWithRetry(() => import('@/features/elections/CreateElectionWizardPage').then((m) => ({ default: m.CreateElectionWizardPage })));
const ElectionWorkspacePage = lazyWithRetry(() => import('@/features/elections/ElectionWorkspacePage').then((m) => ({ default: m.ElectionWorkspacePage })));
const PositionsPage = lazyWithRetry(() => import('@/features/elections/PositionsPage').then((m) => ({ default: m.PositionsPage })));
const CandidatesPage = lazyWithRetry(() => import('@/features/elections/CandidatesPage').then((m) => ({ default: m.CandidatesPage })));

function Lazy({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl space-y-4 p-8">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-40 w-full" />
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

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
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/about', element: <Lazy><AboutPage /></Lazy> },
      { path: '/features', element: <Lazy><FeaturesPage /></Lazy> },
      { path: '/how-it-works', element: <Lazy><HowItWorksPage /></Lazy> },
      { path: '/security', element: <Lazy><SecurityPage /></Lazy> },
      { path: '/pricing', element: <Lazy><PricingPage /></Lazy> },
      { path: '/contact', element: <Lazy><ContactPage /></Lazy> },
      { path: '/terms', element: <Lazy><TermsPage /></Lazy> },
    ],
  },
  { path: '/login', element: <Lazy><LoginPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/register', element: <Lazy><RegisterPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/forgot-password', element: <Lazy><ForgotPasswordPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/verify-email', element: <Lazy><VerifyEmailPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/vote/:electionRef', element: <Lazy><PublicVotingPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/results/:electionRef', element: <Lazy><PublicVotingPage /></Lazy>, errorElement: <RouteErrorBoundary /> },
  { path: '/verify-receipt', element: <Lazy><VerifyReceiptPage /></Lazy>, errorElement: <RouteErrorBoundary /> },

  // Super Admin Portal
  {
    path: '/super-admin',
    errorElement: <RouteErrorBoundary />,
    element: (
      <ProtectedRoute allowedRoles={['super_admin']}>
        <DashboardLayout portalLabel="Super Admin" navItems={superAdminNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/super-admin/dashboard" replace /> },
      { path: 'dashboard', element: <Lazy><SuperAdminDashboardPage /></Lazy> },
      { path: 'institutions', element: <Lazy><SuperAdminInstitutionsPage /></Lazy> },
      { path: 'subscriptions', element: <Lazy><SuperAdminSubscriptionsPage /></Lazy> },
      { path: 'users', element: <Lazy><SuperAdminUsersPage /></Lazy> },
      { path: 'analytics', element: <Lazy><SuperAdminAnalyticsPage /></Lazy> },
      { path: 'audit', element: <Lazy><SuperAdminAuditPage /></Lazy> },
      { path: 'settings', element: <Lazy><SuperAdminSettingsPage /></Lazy> },
    ],
  },

  // Institution Portal
  {
    path: '/institution',
    errorElement: <RouteErrorBoundary />,
    element: (
      <ProtectedRoute
        allowedRoles={['super_admin', 'institution_admin', 'election_manager', 'election_officer']}
      >
        <DashboardLayout portalLabel="Institution Console" navItems={institutionNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/institution/dashboard" replace /> },
      { path: 'dashboard', element: <Lazy><InstitutionDashboardPage /></Lazy> },
      { path: 'profile', element: <Lazy><InstitutionProfilePage /></Lazy> },
      { path: 'elections', element: <Lazy><ElectionsListPage /></Lazy> },
      { path: 'elections/create', element: <Lazy><CreateElectionWizardPage /></Lazy> },
      { path: 'elections/:id', element: <Lazy><ElectionWorkspacePage /></Lazy> },
      { path: 'positions', element: <Lazy><PositionsPage /></Lazy> },
      { path: 'candidates', element: <Lazy><CandidatesPage /></Lazy> },
      { path: 'voters', element: <Lazy><InstitutionVotersPage /></Lazy> },
      { path: 'users', element: <Lazy><InstitutionUsersPage /></Lazy> },
      { path: 'reports', element: <Lazy><InstitutionReportsPage /></Lazy> },
      { path: 'audit', element: <Lazy><InstitutionAuditPage /></Lazy> },
      { path: 'notifications', element: <Lazy><InstitutionNotificationsPage /></Lazy> },
      { path: 'settings', element: <Lazy><InstitutionSettingsPage /></Lazy> },
    ],
  },

  // Voter Portal
  {
    path: '/voter',
    errorElement: <RouteErrorBoundary />,
    element: (
      <ProtectedRoute allowedRoles={['voter', 'institution_admin', 'super_admin']}>
        <DashboardLayout portalLabel="Voter Portal" navItems={voterNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/voter/dashboard" replace /> },
      { path: 'dashboard', element: <Lazy><VoterPortalElectionsPage /></Lazy> },
      { path: 'elections', element: <Lazy><VoterPortalElectionsPage /></Lazy> },
      { path: 'elections/:electionRef', element: <Lazy><PublicVotingPage /></Lazy> },
      { path: 'elections/:electionRef/verify', element: <Lazy><PublicVotingPage /></Lazy> },
      { path: 'elections/:electionRef/ballot', element: <Lazy><PublicVotingPage /></Lazy> },
      { path: 'elections/:electionRef/confirmation', element: <Lazy><PublicVotingPage /></Lazy> },
      {
        path: 'profile',
        element: (
          <PortalModuleShell
            title="Voter Profile"
            description="View your institutional registration details."
            phaseLabel="Active"
          />
        ),
      },
      { path: 'notifications', element: <Lazy><InstitutionNotificationsPage /></Lazy> },
    ],
  },

  // Auditor Portal (Strictly Read-Only)
  {
    path: '/auditor',
    errorElement: <RouteErrorBoundary />,
    element: (
      <ProtectedRoute allowedRoles={['auditor', 'institution_admin', 'super_admin']}>
        <DashboardLayout portalLabel="Auditor (Read-Only)" navItems={auditorNav} />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/auditor/dashboard" replace /> },
      { path: 'dashboard', element: <Lazy><AuditorOverviewPage /></Lazy> },
      { path: 'elections', element: <Lazy><AuditorOverviewPage /></Lazy> },
      { path: 'audit', element: <Lazy><InstitutionAuditPage /></Lazy> },
      { path: 'reports', element: <Lazy><InstitutionReportsPage /></Lazy> },
    ],
  },

  { path: '*', element: <Navigate to="/" replace /> },
]);
