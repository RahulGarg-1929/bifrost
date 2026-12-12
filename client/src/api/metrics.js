import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { apiFetch } from './client.js';
import { projectKeys } from './projects.js';
import { toQueryString } from './queryString.js';

// Under the project's key, so useRefreshProjectData refreshes the metrics whenever a
// deployment or incident changes.
export const metricKeys = {
  all: (projectId) => [...projectKeys.detail(projectId), 'metrics'],
  window: (projectId, params) => [...metricKeys.all(projectId), params],
};

/**
 * DORA metrics for one environment over the last `days` days, with the same numbers for the
 * window before it and a daily series. Keeps showing the old numbers while new ones load.
 */
export function useProjectMetrics(projectId, { days, environment }) {
  return useQuery({
    queryKey: metricKeys.window(projectId, { days, environment }),
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/metrics?${toQueryString({ days, environment })}`, {
        signal,
      }).then((res) => res.data),
    placeholderData: keepPreviousData,
  });
}
