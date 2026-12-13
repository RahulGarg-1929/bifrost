import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DialRail } from './DialRail.jsx';
import { MetricCard } from './MetricCard.jsx';
import { METRIC_CARDS } from './metricCards.js';

const HOUR = 3600;
const data = {
  days: 30,
  metrics: {
    deploymentFrequency: { total: 67, perWeek: 15.6 },
    changeLeadTime: { medianSeconds: 6 * HOUR, sampleSize: 64 },
    changeFailRate: { rate: 0.105, failed: 7, total: 67 },
    failedDeploymentRecoveryTime: { medianSeconds: 52 * 60, recovered: 7, unresolved: 0 },
    deploymentReworkRate: { rate: 0.075, rework: 5, total: 67 },
  },
  timeline: [
    { deployedAt: '2026-12-10T10:00:00.000Z', failed: true, isHotfix: false, leadSeconds: HOUR },
    { deployedAt: '2026-12-11T10:00:00.000Z', failed: false, isHotfix: true, leadSeconds: HOUR },
  ],
};

const dial = () => screen.getByRole('complementary', { name: 'Deployment dial' });
const pressed = () => within(dial()).getByRole('button', { pressed: true }).textContent;

function renderRail() {
  render(
    <DialRail data={data}>
      {METRIC_CARDS.map((card) => (
        <MetricCard key={card.key} card={card} metric={data.metrics[card.key]} days={30} />
      ))}
    </DialRail>,
  );
}

describe('DialRail', () => {
  it('opens on the weakest metric', () => {
    renderRail();
    // 10.5% failing is Medium, the lowest level here, so the dial starts on failures.
    expect(pressed()).toBe('Failures');
    expect(within(dial()).getByText('10.5%')).toBeInTheDocument();
  });

  it('switches view from its pills', async () => {
    renderRail();
    await userEvent.click(within(dial()).getByRole('button', { name: 'Rework' }));
    expect(pressed()).toBe('Rework');
    expect(within(dial()).getByText('7.5%')).toBeInTheDocument();
  });

  it('follows the metric card under the pointer', () => {
    renderRail();
    const card = screen.getByRole('region', { name: 'Change lead time' });
    fireEvent.pointerOver(within(card).getByText('6h'));
    expect(pressed()).toBe('Lead time');
  });

  it('follows the explore panel tab and lights the matching card', () => {
    render(
      <DialRail data={data}>
        {METRIC_CARDS.map((card) => (
          <MetricCard key={card.key} card={card} metric={data.metrics[card.key]} days={30} />
        ))}
        <section aria-labelledby="x-title">
          <h3 id="x-title">Explore a metric</h3>
          <button type="button" role="tab" id="x-tab-deploymentReworkRate" aria-selected="true">
            Rework
          </button>
        </section>
      </DialRail>,
    );
    fireEvent.pointerOver(screen.getByRole('tab', { name: 'Rework' }));
    expect(pressed()).toBe('Rework');
    expect(screen.getByRole('region', { name: 'Deployment rework rate' })).toHaveAttribute(
      'data-dial-on',
    );
    expect(screen.getByRole('region', { name: 'Change fail rate' })).not.toHaveAttribute(
      'data-dial-on',
    );
  });
});
