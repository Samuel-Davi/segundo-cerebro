import { cn } from '@/lib/cn';

/** A learning's catalogue number, as a card index would print it: nº 024. */
export function CatalogNumber({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('catalog-number tabular-nums', className)}>
      nº {String(value).padStart(3, '0')}
    </span>
  );
}
