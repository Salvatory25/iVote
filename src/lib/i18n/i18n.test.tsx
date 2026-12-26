import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from './index';
import { LanguageSwitcher } from '@/components/navigation/LanguageSwitcher';
import { HomePage } from '@/features/public/HomePage';

describe('LanguageSwitcher & I18nProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('switches the homepage completely between English and Kiswahili', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <LanguageSwitcher />
          <HomePage />
        </I18nProvider>
      </MemoryRouter>
    );

    // Defaults to English
    expect(screen.getByText('Frequently Asked Questions')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');

    // Switch to Swahili
    fireEvent.click(screen.getByRole('button', { name: 'SW' }));
    expect(screen.getByText('Maswali Yanayoulizwa Mara kwa Mara')).toBeInTheDocument();
    expect(screen.getByText('Ina Thamani.')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('sw');

    // Switch back to English
    fireEvent.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Frequently Asked Questions')).toBeInTheDocument();
    expect(screen.getByText('Matters.')).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
  });
});
