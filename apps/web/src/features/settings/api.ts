'use client';

import { userSchema, type ChangePasswordInput, type UpdateMeInput } from '@segundo-cerebro/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';

export function useUpdateMe() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateMeInput) =>
      apiRequest('/users/me', { method: 'PATCH', body: input, schema: userSchema }),
    onSuccess: (user) => queryClient.setQueryData(queryKeys.me, user),
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (input: ChangePasswordInput) =>
      apiRequest('/auth/password', { method: 'PUT', body: input }),
  });
}
