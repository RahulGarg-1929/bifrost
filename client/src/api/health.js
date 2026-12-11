import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './client.js';

// Pattern for every resource: a query key, a fetch function, and a hook that wraps both.
// Feature hooks (useProjects, useDeployments, useMetrics...) follow the same shape.
export const healthKeys = {
  all: ['health'],
};

export function useHealth() {
  return useQuery({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) => apiFetch('/readyz', { signal }),
  });
}
