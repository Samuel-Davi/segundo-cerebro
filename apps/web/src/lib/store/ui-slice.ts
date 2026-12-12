import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LearningFilters } from '@segundo-cerebro/shared';

/** Which sheet/modal is open. IDs only: the entity itself lives in TanStack Query. */
export interface Panel {
  type: string;
  id?: string;
}

/** The learning form's panel: `id` set means editing that learning. */
export const LEARNING_FORM_PANEL = 'learning-form';

/** The project form's panel: `id` set means editing that project. */
export const PROJECT_FORM_PANEL = 'project-form';

export interface UiState {
  panel: Panel | null;
  /** Filters of the learnings list: client choices, the list itself comes from the API. */
  learningFilters: LearningFilters;
}

const initialState: UiState = { panel: null, learningFilters: {} };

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
    learningFiltersChanged(state, action: PayloadAction<LearningFilters>) {
      state.learningFilters = action.payload;
    },
  },
});

export const { panelOpened, panelClosed, learningFiltersChanged } = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

export const selectPanel = (state: { ui: UiState }) => state.ui.panel;
export const selectLearningFilters = (state: { ui: UiState }) => state.ui.learningFilters;
