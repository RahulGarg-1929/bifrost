import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';

// A fake API at the network level: components and apiFetch run for real, only the
// HTTP responses are scripted. These are the default happy-path responses;
// a test overrides one with server.use(...) to simulate errors.
export const handlers = [
  http.get('*/readyz', () =>
    HttpResponse.json({ status: 'ready', commit: 'abc1234def5678901234567890abcdef1234567' }),
  ),
  http.get('*/api/v1/auth/me', () =>
    HttpResponse.json({
      data: {
        id: 'user-1',
        name: 'Rahul',
        email: 'rahul@example.com',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    }),
  ),
  http.get('*/api/v1/projects', () => HttpResponse.json({ data: [] })),
  http.get('*/api/v1/projects/overview', () => HttpResponse.json({ data: [] })),
  http.post('*/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
];

export const server = setupServer(...handlers);
