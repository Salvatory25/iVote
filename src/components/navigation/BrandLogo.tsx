import { cn } from '@/lib/utils';

export function BrandLogo({
  inverted = false,
  size = 'md',
  className,
}: {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const imgHeight =
    size === 'sm' ? 'h-7' : size === 'lg' ? 'h-12' : 'h-9';

  return (
    <span
      className={cn(
        'inline-flex items-center select-none',
        inverted && 'rounded-lg bg-white px-2.5 py-1 shadow-sm',
        className
      )}
    >
      <img
        src="/ivote-logo.png"
        alt="iVote Voting System"
        className={cn(
          imgHeight,
          'w-auto object-contain',
          !inverted && 'mix-blend-multiply'
        )}
      />
      <span className="sr-only">iVote</span>
    </span>
  );
}
