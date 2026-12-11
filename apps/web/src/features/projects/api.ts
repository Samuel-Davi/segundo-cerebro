'use client';

import { projectSchema, type CreateProjectInput } from '@segundo-cerebro/shared';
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
