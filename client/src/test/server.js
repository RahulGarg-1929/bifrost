import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

// A fake API at the network level: components and apiFetch run for real, only the
// HTTP responses are scripted. These are the default happy-path responses;
// a test overrides one with server.use(...) to simulate errors.
export const handlers = [
  http.get('*/readyz', () => HttpResponse.json({ status: 'ready', commit: 'abc1234' })),
];

export const server = setupServer(...handlers);
