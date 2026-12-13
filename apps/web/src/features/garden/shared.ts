import { webUrlSchema } from '@segundo-cerebro/shared';
import { useEffect } from 'react';
import { useAppDispatch } from '@/lib/store/hooks';
import { draftChanged, draftKey, panelOpened, REFERENCE_FORM_PANEL } from '@/lib/store/ui-slice';
import { newReferenceDraft } from './reference-draft';

const LINK = /https?:\/\/\S+/i;

/** What another app shared, as the garden's form takes it. Most apps send the link inside the text. */
export function readShared(search: string) {
  const params = new URLSearchParams(search);
  const read = (name: string) => params.get(name)?.trim() ?? '';
  const text = read('text');
  const title = read('title');
  if (!read('url') && !text && !title) return null;
  // A link at the end of a sentence does not own its full stop.
  const inText = LINK.exec(text)?.[0].replace(/[.,;!?"'”»]+$/, '');
  const url = [read('url'), inText].find((link) => webUrlSchema.safeParse(link).success) ?? '';
  return {
    url,
    // Some apps repeat the address as the title; the page's own is better.
    title: LINK.test(title) ? '' : title.slice(0, 200),
    // Without a link, the words are all there is: keep them.
    whyKeep: url ? '' : text.slice(0, 500),
  };
}

/** Opens the form with what was shared, once: the address is cleaned, so a reload does not repeat it. */
export function useSharedReference(): void {
  const dispatch = useAppDispatch();
  useEffect(() => {
    // Next tick: in development React mounts twice, and the first unmount closes the panel.
    const timer = setTimeout(() => {
      const shared = readShared(window.location.search);
      if (!shared) return;
      window.history.replaceState(null, '', window.location.pathname);
      dispatch(
        draftChanged({
          key: draftKey(REFERENCE_FORM_PANEL),
          values: { ...newReferenceDraft, ...shared },
        }),
      );
      dispatch(panelOpened({ type: REFERENCE_FORM_PANEL, shared: true }));
    });
    return () => clearTimeout(timer);
  }, [dispatch]);
}
