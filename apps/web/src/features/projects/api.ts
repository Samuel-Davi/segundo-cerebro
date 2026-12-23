'use client';

import {
  projectDetailSchema,
  projectSchema,
  type CreateProjectInput,
  type ProjectDetail,
  type UpdateProjectInput,
  type UpdateProjectStepInput,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { useMe } from '@/features/auth/api';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

/** The zone that decides what "today" is for due dates: the account's, or the browser's until it arrives. */
export function useAttentionZone(): string {
  const me = useMe();
  return me.data?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
}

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

/** Every change to the steps answers the whole project. `scope` sends them one at a time. */
function useStepMutation<Input>(
  projectId: string,
  mutationFn: (input: Input) => Promise<ProjectDetail>,
) {
  const queryClient = useQueryClient();
  const queryKey = queryKeys.projects.detail(projectId);
  return useMutation({
    scope: { id: 'project-steps' },
    mutationFn,
    onSuccess: async (project) => {
      // A read started before the change must not bring the old steps back.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, project);
      void queryClient.invalidateQueries({ queryKey: queryKeys.projects.list });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

/** Asks for the text only when its turn comes: until then nothing was sent, and it may be given up. */
export function useCreateStep(projectId: string) {
  return useStepMutation(projectId, (takeText: () => string) =>
    apiRequest(`/projects/${projectId}/steps`, {
      method: 'POST',
      body: { text: takeText() },
      schema: projectDetailSchema,
    }),
  );
}

export function useUpdateStep(projectId: string) {
  return useStepMutation(
    projectId,
    ({ stepId, input }: { stepId: string; input: UpdateProjectStepInput }) =>
      apiRequest(`/projects/${projectId}/steps/${stepId}`, {
        method: 'PATCH',
        body: input,
        schema: projectDetailSchema,
      }),
  );
}

/**
 * Takes the move, not the resulting order: `arrange` gets the open steps when its turn comes, so
 * quick moves add up instead of undoing one another.
 */
export function useReorderSteps(projectId: string) {
  const queryClient = useQueryClient();
  return useStepMutation(projectId, (arrange: (stepIds: string[]) => string[]) => {
    const project = queryClient.getQueryData<ProjectDetail>(queryKeys.projects.detail(projectId));
    const open = project?.steps.filter((step) => !step.doneOn) ?? [];
    return apiRequest(`/projects/${projectId}/steps/order`, {
      method: 'PUT',
      body: { stepIds: arrange(open.map((step) => step.id)) },
      schema: projectDetailSchema,
    });
  });
}

export function useDeleteStep(projectId: string) {
  return useStepMutation(projectId, (stepId: string) =>
    apiRequest(`/projects/${projectId}/steps/${stepId}`, {
      method: 'DELETE',
      schema: projectDetailSchema,
    }),
  );
}
