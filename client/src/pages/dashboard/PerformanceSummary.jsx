import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, doraProfile, levelPosition } from '@bifrost/shared';
import { useId } from 'react';
import { Card } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { describeLevelGap } from './levelGap.js';
import { METRIC_CARDS } from './metricCards.js';

const REPORT_URL = 'https://services.google.com/fh/files/misc/2024_final_dora_report.pdf';

// Low to Elite, left to right, in the theme's level colours (the same as the brand mark).
// Full class names, so Tailwind finds them when it scans the source.
const SCALE = [
  { level: 'low', band: 'bg-level-low', text: 'text-level-low' },
  { level: 'medium', band: 'bg-level-medium', text: 'text-level-medium' },
  { level: 'high', band: 'bg-level-high', text: 'text-level-high' },
  { level: 'elite', band: 'bg-level-elite', text: 'text-level-elite' },
];
const TEXT = Object.fromEntries(SCALE.map(({ level, text }) => [level, text]));

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
const formatValue = (key, metric) => {
  const card = METRIC_CARDS.find((c) => c.key === key);
  return card.format(card.value(metric));
};

// The metric name, its value and its level, one above the other, for the left column.
const RULER_COLUMNS = 'sm:grid-cols-[18rem_1fr]';

/**
 * A bullet graph (Stephen Few) for one metric: the four levels as bands, the level the
 * metric is in drawn at full strength, and a marker where its value sits. Decorative: the
 * row it is in states the level and value in words.
 */
function LevelRuler({ position, level }) {
  return (
    <div aria-hidden="true" className="relative h-5">
      <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 gap-0.5">
        {SCALE.map((step) => (
          <div
            key={step.level}
            className={cx('flex-1 rounded-[1px]', step.band, step.level !== level && 'opacity-25')}
          />
        ))}
      </div>
      <div
        className="absolute top-0 h-5 w-[3px] -translate-x-1/2 rounded-full bg-fg ring-2 ring-surface"
        style={{ left: `${position * 100}%` }}
      />
    </div>
  );
}

/**
 * Where this window's metrics sit against the DORA benchmarks: an overall level, each rated
 * metric placed on the Low-to-Elite scale, and the one to work on next (the weakest) with
 * what it would take. The rules live in @bifrost/shared (doraLevels.js); this component only
 * shows them.
 */
export function PerformanceSummary({ metrics, days }) {
  const headingId = useId();
  const { levels, overall, constraint, next } = doraProfile(metrics);
  if (!overall) return null;

  const gap = next && describeLevelGap(constraint, metrics[constraint], days);

  return (
    <Card as="section" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <div>
          <h3 id={headingId} className="text-sm font-medium text-fg-muted">
            DORA performance level
          </h3>
          <p className={cx('mt-1 text-3xl font-semibold tracking-tight', TEXT[overall])}>
            {DORA_LEVEL_LABELS[overall]}
          </p>
          <p className="mt-1 text-sm text-fg-subtle">
            Set by the weakest of the four rated metrics.
          </p>
        </div>
        <div className="max-w-md border-l-2 border-line-strong pl-4 text-sm text-fg-secondary">
          {next ? (
            <>
              <p>
                <span className="font-medium text-fg">
                  Focus next: {DORA_BENCHMARKS[constraint].label}.
                </span>{' '}
                To reach {DORA_LEVEL_LABELS[next.level]}, {next.goal}.
              </p>
              {gap && <p className="mt-1 text-fg-muted">{gap}</p>}
            </>
          ) : (
            <p className="font-medium text-fg">Every rated metric is at the elite level.</p>
          )}
        </div>
      </div>

      <div className="mt-6">
        {/* Level names over the four quarters of the rulers below. */}
        <div aria-hidden="true" className={cx('hidden gap-x-6 sm:grid', RULER_COLUMNS)}>
          <span />
          <div className="grid grid-cols-4 gap-0.5 text-xs font-medium">
            {SCALE.map((step) => (
              <span key={step.level} className={step.text}>
                {DORA_LEVEL_LABELS[step.level]}
              </span>
            ))}
          </div>
        </div>

        <ul aria-label="Level of each metric" className="divide-y divide-line-subtle">
          {Object.entries(DORA_BENCHMARKS).map(([key, benchmark]) => {
            const level = levels[key];
            const position = levelPosition(key, metrics[key]);
            return (
              <li key={key} className={cx('grid items-center gap-x-6 gap-y-2 py-3', RULER_COLUMNS)}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className={cx(key === constraint && next ? 'text-fg' : 'text-fg-muted')}>
                    {benchmark.label}
                  </span>
                  <span className="shrink-0 text-right">
                    {level ? (
                      <>
                        <span className="text-fg-secondary tabular-nums">
                          {formatValue(key, metrics[key])}
                        </span>{' '}
                        <span className={cx('font-medium', TEXT[level])}>
                          {DORA_LEVEL_LABELS[level]}
                        </span>
                      </>
                    ) : (
                      <span className="text-fg-faint">No data</span>
                    )}
                  </span>
                </div>
                {position === null ? (
                  <div aria-hidden="true" className="h-1.5 rounded-[1px] bg-muted" />
                ) : (
                  <LevelRuler position={position} level={level} />
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <details className="mt-3 text-sm text-fg-muted">
        <summary className="cursor-pointer font-medium text-link hover:underline">
          How levels are worked out
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-xs">
            <caption className="sr-only">What each DORA level takes</caption>
            <thead className="text-fg-subtle">
              <tr>
                <th scope="col" className="py-1 pr-3 font-medium">
                  Metric
                </th>
                {['elite', 'high', 'medium'].map((level) => (
                  <th key={level} scope="col" className={cx('py-1 pr-3 font-medium', TEXT[level])}>
                    {DORA_LEVEL_LABELS[level]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {Object.entries(DORA_BENCHMARKS).map(([key, benchmark]) => (
                <tr key={key}>
                  <th scope="row" className="py-1.5 pr-3 font-medium text-fg-secondary">
                    {benchmark.label}
                  </th>
                  {['elite', 'high', 'medium'].map((level) => (
                    <td key={level} className="py-1.5 pr-3">
                      {capitalize(benchmark.thresholds[level].goal)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs">
          Anything below Medium is Low. Cut-offs follow the{' '}
          <a href={REPORT_URL} target="_blank" rel="noreferrer" className="underline">
            2024 DORA report
          </a>
          , joined up so every value gets one level. On each ruler, a level&apos;s width runs
          between its two cut-offs, on a log scale for times and frequencies. Deployment rework rate
          is not rated: the report gives no levels for it.
        </p>
      </details>
    </Card>
  );
}
