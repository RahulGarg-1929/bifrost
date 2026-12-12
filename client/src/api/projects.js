import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client.js';

export const projectKeys = {
  all: ['projects'],
  list: () => [...projectKeys.all, 'list'],
  overview: () => [...projectKeys.all, 'overview'],
  detail: (projectId) => [...projectKeys.all, 'detail', projectId],
};

export function useProjects() {
  return useQuery({
    queryKey: projectKeys.list(),
    queryFn: ({ signal }) => apiFetch('/api/v1/projects', { signal }).then((res) => res.data),
  });
}

// Level, recent deployments and open incidents for every project, for the projects page.
export function useProjectsOverview() {
  return useQuery({
    queryKey: projectKeys.overview(),
    queryFn: ({ signal }) =>
      apiFetch('/api/v1/projects/overview', { signal }).then((res) => res.data),
  });
}

export function useProject(projectId) {
  return useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}`, { signal }).then((res) => res.data),
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input) =>
      apiFetch('/api/v1/projects', { method: 'POST', body: input }).then((res) => res.data),
    onSuccess: (project) => {
      // Seed the detail cache so the project page opens without a second request.
      queryClient.setQueryData(projectKeys.detail(project.id), project);
      return queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}

export function useUpdateProject(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (changes) =>
      apiFetch(`/api/v1/projects/${projectId}`, { method: 'PATCH', body: changes }).then(
        (res) => res.data,
      ),
    onSuccess: (project) => {
      queryClient.setQueryData(projectKeys.detail(projectId), project);
      return queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}

export function useDeleteProject(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch(`/api/v1/projects/${projectId}`, { method: 'DELETE' }),
    onSuccess: () => {
      // Everything under this project (deployments, incidents, keys, metrics) is gone too.
      queryClient.removeQueries({ queryKey: projectKeys.detail(projectId) });
      return queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    },
  });
}

/**
 * Returns a function that refreshes everything stored under a project (deployments,
 * incidents, metrics, keys) but not the project itself. Mutations call it on success.
 */
export function useRefreshProjectData(projectId) {
  const queryClient = useQueryClient();
  const prefix = projectKeys.detail(projectId);
  return () =>
    Promise.all([
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) =>
          queryKey.length > prefix.length && prefix.every((part, i) => queryKey[i] === part),
      }),
      // The projects page sums up every project's deployments and incidents.
      queryClient.invalidateQueries({ queryKey: projectKeys.overview() }),
    ]);
}
