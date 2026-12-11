import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Which sheet/modal is open. IDs only: the entity itself lives in TanStack Query. */
export interface Panel {
  type: string;
  id?: string;
}

export interface UiState {
  panel: Panel | null;
}

const initialState: UiState = { panel: null };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    panelOpened(state, action: PayloadAction<Panel>) {
      state.panel = action.payload;
    },
    panelClosed(state) {
      state.panel = null;
    },
  },
});

export const { panelOpened, panelClosed } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

export const selectPanel = (state: { ui: UiState }) => state.ui.panel;
