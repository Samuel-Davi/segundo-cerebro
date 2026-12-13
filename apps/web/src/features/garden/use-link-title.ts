import { completeUrl, webUrlSchema } from '@segundo-cerebro/shared';
import { useEffect, useRef, useState } from 'react';
import { findLinkTitle } from './api';

type Status = 'idle' | 'looking' | 'found' | 'missing';

interface Lookup {
  url: string;
  controller: AbortController;
  result: Promise<string | null>;
  done: boolean;
}

/**
 * Finds a link's title while the person goes on typing. One look per address; a newer address
 * replaces the older look, and leaving the form drops it.
 */
export function useLinkTitle(
  savedUrl: string,
  /** `previous` is what the last look found: the only title this one may replace. */
  onResult: (title: string, previous: string) => void,
) {
  const [status, setStatus] = useState<Status>('idle');
  const [found, setFound] = useState('');
  const foundRef = useRef('');
  const last = useRef<Lookup | null>(null);
  useEffect(
    () => () => {
      last.current?.controller.abort();
      last.current = null;
    },
    [],
  );

  const look = (typed: string): Lookup | null => {
    const url = completeUrl(typed);
    if (last.current?.url === url) return last.current;
    if (url === savedUrl || !webUrlSchema.safeParse(url).success) return null;
    last.current?.controller.abort();
    const controller = new AbortController();
    const lookup: Lookup = {
      url,
      controller,
      done: false,
      result: findLinkTitle(url, controller.signal).then((title) => {
        if (controller.signal.aborted) return null;
        lookup.done = true;
        setStatus(title ? 'found' : 'missing');
        const previous = foundRef.current;
        foundRef.current = title ?? '';
        setFound(foundRef.current);
        onResult(foundRef.current, previous);
        return title;
      }),
    };
    last.current = lookup;
    setStatus('looking');
    return lookup;
  };

  return {
    status,
    /** The title the last look brought, or ''. */
    found,
    look,
    /** For saving: waits for a look still running. One that ended already filled the form. */
    waitFor: async (typed: string) => {
      const lookup = look(typed);
      return !lookup || lookup.done ? null : lookup.result;
    },
  };
}
