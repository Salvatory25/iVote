import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Shield, UserX, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPlatformUsers, updatePlatformUser } from './api';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime } from '@/lib/utils';

export function SuperAdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const usersQuery = useQuery({
    queryKey: ['super-admin', 'users'],
    queryFn: fetchPlatformUsers,
  });

  const updateMutation = useMutation({
    mutationFn: ({ userId, updates }: { userId: string; updates: { is_super_admin?: boolean; is_active?: boolean } }) =>
      updatePlatformUser(userId, updates),
    onSuccess: () => {
      toast.success('User account updated');
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'users'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (usersQuery.data ?? []).filter(
      (u) =>
        !q ||
        u.email.toLowerCase().includes(q) ||
        u.full_name.toLowerCase().includes(q)
    );
  }, [usersQuery.data, search]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Users & Super Administrators"
        description="Manage registered user accounts, promote or revoke Super Administrator privileges, and control account status."
      />

      {usersQuery.isError ? (
        <Alert variant="error">{(usersQuery.error as Error).message}</Alert>
      ) : null}

      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search users by name or email..."
          className="pl-9"
        />
      </div>

      {usersQuery.isLoading ? (
        <Skeleton className="h-48 w-full" />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Platform Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filtered.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-ink-primary">
                          {u.full_name || 'Unnamed User'} {isSelf ? <Badge variant="primary">You</Badge> : null}
                        </p>
                        <p className="text-xs text-ink-secondary">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        {u.is_super_admin ? (
                          <Badge variant="primary">Super Admin</Badge>
                        ) : (
                          <Badge variant="neutral">Standard User</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge variant={u.is_active ? 'success' : 'error'}>
                          {u.is_active ? 'Active' : 'Suspended'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-ink-secondary">
                        {formatDateTime(u.created_at)}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={isSelf || updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                userId: u.id,
                                updates: { is_super_admin: !u.is_super_admin },
                              })
                            }
                          >
                            <Shield className="h-3.5 w-3.5" />
                            {u.is_super_admin ? 'Revoke Super Admin' : 'Make Super Admin'}
                          </Button>
                          <Button
                            size="sm"
                            variant={u.is_active ? 'danger' : 'secondary'}
                            disabled={isSelf || updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                userId: u.id,
                                updates: { is_active: !u.is_active },
                              })
                            }
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="h-3.5 w-3.5" /> Suspend
                              </>
                            ) : (
                              <>
                                <UserCheck className="h-3.5 w-3.5" /> Activate
                              </>
                            )}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
