import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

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
      setServerError(
        'Supabase environment variables (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY) are not configured yet.'
      );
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 py-12">
      <Link to="/" className="mb-6">
        <BrandLogo />
      </Link>

      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{t('auth.signInTitle')}</CardTitle>
          <CardDescription>{t('auth.signInSubtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!isSupabaseConfigured ? (
            <Alert variant="warning" title="Backend Not Configured">
              Configure <code>.env.local</code> with your Supabase project URL and publishable key
              to enable live authentication.
            </Alert>
          ) : null}

          {serverError ? <Alert variant="error">{serverError}</Alert> : null}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email Address</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="admin@institution.org"
                {...register('email')}
              />
              {errors.email ? (
                <p className="text-xs text-status-error">{errors.email.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <Link
                  to="/forgot-password"
                  className="text-xs font-medium text-brand-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register('password')}
              />
              {errors.password ? (
                <p className="text-xs text-status-error">{errors.password.message}</p>
              ) : null}
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <p className="pt-2 text-center text-xs text-ink-secondary">
            New institution?{' '}
            <Link to="/register" className="font-medium text-brand-primary hover:underline">
              Register your institution
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
