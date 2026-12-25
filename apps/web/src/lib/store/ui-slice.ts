import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { LearningFilters, ReferenceKind } from '@segundo-cerebro/shared';

/** Which sheet/modal is open. IDs only: the entity itself lives in TanStack Query. */
export interface Panel {
  type: string;
  id?: string;
  /** The form was filled by another app (Android's "Compartilhar"), not left half written. */
  shared?: boolean;
}

/** The learning form's panel: `id` set means editing that learning. */
export const LEARNING_FORM_PANEL = 'learning-form';

/** The project form's panel: `id` set means editing that project. */
export const PROJECT_FORM_PANEL = 'project-form';

/** The form of a job or public exam. */
export const OPPORTUNITY_FORM_PANEL = 'opportunity-form';

/** The garden form's panel: `id` set means editing that reference. */
export const REFERENCE_FORM_PANEL = 'reference-form';

/** The portfolio's forms: who the person is, and (`id`) what a chosen project tells. */
export const PORTFOLIO_PROFILE_PANEL = 'portfolio-profile';
export const PORTFOLIO_PROJECT_PANEL = 'portfolio-project';

/** The whole garden is on the client, so it is searched there. */
export interface GardenFilters {
  text?: string;
  theme?: string;
  kind?: ReferenceKind;
}

export interface UiState {
  panel: Panel | null;
  /** What was typed and not yet saved, by form (see `draftKey`). In memory only. */
  drafts: Record<string, object>;
  /** Filters of the learnings list: client choices, the list itself comes from the API. */
  learningFilters: LearningFilters;
  gardenFilters: GardenFilters;
}

const initialState: UiState = {
  panel: null,
  drafts: {},
  learningFilters: {},
  gardenFilters: {},
};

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
      state.gardenFilters = {};
    },
    learningFiltersChanged(state, action: PayloadAction<LearningFilters>) {
      state.learningFilters = action.payload;
    },
    gardenFiltersChanged(state, action: PayloadAction<GardenFilters>) {
      state.gardenFilters = action.payload;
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
  gardenFiltersChanged,
} = uiSlice.actions;
export const uiReducer = uiSlice.reducer;

/** One draft per form and per thing being edited; no id means the form that creates. */
export const draftKey = (form: string, id?: string) => `${form}:${id ?? 'new'}`;

export const selectPanel = (state: { ui: UiState }) => state.ui.panel;
export const selectLearningFilters = (state: { ui: UiState }) => state.ui.learningFilters;
export const selectGardenFilters = (state: { ui: UiState }) => state.ui.gardenFilters;
