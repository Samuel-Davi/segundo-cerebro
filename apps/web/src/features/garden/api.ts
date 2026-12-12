'use client';

import {
  referenceSchema,
  type CreateReferenceInput,
  type UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useReferences() {
  return useQuery({
    queryKey: queryKeys.references,
    queryFn: ({ signal }) =>
      apiRequest('/references', { schema: z.array(referenceSchema), signal }),
  });
}

function useRefreshReferences() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.references });
}

export function useCreateReference() {
  const refresh = useRefreshReferences();
  return useMutation({
    mutationFn: (input: CreateReferenceInput) =>
      apiRequest('/references', { method: 'POST', body: input, schema: referenceSchema }),
    onSuccess: refresh,
  });
}

export function useUpdateReference() {
  const refresh = useRefreshReferences();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateReferenceInput }) =>
      apiRequest(`/references/${id}`, { method: 'PATCH', body: input, schema: referenceSchema }),
    onSuccess: refresh,
  });
}

export function useDeleteReference() {
  const refresh = useRefreshReferences();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/references/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
