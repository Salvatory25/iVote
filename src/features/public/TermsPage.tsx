import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <div className="mb-3 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#133D36]">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        <span>Legal &amp; Platform Terms</span>
      </div>
      <h1 className="text-3xl font-bold tracking-tight text-[#0E1715]">
        iVote Terms &amp; Conditions
      </h1>
      <p className="mt-2 text-sm text-[#5B6B67]">
        Effective Date: December 2026 &bull; Short, plain-language terms governing use of the iVote
        online voting platform operated by MacTech / iVote.
      </p>

      <Card className="mt-8 rounded-2xl border-[#DCE5E1]">
        <CardContent className="space-y-6 p-6 text-sm leading-relaxed text-[#334155] sm:p-8">
          <section>
            <h2 className="text-base font-bold text-[#0E1715]">1. Software Provider Role Only</h2>
            <p className="mt-1.5">
              iVote provides online voting management software on an &ldquo;as-is&rdquo; and
              &ldquo;as-available&rdquo; basis. iVote is strictly a technology provider — we do not
              organize, supervise, endorse, or legally certify any institutional election.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0E1715]">
              2. Full Institutional Responsibility
            </h2>
            <p className="mt-1.5">
              Each registered institution (including student governments, universities, companies,
              SACCOs, and associations) is 100% responsible for the accuracy of its voter register,
              candidate nominations, election schedules, voting rules, legal compliance, and
              official announcement or dispute resolution of election results.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0E1715]">
              3. One Vote Per Person &amp; Acceptable Use
            </h2>
            <p className="mt-1.5">
              Every eligible voter may cast only one ballot per election. Any attempt to tamper with
              ballots, impersonate another voter, probe security boundaries, or overload the
              platform is strictly prohibited and may result in immediate account suspension.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0E1715]">
              4. Account Approval, Suspension &amp; Fees
            </h2>
            <p className="mt-1.5">
              iVote reserves the right to review, approve, limit, or suspend any institutional
              account for unpaid subscriptions, misuse, security risk, or breach of these terms.
              Third-party SMS/network delays or carrier outages outside our control do not create
              liability for iVote.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0E1715]">5. Limitation of Liability</h2>
            <p className="mt-1.5">
              To the maximum extent permitted by law, iVote and its operators shall not be liable
              for any indirect, incidental, consequential, reputational, or election-outcome
              damages. Our maximum aggregate liability for any claim is limited to the platform fees
              actually paid by the institution to iVote in the preceding 30 days.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-[#0E1715]">6. Privacy &amp; Ballot Secrecy</h2>
            <p className="mt-1.5">
              Voter contact details are used solely for identity verification and election
              notifications. Ballot selections are stored separately from voter identities. By using
              iVote, institutions confirm they have authorization to upload their members&apos;
              contact details for election purposes.
            </p>
          </section>

          <div className="border-t border-[#E5ECE9] pt-4 text-xs text-[#5B6B67]">
            Questions? <Link to="/contact" className="font-semibold text-[#133D36] underline">Contact our team</Link>.
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
