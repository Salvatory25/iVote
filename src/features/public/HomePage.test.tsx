import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { I18nProvider } from '@/lib/i18n';
import { HomePage } from './HomePage';

describe('HomePage', () => {
  it('renders the official iVote hero headline and core CTAs', () => {
    render(
      <MemoryRouter>
        <I18nProvider>
          <HomePage />
        </I18nProvider>
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', { name: /Every Vote Matters\. Every Voice Counts\./i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Get Started/i })).toHaveAttribute('href', '/register');
    expect(screen.getByRole('link', { name: /Explore Features/i })).toHaveAttribute(
      'href',
      '/features'
    );
  });
});
