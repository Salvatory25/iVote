import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  KeyRound,
  Lock,
  ShieldCheck,
  Vote,
} from 'lucide-react';
import { useI18n, type TranslationKey } from '@/lib/i18n';

const sectorKeys: TranslationKey[] = [
  'sectors.universities',
  'sectors.corporations',
  'sectors.cooperatives',
  'sectors.saccos',
  'sectors.associations',
  'sectors.ngos',
];

const faqKeys: { q: TranslationKey; a: TranslationKey }[] = [
  { q: 'faq.q1', a: 'faq.a1' },
  { q: 'faq.q2', a: 'faq.a2' },
  { q: 'faq.q3', a: 'faq.a3' },
  { q: 'faq.q4', a: 'faq.a4' },
];

export function HomePage() {
  const { t } = useI18n();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="bg-white text-[#0E1715]">
      {/* 1. Asymmetric 2-Column Hero */}
      <section className="border-b border-[#E5ECE9] bg-[#F7FAF8]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Left Copy Column */}
            <div className="lg:col-span-6">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#DCE5E1] bg-white px-3.5 py-1 text-xs font-semibold text-[#133D36]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('hero.badge')}</span>
              </div>

              <h1 className="text-4xl font-bold tracking-tight text-[#0E1715] sm:text-5xl sm:leading-[1.12]">
                {t('hero.headlinePrefix')}{' '}
                <span className="inline-block rounded-lg bg-[#D9F95B] px-2.5 py-0.5 text-[#133D36]">
                  {t('hero.headlineHighlight')}
                </span>
                <br />
                {t('hero.headlineLine2')}
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5B6B67]">
                {t('hero.subtext')}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/register"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#133D36] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#0E2F2A]"
                >
                  {t('hero.primaryCta')}
                </Link>
                <Link
                  to="/features"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4DFDA] bg-white px-6 py-3 text-sm font-semibold text-[#0E1715] transition-colors hover:bg-[#EEF3F1]"
                >
                  {t('hero.secondaryCta')}
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#5B6B67]">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  {t('hero.check1')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  {t('hero.check2')}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#133D36]" aria-hidden="true" />
                  {t('hero.check3')}
                </span>
              </div>
            </div>

            {/* Right Clean Bento-Card Cluster */}
            <div className="lg:col-span-6">
              <div className="relative rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-5 sm:p-6">
                <div className="grid gap-4 sm:grid-cols-12">
                  {/* Main Ballot Card */}
                  <div className="rounded-xl border border-[#DCE5E1] bg-white p-5 sm:col-span-7">
                    <div className="flex items-center justify-between border-b border-[#EDF2F0] pb-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B67]">
                          {t('hero.card.workflowEyebrow')}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-[#0E1715]">
                          {t('hero.card.workflowTitle')}
                        </p>
                      </div>
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#133D36] text-[#D9F95B]">
                        <Lock className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>

                    <div className="mt-4 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">{t('hero.card.step1')}</span>
                        <span className="rounded bg-[#D9F95B] px-2 py-0.5 font-semibold text-[#133D36]">
                          {t('hero.card.step1Badge')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">{t('hero.card.step2')}</span>
                        <span className="rounded bg-[#E5ECE9] px-2 py-0.5 font-semibold text-[#133D36]">
                          {t('hero.card.step2Badge')}
                        </span>
                      </div>
                      <div className="flex items-center justify-between rounded-lg bg-[#F7FAF8] px-3 py-2.5">
                        <span className="font-medium text-[#0E1715]">{t('hero.card.step3')}</span>
                        <span className="rounded bg-[#E5ECE9] px-2 py-0.5 font-semibold text-[#133D36]">
                          {t('hero.card.step3Badge')}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Floating Dark-Green & Lime Status Cards */}
                  <div className="flex flex-col justify-between gap-4 sm:col-span-5">
                    <div className="rounded-xl bg-[#133D36] p-4 text-white">
                      <div className="flex items-center justify-between">
                        <span className="rounded-md bg-[#D9F95B] px-2 py-0.5 text-[11px] font-bold text-[#133D36]">
                          {t('hero.card.vaultBadge')}
                        </span>
                        <KeyRound className="h-4 w-4 text-[#D9F95B]" aria-hidden="true" />
                      </div>
                      <p className="mt-4 text-lg font-bold tracking-tight text-[#D9F95B]">
                        {t('hero.card.vaultTitle')}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#B5CAC5]">
                        {t('hero.card.vaultDesc')}
                      </p>
                    </div>

                    <div className="rounded-xl border border-[#DCE5E1] bg-white p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B6B67]">
                        {t('hero.card.receiptEyebrow')}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-[#0E1715]">
                        IVT-8K4P-92MX
                      </p>
                      <p className="mt-1 text-[11px] text-[#5B6B67]">
                        {t('hero.card.receiptDesc')}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Institutional Sectors Strip */}
      <section className="border-b border-[#EDF2F0] bg-white py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <p className="text-center text-xs font-semibold uppercase tracking-widest text-[#5B6B67]">
            {t('sectors.title')}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-3">
            {sectorKeys.map((key) => (
              <span key={key} className="text-sm font-bold tracking-wider text-[#80918D]">
                {t(key)}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Asymmetric Bento Showcase Grid */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-6 sm:p-8 lg:col-span-7">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-[#133D36]">
                <Vote className="h-3.5 w-3.5" aria-hidden="true" />
                {t('bento.monitorBadge')}
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#0E1715] sm:text-3xl">
                {t('bento.monitorTitle')}
              </h2>
              <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#5B6B67]">
                {t('bento.monitorDesc')}
              </p>
            </div>

            <div className="mt-8 rounded-xl border border-[#DCE5E1] bg-white p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-[#5B6B67]">{t('bento.defaultLabel')}</p>
                  <p className="mt-0.5 text-lg font-bold text-[#0E1715]">
                    {t('bento.sealedTitle')}
                  </p>
                </div>
                <span className="rounded-md bg-[#133D36] px-2.5 py-1 text-xs font-semibold text-[#D9F95B]">
                  {t('bento.hashBadge')}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 border-t border-[#EDF2F0] pt-4 text-center">
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">{t('bento.boundaryA')}</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">{t('bento.boundaryAVal')}</p>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">{t('bento.boundaryB')}</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">{t('bento.boundaryBVal')}</p>
                </div>
                <div className="rounded-lg bg-[#F7FAF8] p-2.5">
                  <p className="text-xs text-[#5B6B67]">{t('bento.boundaryC')}</p>
                  <p className="mt-0.5 text-xs font-bold text-[#0E1715]">{t('bento.boundaryCVal')}</p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-5 lg:col-span-5">
            <div className="flex flex-1 flex-col justify-between rounded-2xl bg-[#133D36] p-7 text-white">
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#245A51] text-[#D9F95B]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/security"
                  aria-label={t('nav.security')}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#245A51] text-white transition-colors hover:bg-[#1D4E46]"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <div className="mt-8">
                <p className="text-4xl font-bold tracking-tight text-[#D9F95B]">
                  {t('bento.layersTitle')}
                </p>
                <p className="mt-2 text-sm text-[#C8D8D4]">{t('bento.layersDesc')}</p>
              </div>
            </div>

            <div className="flex flex-1 flex-col justify-center rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-7">
              <p className="text-4xl font-bold tracking-tight text-[#0E1715]">
                {t('bento.rlsTitle')}
              </p>
              <p className="mt-2 text-sm text-[#5B6B67]">{t('bento.rlsDesc')}</p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 3-Column Bento Tools Section */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#133D36]">
            {t('tools.eyebrow')}
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-[#0E1715] sm:text-4xl">
            {t('tools.heading')}
          </h2>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#EEF3F1] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#133D36]">
                  <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/features"
                  aria-label={t('nav.features')}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0E1715] transition-colors hover:bg-[#133D36] hover:text-white"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#0E1715]">{t('tools.card1Title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6B67]">{t('tools.card1Desc')}</p>
            </div>
            <div className="mt-6 rounded-xl bg-white p-3.5 text-xs text-[#5B6B67]">
              {t('tools.card1Meta')}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-[#DCE5E1] bg-[#F7FAF8] p-6">
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#133D36] text-[#D9F95B]">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </span>
                <Link
                  to="/how-it-works"
                  aria-label={t('nav.howItWorks')}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0E1715] transition-colors hover:bg-[#133D36] hover:text-white"
                >
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#0E1715]">{t('tools.card2Title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#5B6B67]">{t('tools.card2Desc')}</p>
            </div>
            <div className="mt-6 rounded-xl border border-[#E5ECE9] bg-white p-3.5 text-xs text-[#5B6B67]">
              {t('tools.card2Meta')}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-2xl bg-[#133D36] p-6 text-white">
            <div>
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-[#1D4E46] px-2.5 py-1 text-xs font-semibold text-[#D9F95B]">
                  {t('tools.card3Badge')}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#D9F95B] text-[#133D36]">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold text-white">{t('tools.card3Title')}</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#B5CAC5]">{t('tools.card3Desc')}</p>
            </div>
            <div className="mt-6">
              <Link
                to="/register"
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#D9F95B] px-4 py-2.5 text-sm font-bold text-[#133D36] transition-colors hover:bg-[#CBEB49]"
              >
                {t('tools.card3Cta')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Clean Interactive FAQ Accordion */}
      <section className="border-t border-[#E5ECE9] bg-[#F7FAF8] py-16">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#133D36]">
              {t('faq.eyebrow')}
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#0E1715] sm:text-3xl">
              {t('faq.heading')}
            </h2>
          </div>

          <div className="mt-8 space-y-3">
            {faqKeys.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl border border-[#DCE5E1] bg-white transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-[#0E1715]"
                    aria-expanded={isOpen}
                  >
                    <span>{t(faq.q)}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#5B6B67] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <div className="border-t border-[#EDF2F0] px-5 py-4 text-sm leading-relaxed text-[#5B6B67]">
                      {t(faq.a)}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Final Deep-Green CTA Card Banner */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl bg-[#133D36] px-6 py-12 text-center text-white sm:px-12">
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('cta.heading')}</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm text-[#B5CAC5]">{t('cta.subtext')}</p>
            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/register"
                className="inline-flex items-center justify-center rounded-lg bg-[#D9F95B] px-6 py-3 text-sm font-bold text-[#133D36] transition-colors hover:bg-[#CBEB49]"
              >
                {t('hero.primaryCta')}
              </Link>
              <Link
                to="/contact"
                className="inline-flex items-center justify-center rounded-lg border border-[#2B6359] px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4E46]"
              >
                {t('cta.secondary')}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
