import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, doraProfile, levelPosition } from '@bifrost/shared';
import { Target, Trophy } from 'lucide-react';
import { useId } from 'react';
import { LevelGauge } from '../../components/charts/LevelGauge.jsx';
import { Sparkline } from '../../components/charts/Sparkline.jsx';
import { LEVEL_STYLES } from '../../components/levels.js';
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

// Name, value and level | the ruler | the trend line (from lg up; under the ruler before).
const ROW_COLUMNS = 'sm:grid-cols-[19.5rem_1fr] lg:grid-cols-[19.5rem_1fr_8rem]';

/**
 * The metric through the window, one point per step, with the step values in text for
 * screen readers. Times and rates are plotted as they are, so for those a falling line is
 * an improvement; the dot at the end takes the metric's current level colour.
 */
function Trend({ metricKey, trend, level }) {
  const card = METRIC_CARDS.find((c) => c.key === metricKey);
  const values = trend.map((point) => card.value(point.metrics[metricKey]));

  return (
    <div className="sm:col-start-2 lg:col-start-auto">
      <Sparkline values={values} dotClass={level ? LEVEL_STYLES[level].bg : 'bg-fg-faint'} />
      <span className="sr-only">
        Trend, oldest first: {values.map((value) => card.format(value)).join(', ')}
      </span>
    </div>
  );
}

/**
 * A bullet graph (Stephen Few) for one metric: the four levels as bands on a neutral track,
 * only the level the metric is in drawn in its colour, and a marker where its value sits.
 * (Faded level colours over navy turned muddy maroon and olive, so the others stay grey.) Decorative: the
 * row it is in states the level and value in words.
 */
function LevelRuler({ position, level }) {
  return (
    <div aria-hidden="true" className="relative h-5">
      <div className="absolute inset-x-0 top-1/2 flex h-1.5 -translate-y-1/2 gap-0.5">
        {SCALE.map((step) => (
          <div
            key={step.level}
            className={cx('flex-1 rounded-[1px]', step.level === level ? step.band : 'bg-line')}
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

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Where this window's metrics sit against the DORA benchmarks: an overall level on a gauge,
 * the one metric to work on next (the weakest) with what it would take, then each rated
 * metric on the Low-to-Elite scale with its trend through the window. The rules live in
 * @bifrost/shared (doraLevels.js); this component only shows them.
 */
export function PerformanceSummary({ metrics, days, trend = [] }) {
  const headingId = useId();
  const { levels, overall, constraint, next } = doraProfile(metrics);
  if (!overall) return null;

  const gap = next && describeLevelGap(constraint, metrics[constraint], days);
  const stepDays = trend.length
    ? Math.round((new Date(trend[0].to) - new Date(trend[0].from)) / DAY_MS)
    : null;

  return (
    <section
      aria-labelledby={headingId}
      className="overflow-hidden rounded-xl border border-line bg-surface shadow-card"
    >
      <div className="grid border-b border-line-subtle lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex items-center gap-6 p-6">
          <LevelGauge
            level={overall}
            position={levelPosition(constraint, metrics[constraint])}
            className="w-32 shrink-0 sm:w-40"
          />
          <div className="min-w-0">
            <h3 id={headingId} className="text-[13px] font-medium text-fg-subtle">
              DORA performance level
            </h3>
            <p
              className={cx(
                'mt-0.5 text-4xl leading-none font-semibold tracking-[-0.03em] sm:text-5xl',
                TEXT[overall],
              )}
            >
              {DORA_LEVEL_LABELS[overall]}
            </p>
            <p className="mt-2 text-sm text-fg-subtle">
              Set by the weakest of the four rated metrics
              {days ? `, over the last ${days} days` : ''}.
            </p>
          </div>
        </div>

        <div className="border-t border-line-subtle bg-frame/40 p-6 lg:border-t-0 lg:border-l">
          {next ? (
            <div className="flex gap-3.5">
              <span
                className={cx(
                  'grid size-9 shrink-0 place-items-center rounded-lg ring-1 ring-inset',
                  LEVEL_STYLES[next.level].soft,
                  LEVEL_STYLES[next.level].text,
                )}
              >
                <Target aria-hidden="true" className="size-4.5" />
              </span>
              <div className="min-w-0 text-sm">
                <p className="text-[13px] font-medium text-fg-subtle">Focus next</p>
                <p className="mt-0.5 text-base font-semibold text-fg">
                  {DORA_BENCHMARKS[constraint].label}
                </p>
                <p className="mt-1.5 text-fg-secondary">
                  To reach{' '}
                  <span className={cx('font-medium', TEXT[next.level])}>
                    {DORA_LEVEL_LABELS[next.level]}
                  </span>
                  , {next.goal}.
                </p>
                {gap && <p className="mt-1 text-fg-subtle">{gap}</p>}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-level-elite/12 text-level-elite ring-1 ring-level-elite/30 ring-inset">
                <Trophy aria-hidden="true" className="size-4.5" />
              </span>
              <p className="text-sm font-medium text-fg">
                Every rated metric is at the elite level.
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="px-6 pt-5 pb-2">
        {/* Level names over the four quarters of the rulers, and the trend column's title. */}
        <div aria-hidden="true" className={cx('hidden gap-x-8 pb-1 sm:grid', ROW_COLUMNS)}>
          <span />
          <div className="grid grid-cols-4 gap-0.5 text-[11px] font-medium">
            {SCALE.map((step) => (
              <span key={step.level} className={step.text}>
                {DORA_LEVEL_LABELS[step.level]}
              </span>
            ))}
          </div>
          {stepDays && (
            <span className="hidden text-[11px] text-fg-faint lg:block">
              Trend, {stepDays}-day steps
            </span>
          )}
        </div>

        <ul aria-label="Level of each metric" className="divide-y divide-line-subtle">
          {Object.entries(DORA_BENCHMARKS).map(([key, benchmark]) => {
            const level = levels[key];
            const position = levelPosition(key, metrics[key]);
            const isFocus = key === constraint && next;
            return (
              <li key={key} className={cx('grid items-center gap-x-8 gap-y-2 py-3.5', ROW_COLUMNS)}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span
                    className={cx('flex items-center gap-2', isFocus ? 'text-fg' : 'text-fg-muted')}
                  >
                    {benchmark.label}
                  </span>
                  <span className="shrink-0 text-right">
                    {level ? (
                      <>
                        <span className="font-medium text-fg">
                          {formatValue(key, metrics[key])}
                        </span>{' '}
                        <span className={cx('text-xs font-semibold', TEXT[level])}>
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
                {trend.length > 0 && <Trend metricKey={key} trend={trend} level={level} />}
              </li>
            );
          })}
        </ul>
      </div>

      <details className="border-t border-line-subtle px-6 py-4 text-sm text-fg-muted">
        <summary className="cursor-pointer text-[13px] font-medium text-fg-subtle transition-colors hover:text-fg">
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
    </section>
  );
}
