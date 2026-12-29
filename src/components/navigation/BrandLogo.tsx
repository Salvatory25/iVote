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
    size === 'sm'
      ? 'h-10 sm:h-11'
      : size === 'lg'
        ? 'h-16 sm:h-20'
        : 'h-12 sm:h-14';

  return (
    <span className={cn('inline-flex items-center select-none', className)}>
      <img
        src={inverted ? '/ivote-logo-white.png' : '/ivote-logo.png'}
        alt="iVote Voting System"
        className={cn(
          imgHeight,
          'w-auto object-contain',
          inverted ? 'mix-blend-screen' : 'mix-blend-multiply'
        )}
      />
      <span className="sr-only">iVote</span>
    </span>
  );
}
