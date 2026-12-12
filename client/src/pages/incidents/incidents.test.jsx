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
  commitSha: 'a1b2c3d4e5f60718293a4b5c6d7e8f9012345678',
  deployedAt: '2026-12-10T11:20:00.000Z',
  leadTimeSeconds: 3600,
  isHotfix: false,
  ...overrides,
});

const incident = (overrides = {}) => ({
  id: '64b7f0c2a1b2c3d4e5f60bb1',
  title: 'Card payments return 500',
  severity: 'sev1',
  status: 'open',
  environment: 'production',
  description: null,
  startedAt: '2026-12-10T12:00:00.000Z',
  resolvedAt: null,
  durationSeconds: null,
  causedByDeploymentId: null,
  ...overrides,
});

const page = (items, meta = {}) => ({
  data: items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: 1, ...meta },
});

const route = `/projects/${project.id}/incidents`;

function mockProjectAndDeployments(deployments = [deployment()]) {
  const deploymentRequests = [];
  server.use(
    http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: project })),
    http.get('*/api/v1/projects/:id/deployments', ({ request }) => {
      const url = new URL(request.url);
      deploymentRequests.push(url.search);
      const environment = url.searchParams.get('environment');
      return HttpResponse.json(page(deployments.filter((d) => d.environment === environment)));
    }),
    http.get('*/api/v1/projects/:id/deployments/:deploymentId', ({ params }) => {
      const found = deployments.find((d) => d.id === params.deploymentId);
      return found
        ? HttpResponse.json({ data: found })
        : HttpResponse.json(
            { error: { code: 'NOT_FOUND', message: 'Not found' } },
            { status: 404 },
          );
    }),
  );
  return deploymentRequests;
}

describe('Incidents page', () => {
  it('lists incidents with severity, and how long resolved ones lasted', async () => {
    mockProjectAndDeployments();
    server.use(
      http.get('*/api/v1/projects/:id/incidents', () =>
        HttpResponse.json(
          page([
            incident(),
            incident({
              id: 'i2',
              title: 'Slow search',
              severity: 'sev3',
              status: 'resolved',
              startedAt: '2026-12-03T12:00:00.000Z',
              resolvedAt: '2026-12-03T13:20:00.000Z',
              durationSeconds: 80 * 60,
            }),
          ]),
        ),
      ),
    );
    renderWithProviders(<App />, { route });

    await screen.findByText('Card payments return 500');
    // Rows with cells are incidents; the others are the header and day headings.
    const rows = screen
      .getAllByRole('row')
      .filter((row) => within(row).queryAllByRole('cell').length);
    expect(rows).toHaveLength(2);
    // A week apart, yet under one heading: incidents are sparse, so they group by month.
    expect(screen.getAllByRole('columnheader', { name: /2026/ })).toHaveLength(1);
    expect(within(rows[0]).getByText('Card payments return 500')).toBeInTheDocument();
    expect(within(rows[0]).getByText('SEV1')).toBeInTheDocument();
    // Once in the status column and once under the title for phones; CSS shows only one.
    expect(within(rows[0]).getAllByText('Open')).toHaveLength(2);
    expect(within(rows[1]).getByText('SEV3')).toBeInTheDocument();
    expect(within(rows[1]).getByText('Resolved after 1h 20m')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Incidents' })).toHaveAttribute('aria-current', 'page');
  });

  it('sends the filters to the API, and says so when nothing matches', async () => {
    mockProjectAndDeployments();
    const requested = [];
    server.use(
      http.get('*/api/v1/projects/:id/incidents', ({ request }) => {
        const url = new URL(request.url);
        requested.push(url.search);
        return HttpResponse.json(page(url.searchParams.has('severity') ? [] : [incident()]));
      }),
    );
    renderWithProviders(<App />, { route });

    await screen.findByText('Card payments return 500');
    await userEvent.selectOptions(screen.getByLabelText('Status'), 'open');
    await userEvent.selectOptions(screen.getByLabelText('Severity'), 'sev4');

    expect(
      await screen.findByRole('heading', { name: 'No incidents match these filters' }),
    ).toBeInTheDocument();
    expect(requested).toEqual([
      '?page=1&limit=20',
      '?status=open&page=1&limit=20',
      '?status=open&severity=sev4&page=1&limit=20',
    ]);
  });

  it('explains what an incident is when there are none', async () => {
    mockProjectAndDeployments();
    server.use(http.get('*/api/v1/projects/:id/incidents', () => HttpResponse.json(page([]))));
    renderWithProviders(<App />, { route });

    expect(
      await screen.findByRole('heading', { name: 'No incidents recorded' }),
    ).toBeInTheDocument();
  });
});

describe('Opening an incident', () => {
  it('checks the title in the browser before sending anything', async () => {
    mockProjectAndDeployments();
    let posted = false;
    server.use(
      http.get('*/api/v1/projects/:id/incidents', () => HttpResponse.json(page([]))),
      http.post('*/api/v1/projects/:id/incidents', () => {
        posted = true;
        return HttpResponse.json({ data: incident() }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Open incident' }));
    const form = screen.getByRole('region', { name: 'Open an incident' });
    await userEvent.click(within(form).getByRole('button', { name: 'Open incident' }));

    expect(within(form).getByLabelText('Title')).toHaveAccessibleDescription('Title is required');
    expect(posted).toBe(false);
  });

  it('links a recent deployment from the chosen environment and refreshes the list', async () => {
    const staging = deployment({
      id: '64b7f0c2a1b2c3d4e5f60aa2',
      environment: 'staging',
      commitSha: 'feedbeef00000000000000000000000000000000',
    });
    const deploymentRequests = mockProjectAndDeployments([deployment(), staging]);
    let sent;
    server.use(
      http.get('*/api/v1/projects/:id/incidents', () =>
        HttpResponse.json(page(sent ? [incident()] : [])),
      ),
      http.post('*/api/v1/projects/:id/incidents', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ data: incident() }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Open incident' }));
    const form = screen.getByRole('region', { name: 'Open an incident' });
    const picker = within(form).getByLabelText('Caused by deployment');

    // The picker offers production deployments first. Changing the environment clears the
    // choice, because a deployment to production cannot cause an incident in staging.
    await userEvent.selectOptions(
      picker,
      await within(picker).findByRole('option', { name: /a1b2c3d/ }),
    );
    expect(picker).toHaveValue(deployment().id);
    await userEvent.selectOptions(within(form).getByLabelText('Environment'), 'staging');
    expect(picker).toHaveValue('');
    await userEvent.selectOptions(
      picker,
      await within(picker).findByRole('option', { name: /feedbee/ }),
    );

    await userEvent.type(within(form).getByLabelText('Title'), '  Login loop  ');
    await userEvent.selectOptions(within(form).getByLabelText('Severity'), 'sev3');
    await userEvent.click(within(form).getByRole('button', { name: 'Open incident' }));

    expect(await screen.findByText('Card payments return 500')).toBeInTheDocument();
    expect(sent).toEqual({
      title: 'Login loop',
      severity: 'sev3',
      environment: 'staging',
      causedByDeploymentId: staging.id,
    });
    expect(deploymentRequests).toContain('?environment=staging&page=1&limit=20');
    expect(screen.queryByRole('region', { name: 'Open an incident' })).not.toBeInTheDocument();
  });
});

describe('Incident details', () => {
  it('resolves, links the cause, reopens, and deletes only after confirming', async () => {
    mockProjectAndDeployments();
    let current = incident();
    const patches = [];
    let deleted = false;
    server.use(
      http.get('*/api/v1/projects/:id/incidents', () =>
        HttpResponse.json(page(deleted ? [] : [current])),
      ),
      http.patch('*/api/v1/projects/:id/incidents/:incidentId', async ({ request }) => {
        const changes = await request.json();
        patches.push(changes);
        current = { ...current, ...changes };
        current.status = current.resolvedAt ? 'resolved' : 'open';
        current.durationSeconds = current.resolvedAt ? 300 : null;
        return HttpResponse.json({ data: current });
      }),
      http.delete('*/api/v1/projects/:id/incidents/:incidentId', () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Details' }));
    expect(screen.getByText(/No deployment linked/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Resolve now' }));
    expect(await screen.findByText('Resolved after 5m')).toBeInTheDocument();
    expect(Date.parse(patches[0].resolvedAt)).not.toBeNaN();

    const picker = screen.getByLabelText('Caused by deployment');
    await userEvent.selectOptions(
      picker,
      await within(picker).findByRole('option', { name: /a1b2c3d/ }),
    );
    expect(await screen.findByText(/Caused by the deployment of/)).toHaveTextContent('a1b2c3d');

    await userEvent.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(await screen.findByRole('button', { name: 'Resolve now' })).toBeInTheDocument();
    expect(patches.slice(1)).toEqual([
      { causedByDeploymentId: deployment().id },
      { resolvedAt: null },
    ]);

    await userEvent.click(screen.getByRole('button', { name: 'Delete incident' }));
    await userEvent.click(screen.getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('button', { name: 'Yes, delete' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete incident' }));
    expect(deleted).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(
      await screen.findByRole('heading', { name: 'No incidents recorded' }),
    ).toBeInTheDocument();
    const notifications = screen.getByRole('region', { name: 'Notifications' });
    expect(await within(notifications).findByText('Incident deleted')).toBeInTheDocument();
  });

  it('puts open incidents on top as alarms, over the last 30 days by severity', async () => {
    mockProjectAndDeployments();
    const patches = [];
    server.use(
      http.get('*/api/v1/projects/:id/incidents', () => HttpResponse.json(page([incident()]))),
      http.get('*/api/v1/projects/:id/incidents/summary', () =>
        HttpResponse.json({
          data: {
            days: 30,
            bySeverity: [
              {
                severity: 'sev1',
                count: 1,
                open: 1,
                medianRecoverySeconds: null,
                fromDeployment: 0,
              },
              {
                severity: 'sev2',
                count: 2,
                open: 0,
                medianRecoverySeconds: 5400,
                fromDeployment: 1,
              },
              {
                severity: 'sev3',
                count: 0,
                open: 0,
                medianRecoverySeconds: null,
                fromDeployment: 0,
              },
              {
                severity: 'sev4',
                count: 0,
                open: 0,
                medianRecoverySeconds: null,
                fromDeployment: 0,
              },
            ],
            open: [incident()],
          },
        }),
      ),
      http.patch('*/api/v1/projects/:id/incidents/:incidentId', async ({ request }) => {
        patches.push(await request.json());
        return HttpResponse.json({ data: incident({ status: 'resolved' }) });
      }),
    );
    renderWithProviders(<App />, { route });

    const alarm = await screen.findByRole('region', {
      name: 'Open incident: Card payments return 500',
    });
    expect(alarm).toHaveTextContent('No deployment is linked yet.');

    const table = screen.getByRole('table', { name: 'At a glance, last 30 days' });
    const sev2 = within(table).getByRole('row', { name: /SEV2/ });
    expect(sev2).toHaveTextContent('SEV2201h 30m1 of 2');

    await userEvent.click(within(alarm).getByRole('button', { name: 'Link a deployment' }));
    await userEvent.selectOptions(
      within(alarm).getByLabelText('Caused by deployment'),
      deployment().id,
    );
    await userEvent.click(within(alarm).getByRole('button', { name: 'Mark resolved' }));
    await waitFor(() => expect(patches).toHaveLength(2));
    expect(patches[0]).toEqual({ causedByDeploymentId: deployment().id });
    expect(patches[1]).toEqual({ resolvedAt: expect.any(String) });
  });

  it('filters by environment, pages through results, and clears the filters', async () => {
    mockProjectAndDeployments();
    const requested = [];
    server.use(
      http.get('*/api/v1/projects/:id/incidents', ({ request }) => {
        const url = new URL(request.url);
        requested.push(url.search);
        const pageNumber = Number(url.searchParams.get('page'));
        return HttpResponse.json(
          page([incident({ id: `i${pageNumber}` })], {
            page: pageNumber,
            total: 30,
            totalPages: 2,
          }),
        );
      }),
    );
    renderWithProviders(<App />, { route });

    expect(await screen.findByText('Page 1 of 2 · 30 incidents')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Page 2 of 2 · 30 incidents')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText('Environment'), 'staging');
    expect(await screen.findByText('Page 1 of 2 · 30 incidents')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(screen.getByLabelText('Environment')).toHaveValue(''));
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2 · 30 incidents')).toBeInTheDocument();

    // The unfiltered first page is still cached, so clearing needs no new request.
    expect(requested).toEqual([
      '?page=1&limit=20',
      '?page=2&limit=20',
      '?environment=staging&page=1&limit=20',
    ]);
  });
});
