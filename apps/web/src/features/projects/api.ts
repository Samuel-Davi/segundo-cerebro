'use client';

import {
  projectDetailSchema,
  projectSchema,
  type CreateProjectInput,
  type UpdateProjectInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useProjects() {
  return useQuery({
    queryKey: queryKeys.projects.list,
    queryFn: ({ signal }) => apiRequest('/projects', { schema: z.array(projectSchema), signal }),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) =>
      apiRequest('/projects', { method: 'POST', body: input, schema: projectSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
  });
}

export function useProject(id: string) {
  return useQuery({
    queryKey: queryKeys.projects.detail(id),
    queryFn: ({ signal }) => apiRequest(`/projects/${id}`, { schema: projectDetailSchema, signal }),
  });
}

export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateProjectInput }) =>
      apiRequest(`/projects/${id}`, { method: 'PATCH', body: input, schema: projectSchema }),
    // A renamed project also shows up inside the learnings.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.learnings.all }),
      ]),
  });
}

/** `scope` sends quick moves one at a time, so the last one made is the last one saved. */
export function useReorderProjects() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'project-order' },
    mutationFn: (projectIds: string[]) =>
      apiRequest('/projects/order', {
        method: 'PUT',
        body: { projectIds },
        schema: z.array(projectSchema),
      }),
    onSuccess: (projects) => queryClient.setQueryData(queryKeys.projects.list, projects),
    onError: () => queryClient.invalidateQueries({ queryKey: queryKeys.projects.list }),
  });
}

export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest(`/projects/${id}`, { method: 'DELETE' }),
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: queryKeys.projects.detail(id) });
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.projects.all }),
        queryClient.invalidateQueries({ queryKey: queryKeys.learnings.all }),
      ]);
    },
  });
}
