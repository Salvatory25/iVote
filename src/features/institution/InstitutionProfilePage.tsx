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
import { InstitutionLogoUploader } from '@/components/institution/InstitutionLogoUploader';
import { useAuth } from '@/hooks/useAuth';
import { fetchInstitutionProfile, saveInstitutionProfile } from './api';
import { INSTITUTION_CATEGORIES, type InstitutionCategory } from '@/types/domain';

export function InstitutionProfilePage() {
  const { activeMembership, refreshAuthContext } = useAuth();
  const institutionId = activeMembership?.institution_id;
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ['institution', institutionId, 'profile'],
    queryFn: () => fetchInstitutionProfile(institutionId!),
    enabled: Boolean(institutionId),
  });

  const [name, setName] = useState('');
  const [category, setCategory] = useState<InstitutionCategory>('university');
  const [officialEmail, setOfficialEmail] = useState('');
  const [officialPhone, setOfficialPhone] = useState('');
  const [countryCode, setCountryCode] = useState('TZ');
  const [logoUrl, setLogoUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#1D4ED8');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [physicalAddress, setPhysicalAddress] = useState('');
  const [regAuthorityId, setRegAuthorityId] = useState('');
  const [description, setDescription] = useState('');
  const [timezone, setTimezone] = useState('Africa/Dar_es_Salaam');
  const [defaultLanguage, setDefaultLanguage] = useState<'en' | 'sw'>('en');

  useEffect(() => {
    if (!profileQuery.data) return;
    const { institution, profile } = profileQuery.data;
    setName(institution.name);
    setCategory(institution.category);
    setOfficialEmail(institution.official_email);
    setOfficialPhone(institution.official_phone ?? '');
    setCountryCode(institution.country_code);
    setLogoUrl(profile?.logo_url ?? '');
    setPrimaryColor(profile?.primary_color ?? '#1D4ED8');
    setWebsiteUrl(profile?.website_url ?? '');
    setPhysicalAddress(profile?.physical_address ?? '');
    setRegAuthorityId(profile?.registration_authority_id ?? '');
    setDescription(profile?.description ?? '');
    setTimezone(profile?.timezone ?? 'Africa/Dar_es_Salaam');
    setDefaultLanguage(profile?.default_language ?? 'en');
  }, [profileQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      saveInstitutionProfile(institutionId!, {
        name: name.trim(),
        category,
        official_email: officialEmail.trim().toLowerCase(),
        official_phone: officialPhone.trim() || null,
        country_code: countryCode.trim().toUpperCase() || 'TZ',
        logo_url: logoUrl.trim() || null,
        primary_color: primaryColor,
        website_url: websiteUrl.trim() || null,
        physical_address: physicalAddress.trim() || null,
        registration_authority_id: regAuthorityId.trim() || null,
        description: description.trim() || null,
        timezone,
        default_language: defaultLanguage,
      }),
    onSuccess: async () => {
      toast.success('Institution profile saved');
      await queryClient.invalidateQueries({ queryKey: ['institution', institutionId] });
      await refreshAuthContext();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!institutionId) {
    return <Alert variant="info">Select an active institution to manage its profile.</Alert>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institution Profile"
        description="Official institutional identity, contact details, branding, timezone, and default language."
      />

      {profileQuery.isError ? (
        <Alert variant="error">{(profileQuery.error as Error).message}</Alert>
      ) : null}

      {profileQuery.isLoading ? (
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
              <CardTitle>Institutional Identity</CardTitle>
              <CardDescription>Displayed on ballots, voter portals, and official PDF/Excel reports.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prof-name">Official Institution Name</Label>
                <Input id="prof-name" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-cat">Category</Label>
                <select
                  id="prof-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as InstitutionCategory)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  {INSTITUTION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-reg-id">Official Registration / Charter Number</Label>
                <Input
                  id="prof-reg-id"
                  value={regAuthorityId}
                  onChange={(e) => setRegAuthorityId(e.target.value)}
                  placeholder="Optional legal registration reference"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-email">Official Email</Label>
                <Input
                  id="prof-email"
                  type="email"
                  required
                  value={officialEmail}
                  onChange={(e) => setOfficialEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-phone">Official Phone</Label>
                <Input
                  id="prof-phone"
                  value={officialPhone}
                  onChange={(e) => setOfficialPhone(e.target.value)}
                  placeholder="+255 7XX XXX XXX"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-website">Website URL</Label>
                <Input
                  id="prof-website"
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                  placeholder="https://institution.org"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-country">Country Code</Label>
                <Input
                  id="prof-country"
                  maxLength={3}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prof-address">Physical Address</Label>
                <Input
                  id="prof-address"
                  value={physicalAddress}
                  onChange={(e) => setPhysicalAddress(e.target.value)}
                  placeholder="Street, City, Country"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prof-desc">Description</Label>
                <textarea
                  id="prof-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Branding &amp; Regional Defaults</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <InstitutionLogoUploader
                institutionId={institutionId}
                institutionName={name || activeMembership?.institution.name}
                onLogoChange={(url) => setLogoUrl(url ?? '')}
              />

              <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prof-logo">Institution Logo URL (auto-filled on upload)</Label>
                <Input
                  id="prof-logo"
                  type="url"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-color">Brand Accent Color</Label>
                <div className="flex items-center gap-2">
                  <input
                    id="prof-color"
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-12 cursor-pointer rounded border border-border-subtle"
                  />
                  <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-tz">Time Zone</Label>
                <select
                  id="prof-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  <option value="Africa/Dar_es_Salaam">Africa/Dar_es_Salaam (EAT, UTC+3)</option>
                  <option value="Africa/Nairobi">Africa/Nairobi (EAT, UTC+3)</option>
                  <option value="Africa/Kampala">Africa/Kampala (EAT, UTC+3)</option>
                  <option value="Africa/Kigali">Africa/Kigali (CAT, UTC+2)</option>
                  <option value="Africa/Johannesburg">Africa/Johannesburg (SAST, UTC+2)</option>
                  <option value="UTC">UTC</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prof-lang">Default Election Language</Label>
                <select
                  id="prof-lang"
                  value={defaultLanguage}
                  onChange={(e) => setDefaultLanguage(e.target.value as 'en' | 'sw')}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm"
                >
                  <option value="en">English (en)</option>
                  <option value="sw">Kiswahili (sw)</option>
                </select>
              </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'Saving...' : 'Save Institution Profile'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
