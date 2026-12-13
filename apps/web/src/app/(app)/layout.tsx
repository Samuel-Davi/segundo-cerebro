import type { ReactNode } from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { LocalNotice } from '@/components/shell/local-notice';
import { OfflineNotice } from '@/components/shell/offline-notice';

/** Everything behind the login: the navigation shell. */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <OfflineNotice />
      <LocalNotice />
      <AppShell>{children}</AppShell>
    </>
  );
}
