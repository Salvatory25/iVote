import * as React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { PermissionCode, SystemRoleCode } from '@/types/domain';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: SystemRoleCode[];
  requiredPermission?: PermissionCode;
}

export function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
}: ProtectedRouteProps) {
  const { user, loading, hasRole, hasPermission, signOut } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  const roleOk = !allowedRoles || hasRole(allowedRoles);
  const permOk = !requiredPermission || hasPermission(requiredPermission);

  if (!roleOk || !permOk) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface-page p-6">
        <div className="max-w-md rounded-lg border border-border-subtle bg-surface-card p-6 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-md bg-red-50 text-status-error">
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-lg font-semibold text-ink-primary">Access Restricted</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Your account does not hold the required institutional role or permission to view this
            section. All access decisions are enforced server-side.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Button variant="outline" onClick={() => window.history.back()}>
              Go Back
            </Button>
            <Button variant="secondary" onClick={() => void signOut()}>
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
