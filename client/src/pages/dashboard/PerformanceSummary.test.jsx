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

// The list item for one metric, in the list of levels (the explainer table repeats the names).
const levelOf = (metricLabel) =>
  within(screen.getByRole('list', { name: 'Level of each metric' }))
    .getByText(metricLabel)
    .closest('li');

describe('PerformanceSummary', () => {
  it('shows the overall level, each metric level and what to work on next', () => {
    render(<PerformanceSummary metrics={metrics()} days={30} />);

    const summary = screen.getByRole('region', { name: 'DORA performance level' });
    // 10.5% of deployments failing is medium, and the weakest metric sets the overall level.
    expect(within(summary).getAllByText('Medium')[0]).toBeInTheDocument();
    expect(within(levelOf('Deployment frequency')).getByText('Elite')).toBeInTheDocument();
    expect(within(levelOf('Change lead time')).getByText('Elite')).toBeInTheDocument();
    expect(within(levelOf('Change fail rate')).getByText('Medium')).toBeInTheDocument();
    expect(
      within(levelOf('Failed deployment recovery time')).getByText('Elite'),
    ).toBeInTheDocument();
    expect(summary).toHaveTextContent('Focus next');
    expect(summary).toHaveTextContent(
      'Change fail rate' + 'To reach High, keep failed deployments to 10% or less.',
    );
    // 7 of 67 failed; High allows 6 of 67.
    expect(summary).toHaveTextContent('1 fewer failed deployment out of 67 would make it High.');
  });

  it('places each rated metric on the scale with its value', () => {
    render(<PerformanceSummary metrics={metrics()} days={30} />);
    expect(levelOf('Change fail rate')).toHaveTextContent('10.5% Medium');
    expect(levelOf('Deployment frequency')).toHaveTextContent('15.6 / week Elite');
  });

  it('draws each metric through the window, with the values in text', () => {
    const point = (perWeek, rate) => ({
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-06T00:00:00.000Z',
      metrics: metrics({
        deploymentFrequency: { total: 10, perWeek },
        changeFailRate: { rate, failed: 1, total: 10 },
      }),
    });
    render(
      <PerformanceSummary
        metrics={metrics()}
        days={30}
        trend={[point(14, 0.2), point(16.8, null), point(18.2, 0.1)]}
      />,
    );

    expect(screen.getByText('Trend, 5-day steps')).toBeInTheDocument();
    expect(levelOf('Deployment frequency')).toHaveTextContent(
      'Trend, oldest first: 14.0 / week, 16.8 / week, 18.2 / week',
    );
    // A step with no deployments has no rate: it is a gap, not 0%.
    expect(levelOf('Change fail rate')).toHaveTextContent(
      'Trend, oldest first: 20.0%, No data, 10.0%',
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
    expect(screen.getByText('A median under 1d (now 2d) would make it Elite.')).toBeInTheDocument();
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
    expect(
      screen.getByText('2 more deployments in 30 days would make it High.'),
    ).toBeInTheDocument();
  });

  it('says so when every rated metric is elite', () => {
    render(<PerformanceSummary metrics={metrics({ changeFailRate: { rate: 0.03 } })} />);
    expect(screen.getByText('Every rated metric is at the elite level.')).toBeInTheDocument();
    expect(screen.queryByText(/Focus next/)).toBeNull();
  });

  it('shows No data for a metric that cannot be rated, without lowering the level', () => {
    render(
      <PerformanceSummary
        metrics={metrics({
          changeFailRate: { rate: 0.03 },
          failedDeploymentRecoveryTime: { medianSeconds: null, recovered: 0, unresolved: 0 },
        })}
      />,
    );
    expect(
      within(levelOf('Failed deployment recovery time')).getByText('No data'),
    ).toBeInTheDocument();
    expect(screen.getByText('Every rated metric is at the elite level.')).toBeInTheDocument();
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
