import { useMemo } from 'react';
import { useLearnings } from '@/features/learnings/api';
import { useThemes } from '@/features/themes/api';
import { useReferences } from './api';
import { buildThemeMap } from './theme-map';

/** The map is drawn from lists the app already has; nothing new is asked of the API. */
export function useThemeMap() {
  const themes = useThemes();
  const learnings = useLearnings();
  const references = useReferences();
  const queries = [themes, learnings, references];
  const map = useMemo(
    () =>
      themes.data && learnings.data && references.data
        ? buildThemeMap(themes.data, learnings.data, references.data)
        : undefined,
    [themes.data, learnings.data, references.data],
  );
  return {
    map,
    error: map ? null : (queries.find((query) => query.isError)?.error ?? null),
    retry: () => {
      for (const query of queries) if (query.isError) void query.refetch();
    },
  };
}
