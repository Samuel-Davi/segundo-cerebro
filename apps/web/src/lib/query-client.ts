import { QueryClient } from '@tanstack/react-query';
import { ApiRequestError } from './api-client';

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: true,
        // Client errors will not fix themselves; only retry transient failures.
        retry: (failureCount, error) =>
          failureCount < 2 &&
          !(error instanceof ApiRequestError && error.status >= 400 && error.status < 500),
      },
      mutations: { retry: false },
    },
  });
}

/** Central query key factory: one place to see (and invalidate) server state. */
export const queryKeys = {
  me: ['auth', 'me'] as const,
  authConfig: ['auth', 'config'] as const,
  themes: ['themes'] as const,
  references: ['references'] as const,
  suggestionStatus: ['suggestion-status'] as const,
  learnings: {
    all: ['learnings'] as const,
    list: (filters: object) => ['learnings', 'list', filters] as const,
    detail: (id: string) => ['learnings', 'detail', id] as const,
    stats: ['learnings', 'stats'] as const,
  },
  projects: {
    all: ['projects'] as const,
    list: ['projects', 'list'] as const,
    // Under projects: it shows their names and stamps, so whatever refreshes them refreshes it.
    portfolio: ['projects', 'portfolio'] as const,
    detail: (id: string) => ['projects', 'detail', id] as const,
  },
  opportunities: {
    all: ['opportunities'] as const,
    list: ['opportunities', 'list'] as const,
    detail: (id: string) => ['opportunities', 'detail', id] as const,
  },
};
