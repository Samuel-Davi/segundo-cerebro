import { combineReducers, configureStore } from '@reduxjs/toolkit';
import { uiReducer } from './ui-slice';

/**
 * Redux holds UI/client state only (open panels, drafts). Everything that comes from the API lives
 * in TanStack Query.
 */
const rootReducer = combineReducers({ ui: uiReducer });

export type RootState = ReturnType<typeof rootReducer>;

export function makeStore(preloadedState?: Partial<RootState>) {
  return configureStore({
    reducer: rootReducer,
    preloadedState: preloadedState as RootState | undefined,
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore['dispatch'];
