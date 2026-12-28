import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { INSTITUTION_CATEGORIES } from '@/types/domain';
import { useI18n } from '@/lib/i18n';

const registerSchema = z
  .object({
    institutionName: z.string().min(2, 'Institution name is required'),
    category: z.enum([
      'university',
      'college',
      'company',
      'ngo',
      'religious',
      'association',
      'cooperative',
      'sacco',
      'club',
      'other',
    ]),
    officialEmail: z.string().email('Enter an official institutional email'),
    officialPhone: z.string().min(7, 'Enter a valid official phone number'),
    adminFullName: z.string().min(2, 'Administrator full name is required'),
    adminEmail: z.string().email('Enter a valid administrator email'),
    password: z
      .string()
      .min(10, 'Password must be at least 10 characters')
      .regex(/[A-Z]/, 'Include at least one uppercase letter')
      .regex(/[0-9]/, 'Include at least one number'),
    confirmPassword: z.string(),
    acceptTerms: z.boolean().refine((v) => v === true, {
      message: 'You must accept the iVote Terms & Conditions to register',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      category: 'university',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setServerError(null);
    if (!isSupabaseConfigured) {
      setServerError('Registration service is temporarily unavailable. Please try again shortly.');
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: values.adminEmail,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/verify-email`,
        data: {
          full_name: values.adminFullName,
          phone: values.officialPhone,
          pending_institution_name: values.institutionName,
          pending_institution_category: values.category,
          pending_official_email: values.officialEmail,
        },
      },
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    // If session is already active (email confirmations disabled in local dev), invoke Edge Function immediately
    if (data.session) {
      const { error: fnError } = await supabase.functions.invoke('register-institution', {
        body: {
          institution_name: values.institutionName,
          category: values.category,
          official_email: values.officialEmail,
          official_phone: values.officialPhone,
          admin_full_name: values.adminFullName,
        },
      });
      if (fnError) {
        setServerError(fnError.message);
        return;
      }
      toast.success('Institution account created and submitted for verification.');
      navigate('/institution/dashboard', { replace: true });
      return;
    }

    toast.success('Verification email sent. Please verify your email address to continue.');
    navigate('/verify-email', { state: { email: values.adminEmail }, replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 py-12">
      <div className="mb-6 flex w-full max-w-xl items-center justify-between">
        <Link to="/">
          <BrandLogo />
        </Link>
        <LanguageSwitcher />
      </div>

      <Card className="w-full max-w-xl">
        <CardHeader>
          <CardTitle>{t('auth.registerTitle')}</CardTitle>
          <CardDescription>{t('auth.registerSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isSupabaseConfigured ? (
            <Alert variant="warning" title="Service Temporarily Unavailable">
              Institutional registration is currently offline. Please contact support.
            </Alert>
          ) : null}

          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="institutionName">Institution Name</Label>
                <Input
                  id="institutionName"
                  placeholder="e.g. Dar es Salaam Institute of Technology"
                  {...register('institutionName')}
                />
                {errors.institutionName ? (
                  <p className="text-xs text-status-error">{errors.institutionName.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="category">Institution Category</Label>
                <select
                  id="category"
                  {...register('category')}
                  className="flex h-10 w-full rounded-md border border-border-subtle bg-surface-card px-3 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none"
                >
                  {INSTITUTION_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="officialPhone">Official Contact Phone</Label>
                <Input
                  id="officialPhone"
                  type="tel"
                  placeholder="+255 7XX XXX XXX"
                  {...register('officialPhone')}
                />
                {errors.officialPhone ? (
                  <p className="text-xs text-status-error">{errors.officialPhone.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="officialEmail">Official Institution Email</Label>
                <Input
                  id="officialEmail"
                  type="email"
                  placeholder="elections@institution.org"
                  {...register('officialEmail')}
                />
                {errors.officialEmail ? (
                  <p className="text-xs text-status-error">{errors.officialEmail.message}</p>
                ) : null}
              </div>
            </div>

            <div className="border-t border-border-subtle pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-ink-secondary">
                Primary Administrator Account
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="adminFullName">Administrator Full Name</Label>
                  <Input id="adminFullName" placeholder="Full legal name" {...register('adminFullName')} />
                  {errors.adminFullName ? (
                    <p className="text-xs text-status-error">{errors.adminFullName.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="adminEmail">Administrator Email</Label>
                  <Input
                    id="adminEmail"
                    type="email"
                    placeholder="chairperson@institution.org"
                    {...register('adminEmail')}
                  />
                  {errors.adminEmail ? (
                    <p className="text-xs text-status-error">{errors.adminEmail.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <Input id="password" type="password" {...register('password')} />
                  {errors.password ? (
                    <p className="text-xs text-status-error">{errors.password.message}</p>
                  ) : null}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input id="confirmPassword" type="password" {...register('confirmPassword')} />
                  {errors.confirmPassword ? (
                    <p className="text-xs text-status-error">{errors.confirmPassword.message}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <label className="flex items-start gap-2.5 text-xs text-ink-secondary">
                <input type="checkbox" className="mt-0.5" {...register('acceptTerms')} />
                <span>
                  I confirm I am authorized to register this institution and agree to the{' '}
                  <Link to="/terms" target="_blank" className="font-semibold text-brand-primary underline">
                    iVote Terms &amp; Conditions
                  </Link>
                  .
                </span>
              </label>
              {errors.acceptTerms ? (
                <p className="text-xs text-status-error">{errors.acceptTerms.message}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Creating institutional account...' : 'Register Institution'}
            </Button>
          </form>

          <p className="pt-2 text-center text-xs text-ink-secondary">
            Already registered?{' '}
            <Link to="/login" className="font-medium text-brand-primary hover:underline">
              Sign in to your account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
