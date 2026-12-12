import { useQuery } from '@tanstack/react-query';
import { apiFetch } from './client.js';

/** The demo storefront's last 30 days, for the front page's hero. Public; no sign-in. */
export function useShowcase() {
  return useQuery({
    queryKey: ['showcase'],
    queryFn: ({ signal }) => apiFetch('/api/v1/showcase', { signal }).then((res) => res.data),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}
