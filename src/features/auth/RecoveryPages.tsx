import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BrandLogo } from '@/components/navigation/BrandLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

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
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 py-12">
      <Link to="/" className="mb-6">
        <BrandLogo />
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Reset Password</CardTitle>
          <CardDescription>
            Enter your account email and we will send password recovery instructions.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
                <Input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@institution.org"
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </form>
          )}
          <p className="text-center text-xs text-ink-secondary">
            <Link to="/login" className="font-medium text-brand-primary hover:underline">
              Return to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export function VerifyEmailPage() {
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-page px-4 py-12">
      <Link to="/" className="mb-6">
        <BrandLogo />
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Verify Your Email Address</CardTitle>
          <CardDescription>
            Institutional accounts require verified administrator email ownership before activation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Alert variant="info" title="Confirmation Link Sent">
            {email
              ? `We sent a verification link to ${email}. Open the link to confirm your email and finalize institutional registration.`
              : 'Open the confirmation link sent to your email address to activate your account.'}
          </Alert>
          <Button variant="outline" className="w-full" asChild>
            <Link to="/login">Proceed to Sign In</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
