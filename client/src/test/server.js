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
  // The front page's hero; the demo is not seeded in tests unless a test says so.
  http.get('*/api/v1/showcase', () =>
    HttpResponse.json({ error: { code: 'NOT_FOUND', message: 'Not set up' } }, { status: 404 }),
  ),
  // The incidents page's summary: nothing in the last 30 days, nothing open.
  http.get('*/api/v1/projects/:id/incidents/summary', () =>
    HttpResponse.json({
      data: {
        days: 30,
        bySeverity: ['sev1', 'sev2', 'sev3', 'sev4'].map((severity) => ({
          severity,
          count: 0,
          open: 0,
          medianRecoverySeconds: null,
          fromDeployment: 0,
        })),
        open: [],
      },
    }),
  ),
  // An opened deployment row asks what happened next; by default, nothing went wrong.
  http.get('*/api/v1/projects/:id/deployments/:deploymentId/story', () =>
    HttpResponse.json({
      data: { failed: false, incidents: [], recoverySeconds: null, fixedBy: null },
    }),
  ),
  http.post('*/api/v1/auth/logout', () => new HttpResponse(null, { status: 204 })),
];

export const server = setupServer(...handlers);
