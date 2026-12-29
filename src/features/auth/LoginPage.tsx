import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';
import { AuthShell } from './AuthShell';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    if (!isSupabaseConfigured) {
      setServerError('Authentication service is temporarily unavailable. Please try again shortly.');
      return;
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });

    if (error) {
      setServerError(error.message);
      return;
    }

    toast.success('Signed in successfully');
    const redirectTo = (location.state as { from?: string } | null)?.from;
    if (redirectTo) {
      navigate(redirectTo, { replace: true });
      return;
    }

    // Route user based on profile/membership role
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('is_super_admin')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profile?.is_super_admin) {
      navigate('/super-admin/dashboard', { replace: true });
      return;
    }

    const { data: memberships } = await supabase
      .from('institution_memberships')
      .select('roles(code)')
      .eq('user_id', data.user.id)
      .eq('status', 'active')
      .limit(1);

    const roleCode = (memberships?.[0] as unknown as { roles?: { code?: string } } | undefined)
      ?.roles?.code;

    if (roleCode === 'voter') {
      navigate('/voter/dashboard', { replace: true });
    } else if (roleCode === 'auditor') {
      navigate('/auditor/dashboard', { replace: true });
    } else {
      navigate('/institution/dashboard', { replace: true });
    }
  };

  return (
    <AuthShell
      badge="Secure Console Access"
      headline="Every Vote Matters. Every Voice Counts."
      subtext="Sign in to manage institutional elections, monitor live voter turnout, tally verified results, or access your portal."
      maxWidth="md"
      leftLogoMode="none"
    >
      <div className="mb-6 flex justify-center">
        <Link to="/" aria-label="iVote Home">
          <BrandLogo size="lg" />
        </Link>
      </div>

      <div className="rounded-2xl border border-border-subtle bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
            {t('auth.signInTitle')}
          </h2>
          <p className="mt-1.5 text-sm text-ink-secondary">{t('auth.signInSubtitle')}</p>
        </div>

        <div className="space-y-4">
          {!isSupabaseConfigured ? (
            <Alert variant="warning" title="Service Temporarily Unavailable">
              Authentication service is currently offline. Please contact your platform administrator.
            </Alert>
          ) : null}

          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">{t('auth.email')}</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="admin@institution.org"
                  className="h-11 rounded-xl pl-10"
                  {...register('email')}
                />
              </div>
              {errors.email ? (
                <p className="text-xs text-status-error">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t('auth.password')}</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-brand-primary hover:underline"
                >
                  {t('auth.forgotPassword')}
                </Link>
              </div>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                  aria-hidden="true"
                />
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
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

            <Button
              type="submit"
              size="lg"
              className="mt-2 h-11 w-full rounded-xl font-semibold"
              disabled={isSubmitting}
            >
              <span>{isSubmitting ? t('auth.signingIn') : t('nav.signIn')}</span>
              {!isSubmitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </Button>
          </form>

          <div className="border-t border-border-subtle pt-5 text-center text-xs text-ink-secondary">
            {t('auth.newInstitution')}{' '}
            <Link to="/register" className="font-semibold text-brand-primary hover:underline">
              {t('auth.registerLink')}
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}
