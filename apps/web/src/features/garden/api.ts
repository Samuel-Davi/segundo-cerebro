'use client';

import {
  linkPreviewSchema,
  referenceSchema,
  referenceSuggestionSchema,
  suggestionStatusSchema,
  type CreatePrintInput,
  type CreateReferenceInput,
  type SuggestReferenceInput,
  type UpdateReferenceInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { env } from '@/lib/env';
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

export function useCreatePrint() {
  const refresh = useRefreshReferences();
  return useMutation({
    mutationFn: ({ image, input }: { image: File; input: CreatePrintInput }) => {
      const body = new FormData();
      body.append('data', JSON.stringify(input));
      body.append('image', image);
      return apiRequest('/references/prints', { method: 'POST', body, schema: referenceSchema });
    },
    onSuccess: refresh,
  });
}

export const printUrl = (id: string) => `${env.apiUrl}/references/${id}/image`;

/** The page's title, or `null`: not finding it never gets in the way of saving. */
export async function findLinkTitle(url: string, signal: AbortSignal): Promise<string | null> {
  try {
    const options = { method: 'POST', body: { url }, schema: linkPreviewSchema, signal } as const;
    return (await apiRequest('/references/preview', options)).title;
  } catch {
    return null;
  }
}

/** Whether the AI is set up. It is decided when the API starts, so once is enough. */
export function useSuggestionStatus() {
  return useQuery({
    queryKey: queryKeys.suggestionStatus,
    queryFn: ({ signal }) =>
      apiRequest('/references/suggestion', { schema: suggestionStatusSchema, signal }),
    staleTime: Infinity,
  });
}

export const suggestReference = (input: SuggestReferenceInput, signal: AbortSignal) =>
  apiRequest('/references/suggestion', {
    method: 'POST',
    body: input,
    schema: referenceSuggestionSchema,
    signal,
  });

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
