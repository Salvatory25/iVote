import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Mail, MailCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { AuthShell } from './AuthShell';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!isSupabaseConfigured) {
      setError('Password recovery service is temporarily unavailable. Please try again shortly.');
      return;
    }
    setSubmitting(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    });
    setSubmitting(false);
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell
      badge="Account Recovery"
      headline="Recover Your Institutional Access Safely."
      subtext="Enter your registered account email to receive a secure password reset link."
      maxWidth="md"
    >
      <div className="rounded-2xl border border-border-subtle bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h2 className="text-2xl font-bold tracking-tight text-ink-primary">Reset Password</h2>
          <p className="mt-1.5 text-sm text-ink-secondary">
            Enter your account email and we will send password recovery instructions.
          </p>
        </div>

        <div className="space-y-4">
          {sent ? (
            <Alert variant="success" title="Check Your Inbox">
              If an account exists for <strong>{email}</strong>, a password reset link has been
              sent.
            </Alert>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              {error ? <Alert variant="error">{error}</Alert> : null}
              <div className="space-y-1.5">
                <Label htmlFor="reset-email">Email Address</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-ink-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@institution.org"
                    className="h-11 rounded-xl pl-10"
                  />
                </div>
              </div>
              <Button
                type="submit"
                size="lg"
                className="h-11 w-full rounded-xl font-semibold"
                disabled={submitting}
              >
                <span>{submitting ? 'Sending...' : 'Send Reset Link'}</span>
                {!submitting ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
              </Button>
            </form>
          )}
          <div className="border-t border-border-subtle pt-4 text-center text-xs text-ink-secondary">
            <Link to="/login" className="font-semibold text-brand-primary hover:underline">
              Return to Sign In
            </Link>
          </div>
        </div>
      </div>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <AuthShell
      badge="Email Verification"
      headline="Confirm Your Institutional Email."
      subtext="For election security, every institutional administrator must verify their email ownership before accessing the console."
      maxWidth="md"
    >
      <div className="rounded-2xl border border-border-subtle bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-brand-primary">
          <MailCheck className="h-7 w-7" aria-hidden="true" />
        </div>
        <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
          Verify Your Email Address
        </h2>
        <p className="mt-2 text-sm text-ink-secondary">
          {email
            ? `We sent a confirmation link to ${email}. Open your inbox and click the link to activate your account.`
            : 'Open the confirmation link sent to your email address to activate your institutional account.'}
        </p>

        <div className="mt-6">
          <Button size="lg" className="h-11 w-full rounded-xl font-semibold" asChild>
            <Link to="/login">
              Proceed to Sign In
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </AuthShell>
  );
}
