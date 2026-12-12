import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from './client.js';
import { projectKeys, useRefreshProjectData } from './projects.js';
import { toQueryString } from './queryString.js';

// Everything that belongs to a project lives under its key, so one invalidation can refresh
// a project's deployments, incidents and metrics together.
export const deploymentKeys = {
  all: (projectId) => [...projectKeys.detail(projectId), 'deployments'],
  list: (projectId, filters) => [...deploymentKeys.all(projectId), filters],
};

/** One page of deployments, newest first. Keeps showing the old page while the next loads. */
export function useDeployments(projectId, filters) {
  return useQuery({
    queryKey: deploymentKeys.list(projectId, filters),
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments?${toQueryString(filters)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** One deployment, e.g. the one an incident blames. Skipped while deploymentId is empty. */
export function useDeployment(projectId, deploymentId) {
  return useQuery({
    queryKey: [...deploymentKeys.all(projectId), 'one', deploymentId],
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments/${deploymentId}`, { signal }).then(
        (res) => res.data,
      ),
    enabled: Boolean(deploymentId),
  });
}

/**
 * What happened after one deployment: the incidents it caused and how it recovered. Loaded
 * when its row is opened.
 */
export function useDeploymentStory(projectId, deploymentId) {
  return useQuery({
    queryKey: [...deploymentKeys.all(projectId), 'story', deploymentId],
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments/${deploymentId}/story`, {
        signal,
      }).then((res) => res.data),
  });
}

// A change to deployments changes the metrics, and deleting one unlinks its incidents,
// so every mutation refreshes the project's data.
export function useCreateDeployment(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: (input) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments`, { method: 'POST', body: input }).then(
        (res) => res.data,
      ),
    onSuccess: refresh,
  });
}

export function useUpdateDeployment(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: ({ id, changes }) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments/${id}`, {
        method: 'PATCH',
        body: changes,
      }).then((res) => res.data),
    onSuccess: refresh,
  });
}

export function useDeleteDeployment(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: (id) =>
      apiFetch(`/api/v1/projects/${projectId}/deployments/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
