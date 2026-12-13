'use client';

import { useEffect, useSyncExternalStore } from 'react';

function subscribe(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/**
 * Says the phone is without internet, above everything, so nobody writes and leaves believing it
 * was saved. Also registers public/sw.js, which answers when the app is opened without internet.
 */
export function OfflineNotice() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );

  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator)
      navigator.serviceWorker.register('/sw.js').catch(() => undefined); // the app works without it
  }, []);

  return (
    <div role="status">
      {online ? null : (
        <p
          data-offline
          className="fixed inset-x-0 top-0 z-[65] flex h-(--offline-height) items-center justify-center bg-label px-4 pt-[env(safe-area-inset-top)] text-footnote font-medium text-canvas"
        >
          Sem internet: não dá para salvar agora.
        </p>
      )}
      {online ? null : <div aria-hidden="true" className="h-(--offline-height)" />}
    </div>
  );
}
