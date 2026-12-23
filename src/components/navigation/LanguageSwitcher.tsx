import { Globe } from 'lucide-react';
import { useI18n } from '@/lib/i18n';

export function LanguageSwitcher() {
  const { language, setLanguage } = useI18n();

  return (
    <button
      type="button"
      onClick={() => setLanguage(language === 'en' ? 'sw' : 'en')}
      className="inline-flex items-center gap-1.5 rounded-md border border-border-subtle bg-surface-card px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:bg-surface-muted hover:text-ink-primary"
      aria-label="Switch platform language"
      title="Switch language (English / Kiswahili)"
    >
      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{language === 'en' ? 'EN' : 'SW'}</span>
    </button>
  );
}
