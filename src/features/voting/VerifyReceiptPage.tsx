import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, Search, ShieldCheck } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { supabase } from '@/lib/supabase';
import { extractEdgeFunctionError } from '@/lib/edgeErrors';
import { formatDateTime } from '@/lib/utils';

interface VerifiedReceiptResult {
  verified: boolean;
  receipt_code: string;
  submitted_at: string;
  integrity_digest_prefix: string;
  election_reference: string;
  election_title: string;
  election_status: string;
  institution_name: string;
}

export function VerifyReceiptPage() {
  const [searchParams] = useSearchParams();
  const initialCode = searchParams.get('code') ?? '';
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<VerifiedReceiptResult | null>(null);

  const runVerification = async (targetCode: string) => {
    const normalized = targetCode.trim().toUpperCase();
    if (!normalized) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('verify-receipt', {
        body: { receipt_code: normalized },
      });
      if (fnErr || data?.error) {
        setError(await extractEdgeFunctionError(fnErr, data, 'Receipt could not be verified.'));
        return;
      }
      setResult(data as VerifiedReceiptResult);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      void runVerification(initialCode);
    }
  }, [initialCode]);

  return (
    <div className="min-h-screen bg-[#F7FAF8] text-[#0E1715]">
      <header className="border-b border-[#E5ECE9] bg-white">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#133D36] text-[#D9F95B]">
              <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="text-base font-bold text-[#0E1715]">iVote</span>
          </Link>
          <LanguageSwitcher />
        </div>
      </header>

      <main className="mx-auto max-w-xl px-4 py-12 sm:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#133D36]" />
              Verify Ballot Receipt
            </CardTitle>
            <CardDescription>
              Confirm that your encrypted ballot is sealed inside the official vault. Candidate
              selections are never revealed.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runVerification(code);
              }}
              className="space-y-3"
            >
              <div className="space-y-1.5">
                <Label htmlFor="receipt-input">Confirmation Receipt Code</Label>
                <div className="flex gap-2">
                  <Input
                    id="receipt-input"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="IVT-XXXX-XXXX-XXXX"
                    className="font-mono uppercase"
                    required
                  />
                  <Button
                    type="submit"
                    className="bg-[#133D36] hover:bg-[#0E2F2A]"
                    disabled={loading}
                  >
                    <Search className="h-4 w-4" />
                    {loading ? 'Checking...' : 'Verify'}
                  </Button>
                </div>
              </div>
            </form>

            {error ? <Alert variant="error">{error}</Alert> : null}

            {result ? (
              <div className="rounded-xl border border-green-200 bg-green-50/50 p-5">
                <div className="flex items-center gap-2 text-status-success">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-semibold">Ballot Confirmed in Sealed Vault</span>
                </div>
                <div className="mt-4 divide-y divide-border-subtle rounded-lg border border-border-subtle bg-white text-sm">
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Institution</span>
                    <span className="font-medium">{result.institution_name}</span>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Election</span>
                    <span className="font-medium">{result.election_title}</span>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Reference</span>
                    <span className="font-mono text-xs">{result.election_reference}</span>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Receipt Code</span>
                    <span className="font-mono font-bold text-[#133D36]">{result.receipt_code}</span>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Recorded At</span>
                    <span className="text-xs">{formatDateTime(result.submitted_at)}</span>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <span className="text-ink-secondary">Integrity Digest</span>
                    <Badge variant="success">{result.integrity_digest_prefix}...</Badge>
                  </div>
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
