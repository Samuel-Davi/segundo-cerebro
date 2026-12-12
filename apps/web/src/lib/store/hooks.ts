import { useEffect, useState } from 'react';
import { useDispatch, useSelector, useStore } from 'react-redux';
import type { AppDispatch, RootState } from './store';
import { draftChanged, draftDropped, panelClosed } from './ui-slice';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

/** Whether a form has something typed and not saved, and how to forget it. */
export function useDraftStatus(key: string) {
  const dispatch = useAppDispatch();
  const dirty = useAppSelector((state) => key in state.ui.drafts);
  return { dirty, drop: () => dispatch(draftDropped(key)) };
}

/**
 * A form's values, kept as a draft from the first change: leaving the screen (browser back
 * included) does not lose them. The host drops the draft when the form is saved or discarded.
 */
export function useDraft<T extends object>(key: string, initial: T) {
  const store = useStore<RootState>();
  const dispatch = useAppDispatch();
  const [values, setValues] = useState<T>(
    () => (store.getState().ui.drafts[key] as T | undefined) ?? initial, // only this form writes to its key
  );
  const change = (patch: Partial<T> | ((current: T) => Partial<T>)) => {
    // From the store, not the last render: a theme may arrive after more was typed.
    const current = (store.getState().ui.drafts[key] as T | undefined) ?? values;
    const next = { ...current, ...(typeof patch === 'function' ? patch(current) : patch) };
    setValues(next);
    dispatch(draftChanged({ key, values: next }));
  };
  return [values, change] as const;
}

/** The open panel belongs to the screen that hosts it: leaving (browser back included) closes it. */
export function useClosePanelOnLeave(): void {
  const dispatch = useAppDispatch();
  useEffect(
    () => () => {
      dispatch(panelClosed());
    },
    [dispatch],
  );
}
