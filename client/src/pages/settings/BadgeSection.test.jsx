import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';
import { badgeLinks } from './badgeLinks.js';

const project = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Checkout API',
  slug: 'checkout-api',
  description: null,
  repoUrl: null,
  environments: ['staging', 'production'],
  publicBadge: false,
};

/** The project, with PATCH applied like the server does, or refused with `patchError`. */
function mockApi({ patchError } = {}) {
  let current = { ...project };
  const patches = [];
  server.use(
    http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: current })),
    http.patch(`*/api/v1/projects/${project.id}`, async ({ request }) => {
      const changes = await request.json();
      patches.push(changes);
      if (patchError) return HttpResponse.json({ error: patchError }, { status: 403 });
      current = { ...current, ...changes };
      return HttpResponse.json({ data: current });
    }),
    http.get('*/api/v1/projects/:id/api-keys', () => HttpResponse.json({ data: [] })),
  );
  return { patches };
}

const section = () => screen.findByRole('region', { name: 'README badge' });

describe('README badge', () => {
  it('builds the badge address and README Markdown', () => {
    expect(badgeLinks({ origin: 'https://bifrost.example', projectId: 'abc' })).toEqual({
      url: 'https://bifrost.example/api/v1/badges/abc/dora.svg',
      markdown:
        '[![DORA level](https://bifrost.example/api/v1/badges/abc/dora.svg)](https://bifrost.example)',
    });
  });

  it('is off by default, and switching it on shows the badge and its Markdown', async () => {
    const { patches } = mockApi();
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: `/projects/${project.id}/settings` });

    const badge = await section();
    const toggle = within(badge).getByRole('checkbox', { name: 'Publish a public badge' });
    expect(toggle).not.toBeChecked();
    expect(within(badge).queryByRole('img')).toBeNull();

    await user.click(toggle);

    expect(patches).toEqual([{ publicBadge: true }]);
    expect(await within(badge).findByRole('img')).toHaveAttribute(
      'src',
      `${window.location.origin}/api/v1/badges/${project.id}/dora.svg`,
    );
    expect(within(badge).getByLabelText('Badge Markdown')).toHaveTextContent('[![DORA level]');
    expect(toggle).toBeChecked();
  });

  it("shows the server's reason when the change is refused", async () => {
    mockApi({
      patchError: { code: 'FORBIDDEN', message: 'The shared demo account cannot do that.' },
    });
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: `/projects/${project.id}/settings` });

    const badge = await section();
    await user.click(within(badge).getByRole('checkbox', { name: 'Publish a public badge' }));

    expect(await within(badge).findByText('Could not change the badge')).toBeInTheDocument();
    expect(within(badge).getByText('The shared demo account cannot do that.')).toBeInTheDocument();
    expect(within(badge).getByRole('checkbox')).not.toBeChecked();
  });
});
