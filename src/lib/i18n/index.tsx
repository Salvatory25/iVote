import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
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

    // Hero
    'hero.badge': 'Multi-Institution Online Voting SaaS',
    'hero.headlinePrefix': 'Every Vote',
    'hero.headlineHighlight': 'Matters.',
    'hero.headlineLine2': 'Every Voice Counts.',
    'hero.headline': 'Every Vote Matters. Every Voice Counts.',
    'hero.subtext':
      'Conduct secure, transparent and accessible online elections with iVote. A complete voting management platform designed for institutions and organizations.',
    'hero.primaryCta': 'Get Started',
    'hero.secondaryCta': 'Explore Features',
    'hero.check1': 'Verify the voter, protect the vote',
    'hero.check2': 'Isolated PostgreSQL ballot vault',
    'hero.check3': 'English & Kiswahili',

    // Hero Right Preview Card
    'hero.card.workflowEyebrow': 'Secret Ballot Workflow',
    'hero.card.workflowTitle': 'Blind-Signed Credential',
    'hero.card.step1': '1. OTP Identity Check',
    'hero.card.step1Badge': 'Verified',
    'hero.card.step2': '2. RFC 9474 Blind Token',
    'hero.card.step2Badge': 'Unlinkable',
    'hero.card.step3': '3. Atomic Vault Write',
    'hero.card.step3Badge': 'Single-Use',
    'hero.card.vaultBadge': 'BALLOT VAULT',
    'hero.card.vaultTitle': 'Zero Voter IDs',
    'hero.card.vaultDesc': 'No foreign keys link voters to candidate choices.',
    'hero.card.receiptEyebrow': 'Tamper-Evident Receipt',
    'hero.card.receiptDesc': 'Confirms acceptance without revealing selections.',

    // Sectors Strip
    'sectors.title': 'Built for Independent Institutions Across Every Sector',
    'sectors.universities': 'UNIVERSITIES',
    'sectors.corporations': 'CORPORATIONS',
    'sectors.cooperatives': 'COOPERATIVES',
    'sectors.saccos': 'SACCOS',
    'sectors.associations': 'ASSOCIATIONS',
    'sectors.ngos': 'NGOs & CLUBS',

    // Bento Showcase
    'bento.monitorBadge': 'Live Election Monitoring',
    'bento.monitorTitle': 'Monitor turnout in real time without exposing interim results.',
    'bento.monitorDesc':
      'Authorized officers track eligible voters, OTP verifications, and aggregate ballot submission progress while candidate totals stay sealed until official closure.',
    'bento.defaultLabel': 'Confidentiality Default',
    'bento.sealedTitle': 'Interim Tallies Sealed',
    'bento.hashBadge': 'Hash-Chained',
    'bento.boundaryA': 'Boundary A',
    'bento.boundaryAVal': 'Voter Register',
    'bento.boundaryB': 'Boundary B',
    'bento.boundaryBVal': 'Blind Credential',
    'bento.boundaryC': 'Boundary C',
    'bento.boundaryCVal': 'Ballot Vault',
    'bento.layersTitle': '4 Layers',
    'bento.layersDesc':
      'Separated security boundaries between identity, authorization, encrypted ballot storage, and verified tallying.',
    'bento.rlsTitle': '100% RLS',
    'bento.rlsDesc':
      "Strict PostgreSQL Row Level Security isolating every institution's voters, elections, candidates, and audit trails.",

    // 3-Column Tools
    'tools.eyebrow': 'COMPLETE ELECTION LIFECYCLE',
    'tools.heading': 'Unlock purpose-built tools for transparent institutional elections.',
    'tools.card1Title': 'Validated CSV & Excel Voter Imports',
    'tools.card1Desc':
      'Upload institutional voter registers with automated duplicate detection, contact validation, preview summaries, and error reporting.',
    'tools.card1Meta': 'Supports CSV & XLSX • Duplicate prevention • Eligibility groups',
    'tools.card2Title': 'Multi-Role & Auditor Governance',
    'tools.card2Desc':
      'Assign Institution Admins, Election Managers, Officers, and read-only Auditors with granular permissions and append-only audit logs.',
    'tools.card2Meta': '19 granular permissions • Read-only Auditor portal • Hash-chained logs',
    'tools.card3Badge': 'GET STARTED',
    'tools.card3Title': 'Launch Your Institution Account Now',
    'tools.card3Desc':
      'Register your organization, complete Super Admin verification, configure custom SMS Sender IDs, and conduct your next election with confidence.',
    'tools.card3Cta': 'Register Institution',

    // FAQ
    'faq.eyebrow': 'FAQ',
    'faq.heading': 'Frequently Asked Questions',
    'faq.q1': 'Can an institution administrator see who a voter voted for?',
    'faq.a1':
      'No. iVote separates voter identity verification from ballot storage. The identity database records only that an eligible voter claimed a credential, while the isolated ballot_vault schema stores encrypted ballots with zero voter foreign keys.',
    'faq.q2': 'How does iVote prevent duplicate voting?',
    'faq.a2':
      'Each eligible voter can claim at most one blind-signed voting credential per election via a database unique constraint. When submitted, the unblinded token hash is atomically redeemed once in ballot_vault.credential_redemptions.',
    'faq.q3': 'Can our institution use its own SMS provider and Sender ID?',
    'faq.a3':
      "Yes. iVote never hardcodes an SMS vendor. Institutions configure their own approved SMS gateway (such as Beem Africa, NextSMS, Africa's Talking, or Twilio) and registered Sender ID in Institution Settings.",
    'faq.q4': 'Are completed election records kept if a subscription expires?',
    'faq.a4':
      'Yes. Completed election records, tallies, and append-only audit logs are protected against automatic deletion when a subscription lapses, with structured export options for institutional offboarding.',

    // Final CTA & Footer
    'cta.heading': 'Ready to conduct verifiable, secret institutional elections?',
    'cta.subtext':
      'Start with a 14-day institutional trial. Every election record and audit log stays protected.',
    'cta.secondary': 'Contact Support',
    'footer.desc':
      'Multi-institution online voting management for universities, companies, associations, cooperatives, SACCOs, and organizations.',
    'footer.platform': 'Platform',
    'footer.access': 'Institution Access',
    'footer.governance': 'Governance Notice',
    'footer.governanceText':
      'Core principle: Verify the voter, protect the vote. Ballot secrecy is engineered via separated identity and ballot storage boundaries. Independent third-party security review is recommended prior to legally binding elections.',
    'footer.registerInst': 'Register Institution',
    'footer.adminSignIn': 'Admin & Voter Sign In',
    'footer.about': 'About iVote',
    'footer.contactSupport': 'Contact Support',
    'footer.rights': 'iVote Platform. All rights reserved.',
    'footer.subtitle': 'Multi-Institution Online Voting Management SaaS',

    // Auth & Portals
    'auth.signInTitle': 'Sign in to iVote',
    'auth.signInSubtitle': 'Access your institution console, voter portal, or auditor workspace.',
    'auth.registerTitle': 'Register Your Institution',
    'auth.registerSubtitle':
      'Create a dedicated, isolated institutional account. New accounts are reviewed before live election publication.',
    'auth.email': 'Email Address',
    'auth.password': 'Password',
    'auth.forgotPassword': 'Forgot password?',
    'auth.signingIn': 'Signing in...',
    'auth.newInstitution': 'New institution?',
    'auth.registerLink': 'Register your institution',
    'auth.alreadyRegistered': 'Already registered?',
    'auth.signInLink': 'Sign in to your account',
    'portal.signOut': 'Sign Out',
    'portal.pendingBadge': 'Pending Super Admin Verification',
    'portal.awaitingApproval': 'is Awaiting Approval',
    'portal.pendingDesc':
      'Your institutional registration has been received. For election security and platform integrity, the iVote Super Administrator must verify and activate your institution before you can create elections, import voters, or publish ballots.',
    'portal.suspendedTitle': 'Institutional Access Suspended',
    'portal.checkStatus': 'Check Status',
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

    // Hero
    'hero.badge': 'Mfumo wa Uchaguzi Mtandaoni kwa Taasisi Nyingi',
    'hero.headlinePrefix': 'Kila Kura',
    'hero.headlineHighlight': 'Ina Thamani.',
    'hero.headlineLine2': 'Kila Sauti Inasikika.',
    'hero.headline': 'Kila Kura Ina Thamani. Kila Sauti Inasikika.',
    'hero.subtext':
      'Endesha uchaguzi salama, wa uwazi na rahisi mtandaoni kupitia iVote. Mfumo kamili wa usimamizi wa uchaguzi ulioundwa kwa taasisi na mashirika.',
    'hero.primaryCta': 'Anza Sasa',
    'hero.secondaryCta': 'Chunguza Vipengele',
    'hero.check1': 'Thibitisha mpiga kura, linda kura',
    'hero.check2': 'Hifadhi ya kura ya PostgreSQL iliyotengwa',
    'hero.check3': 'Kiingereza na Kiswahili',

    // Hero Right Preview Card
    'hero.card.workflowEyebrow': 'Mtiririko wa Kura ya Siri',
    'hero.card.workflowTitle': 'Kibali cha Saini Siri',
    'hero.card.step1': '1. Uthibitisho wa OTP',
    'hero.card.step1Badge': 'Imethibitishwa',
    'hero.card.step2': '2. Tokeni Siri ya RFC 9474',
    'hero.card.step2Badge': 'Haiunganishwi',
    'hero.card.step3': '3. Hifadhi ya Kura Mara Moja',
    'hero.card.step3Badge': 'Matumizi Mamoja',
    'hero.card.vaultBadge': 'HIFADHI YA KURA',
    'hero.card.vaultTitle': 'Bila Utambulisho',
    'hero.card.vaultDesc': 'Hakuna kiungo cha kanzidata kinachounganisha mpiga kura na chaguo lake.',
    'hero.card.receiptEyebrow': 'Risiti ya Uthibitisho Salama',
    'hero.card.receiptDesc': 'Inathibitisha kupokelewa kwa kura bila kuonyesha wagombea uliochagua.',

    // Sectors Strip
    'sectors.title': 'Imeundwa kwa Taasisi Huru Katika Kila Sekta',
    'sectors.universities': 'VYUO VIKUU',
    'sectors.corporations': 'MAKAMPUNI',
    'sectors.cooperatives': 'VYAMA VYA USHIRIKA',
    'sectors.saccos': 'SACCOS',
    'sectors.associations': 'VYAMA VYA KITAALUMA',
    'sectors.ngos': 'NGOs NA KLABU',

    // Bento Showcase
    'bento.monitorBadge': 'Ufuatiliaji wa Uchaguzi Mubashara',
    'bento.monitorTitle': 'Fuatilia ushiriki mubashara bila kufichua matokeo ya awali.',
    'bento.monitorDesc':
      'Maafisa walioidhinishwa hufuatilia wapiga kura wanaostahili, uthibitisho wa OTP, na jumla ya kura zilizopigwa huku matokeo ya wagombea yakibaki yamefungwa hadi mwisho wa uchaguzi.',
    'bento.defaultLabel': 'Sera Chaguomsingi ya Usiri',
    'bento.sealedTitle': 'Matokeo ya Awali Yamefungwa',
    'bento.hashBadge': 'Mnyororo wa Hash',
    'bento.boundaryA': 'Mpaka A',
    'bento.boundaryAVal': 'Daftari la Wapiga Kura',
    'bento.boundaryB': 'Mpaka B',
    'bento.boundaryBVal': 'Kibali Siri',
    'bento.boundaryC': 'Mpaka C',
    'bento.boundaryCVal': 'Hifadhi ya Kura',
    'bento.layersTitle': 'Mipaka 4',
    'bento.layersDesc':
      'Mipaka minne ya usalama inayotenganisha utambulisho, idhini ya kupiga kura, hifadhi ya kura zilizosimbwa, na kuhesabu matokeo.',
    'bento.rlsTitle': '100% RLS',
    'bento.rlsDesc':
      'Usalama mkali wa PostgreSQL Row Level Security unaotenganisha wapiga kura, chaguzi, wagombea, na kumbukumbu za ukaguzi za kila taasisi.',

    // 3-Column Tools
    'tools.eyebrow': 'MZUNGUKO KAMILI WA UCHAGUZI',
    'tools.heading': 'Zana madhubuti kwa uchaguzi wa uwazi na uadilifu wa taasisi.',
    'tools.card1Title': 'Upakiaji wa Wapiga Kura (CSV & Excel)',
    'tools.card1Desc':
      'Pakia daftari la wapiga kura kwa ukaguzi otomatiki wa nakala rudufu, uthibitishaji wa mawasiliano, hakikisho, na ripoti za makosa.',
    'tools.card1Meta': 'Inakubali CSV & XLSX • Kuzuia nakala rudufu • Makundi ya ustahili',
    'tools.card2Title': 'Majukumu Mbalimbali na Wakaguzi',
    'tools.card2Desc':
      'Teua Wasimamizi wa Taasisi, Mameneja wa Uchaguzi, Maafisa, na Wakaguzi wa kusoma pekee wenye ruhusa mahususi na kumbukumbu zisizobadilika.',
    'tools.card2Meta': 'Ruhusa mahususi 19 • Lango la Mkaguzi • Kumbukumbu za mnyororo wa hash',
    'tools.card3Badge': 'ANZA SASA',
    'tools.card3Title': 'Fungua Akaunti ya Taasisi Yako Sasa',
    'tools.card3Desc':
      'Sajili shirika lako, kamilisha uthibitisho wa Msimamizi Mkuu, weka SMS Sender ID yako, na uendeshe uchaguzi wako kwa uhakika.',
    'tools.card3Cta': 'Sajili Taasisi',

    // FAQ
    'faq.eyebrow': 'MASWALI',
    'faq.heading': 'Maswali Yanayoulizwa Mara kwa Mara',
    'faq.q1': 'Je, msimamizi wa taasisi anaweza kuona mpiga kura alimchagua nani?',
    'faq.a1':
      'Hapana. iVote hutenganisha uthibitisho wa utambulisho wa mpiga kura na hifadhi ya kura. Kanzidata ya utambulisho hurekodi tu kuwa mpiga kura alichukua kibali, huku ballot_vault ikihifadhi kura zilizosimbwa bila utambulisho wowote wa mpiga kura.',
    'faq.q2': 'Je, iVote inazuiaje upigaji kura mara mbili?',
    'faq.a2':
      'Kila mpiga kura anayestahili anaweza kupokea kibali kimoja tu kwa kila uchaguzi kupitia sheria ya kanzidata. Kura inapowasilishwa, hash ya tokeni hutumika mara moja pekee kwenye ballot_vault.credential_redemptions.',
    'faq.q3': 'Je, taasisi yetu inaweza kutumia mtoa huduma wake wa SMS na Sender ID?',
    'faq.a3':
      'Ndiyo. iVote haijafunga mtoa huduma mmoja wa SMS. Taasisi inaweza kusanidi mtoa huduma wake aliyeidhinishwa (kama Beem Africa, NextSMS, Africa’s Talking, au Twilio) na Sender ID iliyosajiliwa kwenye Mipangilio ya Taasisi.',
    'faq.q4': 'Je, kumbukumbu za uchaguzi uliokamilika huhifadhiwa hata usajili ukiisha?',
    'faq.a4':
      'Ndiyo. Kumbukumbu za uchaguzi uliokamilika, matokeo, na kumbukumbu za ukaguzi hazifutwi kiotomatiki usajili unapoisha, na taasisi zinaweza kupakua ripoti rasmi wakati wowote.',

    // Final CTA & Footer
    'cta.heading': 'Uko tayari kuendesha uchaguzi wa siri na unaoweza kukaguliwa?',
    'cta.subtext':
      'Anza na jaribio la siku 14 kwa taasisi yako. Kila kumbukumbu ya uchaguzi na ukaguzi inalindwa.',
    'cta.secondary': 'Wasiliana na Msaada',
    'footer.desc':
      'Mfumo wa usimamizi wa uchaguzi mtandaoni kwa vyuo vikuu, makampuni, vyama, ushirika, SACCOS, na mashirika.',
    'footer.platform': 'Mfumo',
    'footer.access': 'Ufikiaji wa Taasisi',
    'footer.governance': 'Taarifa ya Utawala',
    'footer.governanceText':
      'Kanuni kuu: Thibitisha mpiga kura, linda kura. Usiri wa kura umejengwa kwa kutenganisha utambulisho na hifadhi ya kura. Ukaguzi huru wa usalama unapendekezwa kabla ya chaguzi zenye uzito wa kisheria.',
    'footer.registerInst': 'Sajili Taasisi',
    'footer.adminSignIn': 'Ingia (Msimamizi / Mpiga Kura)',
    'footer.about': 'Kuhusu iVote',
    'footer.contactSupport': 'Wasiliana na Msaada',
    'footer.rights': 'Mfumo wa iVote. Haki zote zimehifadhiwa.',
    'footer.subtitle': 'Mfumo wa Uchaguzi Mtandaoni kwa Taasisi Nyingi',

    // Auth & Portals
    'auth.signInTitle': 'Ingia kwenye iVote',
    'auth.signInSubtitle': 'Fikia dashibodi ya taasisi, lango la mpiga kura, au ukurasa wa mkaguzi.',
    'auth.registerTitle': 'Sajili Taasisi Yako',
    'auth.registerSubtitle':
      'Fungua akaunti maalumu ya taasisi yako. Akaunti mpya hukaguliwa kabla ya kuchapisha uchaguzi rasmi.',
    'auth.email': 'Barua Pepe',
    'auth.password': 'Nenosiri',
    'auth.forgotPassword': 'Umesahau nenosiri?',
    'auth.signingIn': 'Inaingia...',
    'auth.newInstitution': 'Taasisi mpya?',
    'auth.registerLink': 'Sajili taasisi yako',
    'auth.alreadyRegistered': 'Tayari umesajiliwa?',
    'auth.signInLink': 'Ingia kwenye akaunti yako',
    'portal.signOut': 'Toka',
    'portal.pendingBadge': 'Inasubiri Uthibitisho wa Msimamizi Mkuu',
    'portal.awaitingApproval': 'inasubiri idhini',
    'portal.pendingDesc':
      'Usajili wa taasisi yako umepokelewa. Kwa usalama wa uchaguzi, Msimamizi Mkuu wa iVote lazima athibitishe na kuwasha akaunti ya taasisi yako kabla hujaanza kuunda chaguzi au kupakia wapiga kura.',
    'portal.suspendedTitle': 'Akaunti ya Taasisi Imesimamishwa',
    'portal.checkStatus': 'Angalia Hali',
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
      return stored === 'sw' ? 'sw' : stored === 'en' ? 'en' : defaultLang;
    } catch {
      return defaultLang;
    }
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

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
