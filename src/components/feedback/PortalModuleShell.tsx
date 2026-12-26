import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/hooks/useAuth';

export function PortalModuleShell({
  title,
  description,
  phaseLabel,
}: {
  title: string;
  description: string;
  phaseLabel: string;
}) {
  const { profile, activeMembership } = useAuth();

  return (
    <div>
      <PageHeader
        title={title}
        description={description}
        actions={<Badge variant="primary">{phaseLabel}</Badge>}
      />
      <Card>
        <CardHeader>
          <CardTitle>Active Workspace Session</CardTitle>
          <CardDescription>
            Your institutional workspace session is active and protected by role-based access control.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 text-sm sm:grid-cols-3">
          <div className="rounded-md border border-border-subtle bg-surface-page p-4">
            <p className="text-xs font-medium text-ink-secondary">Signed-In Account</p>
            <p className="mt-1 font-semibold text-ink-primary">{profile?.email ?? '—'}</p>
          </div>
          <div className="rounded-md border border-border-subtle bg-surface-page p-4">
            <p className="text-xs font-medium text-ink-secondary">Active Institution</p>
            <p className="mt-1 font-semibold text-ink-primary">
              {activeMembership?.institution.name ?? (profile?.is_super_admin ? 'Platform-Wide' : 'Unassigned')}
            </p>
          </div>
          <div className="rounded-md border border-border-subtle bg-surface-page p-4">
            <p className="text-xs font-medium text-ink-secondary">Role &amp; Permissions</p>
            <p className="mt-1 font-semibold text-ink-primary">
              {profile?.is_super_admin
                ? 'Super Administrator'
                : activeMembership
                  ? `${activeMembership.role_name} (${activeMembership.permissions.length} perms)`
                  : 'No active role'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
