'use client';

import {
  learningSchema,
  learningStatsSchema,
  type CreateLearningInput,
  type LearningFilters,
  type SetLinkInput,
  type UpdateLearningInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

function listPath(filters: LearningFilters): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
  const query = params.toString();
  return query ? `/learnings?${query}` : '/learnings';
}

export function useLearnings(filters: LearningFilters = {}) {
  return useQuery({
    queryKey: queryKeys.learnings.list(filters),
    queryFn: ({ signal }) =>
      apiRequest(listPath(filters), { schema: z.array(learningSchema), signal }),
  });
}

export function useLearning(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.learnings.detail(id ?? ''),
    queryFn: ({ signal }) => apiRequest(`/learnings/${id}`, { schema: learningSchema, signal }),
    enabled: Boolean(id),
  });
}

export function useLearningStats() {
  return useQuery({
    queryKey: queryKeys.learnings.stats,
    queryFn: ({ signal }) =>
      apiRequest('/learnings/stats', { schema: learningStatsSchema, signal }),
  });
}

/** A learning changed: lists, counters and the projects' planned/applied counts are stale. */
function refreshAll(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.learnings.all }),
    queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
  ]);
}

export function useCreateLearning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateLearningInput) =>
      apiRequest('/learnings', { method: 'POST', body: input, schema: learningSchema }),
    onSuccess: () => refreshAll(queryClient),
  });
}

export function useUpdateLearning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateLearningInput }) =>
      apiRequest(`/learnings/${id}`, { method: 'PATCH', body: input, schema: learningSchema }),
    onSuccess: (learning) => {
      queryClient.setQueryData(queryKeys.learnings.detail(learning.id), learning);
      return refreshAll(queryClient);
    },
  });
}

export function useDeleteLearning() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/learnings/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.learnings.detail(id) });
      return refreshAll(queryClient);
    },
  });
}

/** Links a learning to a project, or changes the link (`APPLIED` stamps the date). */
export function useSetLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      learningId,
      projectId,
      input,
    }: {
      learningId: string;
      projectId: string;
      input: SetLinkInput;
    }) =>
      apiRequest(`/learnings/${learningId}/projects/${projectId}`, {
        method: 'PUT',
        body: input,
        schema: learningSchema,
      }),
    onSuccess: (learning) => {
      queryClient.setQueryData(queryKeys.learnings.detail(learning.id), learning);
      return refreshAll(queryClient);
    },
  });
}

export function useRemoveLink() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ learningId, projectId }: { learningId: string; projectId: string }) =>
      apiRequest(`/learnings/${learningId}/projects/${projectId}`, {
        method: 'DELETE',
        schema: learningSchema,
      }),
    onSuccess: (learning) => {
      queryClient.setQueryData(queryKeys.learnings.detail(learning.id), learning);
      return refreshAll(queryClient);
    },
  });
}
