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
  /** What was typed and not yet saved, by form (see `draftKey`). In memory only. */
  drafts: Record<string, object>;
  /** Filters of the learnings list: client choices, the list itself comes from the API. */
  learningFilters: LearningFilters;
}

const initialState: UiState = { panel: null, drafts: {}, learningFilters: {} };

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
    draftChanged(state, action: PayloadAction<{ key: string; values: object }>) {
      state.drafts[action.payload.key] = action.payload.values;
    },
    draftDropped(state, action: PayloadAction<string>) {
      delete state.drafts[action.payload];
    },
    /** Another person may sign in next: nothing typed here is theirs. */
    draftsCleared(state) {
      state.drafts = {};
    },
    learningFiltersChanged(state, action: PayloadAction<LearningFilters>) {
      state.learningFilters = action.payload;
    },
  },
});

export const {
  panelOpened,
  panelClosed,
  draftChanged,
  draftDropped,
  draftsCleared,
  learningFiltersChanged,
} = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

/** One draft per form and per thing being edited; no id means the form that creates. */
export const draftKey = (form: string, id?: string) => `${form}:${id ?? 'new'}`;

export const selectPanel = (state: { ui: UiState }) => state.ui.panel;
export const selectLearningFilters = (state: { ui: UiState }) => state.ui.learningFilters;
