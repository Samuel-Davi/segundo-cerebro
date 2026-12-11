'use client';

import { themeSchema, type CreateThemeInput } from '@segundo-cerebro/shared';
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
