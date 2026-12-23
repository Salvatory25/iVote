import React, { createContext, useContext, useMemo, useState } from 'react';
import type { AppLanguage } from '@/types/domain';

const translations = {
  en: {
    'brand.tagline': 'Every Vote Matters. Every Voice Counts.',
    'nav.features': 'Features',
    'nav.howItWorks': 'How It Works',
    'nav.security': 'Security',
    'nav.pricing': 'Pricing',
    'nav.about': 'About',
    'nav.contact': 'Contact',
    'nav.signIn': 'Sign In',
    'nav.getStarted': 'Get Started',
    'hero.headline': 'Every Vote Matters. Every Voice Counts.',
    'hero.subtext':
      'Conduct secure, transparent and accessible online elections with iVote. A complete voting management platform designed for institutions and organizations.',
    'hero.primaryCta': 'Get Started',
    'hero.secondaryCta': 'Explore Features',
    'auth.signInTitle': 'Sign in to iVote',
    'auth.signInSubtitle': 'Access your institution console, voter portal, or auditor workspace.',
    'auth.registerTitle': 'Register Your Institution',
    'auth.registerSubtitle':
      'Create a dedicated, isolated institutional account. New accounts are reviewed before live election publication.',
  },
  sw: {
    'brand.tagline': 'Kila Kura Ina Thamani. Kila Sauti Inasikika.',
    'nav.features': 'Vipengele',
    'nav.howItWorks': 'Jinsi Inavyofanya Kazi',
    'nav.security': 'Usalama',
    'nav.pricing': 'Bei',
    'nav.about': 'Kuhusu',
    'nav.contact': 'Wasiliana',
    'nav.signIn': 'Ingia',
    'nav.getStarted': 'Anza Sasa',
    'hero.headline': 'Kila Kura Ina Thamani. Kila Sauti Inasikika.',
    'hero.subtext':
      'Endesha uchaguzi salama, wa uwazi na rahisi mtandaoni kupitia iVote. Mfumo kamili wa usimamizi wa uchaguzi kwa taasisi na mashirika.',
    'hero.primaryCta': 'Anza Sasa',
    'hero.secondaryCta': 'Chunguza Vipengele',
    'auth.signInTitle': 'Ingia kwenye iVote',
    'auth.signInSubtitle': 'Fikia dashibodi ya taasisi, lango la mpiga kura, au ukurasa wa mkaguzi.',
    'auth.registerTitle': 'Sajili Taasisi Yako',
    'auth.registerSubtitle':
      'Fungua akaunti maalumu ya taasisi yako. Akaunti mpya hukaguliwa kabla ya kuchapisha uchaguzi rasmi.',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;

interface I18nContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const defaultLang = (import.meta.env.VITE_DEFAULT_LANGUAGE as AppLanguage) === 'sw' ? 'sw' : 'en';
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    try {
      const stored = window.localStorage.getItem('ivote_lang');
      return stored === 'sw' ? 'sw' : defaultLang;
    } catch {
      return defaultLang;
    }
  });

  const setLanguage = (lang: AppLanguage) => {
    setLanguageState(lang);
    try {
      window.localStorage.setItem('ivote_lang', lang);
    } catch {
      // ignore storage errors
    }
  };

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key: TranslationKey) => translations[language][key] ?? translations.en[key],
    }),
    [language]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}
