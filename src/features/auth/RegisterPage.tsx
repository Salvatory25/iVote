import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Building2, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { INSTITUTION_CATEGORIES } from '@/types/domain';
import { useI18n } from '@/lib/i18n';
import { AuthShell } from './AuthShell';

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
  const [showPassword, setShowPassword] = useState(false);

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
    <AuthShell
      badge="Institution Onboarding"
      headline="Launch Trusted Digital Elections in Minutes."
      subtext="Create your dedicated institutional workspace for universities, colleges, SACCOs, associations, and corporate boards."
      maxWidth="xl"
      leftLogoMode="above-badge"
    >
      <div className="rounded-2xl border border-border-subtle bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {t('auth.registerTitle')}
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">{t('auth.registerSubtitle')}</p>
        </div>

        <div className="space-y-5">
          {!isSupabaseConfigured ? (
            <Alert variant="warning" title="Service Temporarily Unavailable">
              Institutional registration is currently offline. Please contact support.
            </Alert>
          ) : null}

          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
            {/* Section 1: Institution Details */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-brand-accent">
                  1
                </span>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Institution Information
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="institutionName">Official Institution Name</Label>
                  <div className="relative">
                    <Building2
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="institutionName"
                      placeholder="e.g. St. Augustine University of Tanzania"
                      className="h-11 rounded-xl pl-10"
                      {...register('institutionName')}
                    />
                  </div>
                  {errors.institutionName ? (
                    <p className="text-xs text-status-error">{errors.institutionName.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="category">Institution Category</Label>
                  <select
                    id="category"
                    {...register('category')}
                    className="flex h-11 w-full rounded-xl border border-border-subtle bg-surface-card px-3.5 py-2 text-sm text-ink-primary focus:border-brand-primary focus:outline-none"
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
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="officialPhone"
                      type="tel"
                      placeholder="+255 7XX XXX XXX"
                      className="h-11 rounded-xl pl-10"
                      {...register('officialPhone')}
                    />
                  </div>
                  {errors.officialPhone ? (
                    <p className="text-xs text-status-error">{errors.officialPhone.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="officialEmail">Official Institution Email</Label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="officialEmail"
                      type="email"
                      placeholder="elections@institution.org"
                      className="h-11 rounded-xl pl-10"
                      {...register('officialEmail')}
                    />
                  </div>
                  {errors.officialEmail ? (
                    <p className="text-xs text-status-error">{errors.officialEmail.message}</p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Section 2: Primary Administrator */}
            <div className="space-y-4 border-t border-border-subtle pt-5">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-primary text-xs font-bold text-brand-accent">
                  2
                </span>
                <p className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                  Primary Administrator Account
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="adminFullName">Administrator Full Name</Label>
                  <div className="relative">
                    <User
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="adminFullName"
                      placeholder="Full legal name"
                      className="h-11 rounded-xl pl-10"
                      {...register('adminFullName')}
                    />
                  </div>
                  {errors.adminFullName ? (
                    <p className="text-xs text-status-error">{errors.adminFullName.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="adminEmail">Administrator Login Email</Label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="adminEmail"
                      type="email"
                      placeholder="chairperson@institution.org"
                      className="h-11 rounded-xl pl-10"
                      {...register('adminEmail')}
                    />
                  </div>
                  {errors.adminEmail ? (
                    <p className="text-xs text-status-error">{errors.adminEmail.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">Password</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min. 10 chars, 1 uppercase, 1 number"
                      className="h-11 rounded-xl pl-10 pr-10"
                      {...register('password')}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-3 top-2.5 rounded-md p-1 text-ink-muted hover:text-ink-primary"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  {errors.password ? (
                    <p className="text-xs text-status-error">{errors.password.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <div className="relative">
                    <Lock
                      className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                      aria-hidden="true"
                    />
                    <Input
                      id="confirmPassword"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Re-enter password"
                      className="h-11 rounded-xl pl-10"
                      {...register('confirmPassword')}
                    />
                  </div>
                  {errors.confirmPassword ? (
                    <p className="text-xs text-status-error">{errors.confirmPassword.message}</p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border-subtle bg-surface-page p-3.5">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-ink-secondary">
                <input
                  type="checkbox"
                  className="mt-0.5 h-4 w-4 rounded border-border-strong accent-brand-primary"
                  {...register('acceptTerms')}
                />
                <span>
                  I confirm I am authorized to register this institution and agree to the{' '}
                  <Link to="/terms" target="_blank" className="font-semibold text-brand-primary underline">
                    iVote Terms &amp; Conditions
                  </Link>
                  .
                </span>
              </label>
              {errors.acceptTerms ? (
                <p className="mt-1.5 text-xs text-status-error">{errors.acceptTerms.message}</p>
              ) : null}
            </div>

            <Button
              type="submit"
              size="lg"
              className="h-11 w-full rounded-xl font-semibold"
              disabled={isSubmitting}
            >
              <span>{isSubmitting ? 'Creating institutional account...' : 'Register Institution'}</span>
              {!isSubmitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>
          </form>

          <div className="border-t border-border-subtle pt-5 text-center text-xs text-ink-secondary">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-primary hover:underline">
              Sign in to your account
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
