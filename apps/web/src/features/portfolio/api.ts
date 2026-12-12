'use client';

import {
  portfolioSchema,
  type Portfolio,
  type SetPortfolioProjectInput,
  type UpdatePortfolioInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function usePortfolio() {
  return useQuery({
    queryKey: queryKeys.projects.portfolio,
    queryFn: ({ signal }) => apiRequest('/portfolio', { schema: portfolioSchema, signal }),
  });
}

/** Every change answers with the whole portfolio, so the screen never waits for a second request. */
function usePortfolioMutation<T>(mutationFn: (input: T) => Promise<Portfolio>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (portfolio) => {
      queryClient.setQueryData(queryKeys.projects.portfolio, portfolio);
    },
  });
}

export const useUpdatePortfolio = () =>
  usePortfolioMutation((body: UpdatePortfolioInput) =>
    apiRequest('/portfolio', { method: 'PATCH', body, schema: portfolioSchema }),
  );

export const useSetPortfolioProject = () =>
  usePortfolioMutation(({ id, input }: { id: string; input: SetPortfolioProjectInput }) =>
    apiRequest(`/portfolio/projects/${id}`, {
      method: 'PUT',
      body: input,
      schema: portfolioSchema,
    }),
  );

export const useReorderPortfolio = () =>
  usePortfolioMutation((projectIds: string[]) =>
    apiRequest('/portfolio/order', {
      method: 'PUT',
      body: { projectIds },
      schema: portfolioSchema,
    }),
  );

export function useRemovePortfolioProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/portfolio/projects/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.projects.portfolio }),
  });
}
