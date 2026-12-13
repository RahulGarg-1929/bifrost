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

  it("puts the demo's real deployments on the dial and its numbers on the cards", async () => {
    signedOut();
    const HOUR = 3600;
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
            total: 4,
            metrics: {
              deploymentFrequency: { total: 4, perWeek: 0.9 },
              changeLeadTime: { medianSeconds: 6 * HOUR, sampleSize: 4 },
              changeFailRate: { rate: 0.25, failed: 1, total: 4 },
              failedDeploymentRecoveryTime: { medianSeconds: HOUR, recovered: 1, unresolved: 0 },
              deploymentReworkRate: { rate: 0.25, rework: 1, total: 4 },
            },
            deployments: [
              { deployedAt: '2026-12-01T10:00:00Z', failed: false, isHotfix: false },
              { deployedAt: '2026-12-05T10:00:00Z', failed: true, isHotfix: false },
              { deployedAt: '2026-12-05T12:00:00Z', failed: false, isHotfix: true },
              { deployedAt: '2026-12-06T12:00:00Z', failed: false, isHotfix: false },
            ],
          },
        }),
      ),
    );
    renderWithProviders(<App />, { route: '/' });

    expect(
      await screen.findByText('4 real deployments from the demo, last 30 days'),
    ).toBeInTheDocument();
    // The hero dial opens on failures: one tick per deployment, the fail rate in the middle.
    const dials = screen.getAllByRole('img', { name: /4 deployments/ });
    expect(dials[0].querySelectorAll('[data-tick]')).toHaveLength(4);
    expect(within(dials[0]).getByText('25.0%')).toBeInTheDocument();
    // The weakest metric is the card that says so.
    expect(
      screen.getByText(/1 of 4 deployments failed\. This is the one to fix\./),
    ).toBeInTheDocument();
    // The manifesto works out "one in four" from the same numbers.
    expect(screen.getByText('four')).toBeInTheDocument();
  });

  it('opens one question at a time', async () => {
    signedOut();
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/' });

    const first = await screen.findByRole('button', {
      name: 'What counts as a failed deployment?',
    });
    const second = screen.getByRole('button', { name: 'Do I need to change my pipeline?' });
    expect(first).toHaveAttribute('aria-expanded', 'true');
    await user.click(second);
    expect(second).toHaveAttribute('aria-expanded', 'true');
    expect(first).toHaveAttribute('aria-expanded', 'false');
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
