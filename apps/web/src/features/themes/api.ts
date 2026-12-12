'use client';

import { themeSchema, type CreateThemeInput, type UpdateThemeInput } from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useThemes() {
  return useQuery({
    queryKey: queryKeys.themes,
    queryFn: ({ signal }) => apiRequest('/themes', { schema: z.array(themeSchema), signal }),
  });
}

export function useCreateTheme() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateThemeInput) =>
      apiRequest('/themes', { method: 'POST', body: input, schema: themeSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.themes }),
  });
}

/** Learnings and references carry their themes' name and colour, so a change to a theme makes them stale. */
function useRefreshThemes() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.themes }),
      queryClient.invalidateQueries({ queryKey: queryKeys.learnings.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.references }),
    ]);
}

export function useUpdateTheme() {
  const refresh = useRefreshThemes();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateThemeInput }) =>
      apiRequest(`/themes/${id}`, { method: 'PATCH', body: input, schema: themeSchema }),
    onSuccess: refresh,
  });
}

export function useDeleteTheme() {
  const refresh = useRefreshThemes();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/themes/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
