import { DEMO_ACCOUNT } from '@bifrost/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from '../App.jsx';
import { renderWithProviders } from '../test/render.jsx';
import { server } from '../test/server.js';

describe('Layout', () => {
  it('tells visitors in the shared demo account what they can and cannot change', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json({
          data: { id: 'demo', name: DEMO_ACCOUNT.name, email: DEMO_ACCOUNT.email },
        }),
      ),
    );
    renderWithProviders(<App />, { route: '/projects' });

    expect(await screen.findByText(/You are in the shared demo account/)).toBeInTheDocument();
  });

  it('shows no demo notice to other accounts', async () => {
    renderWithProviders(<App />, { route: '/projects' });

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.queryByText(/shared demo account/)).toBeNull();
  });

  it('offers a skip link to the main content', async () => {
    renderWithProviders(<App />, { route: '/projects' });

    const skip = await screen.findByRole('link', { name: 'Skip to main content' });
    expect(skip).toHaveAttribute('href', '#main');
    expect(document.getElementById('main')).toBeInTheDocument();
  });

  it('lists the projects in the sidebar and shows who is signed in', async () => {
    server.use(
      http.get('*/api/v1/projects', () =>
        HttpResponse.json({
          data: [{ id: 'p1', name: 'Checkout API', slug: 'checkout-api', environments: [] }],
        }),
      ),
    );
    renderWithProviders(<App />, { route: '/projects' });

    const sidebar = await screen.findByRole('complementary', { name: 'Main' });
    expect(await within(sidebar).findByRole('link', { name: /Checkout API/ })).toHaveAttribute(
      'href',
      '/projects/p1',
    );
    expect(within(sidebar).getByText('rahul@example.com')).toBeInTheDocument();
  });

  it('opens the menu on small screens and closes it with Escape', async () => {
    renderWithProviders(<App />, { route: '/projects' });

    const open = await screen.findByRole('button', { name: 'Open menu' });
    expect(open).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(open);
    expect(open).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Escape}');
    expect(open).toHaveAttribute('aria-expanded', 'false');
  });
});
