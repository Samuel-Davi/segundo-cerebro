import type { ReactNode } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { LocalNotice } from '@/components/shell/local-notice';

/** Everything behind the login: the navigation shell. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <LocalNotice />
      <AppShell>{children}</AppShell>
    </>
  );
}
