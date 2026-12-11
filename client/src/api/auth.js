import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './client.js';

export const authKeys = {
  me: ['auth', 'me'],
};

export function useMe() {
  return useQuery({
    queryKey: authKeys.me,
    queryFn: ({ signal }) => apiFetch('/api/v1/auth/me', { signal }).then((res) => res.data),
  });
}

export function useRegister() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) =>
      apiFetch('/api/v1/auth/register', { method: 'POST', body: credentials }),
    onSuccess: ({ data }) => queryClient.setQueryData(authKeys.me, data),
  });
}

export function useLogin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) =>
      apiFetch('/api/v1/auth/login', { method: 'POST', body: credentials }),
    onSuccess: ({ data }) => queryClient.setQueryData(authKeys.me, data),
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch('/api/v1/auth/logout', { method: 'POST' }),
    onSuccess: () => queryClient.clear(),
  });
}
