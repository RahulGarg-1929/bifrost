import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client.js';

// Retrying a 4xx never helps (the request itself is wrong, or the user is logged out),
// so only network errors and 5xx responses are retried, at most twice.
export function shouldRetry(failureCount, error) {
  const isClientError = error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !isClientError && failureCount < 2;
}

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: shouldRetry,
        refetchOnWindowFocus: false,
      },
    },
  });
}
