import { cn } from '@/lib/cn';

/** The number as text, for labels and messages: nº 024. */
export function catalogNumber(value: number): string {
  return `nº ${String(value).padStart(3, '0')}`;
}

/** A learning's catalogue number, as a card index would print it: nº 024. */
export function CatalogNumber({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('catalog-number tabular-nums', className)}>{catalogNumber(value)}</span>
  );
}
