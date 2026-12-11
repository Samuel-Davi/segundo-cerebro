'use client';

import { IconButton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { useLogout, useMe } from './api';

/**
 * Who is signed in and the way out. The sidebar shows the full row; `compact` (phones) keeps the
 * exit as an icon.
 */
export function UserMenu({ compact = false }: { compact?: boolean }) {
  const me = useMe();
  const logout = useLogout();
  if (!me.data) return null;
  const { name } = me.data;

  return (
    <div className={cn('flex items-center gap-2', !compact && 'pl-1')}>
      {compact ? null : (
        <span
          aria-hidden="true"
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-footnote font-semibold text-accent-text"
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      <span
        className={cn(
          'min-w-0 flex-1 truncate text-footnote font-semibold text-on-shell',
          compact && 'sr-only',
        )}
      >
        {name}
      </span>
      <IconButton
        icon="logout"
        label="Sair da conta"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
      />
    </div>
  );
}
