import { Globe } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();

  return (
    <div
      className="inline-flex items-center rounded-lg border border-border-subtle bg-surface-page p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language selector"
    >
      <Globe className="mx-1.5 h-3.5 w-3.5 text-ink-secondary" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLanguage('en')}
        aria-pressed={language === 'en'}
        className={`rounded-md px-2 py-1 transition-colors ${
          language === 'en'
            ? 'bg-[#133D36] text-white'
            : 'text-ink-secondary hover:text-ink-primary'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage('sw')}
        aria-pressed={language === 'sw'}
        className={`rounded-md px-2 py-1 transition-colors ${
          language === 'sw'
            ? 'bg-[#133D36] text-white'
            : 'text-ink-secondary hover:text-ink-primary'
        }`}
      >
        SW
      </button>
    </div>
  );
}
