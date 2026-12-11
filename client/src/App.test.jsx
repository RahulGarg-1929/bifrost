import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from './App.jsx';
import { renderWithProviders } from './test/render.jsx';
import { server } from './test/server.js';

describe('App', () => {
  it('shows that the API is ready, with the running commit', async () => {
    renderWithProviders(<App />);

    expect(screen.getByRole('heading', { name: 'Bifrost' })).toBeInTheDocument();
    expect(await screen.findByText('API and database are ready')).toBeInTheDocument();
    expect(screen.getByText('commit abc1234')).toBeInTheDocument();
  });

  it("shows the server's message when the API is not ready", async () => {
    server.use(
      http.get('*/readyz', () =>
        HttpResponse.json(
          { error: { code: 'SERVICE_UNAVAILABLE', message: 'Database is not reachable' } },
          { status: 503 },
        ),
      ),
    );

    renderWithProviders(<App />);

    expect(
      await screen.findByText('API unavailable: Database is not reachable'),
    ).toBeInTheDocument();
  });

  it('shows a not-found page for unknown routes', () => {
    renderWithProviders(<App />, { route: '/no-such-page' });

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
