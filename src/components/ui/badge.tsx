import * as React from 'react';
import { cn } from '@/lib/utils';

type BadgeVariant = 'neutral' | 'primary' | 'success' | 'warning' | 'error';

const badgeVariants: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-muted text-ink-secondary border-border-subtle',
  primary: 'bg-brand-primary/10 text-brand-primary border-brand-primary/20',
  success: 'bg-green-50 text-status-success border-green-200',
  warning: 'bg-amber-50 text-status-warning border-amber-200',
  error: 'bg-red-50 text-status-error border-red-200',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ className, variant = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium',
        badgeVariants[variant],
        className
      )}
      {...props}
    />
  );
}
