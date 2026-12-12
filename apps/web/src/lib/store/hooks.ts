import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from './store';
import { panelClosed } from './ui-slice';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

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
