import { ShieldCheck } from 'lucide-react';
import { cn } from '@/lib/utils';

export function BrandLogo({
  inverted = false,
  className,
}: {
  inverted?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5', className)}>
      <div
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-md',
          inverted ? 'bg-brand-primary text-white' : 'bg-brand-navy text-white'
        )}
      >
        <ShieldCheck className="h-4.5 w-4.5" aria-hidden="true" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            'text-base font-bold tracking-tight',
            inverted ? 'text-white' : 'text-brand-navy'
          )}
        >
          iVote
        </span>
      </div>
    </div>
  );
}
