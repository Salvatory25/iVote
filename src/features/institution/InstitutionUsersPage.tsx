import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, UserPlus, UserX, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import { useAuth } from '@/hooks/useAuth';
import {
  addStaffMemberByEmail,
  fetchAvailableRoles,
  fetchInstitutionStaff,
  updateStaffMembership,
} from './api';
import { formatDateTime } from '@/lib/utils';

export function InstitutionUsersPage() {
  const { activeMembership, user } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState('');

  const staffQuery = useQuery({
    queryKey: ['institution', institutionId, 'staff'],
    queryFn: () => fetchInstitutionStaff(institutionId!),
    enabled: Boolean(institutionId),
  });

  const rolesQuery = useQuery({
    queryKey: ['institution', institutionId, 'roles'],
    queryFn: () => fetchAvailableRoles(institutionId!),
    enabled: Boolean(institutionId),
  });

  const addMutation = useMutation({
    mutationFn: () =>
      addStaffMemberByEmail({
        institutionId: institutionId!,
        email,
        roleId: roleId || (rolesQuery.data?.[0]?.id ?? ''),
        invitedBy: user?.id ?? null,
      }),
    onSuccess: () => {
      toast.success('Staff member assigned to institution');
      setEmail('');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'staff'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      membershipId,
      updates,
    }: {
      membershipId: string;
      updates: { role_id?: string; status?: 'active' | 'suspended' | 'revoked' };
    }) => updateStaffMembership(membershipId, updates),
    onSuccess: () => {
      toast.success('Staff permissions updated');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'staff'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage staff and roles.</Alert>;
  }

  const roles = rolesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff & Granular Role Management"
        description="Assign Institution Administrators, Election Managers, Election Officers, and read-only Auditors."
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-brand-primary" aria-hidden="true" />
            Assign Institutional Role
          </CardTitle>
          <CardDescription>
            Enter the email address of a registered iVote user to grant them an institutional role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!email.trim()) return;
              addMutation.mutate();
            }}
            className="grid gap-4 sm:grid-cols-3"
          >
            <div className="space-y-1.5">
              <Label htmlFor="staff-email">User Email</Label>
              <Input
                id="staff-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="officer@institution.org"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="staff-role">Role</Label>
              <select
                id="staff-role"
                value={roleId || roles[0]?.id || ''}
                onChange={(e) => setRoleId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <Button type="submit" className="w-full" disabled={addMutation.isPending}>
                {addMutation.isPending ? 'Assigning...' : 'Assign Role'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {staffQuery.isError ? (
        <Alert variant="error">{(staffQuery.error as Error).message}</Alert>
      ) : null}

      {staffQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (staffQuery.data?.length ?? 0) === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No institutional staff assigned yet"
          description="Assign an Institution Administrator, Election Manager, Election Officer, or Auditor above."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Assigned Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Added</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {(staffQuery.data ?? []).map((member) => (
                  <tr key={member.id}>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-ink-primary">
                        {member.user_profiles?.full_name || 'User'}
                      </p>
                      <p className="text-xs text-ink-secondary">{member.user_profiles?.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <select
                        aria-label={`Change role for ${member.user_profiles?.email ?? 'member'}`}
                        value={member.role_id}
                        onChange={(e) =>
                          updateMutation.mutate({
                            membershipId: member.id,
                            updates: { role_id: e.target.value },
                          })
                        }
                        className="rounded border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={member.status === 'active' ? 'success' : 'error'}>
                        {member.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-ink-secondary">
                      {formatDateTime(member.created_at)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant={member.status === 'active' ? 'danger' : 'outline'}
                        disabled={updateMutation.isPending}
                        onClick={() =>
                          updateMutation.mutate({
                            membershipId: member.id,
                            updates: {
                              status: member.status === 'active' ? 'suspended' : 'active',
                            },
                          })
                        }
                      >
                        {member.status === 'active' ? (
                          <>
                            <UserX className="h-3.5 w-3.5" /> Suspend
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5" /> Reactivate
                          </>
                        )}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
