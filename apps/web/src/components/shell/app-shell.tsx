import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { UserMenu } from '@/features/auth/user-menu';
import { SettingsLink, SidebarLinks, TabBarLinks } from './nav-links';
import { ThemeCycleButton, ThemeSwitch } from './theme-switch';

/**
 * Page frame. Wide screens: a light sidebar with navigation, the theme switch and the account.
 * Phones: a slim top bar and a tab bar within thumb reach.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[70] focus:rounded-control focus:bg-surface focus:px-3 focus:py-2 focus:shadow-float"
      >
        Pular para o conteúdo
      </a>

      <aside className="fixed top-(--offline-height) bottom-0 left-0 z-40 hidden w-(--sidebar-width) flex-col border-r border-shell-edge bg-shell md:flex">
        <div className="flex h-(--nav-height) items-center px-4">
          <Wordmark />
        </div>
        <nav aria-label="Principal" className="flex-1 px-3 pt-2">
          <SidebarLinks />
        </nav>
        <div className="flex flex-col gap-3 border-t border-shell-edge p-3">
          <ThemeSwitch />
          <UserMenu />
        </div>
      </aside>

      <header className="material sticky top-(--offline-height) z-40 border-b border-separator pt-[env(safe-area-inset-top)] md:hidden">
        <div className="flex h-(--nav-height) items-center gap-2 px-4">
          <Wordmark />
          <div className="ml-auto flex items-center gap-1">
            <SettingsLink />
            <ThemeCycleButton />
            <UserMenu compact />
          </div>
        </div>
      </header>

      <main
        id="conteudo"
        className="w-full px-4 pt-6 pb-[calc(var(--tabbar-height)+var(--fab-height,0px)+2rem+env(safe-area-inset-bottom))] sm:px-6 md:pb-12 md:pl-[calc(var(--sidebar-width)+1.5rem)] lg:pr-8"
      >
        <div className="mx-auto max-w-[96rem]">{children}</div>
      </main>

      <nav
        aria-label="Abas"
        className="material fixed inset-x-0 bottom-0 z-40 border-t border-separator pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <TabBarLinks />
      </nav>
    </>
  );
}

/** The brand: a terracotta tile with three linked ideas, and the name in the title serif. */
function Wordmark() {
  return (
    <Link
      href="/"
      className="flex h-11 min-w-11 items-center gap-2.5 font-serif text-headline font-semibold"
    >
      <svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none">
        <rect width="26" height="26" rx="5" fill="var(--stamp)" />
        <path d="M8 9l10 2-6 8z" stroke="var(--stamp-ink-on)" strokeWidth="1.6" opacity="0.6" />
        <circle cx="8" cy="9" r="2.6" fill="var(--stamp-ink-on)" />
        <circle cx="18" cy="11" r="2.6" fill="var(--stamp-ink-on)" />
        <circle cx="12" cy="19" r="2.6" fill="var(--stamp-ink-on)" />
      </svg>
      {/* The narrowest phones have no room for the name beside the three buttons. */}
      <span className="max-[22rem]:sr-only">Segundo Cérebro</span>
    </Link>
  );
}

/** Up one level, above a detail page's title. */
export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="mb-4 -ml-1 inline-flex h-11 items-center gap-1 pr-2 text-footnote text-label-secondary hover:text-label"
    >
      <Icon name="chevron-left" size={16} />
      {children}
    </Link>
  );
}

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="font-serif text-display font-semibold [overflow-wrap:anywhere]">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-body text-label-secondary">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}
