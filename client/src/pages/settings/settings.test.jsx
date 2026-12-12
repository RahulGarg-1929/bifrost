import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';
import { changedFields } from './changedFields.js';
import { githubActionsStep } from './ciSnippet.js';

const project = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Checkout API',
  slug: 'checkout-api',
  description: 'Payments and orders',
  repoUrl: 'https://github.com/acme/checkout',
  environments: ['staging', 'production'],
};

const apiKey = (overrides = {}) => ({
  id: '64b7f0c2a1b2c3d4e5f60cc1',
  name: 'GitHub Actions',
  prefix: 'bfr_AbCd1234',
  lastUsedAt: null,
  revokedAt: null,
  createdAt: '2026-12-10T08:00:00.000Z',
  ...overrides,
});

const route = `/projects/${project.id}/settings`;

/** The project and its keys, with PATCH applied to the stored project like the server does. */
function mockApi({ keys = [] } = {}) {
  let current = { ...project };
  const patches = [];
  server.use(
    http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: current })),
    http.patch(`*/api/v1/projects/${project.id}`, async ({ request }) => {
      const changes = await request.json();
      patches.push(changes);
      current = { ...current, ...changes };
      return HttpResponse.json({ data: current });
    }),
    http.get('*/api/v1/projects/:id/api-keys', () => HttpResponse.json({ data: keys })),
  );
  return { patches };
}

describe('Project details', () => {
  it('sends only what changed, and an emptied field as null', async () => {
    const { patches } = mockApi();
    renderWithProviders(<App />, { route });

    const form = (await screen.findByRole('region', { name: 'Project details' })).querySelector(
      'form',
    );
    const save = within(form).getByRole('button', { name: 'Save changes' });

    await userEvent.click(save);
    expect(within(form).getByText('Nothing has changed.')).toBeInTheDocument();

    const name = within(form).getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Checkout');
    await userEvent.clear(within(form).getByLabelText('Description (optional)'));
    await userEvent.click(save);

    expect(await within(form).findByText('Saved.')).toBeInTheDocument();
    expect(patches).toEqual([{ name: 'Checkout', description: null }]);
    expect(screen.getByRole('heading', { name: 'Checkout', level: 1 })).toBeInTheDocument();
  });

  it('checks the input first, and shows a slug conflict from the server', async () => {
    mockApi();
    let patchRequests = 0;
    server.use(
      http.patch(`*/api/v1/projects/${project.id}`, () => {
        patchRequests += 1;
        return HttpResponse.json(
          {
            error: {
              code: 'CONFLICT',
              message: 'You already have a project with this slug',
              details: [{ path: 'slug', message: 'Already in use. Choose another slug.' }],
            },
          },
          { status: 409 },
        );
      }),
    );
    renderWithProviders(<App />, { route });

    const slug = await screen.findByLabelText('Slug');
    await userEvent.clear(slug);
    await userEvent.type(slug, 'Not a slug!');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(slug).toHaveAccessibleDescription('Use lowercase letters, numbers and single hyphens');
    expect(patchRequests).toBe(0);

    await userEvent.clear(slug);
    await userEvent.type(slug, 'storefront');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Already in use. Choose another slug.')).toBeInTheDocument();
    expect(patchRequests).toBe(1);
  });
});

describe('API keys', () => {
  it('shows a new key once, with a copy button, then only its prefix', async () => {
    const user = userEvent.setup();
    const keys = [apiKey({ revokedAt: '2026-12-11T08:00:00.000Z', name: 'Old runner' })];
    const fullKey = 'bfr_NewKey1234abcdefghijklmnopqrstuvwxyz0123456';
    let sent;
    mockApi({ keys });
    server.use(
      http.get('*/api/v1/projects/:id/api-keys', () => HttpResponse.json({ data: keys })),
      http.post('*/api/v1/projects/:id/api-keys', async ({ request }) => {
        sent = await request.json();
        const created = apiKey({ id: 'k2', name: sent.name, prefix: fullKey.slice(0, 12) });
        keys.unshift(created);
        return HttpResponse.json({ data: { ...created, key: fullKey } }, { status: 201 });
      }),
    );
    renderWithProviders(<App />, { route });

    const section = await screen.findByRole('region', { name: 'API keys' });
    expect(await within(section).findByText(/Revoked/)).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'Create key' }));
    expect(within(section).getByLabelText('New key name')).toHaveAccessibleDescription(
      'Name is required',
    );

    await user.type(within(section).getByLabelText('New key name'), 'Deploy job');
    await user.click(within(section).getByRole('button', { name: 'Create key' }));

    expect(await within(section).findByLabelText('New API key')).toHaveTextContent(fullKey);
    expect(sent).toEqual({ name: 'Deploy job' });
    await user.click(within(section).getByRole('button', { name: 'Copy key' }));
    expect(await navigator.clipboard.readText()).toBe(fullKey);
    expect(within(section).getByText('Copied')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: 'I have saved it' }));
    expect(within(section).queryByText(fullKey)).not.toBeInTheDocument();
    const row = within(section).getByRole('row', { name: /Deploy job/ });
    expect(within(row).getByText('bfr_NewKey12…')).toBeInTheDocument();
    expect(within(row).getByText('Never')).toBeInTheDocument();
  });

  it('revokes a key only after confirming', async () => {
    const keys = [apiKey()];
    const revoked = [];
    mockApi({ keys });
    server.use(
      http.delete('*/api/v1/projects/:id/api-keys/:keyId', ({ params }) => {
        revoked.push(params.keyId);
        keys[0] = { ...keys[0], revokedAt: '2026-12-11T09:00:00.000Z' };
        return HttpResponse.json({ data: keys[0] });
      }),
    );
    renderWithProviders(<App />, { route });

    const row = await screen.findByRole('row', { name: /GitHub Actions/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Revoke' }));
    await userEvent.click(within(row).getByRole('button', { name: 'Keep it' }));
    expect(within(row).queryByRole('button', { name: 'Yes, revoke' })).not.toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'Revoke' }));
    expect(revoked).toEqual([]);
    await userEvent.click(within(row).getByRole('button', { name: 'Yes, revoke' }));

    expect(await within(row).findByText(/Revoked/)).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
    expect(revoked).toEqual([apiKey().id]);
  });
});

describe('CI setup', () => {
  it('shows a step for the chosen environment that reads the key from a secret', async () => {
    mockApi();
    renderWithProviders(<App />, { route });

    const step = await screen.findByLabelText('GitHub Actions step');
    expect(step).toHaveTextContent(`"${window.location.origin}/api/v1/ingest/deployments"`);
    expect(step).toHaveTextContent('--arg environment "production"');

    await userEvent.selectOptions(screen.getByLabelText('Environment it deploys to'), 'staging');
    expect(step).toHaveTextContent('--arg environment "staging"');
  });

  it('keeps the GitHub Actions expressions as text and never includes a key', () => {
    const step = githubActionsStep({ origin: 'https://bifrost.example', environment: 'prod' });
    expect(step).toContain('BIFROST_API_KEY: ${{ secrets.BIFROST_API_KEY }}');
    expect(step).toContain('--arg externalId "gh-${{ github.run_id }}-${{ github.run_attempt }}"');
    expect(step).toContain('curl -fsS -X POST "https://bifrost.example/api/v1/ingest/deployments"');
    expect(step).not.toMatch(/bfr_/);
  });
});

describe('Deleting the project', () => {
  it('needs the slug typed, then deletes and goes back to the projects list', async () => {
    mockApi();
    let deleted = false;
    server.use(
      http.delete(`*/api/v1/projects/${project.id}`, () => {
        deleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
      http.get('*/api/v1/projects', () => HttpResponse.json({ data: [] })),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }));
    const confirm = screen.getByLabelText('Type checkout-api to confirm');
    const deleteForever = screen.getByRole('button', { name: 'Delete forever' });
    expect(deleteForever).toBeDisabled();

    await userEvent.type(confirm, 'checkout');
    expect(deleteForever).toBeDisabled();
    await userEvent.type(confirm, '-api');
    await userEvent.click(deleteForever);

    expect(await screen.findByRole('heading', { name: 'Projects', level: 1 })).toBeInTheDocument();
    expect(deleted).toBe(true);
  });

  it('can be cancelled, and shows why the server refused', async () => {
    mockApi();
    server.use(
      http.delete(`*/api/v1/projects/${project.id}`, () =>
        HttpResponse.json(
          { error: { code: 'FORBIDDEN', message: 'The demo account cannot delete projects' } },
          { status: 403 },
        ),
      ),
    );
    renderWithProviders(<App />, { route });

    await userEvent.click(await screen.findByRole('button', { name: 'Delete project' }));
    await userEvent.type(screen.getByLabelText('Type checkout-api to confirm'), 'checkout');
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByLabelText('Type checkout-api to confirm')).not.toBeInTheDocument();

    // Opening it again starts from an empty box.
    await userEvent.click(screen.getByRole('button', { name: 'Delete project' }));
    const confirm = screen.getByLabelText('Type checkout-api to confirm');
    expect(confirm).toHaveValue('');
    await userEvent.type(confirm, 'checkout-api');
    await userEvent.click(screen.getByRole('button', { name: 'Delete forever' }));

    expect(await screen.findByText('Could not delete the project')).toBeInTheDocument();
    expect(screen.getByText('The demo account cannot delete projects')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Delete this project' })).toBeInTheDocument();
  });
});

describe('changedFields', () => {
  it('keeps only changed values, comparing lists by their items', () => {
    const current = { name: 'A', description: null, environments: ['staging', 'production'] };
    expect(
      changedFields(current, {
        name: 'A',
        description: null,
        environments: ['staging', 'production'],
      }),
    ).toEqual({});
    expect(
      changedFields(current, { name: 'B', description: 'x', environments: ['production'] }),
    ).toEqual({ name: 'B', description: 'x', environments: ['production'] });
  });
});
