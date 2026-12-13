import { METRIC_WINDOWS } from '@bifrost/shared';
import { useId } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import { useProjectMetrics } from '../../api/metrics.js';
import { Alert, Button, Card, SelectField, Spinner } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { defaultEnvironment } from '../deployments/labels.js';
import { DeploymentsChart } from './DeploymentsChart.jsx';
import { DialRail } from './DialRail.jsx';
import { InsightsPanel } from './InsightsPanel.jsx';
import { MetricCard } from './MetricCard.jsx';
import { METRIC_CARDS } from './metricCards.js';
import { PerformanceSummary } from './PerformanceSummary.jsx';

const DEFAULT_DAYS = METRIC_WINDOWS[0];

// Five cards with no empty slot: one row of five on wide screens; in between, a six-column
// grid puts three cards on top and two wider ones below; on two columns the fifth card takes
// the whole last row. Full class names, so Tailwind finds them when it scans the source.
const CARD_SPANS = [
  'lg:col-span-2 xl:col-span-1',
  'lg:col-span-2 xl:col-span-1',
  'lg:col-span-2 xl:col-span-1',
  'lg:col-span-3 xl:col-span-1',
  'sm:col-span-2 lg:col-span-3 xl:col-span-1',
];

/**
 * The five DORA metrics for one environment, compared with the window before, and a daily
 * chart of deployments. The window and environment live in the URL (?days=90&environment=
 * staging) so a view can be shared; defaults are left out, and a value the project does not
 * offer falls back to the default instead of sending a request the API would reject.
 */
export function DashboardPage() {
  const { project } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const windowLabelId = useId();

  const fallbackEnvironment = defaultEnvironment(project.environments);
  const requestedDays = Number(searchParams.get('days'));
  // Environment names are stored lowercase (the API lowercases them too), so ?environment=
  // Staging still means staging rather than quietly falling back to the default.
  const requestedEnvironment = searchParams.get('environment')?.toLowerCase();
  const days = METRIC_WINDOWS.includes(requestedDays) ? requestedDays : DEFAULT_DAYS;
  const environment = project.environments.includes(requestedEnvironment)
    ? requestedEnvironment
    : fallbackEnvironment;

  const { data, error, isPending, isPlaceholderData } = useProjectMetrics(project.id, {
    days,
    environment,
  });
  const isEmpty = data?.metrics.deploymentFrequency.total === 0;

  function updateParams(changes) {
    const defaults = { days: DEFAULT_DAYS, environment: fallbackEnvironment };
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value === defaults[key]) next.delete(key);
        else next.set(key, value);
      }
      return next;
    });
  }

  return (
    <section aria-labelledby="dashboard-heading">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 id="dashboard-heading" className="text-lg font-semibold">
          Delivery metrics
        </h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2.5">
            <p id={windowLabelId} className="text-[13px] text-fg-subtle max-sm:sr-only">
              Window
            </p>
            <div
              role="group"
              aria-labelledby={windowLabelId}
              className="flex h-9 items-center gap-0.5 rounded-lg border border-line-strong bg-frame p-0.5 [&>button]:h-7 [&>button]:px-3 [&>button]:text-[13px] [&>button[aria-pressed=false]]:border-transparent [&>button[aria-pressed=false]]:bg-transparent [&>button[aria-pressed=false]]:shadow-none"
            >
              {METRIC_WINDOWS.map((option) => (
                <Button
                  key={option}
                  variant={option === days ? 'primary' : 'secondary'}
                  aria-pressed={option === days}
                  onClick={() => updateParams({ days: option })}
                >
                  {option} days
                </Button>
              ))}
            </div>
          </div>
          <SelectField
            label="Environment"
            value={environment}
            options={project.environments.map((env) => ({ value: env, label: env }))}
            onChange={(event) => updateParams({ environment: event.target.value })}
            className="flex items-center gap-2.5 max-sm:[&_label]:sr-only [&_label]:font-normal [&_label]:text-fg-subtle [&>div]:mt-0 [&>div]:w-40"
          />
        </div>
      </div>

      {isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> Loading metrics...
        </p>
      )}

      {error && (
        <Alert tone="error" title="Could not load metrics">
          {error.message}
        </Alert>
      )}

      {data && (
        <div
          aria-busy={isPlaceholderData || undefined}
          className={cx('flex flex-col gap-6', isPlaceholderData && 'opacity-60')}
        >
          {isEmpty ? (
            <Card className="text-center">
              <h3 className="font-semibold">No deployments in the last {data.days} days</h3>
              <p className="mt-1 text-sm text-fg-muted">
                Nothing was deployed to {data.environment} in this window.{' '}
                <Link to="settings" className="font-medium text-link hover:underline">
                  Connect CI in Settings
                </Link>{' '}
                to record every deployment automatically, or try another window or environment.
              </p>
            </Card>
          ) : (
            <DialRail data={data}>
              <div className="flex flex-col gap-6">
                <PerformanceSummary
                  metrics={data.metrics}
                  previous={data.previous}
                  days={data.days}
                  trend={data.trend}
                  timeline={data.timeline}
                />
                <InsightsPanel insights={data.insights} />
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6 xl:grid-cols-5 xl:gap-y-0">
                  {METRIC_CARDS.map((card, index) => (
                    <MetricCard
                      key={card.key}
                      className={CARD_SPANS[index]}
                      card={card}
                      metric={data.metrics[card.key]}
                      previous={data.previous?.[card.key]}
                      days={data.days}
                    />
                  ))}
                </div>
                <DeploymentsChart series={data.series} days={data.days} />
              </div>
            </DialRail>
          )}
        </div>
      )}
    </section>
  );
}
