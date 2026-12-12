import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';

const project = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Payments API',
  slug: 'payments-api',
  description: null,
  repoUrl: null,
  environments: ['production', 'staging'],
};

describe('First-run flow', () => {
  it('goes from one question to the first deployment', async () => {
    const user = userEvent.setup();
    const requests = { project: null, keys: 0, deployments: [] };
    let deployed = null;
    server.use(
      http.post('*/api/v1/projects', async ({ request }) => {
        requests.project = await request.json();
        return HttpResponse.json({ data: project }, { status: 201 });
      }),
      http.post('*/api/v1/projects/:id/api-keys', () => {
        requests.keys += 1;
        return HttpResponse.json(
          { data: { id: 'k1', name: 'GitHub Actions', key: 'bfr_live_secret123' } },
          { status: 201 },
        );
      }),
      http.get('*/api/v1/projects/:id/deployments', () =>
        HttpResponse.json({
          data: deployed ? [deployed] : [],
          meta: { page: 1, limit: 1, total: deployed ? 1 : 0, totalPages: 1 },
        }),
      ),
      http.post('*/api/v1/projects/:id/deployments', async ({ request }) => {
        const body = await request.json();
        requests.deployments.push(body);
        deployed = {
          id: 'd1',
          environment: body.environment,
          status: 'success',
          commitSha: null,
          leadTimeSeconds: null,
          deployedAt: new Date().toISOString(),
        };
        return HttpResponse.json({ data: deployed }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route: '/welcome' });

    // 1. One question; the answer sets a goal one level up.
    await screen.findByRole('heading', { name: 'How often does your team ship today?' });
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: /Weekly/ }));
    expect(screen.getByText(/Your first goal/)).toHaveTextContent(
      'Your first goal: ship daily. That is the Elite line for deployment frequency.',
    );
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    // 2. Name it; production and staging are on, preview is off.
    await user.type(screen.getByLabelText('Name'), 'Payments API');
    expect(screen.getByRole('button', { name: 'preview' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(requests.project).toEqual({
      name: 'Payments API',
      environments: ['production', 'staging'],
    });

    // 3. One key, made for you, and the step to paste.
    expect(await screen.findByLabelText('New API key')).toHaveTextContent('bfr_live_secret123');
    expect(requests.keys).toBe(1);
    expect(screen.getByLabelText('GitHub Actions step')).toHaveTextContent(
      'Report deployment to Bifrost',
    );
    await user.click(screen.getByRole('button', { name: 'I added it' }));

    // 4. Listening, with the checklist.
    const checklist = screen.getByRole('region', { name: 'Getting started' });
    expect(within(checklist).getByText('Receive the first deployment')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Record a test deployment/ }));
    expect(requests.deployments).toEqual([{ environment: 'production', status: 'success' }]);

    // 5. It arrives, and the flow celebrates it.
    expect(
      await screen.findByRole('heading', { name: 'Your first deployment crossed the bridge' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your goal is to/)).toHaveTextContent('Your goal is to ship daily.');
    expect(screen.getByRole('link', { name: 'Open the dashboard' })).toHaveAttribute(
      'href',
      `/projects/${project.id}`,
    );
  });
});
