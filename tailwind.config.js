/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'rgb(var(--ivote-primary) / <alpha-value>)',
          primaryHover: 'rgb(var(--ivote-primary-hover) / <alpha-value>)',
          navy: 'rgb(var(--ivote-navy) / <alpha-value>)',
          navySoft: 'rgb(var(--ivote-navy-soft) / <alpha-value>)',
          accent: 'rgb(var(--ivote-accent) / <alpha-value>)',
          accentHover: 'rgb(var(--ivote-accent-hover) / <alpha-value>)',
        },
        surface: {
          page: 'rgb(var(--ivote-bg) / <alpha-value>)',
          card: 'rgb(var(--ivote-surface) / <alpha-value>)',
          muted: 'rgb(var(--ivote-muted) / <alpha-value>)',
        },
        border: {
          subtle: 'rgb(var(--ivote-border-subtle) / <alpha-value>)',
          strong: 'rgb(var(--ivote-border-strong) / <alpha-value>)',
        },
        ink: {
          primary: 'rgb(var(--ivote-text) / <alpha-value>)',
          secondary: 'rgb(var(--ivote-text-secondary) / <alpha-value>)',
          muted: 'rgb(var(--ivote-text-muted) / <alpha-value>)',
        },
        status: {
          success: '#16A34A',
          warning: '#D97706',
          error: '#DC2626',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
