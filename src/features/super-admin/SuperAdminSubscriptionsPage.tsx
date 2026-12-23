import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/feedback/EmptyState';
import {
  assignInstitutionPlan,
  fetchInstitutionSubscriptions,
  fetchSubscriptionPlans,
  updateSubscriptionPlan,
} from './api';
import { formatDateTime } from '@/lib/utils';

export function SuperAdminSubscriptionsPage() {
  const queryClient = useQueryClient();

  const plansQuery = useQuery({
    queryKey: ['super-admin', 'plans'],
    queryFn: fetchSubscriptionPlans,
  });

  const subsQuery = useQuery({
    queryKey: ['super-admin', 'subscriptions'],
    queryFn: fetchInstitutionSubscriptions,
  });

  const togglePlanMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      updateSubscriptionPlan(id, { is_active }),
    onSuccess: () => {
      toast.success('Subscription plan updated');
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'plans'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const assignMutation = useMutation({
    mutationFn: assignInstitutionPlan,
    onSuccess: () => {
      toast.success('Institutional subscription updated');
      void queryClient.invalidateQueries({ queryKey: ['super-admin', 'subscriptions'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        title="Subscriptions & Plans"
        description="Configure SaaS subscription tiers, entitlement limits, and institutional plan assignments."
      />

      {plansQuery.isError ? (
        <Alert variant="error">{(plansQuery.error as Error).message}</Alert>
      ) : null}

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-secondary">
          Configured Plans
        </h2>
        {plansQuery.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {(plansQuery.data ?? []).map((plan) => (
              <Card key={plan.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>{plan.name}</CardTitle>
                    <Badge variant={plan.is_active ? 'success' : 'neutral'}>
                      {plan.is_active ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <CardDescription className="capitalize">
                    {plan.billing_interval} • ${(plan.price_cents / 100).toFixed(0)} {plan.currency}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs text-ink-secondary">
                  <div className="space-y-1">
                    <p>Max Elections: <strong className="text-ink-primary">{plan.max_elections}</strong></p>
                    <p>Max Voters: <strong className="text-ink-primary">{plan.max_voters.toLocaleString()}</strong></p>
                    <p>Max Admins: <strong className="text-ink-primary">{plan.max_admins}</strong></p>
                    <p>Storage: <strong className="text-ink-primary">{plan.storage_mb} MB</strong></p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    disabled={togglePlanMutation.isPending}
                    onClick={() =>
                      togglePlanMutation.mutate({ id: plan.id, is_active: !plan.is_active })
                    }
                  >
                    {plan.is_active ? 'Disable Plan' : 'Enable Plan'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-ink-secondary">
          Institutional Subscriptions
        </h2>
        {subsQuery.isLoading ? (
          <Skeleton className="h-40 w-full" />
        ) : (subsQuery.data?.length ?? 0) === 0 ? (
          <EmptyState
            icon={CreditCard}
            title="No institutional subscriptions yet"
            description="Subscriptions appear automatically when institutions register or are provisioned."
          />
        ) : (
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border-subtle bg-surface-page text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                  <tr>
                    <th className="px-4 py-3">Institution</th>
                    <th className="px-4 py-3">Current Plan</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Period Ends</th>
                    <th className="px-4 py-3 text-right">Change Plan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {(subsQuery.data ?? []).map((sub) => (
                    <tr key={sub.id}>
                      <td className="px-4 py-3 font-medium text-ink-primary">
                        {sub.institutions?.name ?? sub.institution_id}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {sub.subscription_plans?.name ?? sub.plan_id}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={sub.status === 'active' || sub.status === 'trialing' ? 'success' : 'warning'}>
                          {sub.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-secondary">
                        {formatDateTime(sub.current_period_end)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          aria-label={`Select plan for ${sub.institutions?.name ?? 'institution'}`}
                          value={sub.plan_id}
                          onChange={(e) =>
                            assignMutation.mutate({
                              subscriptionId: sub.id,
                              planId: e.target.value,
                              status: 'active',
                            })
                          }
                          className="rounded border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs"
                        >
                          {(plansQuery.data ?? []).map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}
