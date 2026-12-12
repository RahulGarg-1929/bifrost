import { screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';
import { DeploymentPicker } from './DeploymentPicker.jsx';

const recent = {
  id: 'd-recent',
  environment: 'production',
  status: 'failed',
  commitSha: 'a1b2c3d4e5f6',
  deployedAt: '2026-12-10T11:20:00.000Z',
};

function renderPicker(value) {
  const requests = [];
  server.use(
    http.get('*/api/v1/projects/:id/deployments', ({ request }) => {
      requests.push(new URL(request.url).search);
      return HttpResponse.json({
        data: [recent, { ...recent, id: 'd-nosha', commitSha: null, status: 'success' }],
        meta: { page: 1, limit: 20, total: 2, totalPages: 1 },
      });
    }),
  );
  renderWithProviders(
    <DeploymentPicker projectId="p1" environment="production" value={value} onChange={vi.fn()} />,
  );
  return requests;
}

describe('DeploymentPicker', () => {
  it('offers the 20 latest deployments of the environment, with commit and status', async () => {
    const requests = renderPicker('');
    const select = screen.getByLabelText('Caused by deployment');

    expect(await within(select).findByRole('option', { name: /a1b2c3d · Failed/ })).toBeVisible();
    const labels = within(select)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(labels[0]).toBe('Not known');
    // A deployment without a commit SHA still gets a readable label.
    expect(labels[2]).toMatch(/^[^·]+ · Success$/);
    expect(requests).toEqual(['?environment=production&page=1&limit=20']);
  });

  it('keeps an older linked deployment selectable', async () => {
    renderPicker('d-old');
    const select = screen.getByLabelText('Caused by deployment');

    expect(
      await within(select).findByRole('option', { name: 'The deployment linked now' }),
    ).toBeInTheDocument();
    expect(select).toHaveValue('d-old');
  });
});
