import Link from 'next/link';
import { cn } from '@/lib/cn';

const VIEWS = [
  { href: '/jardim', label: 'Lista' },
  { href: '/jardim/mapa', label: 'Mapa' },
] as const;

/** The two ways to see the garden. They are pages, so the browser's back goes between them. */
export function GardenViews({ current }: { current: (typeof VIEWS)[number]['href'] }) {
  return (
    <nav aria-label="Ver o jardim como" className="-mt-4 mb-6">
      <ul className="inline-flex rounded-control bg-fill p-0.5">
        {VIEWS.map(({ href, label }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={href === current ? 'page' : undefined}
              className={cn(
                'pressable flex h-11 min-w-16 items-center justify-center rounded-[0.25rem] px-3 text-footnote font-semibold',
                href === current
                  ? 'bg-surface-raised text-label shadow-card'
                  : 'text-label-secondary hover:text-label',
              )}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
