import { DEMO_ACCOUNT } from '@bifrost/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';

const signedOut = () =>
  server.use(
    http.get('*/api/v1/auth/me', () =>
      HttpResponse.json(
        { error: { code: 'UNAUTHENTICATED', message: 'Sign in' } },
        { status: 401 },
      ),
    ),
  );

describe('Home page', () => {
  it('introduces Bifrost to signed-out visitors, with ways in', async () => {
    signedOut();
    renderWithProviders(<App />, { route: '/' });

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Every deploy crosses the bridge.',
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'How it works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'The five DORA metrics' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register',
    );
    expect(screen.getByText(/ingest\/deployments/)).toBeInTheDocument();
    // Still the signed-out page once /me has answered.
    await waitFor(() => expect(screen.getByText('Explore the live demo')).toBeInTheDocument());
  });

  it("draws the demo's real deployments on the bridge", async () => {
    signedOut();
    server.use(
      http.get('*/api/v1/showcase', () =>
        HttpResponse.json({
          data: {
            name: 'Storefront Web',
            slug: 'storefront-web',
            environment: 'production',
            days: 30,
            level: 'medium',
            failed: 1,
            total: 3,
            deployments: [
              { deployedAt: '2026-12-01T10:00:00Z', failed: false, isHotfix: false },
              { deployedAt: '2026-12-05T10:00:00Z', failed: true, isHotfix: false },
              { deployedAt: '2026-12-05T12:00:00Z', failed: false, isHotfix: true },
            ],
          },
        }),
      ),
    );
    renderWithProviders(<App />, { route: '/' });

    const bridge = await screen.findByRole('img', {
      name: '3 deployments of Storefront Web drawn as dots on an arc, 1 of them failed',
    });
    expect(bridge.querySelectorAll('circle')).toHaveLength(3);
    expect(screen.getByText('1 of 3 failed')).toBeInTheDocument();
  });

  it('shows the DORA levels lowest first, with what each one takes', async () => {
    signedOut();
    renderWithProviders(<App />, { route: '/' });

    const scale = await screen.findByRole('list', { name: 'DORA levels, lowest first' });
    const levels = within(scale).getAllByRole('listitem');
    expect(levels).toHaveLength(4);
    ['Low', 'Medium', 'High', 'Elite'].forEach((name, index) =>
      expect(levels[index]).toHaveTextContent(new RegExp(`^${name}`)),
    );
    expect(levels[3]).toHaveTextContent('recovers within the hour');
  });

  it('logs in as the demo user with one click and opens their projects', async () => {
    signedOut();
    let sent;
    server.use(
      http.post('*/api/v1/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          data: { id: 'demo', name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email },
        });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/' });

    await user.click(await screen.findByRole('button', { name: 'Explore the live demo' }));

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(sent).toEqual({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });
  });

  it('shows why the demo could not be opened', async () => {
    signedOut();
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'RATE_LIMITED', message: 'Too many attempts. Try again later.' } },
          { status: 429 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/' });

    await user.click(await screen.findByRole('button', { name: 'Explore the live demo' }));

    expect(await screen.findByText('Could not open the demo')).toBeInTheDocument();
    expect(screen.getByText('Too many attempts. Try again later.')).toBeInTheDocument();
  });

  it('sends signed-in visitors straight to their projects', async () => {
    renderWithProviders(<App />, { route: '/' });
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
  });
});
