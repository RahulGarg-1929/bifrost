import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, nextLevelGap } from '@bifrost/shared';
import { useId, useState } from 'react';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';
import { formatShortDay } from '../../lib/format.js';
import { METRIC_CARDS, NO_DATA } from './metricCards.js';
import { explainMetric } from './explain.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const isNumber = (value) => typeof value === 'number' && Number.isFinite(value);

// Short names for the tabs; the cards above carry the full ones.
const TAB_LABELS = {
  deploymentFrequency: 'Frequency',
  changeLeadTime: 'Lead time',
  changeFailRate: 'Fail rate',
  failedDeploymentRecoveryTime: 'Recovery',
  deploymentReworkRate: 'Rework',
};

// The band a value should sit in to reach the next level (or stay Elite), for the chart:
// { level, from, to } in the metric's own units, where `to` may be Infinity.
function targetBand(key, metric, level) {
  const benchmark = DORA_BENCHMARKS[key];
  if (!benchmark || !level) return null;
  const target = level === 'elite' ? 'elite' : nextLevelGap(key, metric, 30)?.level;
  if (!target) return null;
  const { limit } = benchmark.thresholds[target];
  return benchmark.higherIsBetter
    ? { level: target, from: limit, to: Infinity }
    : { level: target, from: 0, to: limit };
}

/**
 * One metric at a time, explained: its value in each step of the window as a line, with the
 * previous window's value dotted across and the band it needs to sit in for the next level;
 * under it, every deployment on the same time axis (failures in red, hotfixes in violet), so
 * a bump in the line sits over the deployments that caused it; and the sum behind the number.
 * Patterns from Vercel's Speed Insights (deployments on the metric chart) and from period
 * comparisons in Shopify and Mixpanel.
 */
export function ExplorePanel({
  metrics,
  previous,
  trend = [],
  timeline,
  days,
  levels,
  initial,
  className,
  children,
}) {
  const [selected, setSelected] = useState(initial);
  const baseId = useId();
  const card = METRIC_CARDS.find((c) => c.key === selected);
  const level = levels[selected] ?? null;
  const explanation = explainMetric(selected, metrics[selected], timeline, days, level);

  return (
    <section
      aria-labelledby={`${baseId}-title`}
      className={cx(
        'overflow-hidden rounded-2xl border border-line bg-surface shadow-card',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 pt-5 sm:px-6">
        <div>
          <h3 id={`${baseId}-title`} className="font-display text-lg font-bold tracking-tight">
            Explore a metric
          </h3>
          <p className="mt-0.5 text-[13px] text-fg-subtle">
            How it moved over {days} days, the deployments behind it, and how it is worked out.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Metric"
          className="flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-line-subtle bg-frame p-1 [scrollbar-width:none]"
        >
          {METRIC_CARDS.map(({ key }) => {
            const isSelected = key === selected;
            const tabLevel = levels[key];
            return (
              <button
                key={key}
                type="button"
                role="tab"
                id={`${baseId}-tab-${key}`}
                aria-selected={isSelected}
                aria-controls={`${baseId}-panel`}
                onClick={() => setSelected(key)}
                className={cx(
                  'flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150',
                  isSelected
                    ? 'bg-muted text-fg shadow-card'
                    : 'text-fg-subtle hover:bg-subtle hover:text-fg-secondary',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cx(
                    'size-1.5 rounded-full',
                    tabLevel ? LEVEL_STYLES[tabLevel].bg : 'bg-fg-faint',
                  )}
                />
                {TAB_LABELS[key]}
                {tabLevel && <span className="sr-only">, {DORA_LEVEL_LABELS[tabLevel]}</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${selected}`}
        // A new key replays the unfold, so switching metric reads as a new view.
        key={selected}
        className="animate-unfold px-5 pt-4 pb-5 sm:px-6"
      >
        <TrendChart
          card={card}
          trend={trend}
          previous={previous?.[selected]}
          band={targetBand(selected, metrics[selected], level)}
          days={days}
        />
        <DeployStrip timeline={timeline} trend={trend} highlight={explanation?.highlight} />
        {explanation && <HowWorkedOut explanation={explanation} level={level} />}
      </div>

      {children}
    </section>
  );
}

const DURATION_STEPS = [
  60, 300, 600, 900, 1800, 3600, 2, 3, 4, 6, 12, 24, 48, 72, 168, 336, 720,
].map((value, index) => (index > 5 ? value * 3600 : value));

/** A round step for the chart's gridlines, at least `raw`: 1, 2, 2.5 or 5 times a power of ten, or a round duration for times. */
function niceStep(raw, key) {
  if (!(raw > 0)) return 1;
  if (key === 'changeLeadTime' || key === 'failedDeploymentRecoveryTime') {
    return DURATION_STEPS.find((step) => step >= raw) ?? Math.ceil(raw / 86400) * 86400;
  }
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * power).find((step) => step >= raw - 1e-12);
}

/**
 * The metric through the window, one point per step, drawn in HTML and an SVG line so the
 * labels stay crisp at any width. The previous window is a dotted line across; the band for
 * the next level is shaded in that level's colour. The step values are also in a list for
 * screen readers.
 */
function TrendChart({ card, trend, previous, band, days }) {
  const values = trend.map((point) => card.value(point.metrics[card.key]));
  const known = values.filter(isNumber);
  const previousValue = previous ? card.value(previous) : null;
  if (known.length === 0) {
    return <p className="py-10 text-center text-sm text-fg-subtle">{NO_DATA} in this window.</p>;
  }

  const finiteBand = band && [band.from, Number.isFinite(band.to) ? band.to : null];
  const step = niceStep(
    Math.max(
      ...known,
      isNumber(previousValue) ? previousValue : 0,
      finiteBand?.[0] ?? 0,
      finiteBand?.[1] ?? 0,
    ) / 3.6,
    card.key,
  );
  const top = step * 4;
  const y = (value) => 100 - (Math.min(value, top) / top) * 100;
  const x = (index) => ((index + 0.5) / values.length) * 100;
  const points = values
    .map((value, index) => (isNumber(value) ? `${x(index)},${y(value)}` : null))
    .filter(Boolean)
    .join(' ');
  const stepDays = trend.length
    ? Math.round((new Date(trend[0].to) - new Date(trend[0].from)) / DAY_MS)
    : null;
  const last = values.findLastIndex(isNumber);

  return (
    <figure>
      <figcaption className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-sm font-semibold text-fg">
          {card.label}
          {stepDays && <span className="font-normal text-fg-subtle">, {stepDays}-day steps</span>}
        </span>
        <span aria-hidden="true" className="flex flex-wrap gap-x-4 text-xs text-fg-subtle">
          <span className="flex items-center gap-1.5">
            <i className="h-0.5 w-4 rounded bg-fg" /> Last {days} days
          </span>
          {isNumber(previousValue) && (
            <span className="flex items-center gap-1.5">
              <i className="w-4 border-t-2 border-dotted border-fg-faint" /> Previous {days} days
            </span>
          )}
          {band && (
            <span className="flex items-center gap-1.5">
              <i className={cx('h-2.5 w-4 rounded-sm opacity-40', LEVEL_STYLES[band.level].bg)} />{' '}
              {DORA_LEVEL_LABELS[band.level]}
            </span>
          )}
        </span>
      </figcaption>

      <div aria-hidden="true" className="relative ml-14 h-48">
        {/* Gridlines and their labels, at a quarter, half and three quarters of the top. */}
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
          <div
            key={fraction}
            className="absolute inset-x-0 border-t border-line-subtle"
            style={{ top: `${y(fraction * top)}%` }}
          >
            <span className="absolute -top-2 -left-14 w-12 text-right text-[11px] text-fg-faint">
              {card.format(fraction * top).replace(' / week', '')}
            </span>
          </div>
        ))}

        {band && (
          <div
            className={cx('absolute inset-x-0 opacity-15', LEVEL_STYLES[band.level].bg)}
            style={{
              top: `${Number.isFinite(band.to) ? y(band.to) : 0}%`,
              bottom: `${100 - y(band.from)}%`,
            }}
          />
        )}

        {/* The line draws itself left to right when a metric is picked. */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full animate-reveal overflow-visible"
        >
          {isNumber(previousValue) && (
            <line
              x1="0"
              x2="100"
              y1={y(previousValue)}
              y2={y(previousValue)}
              className="stroke-fg-faint"
              strokeWidth="1.5"
              strokeDasharray="2 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <polyline
            points={points}
            fill="none"
            className="stroke-fg"
            strokeWidth="2"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {values.map((value, index) =>
          isNumber(value) ? (
            <span
              key={trend[index].from}
              title={`${formatShortDay(trend[index].from)}: ${card.format(value)}`}
              className={cx(
                'absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-surface',
                index === last ? 'size-3 bg-fg' : 'bg-fg-secondary',
              )}
              style={{ left: `${x(index)}%`, top: `${y(value)}%` }}
            />
          ) : null,
        )}
      </div>

      <div aria-hidden="true" className="relative ml-14 h-5 text-[11px] text-fg-faint">
        {trend.map((point, index) => (
          <span
            key={point.from}
            className="absolute top-1 -translate-x-1/2 whitespace-nowrap max-sm:[&:nth-child(even)]:hidden"
            style={{ left: `${x(index)}%` }}
          >
            {formatShortDay(point.from)}
          </span>
        ))}
      </div>

      <ol className="sr-only">
        {values.map((value, index) => (
          <li key={trend[index].from}>
            From {formatShortDay(trend[index].from)}: {card.format(value)}
          </li>
        ))}
        {isNumber(previousValue) && (
          <li>
            Previous {days} days: {card.format(previousValue)}
          </li>
        )}
      </ol>
    </figure>
  );
}

/**
 * Every deployment in the window as a tick on the chart's time axis: red when it failed,
 * violet for a hotfix, grey otherwise. Ticks drop in one after another when the panel
 * opens. `highlight` (from the explanation) picks out the deployments behind the selected
 * number, e.g. only the failures for change fail rate.
 */
function DeployStrip({ timeline, trend, highlight }) {
  if (!timeline?.length || !trend.length) return null;
  const from = new Date(trend[0].from).getTime();
  const to = new Date(trend.at(-1).to).getTime();
  const at = (date) => ((new Date(date).getTime() - from) / (to - from)) * 100;

  return (
    <div className="mt-3 ml-14">
      <div aria-hidden="true" className="relative h-7 border-b border-line">
        {timeline.map((deployment, index) => {
          const isLit = !highlight || highlight(deployment);
          return (
            <span
              key={deployment.id}
              title={`${formatShortDay(deployment.deployedAt)} · ${deployment.commitSha?.slice(0, 7) ?? 'deployment'}${
                deployment.failed ? ' · failed' : ''
              }`}
              style={{ left: `${at(deployment.deployedAt)}%`, animationDelay: `${index * 12}ms` }}
              className={cx(
                'absolute bottom-0 h-5 w-[3px] -translate-x-1/2 animate-drop rounded-full transition-opacity duration-300',
                deployment.failed
                  ? 'bg-level-low shadow-[0_0_8px_1px] shadow-level-low/70'
                  : deployment.isHotfix
                    ? 'bg-hotfix'
                    : 'bg-series',
                !isLit && 'opacity-25',
              )}
            />
          );
        })}
      </div>
      <p className="mt-1.5 text-[11px] text-fg-faint">
        Each deployment on the same time axis: <span className="text-level-low">failed</span>,{' '}
        <span className="text-hotfix">hotfix</span>, or shipped cleanly.
      </p>
    </div>
  );
}

/** The sum behind the number, and the counts it is made of. */
function HowWorkedOut({ explanation, level }) {
  return (
    <div className="mt-5 grid gap-4 border-t border-line-subtle pt-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div>
        <h4 className="text-sm font-semibold text-fg">How this number is worked out</h4>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex flex-col items-center font-mono text-[13px] leading-tight text-fg-secondary">
            <span className="border-b border-fg-subtle px-1 pb-0.5">{explanation.top}</span>
            <span className="px-1 pt-0.5">{explanation.bottom}</span>
          </span>
          {explanation.times && (
            <span className="font-mono text-[13px] text-fg-secondary">{explanation.times}</span>
          )}
          <span className="text-fg-faint">=</span>
          <span
            className={cx(
              'font-display text-2xl font-bold tracking-tight',
              level ? LEVEL_STYLES[level].text : 'text-fg',
            )}
          >
            {explanation.result}
          </span>
        </p>
        <p className="mt-2 text-xs leading-relaxed text-fg-subtle">{explanation.rule}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2">
        {explanation.parts.map((part) => (
          <div key={part.label} className="flex flex-col rounded-xl bg-frame/70 px-3.5 py-2.5">
            <dt className="order-2 text-xs text-fg-subtle">{part.label}</dt>
            <dd
              className={cx(
                'order-1 font-display text-lg font-bold tracking-tight',
                part.tone === 'bad' ? 'text-level-low' : 'text-fg',
              )}
            >
              {part.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
