'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from '@/components/ui/icon';
import { cn } from '@/lib/cn';

// Destinations are named for what they contain, not generic umbrellas.
export const DESTINATIONS: readonly { href: string; label: string; icon: IconName }[] = [
  { href: '/aprendizados', label: 'Aprendizados', icon: 'book' },
  { href: '/projetos', label: 'Projetos', icon: 'folder' },
  { href: '/jardim', label: 'Jardim', icon: 'sprout' },
  { href: '/portfolio', label: 'Portfólio', icon: 'briefcase' },
  { href: '/ajustes', label: 'Ajustes', icon: 'settings' },
];

const isCurrent = (pathname: string, href: string) => pathname.startsWith(href);

/** Icon + label rows for the desktop sidebar. */
export function SidebarLinks() {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-0.5">
      {DESTINATIONS.map(({ href, label, icon }) => {
        const current = isCurrent(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'pressable flex h-11 items-center gap-3 rounded-control px-3 text-body font-medium',
                // Where you are is ink, not stamp: terracotta is kept for the stamp and the action.
                current
                  ? 'bg-fill-strong font-semibold text-on-shell'
                  : 'text-on-shell-secondary hover:bg-fill hover:text-on-shell',
              )}
            >
              <Icon name={icon} size={20} />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Icon + label tabs for the phone tab bar. */
export function TabBarLinks() {
  const pathname = usePathname();
  return (
    <ul className="mx-auto flex h-(--tabbar-height) max-w-lg items-stretch justify-around px-1">
      {DESTINATIONS.map(({ href, label, icon }) => {
        const current = isCurrent(pathname, href);
        return (
          <li key={href} className="flex-1">
            <Link
              href={href}
              aria-current={current ? 'page' : undefined}
              className={cn(
                'pressable flex h-full flex-col items-center justify-center gap-0.5 text-caption font-medium tracking-[0.01em]',
                current ? 'font-semibold text-label' : 'text-label-secondary',
              )}
            >
              <Icon name={icon} size={22} />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
