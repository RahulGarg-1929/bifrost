import { DEMO_ACCOUNT } from '@bifrost/shared';
import { screen } from '@testing-library/react';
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
});
