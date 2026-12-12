import { useCallback, useEffect, useReducer, useRef } from 'react';

interface Landing {
  ids: readonly string[];
  /** What had focus when the landing was asked for: the control about to leave the page. */
  origin: Element | null;
}

/**
 * A control that leaves the page when used ("Apliquei") drops keyboard focus on <body>. Call the
 * returned function once the change is in, with the ids of the elements to land on in order of
 * preference. It waits for the control to go (that may take another render) and gives up if the
 * person has already moved focus elsewhere.
 */
export function useFocusLanding(): (...ids: string[]) => void {
  const pending = useRef<Landing | null>(null);
  const [, render] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!pending.current) return;
    const { ids, origin } = pending.current;
    const active = document.activeElement;
    if (active && active !== document.body) {
      if (active !== origin) pending.current = null;
      return;
    }
    pending.current = null;
    for (const id of ids) {
      const element = document.getElementById(id);
      if (element) return element.focus();
    }
  });

  return useCallback((...ids: string[]) => {
    pending.current = { ids, origin: document.activeElement };
    render();
  }, []);
}
