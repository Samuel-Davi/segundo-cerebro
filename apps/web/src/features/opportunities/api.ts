'use client';

import {
  opportunitySchema,
  type CreateOpportunityInput,
  type Opportunity,
  type UpdateOpportunityInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useOpportunities() {
  return useQuery({
    queryKey: queryKeys.opportunities.list,
    queryFn: ({ signal }) =>
      apiRequest('/opportunities', { schema: z.array(opportunitySchema), signal }),
  });
}

export function useOpportunity(id: string) {
  return useQuery({
    queryKey: queryKeys.opportunities.detail(id),
    queryFn: ({ signal }) =>
      apiRequest(`/opportunities/${id}`, { schema: opportunitySchema, signal }),
  });
}

export function useCreateOpportunity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateOpportunityInput) =>
      apiRequest('/opportunities', { method: 'POST', body: input, schema: opportunitySchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all }),
  });
}

/** The answer goes straight to the list and the page; reading them again is only a check. */
export function useUpdateOpportunity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateOpportunityInput }) =>
      apiRequest(`/opportunities/${id}`, {
        method: 'PATCH',
        body: input,
        schema: opportunitySchema,
      }),
    onSuccess: async (updated) => {
      // A read started before the change must not bring the old item back.
      await queryClient.cancelQueries({ queryKey: queryKeys.opportunities.all });
      queryClient.setQueryData<Opportunity[]>(queryKeys.opportunities.list, (list) =>
        list?.map((item) => (item.id === updated.id ? updated : item)),
      );
      queryClient.setQueryData(queryKeys.opportunities.detail(updated.id), updated);
    },
    // After a failure too: the item may have changed elsewhere.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all });
    },
  });
}

export function useDeleteOpportunity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/opportunities/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.opportunities.detail(id) });
      return queryClient.invalidateQueries({ queryKey: queryKeys.opportunities.all });
    },
  });
}
