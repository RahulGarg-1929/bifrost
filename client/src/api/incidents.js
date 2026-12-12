import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { apiFetch } from './client.js';
import { projectKeys, useRefreshProjectData } from './projects.js';
import { toQueryString } from './queryString.js';

export const incidentKeys = {
  all: (projectId) => [...projectKeys.detail(projectId), 'incidents'],
  list: (projectId, filters) => [...incidentKeys.all(projectId), filters],
};

/** One page of incidents, newest first. Keeps showing the old page while the next loads. */
export function useIncidents(projectId, filters) {
  return useQuery({
    queryKey: incidentKeys.list(projectId, filters),
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/incidents?${toQueryString(filters)}`, { signal }),
    placeholderData: keepPreviousData,
  });
}

/** The last 30 days by severity, and every open incident (GET /incidents/summary). */
export function useIncidentSummary(projectId) {
  return useQuery({
    queryKey: [...incidentKeys.all(projectId), 'summary'],
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/incidents/summary`, { signal }).then(
        (res) => res.data,
      ),
  });
}

// Incidents feed change fail rate and recovery time, so every change refreshes the
// project's data, metrics included.
export function useCreateIncident(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: (input) =>
      apiFetch(`/api/v1/projects/${projectId}/incidents`, { method: 'POST', body: input }).then(
        (res) => res.data,
      ),
    onSuccess: refresh,
  });
}

export function useUpdateIncident(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: ({ id, changes }) =>
      apiFetch(`/api/v1/projects/${projectId}/incidents/${id}`, {
        method: 'PATCH',
        body: changes,
      }).then((res) => res.data),
    onSuccess: refresh,
  });
}

export function useDeleteIncident(projectId) {
  const refresh = useRefreshProjectData(projectId);
  return useMutation({
    mutationFn: (id) =>
      apiFetch(`/api/v1/projects/${projectId}/incidents/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}
