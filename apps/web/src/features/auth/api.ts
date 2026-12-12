'use client';

import {
  authConfigSchema,
  authUserSchema,
  type LoginInput,
  type RegisterInput,
  userSchema,
} from '@segundo-cerebro/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { apiRequest } from '@/lib/api-client';
import { queryKeys } from '@/lib/query-client';
import { useAppDispatch } from '@/lib/store/hooks';
import { draftsCleared } from '@/lib/store/ui-slice';

/** What the login screen may offer (signup open?). Public endpoint. */
export function useAuthConfig() {
  return useQuery({
    queryKey: queryKeys.authConfig,
    queryFn: ({ signal }) => apiRequest('/auth/config', { schema: authConfigSchema, signal }),
    staleTime: 60_000,
  });
}

/** The signed-in user (server state: TanStack Query, never copied into Redux). */
export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) => apiRequest('/auth/me', { schema: userSchema, signal }),
    // A 401 is handled by the client (refresh, then login); do not retry it here.
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/** Only same-site paths: `?next=` must never become an open redirect. */
export function safeNext(next: string | null | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.includes('\\')
    ? next
    : '/';
}

function useStartSession(next: string) {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const router = useRouter();
  return () => {
    // A new session must not see the previous user's cached data. The login answer has no
    // timezone, so it is not seeded into the cache: `useMe` fetches the full user.
    queryClient.clear();
    dispatch(draftsCleared());
    router.replace(safeNext(next));
    router.refresh();
  };
}

export function useLogin(next = '/') {
  const start = useStartSession(next);
  return useMutation({
    mutationFn: (input: LoginInput) =>
      apiRequest('/auth/login', { method: 'POST', body: input, schema: authUserSchema }),
    onSuccess: start,
  });
}

export function useRegister(next = '/') {
  const start = useStartSession(next);
  return useMutation({
    mutationFn: (input: RegisterInput) =>
      apiRequest('/auth/register', { method: 'POST', body: input, schema: authUserSchema }),
    onSuccess: start,
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const dispatch = useAppDispatch();
  const router = useRouter();
  return useMutation({
    mutationFn: () => apiRequest('/auth/logout', { method: 'POST' }),
    // Whatever the server says, this browser is done: drop the cache, the drafts, and leave.
    onSettled: () => {
      queryClient.clear();
      dispatch(draftsCleared());
      router.replace('/login');
      router.refresh();
    },
  });
}
