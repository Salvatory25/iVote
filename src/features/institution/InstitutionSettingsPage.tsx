import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PageHeader } from '@/components/navigation/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import {
  fetchInstitutionSettings,
  saveInstitutionSettings,
  type InstitutionSettingsRow,
} from './api';

export function InstitutionSettingsPage() {
  const { activeMembership } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const settingsQuery = useQuery({
    queryKey: ['institution', institutionId, 'settings'],
    queryFn: () => fetchInstitutionSettings(institutionId!),
    enabled: Boolean(institutionId),
  });

  const [smsProvider, setSmsProvider] =
    useState<NonNullable<InstitutionSettingsRow['sms_provider']>>('none');
  const [smsSenderId, setSmsSenderId] = useState('');
  const [emailFromName, setEmailFromName] = useState('');
  const [emailReplyTo, setEmailReplyTo] = useState('');
  const [channels, setChannels] = useState<('email' | 'sms' | 'institutional_sso')[]>(['email']);
  const [require2fa, setRequire2fa] = useState(true);
  const [defaultAbstention, setDefaultAbstention] = useState(true);
  const [defaultSkip, setDefaultSkip] = useState(true);
  const [defaultInterim, setDefaultInterim] = useState(false);
  const [retentionDays, setRetentionDays] = useState(2555);

  useEffect(() => {
    if (!settingsQuery.data) return;
    const s = settingsQuery.data;
    setSmsProvider(s.sms_provider ?? 'none');
    setSmsSenderId(s.sms_sender_id ?? '');
    setEmailFromName(s.email_from_name ?? '');
    setEmailReplyTo(s.email_reply_to ?? '');
    setChannels(s.allowed_verification_channels ?? ['email']);
    setRequire2fa(s.require_2fa_for_admins);
    setDefaultAbstention(s.default_allow_abstention);
    setDefaultSkip(s.default_allow_skip_position);
    setDefaultInterim(s.default_show_interim_results);
    setRetentionDays(s.data_retention_days ?? 2555);
  }, [settingsQuery.data]);

  const toggleChannel = (channel: 'email' | 'sms' | 'institutional_sso') => {
    setChannels((prev) =>
      prev.includes(channel)
        ? prev.length > 1
          ? prev.filter((c) => c !== channel)
          : prev
        : [...prev, channel]
    );
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      saveInstitutionSettings(institutionId!, {
        sms_provider: smsProvider,
        sms_sender_id: smsSenderId.trim() || null,
        email_from_name: emailFromName.trim() || null,
        email_reply_to: emailReplyTo.trim().toLowerCase() || null,
        allowed_verification_channels: channels,
        require_2fa_for_admins: require2fa,
        default_allow_abstention: defaultAbstention,
        default_allow_skip_position: defaultSkip,
        default_show_interim_results: defaultInterim,
        data_retention_days: Math.max(365, retentionDays),
      }),
    onSuccess: () => {
      toast.success('Institution settings saved');
      void queryClient.invalidateQueries({ queryKey: ['institution', institutionId, 'settings'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage settings.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institution Settings"
        description="Configure voter OTP channels, approved SMS provider & Sender ID, email sender, election defaults, and archival retention."
      />

      {settingsQuery.isError ? (
        <Alert variant="error">{(settingsQuery.error as Error).message}</Alert>
      ) : null}

      {settingsQuery.isLoading ? (
        <Skeleton className="h-80 w-full" />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-6"
        >
          <Card>
            <CardHeader>
              <CardTitle>Voter Verification &amp; Messaging Providers</CardTitle>
              <CardDescription>
                SMS providers are never hardcoded — configure your institution&apos;s approved SMS
                gateway and registered Sender ID.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div>
                <Label>Enabled Voter Verification Channels</Label>
                <div className="mt-2 flex flex-wrap gap-3">
                  {(
                    [
                      ['email', 'Email OTP'],
                      ['sms', 'SMS OTP'],
                      ['institutional_sso', 'Institutional SSO'],
                    ] as const
                  ).map(([val, label]) => (
                    <label
                      key={val}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-subtle bg-surface-page px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={channels.includes(val)}
                        onChange={() => toggleChannel(val)}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="set-sms-provider">Approved SMS Provider</Label>
                  <select
                    id="set-sms-provider"
                    value={smsProvider}
                    onChange={(e) =>
                      setSmsProvider(e.target.value as NonNullable<InstitutionSettingsRow['sms_provider']>)
                    }
                    className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                  >
                    <option value="none">None (Email OTP Only)</option>
                    <option value="beem">Beem Africa (Tanzania)</option>
                    <option value="nextsms">NextSMS (Tanzania)</option>
                    <option value="africastalking">Africa&apos;s Talking</option>
                    <option value="twilio">Twilio</option>
                    <option value="custom_webhook">Custom Institution SMS Webhook</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-sender-id">Registered SMS Sender ID</Label>
                  <Input
                    id="set-sender-id"
                    maxLength={11}
                    value={smsSenderId}
                    onChange={(e) => setSmsSenderId(e.target.value)}
                    placeholder="e.g. IVOTE-TZ"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-email-from">Email Sender Display Name</Label>
                  <Input
                    id="set-email-from"
                    value={emailFromName}
                    onChange={(e) => setEmailFromName(e.target.value)}
                    placeholder="Electoral Commission"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="set-email-reply">Reply-To Email Address</Label>
                  <Input
                    id="set-email-reply"
                    type="email"
                    value={emailReplyTo}
                    onChange={(e) => setEmailReplyTo(e.target.value)}
                    placeholder="elections@institution.org"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Security, Election Defaults &amp; Data Retention</CardTitle>
              <CardDescription>
                Completed election records are preserved for at least 365 days regardless of
                subscription status.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-2.5 rounded-md border border-border-subtle p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={require2fa}
                    onChange={(e) => setRequire2fa(e.target.checked)}
                  />
                  <span>
                    <strong className="block">Require Admin 2FA Policy</strong>
                    <span className="text-xs text-ink-secondary">
                      Recommended for Institution Admins and Election Managers.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 rounded-md border border-border-subtle p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={defaultAbstention}
                    onChange={(e) => setDefaultAbstention(e.target.checked)}
                  />
                  <span>
                    <strong className="block">Allow Skipping Positions by Default</strong>
                    <span className="text-xs text-ink-secondary">
                      Lets voters choose to skip a position if they do not wish to vote for any candidate.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 rounded-md border border-border-subtle p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={defaultSkip}
                    onChange={(e) => setDefaultSkip(e.target.checked)}
                  />
                  <span>
                    <strong className="block">Allow Skipping Positions by Default</strong>
                    <span className="text-xs text-ink-secondary">
                      Voters may leave individual positions unselected.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 rounded-md border border-border-subtle p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={defaultInterim}
                    onChange={(e) => setDefaultInterim(e.target.checked)}
                  />
                  <span>
                    <strong className="block">Allow Interim Candidate Totals</strong>
                    <span className="text-xs text-ink-secondary">
                      Disabled by default to preserve ballot confidentiality during voting.
                    </span>
                  </span>
                </label>
              </div>

              <div className="max-w-xs space-y-1.5 pt-2">
                <Label htmlFor="set-retention">Election Record Retention (Days, min 365)</Label>
                <Input
                  id="set-retention"
                  type="number"
                  min={365}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
