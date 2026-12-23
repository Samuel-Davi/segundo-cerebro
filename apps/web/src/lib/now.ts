'use client';

import { localToday } from '@segundo-cerebro/shared';
import { useSyncExternalStore } from 'react';

function subscribe(onChange: () => void) {
  document.addEventListener('visibilitychange', onChange);
  window.addEventListener('focus', onChange);
  return () => {
    document.removeEventListener('visibilitychange', onChange);
    window.removeEventListener('focus', onChange);
  };
}

/**
 * The current moment, for what a screen says about today. An app left open overnight renders again
 * when the person comes back, but only if the calendar day in `timeZone` has changed.
 */
export function useNow(timeZone: string): Date {
  const today = () => localToday(timeZone, new Date());
  useSyncExternalStore(subscribe, today, today);
  return new Date();
}
