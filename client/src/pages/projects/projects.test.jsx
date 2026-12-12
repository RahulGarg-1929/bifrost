import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';
import { parseEnvironments } from './environments.js';

const checkout = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Checkout API',
  slug: 'checkout-api',
  description: 'Payments and orders',
  repoUrl: 'https://github.com/acme/checkout',
  environments: ['staging', 'production'],
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};

const listProjects = (projects) =>
  http.get('*/api/v1/projects', () => HttpResponse.json({ data: projects }));

const getProject = (project) =>
  http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: project }));

describe('Projects page', () => {
  it('lists the projects with their environments, linking to each one', async () => {
    server.use(listProjects([checkout]));
    renderWithProviders(<App />, { route: '/projects' });

    // The sidebar links to the project too; this test is about the card on the page.
    await screen.findByRole('heading', { name: 'Projects' });
    const link = await within(screen.getByRole('main')).findByRole('link', {
      name: /Checkout API/,
    });
    expect(link).toHaveAttribute('href', `/projects/${checkout.id}`);
    expect(within(link).getByText('checkout-api')).toBeInTheDocument();
    const environments = within(link).getByRole('list', { name: 'Environments' });
    expect(
      within(environments)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['staging', 'production']);
  });

  it("sums up each project's health from the overview", async () => {
    server.use(
      listProjects([checkout]),
      http.get('*/api/v1/projects/overview', () =>
        HttpResponse.json({
          data: [
            {
              projectId: checkout.id,
              environment: 'production',
              days: 30,
              level: 'medium',
              constraint: 'changeFailRate',
              deployments: 42,
              series: [{ date: '2026-12-12', deployments: 2, failed: 1 }],
              lastDeployment: {
                environment: 'production',
                status: 'failed',
                commitSha: 'abcdef1234',
                deployedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
              },
              openIncidents: 2,
            },
          ],
        }),
      ),
    );
    renderWithProviders(<App />, { route: '/projects' });

    await screen.findByRole('heading', { name: 'Projects' });
    const card = await within(screen.getByRole('main')).findByRole('link', {
      name: /Checkout API/,
    });
    expect(await within(card).findByText('Medium')).toBeInTheDocument();
    expect(within(card).getByText(/production deployments in 30 days/)).toHaveTextContent(
      '42 production deployments in 30 days',
    );
    expect(within(card).getByText('Focus: change fail rate')).toBeInTheDocument();
    expect(within(card).getByText('Failed')).toBeInTheDocument();
    expect(within(card).getByText('abcdef1')).toBeInTheDocument();
    expect(within(card).getByText('3 hours ago')).toBeInTheDocument();
    expect(within(card).getByText('2 open incidents')).toBeInTheDocument();

    const totals = screen.getByText('Open incidents').closest('div');
    expect(within(totals).getByText('2')).toBeInTheDocument();
  });

  it('invites the user to create a first project when there are none', async () => {
    server.use(listProjects([]));
    renderWithProviders(<App />, { route: '/projects' });

    expect(await screen.findByRole('heading', { name: 'No projects yet' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Create your first project' }));
    expect(screen.getByRole('heading', { name: 'New project' })).toBeInTheDocument();
  });

  it("shows the server's message when the list cannot be loaded", async () => {
    server.use(
      http.get('*/api/v1/projects', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Please sign in' } },
          { status: 401 },
        ),
      ),
    );
    renderWithProviders(<App />, { route: '/projects' });

    expect(await screen.findByRole('alert')).toHaveTextContent('Please sign in');
  });
});

describe('Creating a project', () => {
  it('sends the cleaned-up input and opens the new project on its settings', async () => {
    let sent;
    server.use(
      listProjects([]),
      http.post('*/api/v1/projects', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({ data: { ...checkout, ...sent } }, { status: 201 });
      }),
      getProject(checkout),
      http.get('*/api/v1/projects/:id/api-keys', () => HttpResponse.json({ data: [] })),
    );
    renderWithProviders(<App />, { route: '/projects' });

    await userEvent.click(await screen.findByRole('button', { name: 'New project' }));
    await userEvent.type(screen.getByLabelText('Name'), '  Checkout API ');
    const environments = screen.getByLabelText('Environments');
    await userEvent.clear(environments);
    await userEvent.type(environments, 'Staging, production,, ');
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }));

    expect(
      await screen.findByRole('heading', { name: 'Checkout API', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Checkout API is ready')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('aria-current', 'page');
    // Trimmed, lowercased by the shared schema, empty optional fields left out.
    expect(sent).toEqual({ name: 'Checkout API', environments: ['staging', 'production'] });
  });

  it('checks the input in the browser first and sends nothing when it is invalid', async () => {
    let requests = 0;
    server.use(
      listProjects([]),
      http.post('*/api/v1/projects', () => {
        requests += 1;
        return HttpResponse.json({ data: checkout }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route: '/projects' });

    await userEvent.click(await screen.findByRole('button', { name: 'New project' }));
    await userEvent.type(screen.getByLabelText('Repository URL (optional)'), 'ftp://example.com');
    const environments = screen.getByLabelText('Environments');
    await userEvent.clear(environments);
    await userEvent.type(environments, 'prod, prod');
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }));

    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Name is required');
    expect(screen.getByLabelText('Repository URL (optional)')).toHaveAttribute(
      'aria-invalid',
      'true',
    );
    expect(environments).toHaveAccessibleDescription('Environment names must be unique');
    expect(requests).toBe(0);
  });

  it('shows a slug conflict from the server under the slug field', async () => {
    server.use(
      listProjects([checkout]),
      http.post('*/api/v1/projects', () =>
        HttpResponse.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'You already have a project with this slug',
              details: [{ path: 'slug', message: 'Already in use. Choose another slug.' }],
            },
          },
          { status: 409 },
        ),
      ),
    );
    renderWithProviders(<App />, { route: '/projects' });

    await userEvent.click(await screen.findByRole('button', { name: 'New project' }));
    await userEvent.type(screen.getByLabelText('Name'), 'Checkout API');
    await userEvent.type(screen.getByLabelText('Slug (optional)'), 'checkout-api');
    await userEvent.click(screen.getByRole('button', { name: 'Create project' }));

    expect(await screen.findByText('Already in use. Choose another slug.')).toBeInTheDocument();
    expect(screen.getByLabelText('Slug (optional)')).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Project page', () => {
  it('shows the project name, a link back and the tabs', async () => {
    server.use(
      getProject(checkout),
      // The Dashboard tab opens first and loads the metrics; an empty window is enough here.
      http.get('*/api/v1/projects/:id/metrics', () =>
        HttpResponse.json({
          data: {
            environment: 'production',
            days: 30,
            metrics: { deploymentFrequency: { total: 0, perWeek: 0 } },
          },
        }),
      ),
    );
    renderWithProviders(<App />, { route: `/projects/${checkout.id}` });

    expect(
      await screen.findByRole('heading', { name: 'Checkout API', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects');
    expect(screen.getByRole('link', { name: 'Repository' })).toHaveAttribute(
      'href',
      checkout.repoUrl,
    );
    const tabs = screen.getByRole('navigation', { name: 'Project' });
    expect(within(tabs).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('says so when the project does not exist (or is not yours)', async () => {
    server.use(
      http.get('*/api/v1/projects/:projectId', () =>
        HttpResponse.json(
          { error: { code: 'NOT_FOUND', message: 'Project not found' } },
          { status: 404 },
        ),
      ),
    );
    renderWithProviders(<App />, { route: `/projects/${checkout.id}` });

    expect(await screen.findByRole('alert')).toHaveTextContent('Project not found');
    expect(screen.getByRole('link', { name: 'Back to projects' })).toHaveAttribute(
      'href',
      '/projects',
    );
  });
});

describe('parseEnvironments', () => {
  it('splits on commas and drops blanks', () => {
    expect(parseEnvironments(' staging , production,,')).toEqual(['staging', 'production']);
    expect(parseEnvironments('')).toEqual([]);
  });
});
