import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client.js';
import { projectKeys } from './projects.js';

export const apiKeyKeys = {
  all: (projectId) => [...projectKeys.detail(projectId), 'api-keys'],
};

/** The project's API keys, newest first. Revoked keys stay in the list, marked as revoked. */
export function useApiKeys(projectId) {
  return useQuery({
    queryKey: apiKeyKeys.all(projectId),
    queryFn: ({ signal }) =>
      apiFetch(`/api/v1/projects/${projectId}/api-keys`, { signal }).then((res) => res.data),
  });
}

/**
 * Creates a key. The response is the only time the full key is ever sent, so the caller
 * shows it from the mutation result, and nothing keeps it in the query cache.
 */
export function useCreateApiKey(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input) =>
      apiFetch(`/api/v1/projects/${projectId}/api-keys`, { method: 'POST', body: input }).then(
        (res) => res.data,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: apiKeyKeys.all(projectId) }),
  });
}

export function useRevokeApiKey(projectId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (keyId) =>
      apiFetch(`/api/v1/projects/${projectId}/api-keys/${keyId}`, { method: 'DELETE' }).then(
        (res) => res.data,
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: apiKeyKeys.all(projectId) }),
  });
}
