import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';

const project = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Checkout API',
  slug: 'checkout-api',
  description: null,
  repoUrl: null,
  environments: ['staging', 'production'],
};

const deployment = (overrides = {}) => ({
  id: '64b7f0c2a1b2c3d4e5f60aa1',
  environment: 'production',
  status: 'success',
  source: 'ci',
  externalId: 'gh-101-1',
  commitSha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
  ref: 'main',
  url: 'https://github.com/acme/checkout/actions/runs/101',
  committedAt: '2026-12-10T08:00:00.000Z',
  deployedAt: '2026-12-10T11:20:00.000Z',
  leadTimeSeconds: 3 * 3600 + 20 * 60,
  isHotfix: false,
  ...overrides,
});

const page = (items, meta = {}) => ({
  data: items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: 1, ...meta },
});

const route = `/projects/${project.id}/deployments`;

function mockProject() {
  server.use(
    http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: project })),
  );
}

const deploymentRows = async () =>
  (await screen.findAllByRole('row')).filter((row) => within(row).queryAllByRole('cell').length);

describe('Deployments page', () => {
  it('lists deployments with status, short commit and lead time', async () => {
    mockProject();
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () =>
        HttpResponse.json(
          page([
            deployment(),
            deployment({
              id: 'b2',
              status: 'rolled_back',
              isHotfix: true,
              commitSha: null,
              leadTimeSeconds: null,
              source: 'manual',
            }),
          ]),
        ),
      ),
    );
    renderWithProviders(<App />, { route });

    // Rows with cells are deployments; the others are the header and day headings.
    await screen.findByText('a1b2c3d');
    const rows = await deploymentRows();
    expect(rows).toHaveLength(2);
    expect(screen.getAllByRole('columnheader', { name: /\w{3}, / })).toHaveLength(1);
    expect(within(rows[0]).getByText('Success')).toBeInTheDocument();
    expect(within(rows[0]).getByText('a1b2c3d')).toBeInTheDocument();
    expect(within(rows[0]).getByText('3h 20m')).toBeInTheDocument();
    expect(within(rows[0]).getByText('CI')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Rolled back')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Hotfix')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Manual')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Deployments' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('sends the filters and page to the API, and a new filter starts again at page 1', async () => {
    mockProject();
    const requested = [];
    server.use(
      http.get('*/api/v1/projects/:id/deployments', ({ request }) => {
        const url = new URL(request.url);
        requested.push(url.search);
        const pageNumber = Number(url.searchParams.get('page'));
        return HttpResponse.json(
          page([deployment({ id: `d${pageNumber}` })], {
            page: pageNumber,
            total: 41,
            totalPages: 3,
          }),
        );
      }),
    );
    renderWithProviders(<App />, { route });

    expect(await screen.findByText('Page 1 of 3 · 41 deployments')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 3 · 41 deployments')).toBeInTheDocument();

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'failed');
    expect(await screen.findByText('Page 1 of 3 · 41 deployments')).toBeInTheDocument();

    expect(requested).toEqual([
      '?page=1&limit=20',
      '?page=2&limit=20',
      '?status=failed&page=1&limit=20',
    ]);
  });

  it('explains how deployments arrive when there are none', async () => {
    mockProject();
    server.use(http.get('*/api/v1/projects/:id/deployments', () => HttpResponse.json(page([]))));
    renderWithProviders(<App />, { route });

    expect(await screen.findByRole('heading', { name: 'No deployments yet' })).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();
  });
});

describe('Recording a deployment', () => {
  it('sends a valid deployment with UTC times and refreshes the list', async () => {
    mockProject();
    let sent;
    let listRequests = 0;
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () => {
        listRequests += 1;
        return HttpResponse.json(page(sent ? [deployment()] : []));
      }),
      http.post('*/api/v1/projects/:id/deployments', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ data: deployment() }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Record deployment' }));
    const form = screen.getByRole('region', { name: 'Record a deployment' });
    expect(within(form).getByLabelText('Environment')).toHaveValue('production');
    await userEvent.selectOptions(within(form).getByLabelText('Status'), 'failed');
    await userEvent.type(within(form).getByLabelText('Commit SHA (optional)'), 'ABCDEF1');
    await userEvent.type(
      within(form).getByLabelText('Committed at (optional)'),
      '2026-12-10T08:00',
    );
    await userEvent.click(within(form).getByLabelText('Hotfix'));
    await userEvent.click(within(form).getByRole('button', { name: 'Record deployment' }));

    await waitFor(async () => expect(await deploymentRows()).toHaveLength(1));
    expect(sent).toEqual({
      environment: 'production',
      status: 'failed',
      commitSha: 'abcdef1',
      committedAt: new Date('2026-12-10T08:00').toISOString(),
      isHotfix: true,
    });
    expect(listRequests).toBe(2);
    expect(screen.queryByRole('region', { name: 'Record a deployment' })).not.toBeInTheDocument();
  });

  it('catches a commit after the deployment time before sending', async () => {
    mockProject();
    let posted = false;
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () => HttpResponse.json(page([]))),
      http.post('*/api/v1/projects/:id/deployments', () => {
        posted = true;
        return HttpResponse.json({ data: deployment() }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Record deployment' }));
    const form = screen.getByRole('region', { name: 'Record a deployment' });
    await userEvent.type(within(form).getByLabelText('Commit SHA (optional)'), 'not-a-sha');
    await userEvent.type(
      within(form).getByLabelText('Committed at (optional)'),
      '2026-12-10T12:00',
    );
    await userEvent.type(within(form).getByLabelText('Deployed at'), '2026-12-10T09:00');
    await userEvent.click(within(form).getByRole('button', { name: 'Record deployment' }));

    expect(within(form).getByLabelText('Commit SHA (optional)')).toHaveAccessibleDescription(
      'Must be a commit SHA (7 to 40 hex characters)',
    );
    expect(within(form).getByLabelText('Committed at (optional)')).toHaveAccessibleDescription(
      'Must not be after the deployment time',
    );
    expect(posted).toBe(false);
  });
});

describe('Deployment details', () => {
  it('changes the status and the hotfix flag, and deletes only after confirming', async () => {
    mockProject();
    let current = deployment();
    const patches = [];
    let deleted = false;
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () =>
        HttpResponse.json(page(deleted ? [] : [current])),
      ),
      http.patch('*/api/v1/projects/:id/deployments/:deploymentId', async ({ request }) => {
        const changes = await request.json();
        patches.push(changes);
        current = { ...current, ...changes };
        return HttpResponse.json({ data: current });
      }),
      http.delete('*/api/v1/projects/:id/deployments/:deploymentId', () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<App />, { route });

    const toggle = await screen.findByRole('button', { name: 'Details' });
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Open CI run' })).toHaveAttribute('href', current.url);

    // Pick the status select inside the details panel, not the filter above the table.
    const statusSelects = screen.getAllByLabelText('Status');
    await userEvent.selectOptions(statusSelects.at(-1), 'rolled_back');
    expect(await screen.findByText('Rolled back', { selector: 'span' })).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText('Hotfix'));
    expect(await screen.findByText('Hotfix', { selector: 'span' })).toBeInTheDocument();
    expect(patches).toEqual([{ status: 'rolled_back' }, { isHotfix: true }]);

    await userEvent.click(screen.getByRole('button', { name: 'Delete deployment' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('button', { name: 'Yes, delete' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete deployment' }));
    expect(deleted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(await screen.findByRole('heading', { name: 'No deployments yet' })).toBeInTheDocument();
    // The row is gone by the time the delete settles, and the toast must still show.
    const notifications = screen.getByRole('region', { name: 'Notifications' });
    expect(await within(notifications).findByText('Deployment deleted')).toBeInTheDocument();
  });

  it('tells the change story of a deployment that caused an incident', async () => {
    mockProject();
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () =>
        HttpResponse.json(page([deployment({ causedIncidents: 1 })])),
      ),
      http.get('*/api/v1/projects/:id/deployments/:deploymentId/story', () =>
        HttpResponse.json({
          data: {
            failed: true,
            incidents: [
              {
                id: 'i1',
                title: 'Broken layout on Safari',
                severity: 'sev3',
                startedAt: '2026-12-10T11:32:00.000Z',
                resolvedAt: '2026-12-10T12:56:00.000Z',
              },
            ],
            recoverySeconds: 84 * 60,
            fixedBy: {
              id: 'd2',
              commitSha: 'c9a7caa1234',
              deployedAt: '2026-12-10T12:40:00.000Z',
              isHotfix: true,
            },
          },
        }),
      ),
    );
    renderWithProviders(<App />, { route });

    expect(await screen.findByText('Caused an incident')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Details' }));
    const story = (await screen.findByRole('heading', { name: 'Change story' })).nextElementSibling;
    const steps = within(story)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(steps).toEqual([
      expect.stringMatching(/^Committed/),
      '3h 20m lead time',
      expect.stringMatching(/^Deployed/),
      '12m later',
      expect.stringMatching(/^Incident opened.*SEV3 · Broken layout on Safari$/),
      'hotfix c9a7caa',
      expect.stringMatching(/^Recovered.*1h 24m to recover$/),
    ]);
  });

  it('says when a deployment shipped cleanly', async () => {
    mockProject();
    server.use(
      http.get('*/api/v1/projects/:id/deployments', () => HttpResponse.json(page([deployment()]))),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    expect(await screen.findByText('No incident linked. Shipped cleanly.')).toBeInTheDocument();
  });

  it('goes back a page, and clears every filter at once', async () => {
    mockProject();
    const requested = [];
    server.use(
      http.get('*/api/v1/projects/:id/deployments', ({ request }) => {
        const url = new URL(request.url);
        requested.push(url.search);
        const pageNumber = Number(url.searchParams.get('page'));
        return HttpResponse.json(
          page([deployment({ id: `d${pageNumber}` })], {
            page: pageNumber,
            total: 41,
            totalPages: 3,
          }),
        );
      }),
    );
    renderWithProviders(<App />, { route: `${route}?environment=staging&status=failed&page=2` });

    expect(await screen.findByText('Page 2 of 3 · 41 deployments')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(await screen.findByText('Page 1 of 3 · 41 deployments')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(requested.at(-1)).toBe('?page=1&limit=20'));
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Environment')).toHaveValue('');
    expect(screen.getByLabelText('Status')).toHaveValue('');
    expect(requested).toEqual([
      '?environment=staging&status=failed&page=2&limit=20',
      '?environment=staging&status=failed&page=1&limit=20',
      '?page=1&limit=20',
    ]);
  });
});
