'use client';

import { userSchema, type UpdateMeInput } from '@segundo-cerebro/shared';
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
