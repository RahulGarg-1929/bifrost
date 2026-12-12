import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useLocation } from 'react-router';
import { describe, expect, it } from 'vitest';
import { App } from '../../App.jsx';
import { renderWithProviders } from '../../test/render.jsx';
import { server } from '../../test/server.js';
import { compareMetric, formatPerWeek, formatRate, METRIC_CARDS } from './metricCards.js';

const project = {
  id: '64b7f0c2a1b2c3d4e5f60711',
  name: 'Checkout API',
  slug: 'checkout-api',
  description: null,
  repoUrl: null,
  environments: ['staging', 'production'],
};

const route = `/projects/${project.id}`;
const DAY_MS = 24 * 60 * 60 * 1000;
const LAST_DAY = Date.UTC(2026, 11, 12);

const metrics = (overrides = {}) => ({
  deploymentFrequency: { total: 69, perWeek: 16.14 },
  changeLeadTime: { medianSeconds: 3 * 3600 + 20 * 60, sampleSize: 61 },
  changeFailRate: { rate: 0.1159, failed: 8, total: 69 },
  failedDeploymentRecoveryTime: { medianSeconds: 45 * 60, recovered: 7, unresolved: 1 },
  deploymentReworkRate: { rate: 0.058, rework: 4, total: 69 },
  ...overrides,
});

// One entry per UTC day, ending on 12 Dec 2026, with the given days filled in.
function dailySeries(days, busy = {}) {
  return Array.from({ length: days }, (_, i) => {
    const date = new Date(LAST_DAY - (days - 1 - i) * DAY_MS).toISOString().slice(0, 10);
    return { date, deployments: 0, failed: 0, ...busy[date] };
  });
}

function metricsResponse({
  days = 30,
  environment = 'production',
  current = metrics(),
  previous = metrics(),
  series = dailySeries(days, { '2026-12-10': { deployments: 3, failed: 1 } }),
} = {}) {
  const to = new Date(LAST_DAY + DAY_MS);
  const from = new Date(to.getTime() - days * DAY_MS);
  const previousFrom = new Date(from.getTime() - days * DAY_MS);
  return {
    data: {
      environment,
      days,
      window: { from: from.toISOString(), to: to.toISOString() },
      previousWindow: { from: previousFrom.toISOString(), to: from.toISOString() },
      metrics: current,
      previous,
      series,
    },
  };
}

function mockProject(current = project) {
  server.use(
    http.get(`*/api/v1/projects/${project.id}`, () => HttpResponse.json({ data: current })),
  );
}

// Shows the query string of the in-memory router, so a test can check what is in the URL.
function LocationSearch() {
  return <p data-testid="location-search">{useLocation().search}</p>;
}

function mockMetrics(resolver) {
  server.use(http.get('*/api/v1/projects/:id/metrics', resolver));
}

const card = (name) => screen.findByRole('region', { name });

describe('Dashboard metrics', () => {
  it('formats each metric and the numbers behind it', async () => {
    mockProject();
    mockMetrics(() => HttpResponse.json(metricsResponse()));
    renderWithProviders(<App />, { route });

    const frequency = await card('Deployment frequency');
    expect(within(frequency).getByText('16.1 / week')).toBeInTheDocument();
    expect(within(frequency).getByText('69 deployments in 30 days')).toBeInTheDocument();

    const leadTime = await card('Change lead time');
    expect(within(leadTime).getByText('3h 20m')).toBeInTheDocument();
    expect(within(leadTime).getByText('Median of 61 changes')).toBeInTheDocument();

    const failRate = await card('Change fail rate');
    expect(within(failRate).getByText('11.6%')).toBeInTheDocument();
    expect(within(failRate).getByText('8 of 69 deployments failed')).toBeInTheDocument();

    const recovery = await card('Failed deployment recovery time');
    expect(within(recovery).getByText('45m')).toBeInTheDocument();
    expect(within(recovery).getByText('7 recovered · 1 unresolved')).toBeInTheDocument();

    const rework = await card('Deployment rework rate');
    expect(within(rework).getByText('5.8%')).toBeInTheDocument();
    expect(within(rework).getByText('4 of 69 deployments were hotfixes')).toBeInTheDocument();

    // The previous window had the same numbers, so every card says so.
    for (const region of [frequency, leadTime, failRate, recovery, rework]) {
      expect(within(region).getByText('Unchanged')).toBeInTheDocument();
    }
  });

  it('shows No data for a metric with nothing to measure, and no comparison against it', async () => {
    mockProject();
    mockMetrics(() =>
      HttpResponse.json(
        metricsResponse({
          current: metrics({
            changeLeadTime: { medianSeconds: null, sampleSize: 0 },
            failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 2 },
          }),
          previous: metrics({
            deploymentFrequency: { total: 0, perWeek: 0 },
            changeLeadTime: { medianSeconds: null, sampleSize: 0 },
            changeFailRate: { rate: null, failed: 0, total: 0 },
            failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 0 },
            deploymentReworkRate: { rate: null, rework: 0, total: 0 },
          }),
        }),
      ),
    );
    renderWithProviders(<App />, { route });

    const leadTime = await card('Change lead time');
    expect(within(leadTime).getByText('No data')).toBeInTheDocument();
    const recovery = await card('Failed deployment recovery time');
    expect(within(recovery).getByText('No data')).toBeInTheDocument();
    expect(within(recovery).getByText('0 recovered · 2 unresolved')).toBeInTheDocument();

    // Nothing to compare with in the previous window: no badge at all.
    for (const name of [
      'Change lead time',
      'Change fail rate',
      'Failed deployment recovery time',
      'Deployment rework rate',
    ]) {
      expect(within(await card(name)).queryByText(/Better|Worse|Unchanged/)).toBeNull();
    }
    // Zero deployments a week is a real value, so frequency is still compared.
    expect(within(await card('Deployment frequency')).getByText('Better')).toBeInTheDocument();

    const page = screen.getByRole('region', { name: 'Delivery metrics' });
    expect(page).not.toHaveTextContent(/NaN/);
    expect(page).not.toHaveTextContent(/\b0s\b/);
  });

  it('marks each change better or worse in the direction that matters for it', async () => {
    mockProject();
    mockMetrics(() =>
      HttpResponse.json(
        metricsResponse({
          previous: metrics({
            deploymentFrequency: { total: 50, perWeek: 11.67 },
            changeLeadTime: { medianSeconds: 2.5 * 3600, sampleSize: 40 },
            changeFailRate: { rate: 0.15, failed: 6, total: 40 },
            failedDeploymentRecoveryTime: { medianSeconds: 75 * 60, recovered: 6, unresolved: 0 },
            deploymentReworkRate: { rate: 0.03, rework: 1, total: 33 },
          }),
        }),
      ),
    );
    renderWithProviders(<App />, { route });

    const expectChange = async (name, badge, text) => {
      const region = await card(name);
      expect(within(region).getByText(badge)).toBeInTheDocument();
      expect(within(region).getByText(`${text} vs previous 30 days`)).toBeInTheDocument();
    };

    // Higher is better for frequency; lower is better for the other four.
    await expectChange('Deployment frequency', 'Better', '+4.4 / week');
    await expectChange('Change lead time', 'Worse', '+50m');
    await expectChange('Change fail rate', 'Better', '−3.4 pts');
    await expectChange('Failed deployment recovery time', 'Better', '−30m');
    await expectChange('Deployment rework rate', 'Worse', '+2.8 pts');
  });

  it('keeps the minus sign when a duration drops', async () => {
    mockProject();
    mockMetrics(() =>
      HttpResponse.json(
        metricsResponse({
          current: metrics({ changeLeadTime: { medianSeconds: 7200, sampleSize: 61 } }),
          previous: metrics({ changeLeadTime: { medianSeconds: 7200 + 4800, sampleSize: 50 } }),
        }),
      ),
    );
    renderWithProviders(<App />, { route });

    const leadTime = await card('Change lead time');
    expect(within(leadTime).getByText('Better')).toBeInTheDocument();
    expect(within(leadTime).getByText('−1h 20m vs previous 30 days')).toBeInTheDocument();
    expect(leadTime).not.toHaveTextContent(/\b0s\b/);
  });
});

describe('Dashboard controls', () => {
  function recordRequests() {
    const requested = [];
    mockMetrics(({ request }) => {
      const url = new URL(request.url);
      requested.push(url.search);
      return HttpResponse.json(
        metricsResponse({
          days: Number(url.searchParams.get('days')),
          environment: url.searchParams.get('environment'),
        }),
      );
    });
    return requested;
  }

  it('sends the window and environment the reader picks', async () => {
    mockProject();
    const requested = recordRequests();
    renderWithProviders(<App />, { route });

    expect(await screen.findByText('69 deployments in 30 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Environment')).toHaveValue('production');

    await userEvent.click(screen.getByRole('button', { name: '90 days' }));
    expect(await screen.findByText('69 deployments in 90 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.selectOptions(screen.getByLabelText('Environment'), 'staging');
    await waitFor(() => expect(requested).toHaveLength(3));
    expect(screen.getByLabelText('Environment')).toHaveValue('staging');

    expect(requested).toEqual([
      '?days=30&environment=production',
      '?days=90&environment=production',
      '?days=90&environment=staging',
    ]);
  });

  it('starts from the window and environment in the URL', async () => {
    mockProject();
    const requested = recordRequests();
    renderWithProviders(<App />, { route: `${route}?days=90&environment=staging` });

    expect(await screen.findByText('69 deployments in 90 days')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByLabelText('Environment')).toHaveValue('staging');
    expect(requested).toEqual(['?days=90&environment=staging']);
  });

  it('keeps the window and environment in the URL, leaving the defaults out', async () => {
    mockProject();
    recordRequests();
    renderWithProviders(
      <>
        <App />
        <LocationSearch />
      </>,
      { route },
    );
    // Exact matches: toHaveTextContent would also accept a longer query string.
    const search = () => screen.getByTestId('location-search').textContent;

    expect(await screen.findByText('69 deployments in 30 days')).toBeInTheDocument();
    expect(search()).toBe('');

    await userEvent.click(screen.getByRole('button', { name: '90 days' }));
    expect(search()).toBe('?days=90');

    await userEvent.selectOptions(screen.getByLabelText('Environment'), 'staging');
    expect(search()).toBe('?days=90&environment=staging');

    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    expect(search()).toBe('?environment=staging');

    await userEvent.selectOptions(screen.getByLabelText('Environment'), 'production');
    expect(search()).toBe('');
  });

  it('defaults to the last environment when the project has no production', async () => {
    mockProject({ ...project, environments: ['dev', 'qa'] });
    const requested = recordRequests();
    renderWithProviders(<App />, { route });

    expect(await screen.findByText('69 deployments in 30 days')).toBeInTheDocument();
    expect(screen.getByLabelText('Environment')).toHaveValue('qa');
    expect(requested).toEqual(['?days=30&environment=qa']);
  });

  it('reads the environment in the URL regardless of case', async () => {
    mockProject();
    const requested = recordRequests();
    renderWithProviders(<App />, { route: `${route}?environment=Staging` });

    expect(await screen.findByText('69 deployments in 30 days')).toBeInTheDocument();
    expect(requested).toEqual(['?days=30&environment=staging']);
  });

  it('falls back to the defaults for a window or environment the project does not offer', async () => {
    mockProject();
    const requested = recordRequests();
    renderWithProviders(<App />, { route: `${route}?days=7&environment=qa` });

    expect(await screen.findByText('69 deployments in 30 days')).toBeInTheDocument();
    expect(requested).toEqual(['?days=30&environment=production']);
  });
});

describe('Dashboard chart', () => {
  it('gives the daily numbers as a table and says the days are UTC', async () => {
    mockProject();
    mockMetrics(() => HttpResponse.json(metricsResponse()));
    renderWithProviders(<App />, { route });

    const table = await screen.findByRole('table', {
      name: 'Deployments per day, last 30 days. Days are in UTC.',
    });
    // Header row plus one row per day.
    expect(within(table).getAllByRole('row')).toHaveLength(31);

    const dayLabel = new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC',
    }).format(new Date('2026-12-10T00:00:00Z'));
    const row = within(table).getByRole('rowheader', { name: dayLabel }).closest('tr');
    const cells = within(row).getAllByRole('cell');
    expect(cells.map((cell) => cell.textContent)).toEqual(['3', '1']);

    expect(screen.getByText('Days are in UTC.')).toBeInTheDocument();
  });

  it('hides the table in a wrapper, since sr-only on a table leaves it full size', async () => {
    mockProject();
    mockMetrics(() => HttpResponse.json(metricsResponse()));
    renderWithProviders(<App />, { route });

    const table = await screen.findByRole('table', { name: /Deployments per day/ });
    // A table ignores width and height, so sr-only on it still stretched the page.
    expect(table).not.toHaveClass('sr-only');
    expect(table.parentElement).toHaveClass('sr-only');
  });
});

describe('Dashboard states', () => {
  it('says when the window has no deployments and links to Settings to connect CI', async () => {
    mockProject();
    mockMetrics(() =>
      HttpResponse.json(
        metricsResponse({
          current: metrics({
            deploymentFrequency: { total: 0, perWeek: 0 },
            changeLeadTime: { medianSeconds: null, sampleSize: 0 },
            changeFailRate: { rate: null, failed: 0, total: 0 },
            failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 0 },
            deploymentReworkRate: { rate: null, rework: 0, total: 0 },
          }),
          series: dailySeries(30),
        }),
      ),
    );
    renderWithProviders(<App />, { route });

    expect(
      await screen.findByRole('heading', { name: 'No deployments in the last 30 days' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Connect CI in Settings' })).toHaveAttribute(
      'href',
      `/projects/${project.id}/settings`,
    );
    expect(screen.queryByRole('region', { name: 'Change lead time' })).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('shows an error when the metrics cannot be loaded', async () => {
    mockProject();
    mockMetrics(() =>
      HttpResponse.json(
        { error: { code: 'INTERNAL', message: 'Something went wrong' } },
        { status: 500 },
      ),
    );
    renderWithProviders(<App />, { route });

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load metrics');
    expect(alert).toHaveTextContent('Something went wrong');
  });
});

describe('metric formatting', () => {
  const byKey = (key) => METRIC_CARDS.find((c) => c.key === key);

  it.each([
    [0.1234, '12.3%'],
    [0, '0.0%'],
    [1, '100.0%'],
    [null, 'No data'],
    [undefined, 'No data'],
  ])('formatRate(%s) -> %s', (rate, expected) => {
    expect(formatRate(rate)).toBe(expected);
  });

  it.each([
    [16.14, '16.1 / week'],
    [0, '0.0 / week'],
    [null, 'No data'],
  ])('formatPerWeek(%s) -> %s', (perWeek, expected) => {
    expect(formatPerWeek(perWeek)).toBe(expected);
  });

  it('compares in the direction that is better for each metric', () => {
    const leadTime = byKey('changeLeadTime');
    expect(compareMetric(7200, 12000, leadTime)).toEqual({ direction: 'better', delta: -4800 });
    expect(leadTime.formatDelta(-4800)).toBe('−1h 20m');
    expect(leadTime.formatDelta(3000)).toBe('+50m');

    const frequency = byKey('deploymentFrequency');
    expect(compareMetric(16.14, 11.67, frequency)).toEqual({ direction: 'better', delta: 4.4 });
    expect(compareMetric(11.67, 16.14, frequency).direction).toBe('worse');
  });

  it('calls a change too small to see unchanged, and compares nothing with null', () => {
    const failRate = byKey('changeFailRate');
    expect(compareMetric(0.12341, 0.12339, failRate).direction).toBe('unchanged');
    expect(compareMetric(null, 0.1, failRate)).toBeNull();
    expect(compareMetric(0.1, null, failRate)).toBeNull();
    expect(compareMetric(0, 0, failRate).direction).toBe('unchanged');

    // Both read "3h 20m" on the card, so a 30-second difference is not a change.
    const leadTime = byKey('changeLeadTime');
    expect(compareMetric(12010, 12040, leadTime).direction).toBe('unchanged');
    // Both read "2d 4h": the minutes are not shown at that size either.
    const twoDaysFourHours = 2 * 86400 + 4 * 3600;
    const change = compareMetric(twoDaysFourHours + 50 * 60, twoDaysFourHours, leadTime);
    expect(change).toEqual({ direction: 'unchanged', delta: 0 });
  });

  it.each([
    [0.1155, 0.1145],
    [0.0625, 0.0615],
    [0.3335, 0.3325],
    [0.0005, 0.0015],
  ])('a rate change from %s to %s matches the rates shown', (now, before) => {
    const shown = (rate) => Number.parseFloat(formatRate(rate));
    const change = compareMetric(now, before, byKey('changeFailRate'));
    expect(change.delta).toBe(Math.round((shown(now) - shown(before)) * 10) / 10);
  });
});
