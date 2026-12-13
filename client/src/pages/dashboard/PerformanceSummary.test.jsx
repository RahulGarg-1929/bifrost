import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PerformanceSummary } from './PerformanceSummary.jsx';

const HOUR = 3600;

const metrics = (overrides = {}) => ({
  deploymentFrequency: { total: 67, perWeek: 15.6 },
  changeLeadTime: { medianSeconds: 6 * HOUR, sampleSize: 64 },
  changeFailRate: { rate: 0.105, failed: 7, total: 67 },
  failedDeploymentRecoveryTime: { medianSeconds: 52 * 60, recovered: 7, unresolved: 0 },
  deploymentReworkRate: { rate: 0.075, rework: 5, total: 67 },
  ...overrides,
});

const summary = () => screen.getByRole('region', { name: 'DORA level' });
const explore = () => screen.getByRole('region', { name: 'Explore a metric' });

// One deployment row as the metrics API's timeline returns it.
const deployment = (id, fields = {}) => ({
  id,
  deployedAt: '2026-12-10T10:00:00.000Z',
  status: 'success',
  commitSha: `${id}abcdef`,
  isHotfix: false,
  failed: false,
  cause: null,
  leadSeconds: HOUR,
  recoverySeconds: null,
  incidents: [],
  ...fields,
});

describe('PerformanceSummary', () => {
  it('puts the level on the Low-to-Elite ladder and leads with the finding', () => {
    render(<PerformanceSummary metrics={metrics()} days={30} />);

    // 10.5% of deployments failing is Medium, and the weakest metric sets the overall level.
    const ladder = within(summary()).getByRole('list', { name: 'DORA levels, Low to Elite' });
    expect(within(ladder).getByText('Medium')).toHaveAttribute('aria-current', 'step');
    expect(within(ladder).getByText(/High/)).toHaveTextContent('High (next)');
    expect(summary()).toHaveTextContent('Set by the weakest metric: change fail rate');
    // Frequency and lead time are both Elite; 1 in 10 deployments fails.
    expect(summary()).toHaveTextContent('Ships at Elite speed, but 1 in 10 deployments fails.');
    expect(summary()).toHaveTextContent(
      'That keeps it at Medium. To reach High, keep failed deployments to 10% or less. ' +
        '1 fewer failed deployment out of 67 would make it High.',
    );
  });

  it('says how much faster a median must be when lead time is the constraint', () => {
    render(
      <PerformanceSummary
        metrics={metrics({
          changeFailRate: { rate: 0.03, failed: 2, total: 67 },
          changeLeadTime: { medianSeconds: 2 * 24 * HOUR, sampleSize: 64 },
        })}
        days={30}
      />,
    );
    expect(summary()).toHaveTextContent('a typical change takes 2d to ship.');
    expect(summary()).toHaveTextContent('A median under 1d (now 2d) would make it Elite.');
  });

  it('counts the deployments still needed when frequency is the constraint', () => {
    render(
      <PerformanceSummary
        metrics={metrics({
          changeFailRate: { rate: 0, failed: 0, total: 3 },
          deploymentFrequency: { total: 3, perWeek: 0.7 },
        })}
        days={30}
      />,
    );
    // High needs one a week: 5 in 30 days.
    expect(summary()).toHaveTextContent('2 more deployments in 30 days would make it High.');
    expect(summary()).toHaveTextContent(
      'Changes ship at Elite pace, but it ships about 3 times a month.',
    );
  });

  it('rates one deployment in 30 days as monthly, Medium (regression)', () => {
    // The API reports 1 in 30 days as 0.23 a week, just under 7 / 30 before rounding.
    render(
      <PerformanceSummary
        metrics={metrics({
          changeFailRate: { rate: 0, failed: 0, total: 1 },
          deploymentFrequency: { total: 1, perWeek: 0.23 },
        })}
        days={30}
      />,
    );
    expect(summary()).toHaveTextContent('it ships about once a month.');
    expect(summary()).toHaveTextContent('4 more deployments in 30 days would make it High.');
    expect(summary()).not.toHaveTextContent('0 more');
  });

  it('says so when every rated metric is elite', () => {
    render(<PerformanceSummary metrics={metrics({ changeFailRate: { rate: 0.03 } })} />);
    expect(summary()).toHaveTextContent('Elite on every rated metric.');
    expect(summary()).toHaveTextContent('Every rated metric is Elite');
    expect(screen.queryByText(/That keeps it/)).toBeNull();
  });

  it('opens the explore panel on the metric holding the level back', () => {
    render(<PerformanceSummary metrics={metrics()} days={30} />);
    const tab = within(explore()).getByRole('tab', { selected: true });
    expect(tab).toHaveTextContent('Fail rate, Medium');
    expect(within(explore()).getByRole('tabpanel')).toHaveTextContent(
      '7 failed67 deployments=10.5%',
    );
  });

  it('draws the chosen metric through the window, with the values in text', async () => {
    const user = userEvent.setup();
    const point = (from, perWeek, rate) => ({
      from,
      to: from,
      metrics: metrics({
        deploymentFrequency: { total: 10, perWeek },
        changeFailRate: { rate, failed: 1, total: 10 },
      }),
    });
    render(
      <PerformanceSummary
        metrics={metrics()}
        previous={metrics({ changeFailRate: { rate: 0.2, failed: 12, total: 60 } })}
        days={30}
        trend={[
          point('2026-12-01T00:00:00.000Z', 14, 0.2),
          point('2026-12-06T00:00:00.000Z', 16.8, null),
          point('2026-12-11T00:00:00.000Z', 18.2, 0.1),
        ]}
      />,
    );

    // A step with no deployments has no rate: it is a gap, not 0%.
    const panel = within(explore()).getByRole('tabpanel');
    expect(panel).toHaveTextContent('From Dec 1: 20.0%');
    expect(panel).toHaveTextContent('From Dec 6: No data');
    expect(panel).toHaveTextContent('Previous 30 days: 20.0%');

    await user.click(within(explore()).getByRole('tab', { name: /Frequency/ }));
    expect(within(explore()).getByRole('tabpanel')).toHaveTextContent('From Dec 11: 18.2 / week');
  });

  it('splits the failures by what made them count, from the deployments behind them', () => {
    const timeline = [
      deployment('a1', { status: 'failed', failed: true, cause: 'status', leadSeconds: null }),
      deployment('b2', { failed: true, cause: 'incident', recoverySeconds: 1800 }),
      deployment('c3', { failed: true, cause: 'incident' }),
      deployment('d4'),
      deployment('e5', { isHotfix: true }),
    ];
    render(
      <PerformanceSummary
        metrics={metrics({ changeFailRate: { rate: 0.6, failed: 3, total: 5 } })}
        days={30}
        trend={[
          { from: '2026-12-01T00:00:00.000Z', to: '2026-12-31T00:00:00.000Z', metrics: metrics() },
        ]}
        timeline={timeline}
      />,
    );

    const parts = within(explore()).getByRole('tabpanel');
    expect(parts).toHaveTextContent('failed or rolled back1');
    expect(parts).toHaveTextContent('shipped, then caused an incident2');
    expect(parts).toHaveTextContent('shipped cleanly2');
    // Low to Medium allows 20%: 1 of 5.
    expect(parts).toHaveTextContent('failures allowed for Medium≤ 1');
    expect(parts).toHaveTextContent('Each deployment on the same time axis');
  });

  it('renders nothing when no metric can be rated', () => {
    const { container } = render(
      <PerformanceSummary
        metrics={{
          deploymentFrequency: { perWeek: null },
          changeLeadTime: { medianSeconds: null },
          changeFailRate: { rate: null },
          failedDeploymentRecoveryTime: { medianSeconds: null },
        }}
      />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('explains the cut-offs on request', async () => {
    const user = userEvent.setup();
    render(<PerformanceSummary metrics={metrics()} days={30} />);

    await user.click(screen.getByText('How levels are worked out'));
    const table = screen.getByRole('table', { name: 'What each DORA level takes' });
    const row = within(table).getByRole('row', { name: /Change fail rate/ });
    expect(row).toHaveTextContent('Keep failed deployments to 5% or less');
    expect(screen.getByRole('link', { name: '2024 DORA report' })).toHaveAttribute(
      'target',
      '_blank',
    );
  });
});
