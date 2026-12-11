import type { ThemeColor } from '@segundo-cerebro/shared';
import { cn } from '@/lib/cn';

/** A theme's colour lives only here and in thin rules: a small dot beside its name. */
export function ThemeDot({ color, className }: { color: ThemeColor; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('inline-block size-2.5 shrink-0 rounded-full', className)}
      style={{ backgroundColor: `var(--theme-${color})` }}
    />
  );
}
