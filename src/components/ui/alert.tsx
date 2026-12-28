import * as React from 'react';
import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

type AlertVariant = 'info' | 'success' | 'warning' | 'error';

const styles: Record<AlertVariant, { box: string; Icon: React.ComponentType<{ className?: string }> }> = {
  info: { box: 'bg-surface-muted border-border-subtle text-ink-primary', Icon: Info },
  success: { box: 'bg-green-50/70 border-green-200 text-slate-900', Icon: CheckCircle2 },
  warning: { box: 'bg-amber-50/70 border-amber-200 text-slate-900', Icon: ShieldAlert },
  error: { box: 'bg-red-50/70 border-red-200 text-slate-900', Icon: AlertCircle },
};

export function Alert({
  variant = 'info',
  title,
  children,
  className,
}: {
  variant?: AlertVariant;
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { box, Icon } = styles[variant];
  return (
    <div
      role="alert"
      className={cn('flex items-start gap-3 rounded-md border p-3.5 text-sm', box, className)}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="text-ink-secondary">{children}</div>
      </div>
    </div>
  );
}
