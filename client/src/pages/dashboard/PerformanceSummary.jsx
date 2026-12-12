import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, doraProfile } from '@bifrost/shared';
import { useId } from 'react';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';
import { ExplorePanel } from './ExplorePanel.jsx';
import { describeFinding } from './finding.js';
import { describeLevelGap } from './levelGap.js';

const REPORT_URL = 'https://services.google.com/fh/files/misc/2024_final_dora_report.pdf';

// Low to Elite, left to right, in the theme's level colours (the same as the brand mark).
const SCALE = ['low', 'medium', 'high', 'elite'];
const TEXT = Object.fromEntries(SCALE.map((level) => [level, LEVEL_STYLES[level].text]));
// The card around the level takes the level's colour. Full class names, for Tailwind.
const CARD = {
  low: 'border-level-low/40 from-level-low/16',
  medium: 'border-level-medium/40 from-level-medium/16',
  high: 'border-level-high/40 from-level-high/16',
  elite: 'border-level-elite/40 from-level-elite/16',
};
const STEP_ON = {
  low: 'bg-level-low text-canvas',
  medium: 'bg-level-medium text-canvas',
  high: 'bg-level-high text-canvas',
  elite: 'bg-level-elite text-canvas',
};
const STEP_NEXT = {
  low: 'ring-level-low text-level-low',
  medium: 'ring-level-medium text-level-medium',
  high: 'ring-level-high text-level-high',
  elite: 'ring-level-elite text-level-elite',
};

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The ladder from Low to Elite: where the project is, filled in its colour, and the level
 * above it outlined, since that is the one to aim for. The words say the same in text.
 */
function Ladder({ overall, next }) {
  return (
    <ol aria-label="DORA levels, Low to Elite" className="flex flex-wrap items-center gap-1.5">
      {SCALE.map((level, index) => {
        const isOn = level === overall;
        const isNext = level === next?.level;
        return (
          <li key={level} className="flex items-center gap-1.5">
            {index > 0 && <span aria-hidden="true" className="h-px w-3 bg-line-strong sm:w-5" />}
            <span
              aria-current={isOn ? 'step' : undefined}
              className={cx(
                'rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors duration-500',
                isOn && STEP_ON[level],
                isNext && cx('ring-1 ring-inset', STEP_NEXT[level]),
                !isOn && !isNext && 'bg-muted text-fg-subtle',
              )}
            >
              {DORA_LEVEL_LABELS[level]}
              {isNext && <span className="sr-only"> (next)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The top of the dashboard: the project's DORA level on a Low-to-Elite ladder, and a
 * headline that says what the numbers mean ("Ships at Elite speed, but 1 in 6 deployments
 * fails") with what it would take to climb a level. Then, further down the page, the
 * explore panel (one metric at a time, with its trend, each deployment, and the sum behind
 * the number). The rules live in @bifrost/shared (doraLevels.js); this component only
 * shows them.
 *
 * It renders two siblings: the dashboard lays its sections out in a flex column and the
 * explore panel uses `order` to sit under the metric cards.
 */
export function PerformanceSummary({ metrics, previous, days, trend = [], timeline }) {
  const headingId = useId();
  const profile = doraProfile(metrics);
  const { levels, overall, constraint, next } = profile;
  if (!overall) return null;

  const gap = next && describeLevelGap(constraint, metrics[constraint], days);

  return (
    <>
      <section aria-labelledby={headingId} className="space-y-5">
        <div
          className={cx(
            'flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border bg-gradient-to-r to-transparent px-5 py-4',
            CARD[overall],
          )}
        >
          <div>
            <h3 id={headingId} className="text-xs font-medium text-fg-subtle">
              DORA level
            </h3>
            <p
              className={cx(
                'font-display text-2xl leading-tight font-bold tracking-tight',
                TEXT[overall],
              )}
            >
              {DORA_LEVEL_LABELS[overall]}
            </p>
          </div>
          <Ladder overall={overall} next={next} />
          <p className="text-[13px] text-fg-subtle sm:ml-auto">
            {next ? (
              <>
                Set by the weakest metric:{' '}
                <span className="font-semibold text-fg">
                  {DORA_BENCHMARKS[constraint].label.toLowerCase()}
                </span>
              </>
            ) : (
              'Every rated metric is Elite'
            )}
            {days ? `, last ${days} days` : ''}
          </p>
        </div>

        <div>
          <p className="max-w-4xl font-display text-2xl leading-[1.15] font-bold tracking-tight text-balance text-fg sm:text-[2rem]">
            {describeFinding(metrics, profile)}
          </p>
          {next && (
            <p className="mt-2 max-w-3xl text-sm text-fg-subtle">
              That keeps it at {DORA_LEVEL_LABELS[overall]}. To reach{' '}
              <span className={cx('font-semibold', TEXT[next.level])}>
                {DORA_LEVEL_LABELS[next.level]}
              </span>
              , {next.goal}.{gap && ` ${gap}`}
            </p>
          )}
        </div>
      </section>

      <ExplorePanel
        className="order-1"
        metrics={metrics}
        previous={previous}
        trend={trend}
        timeline={timeline}
        days={days}
        levels={levels}
        initial={next ? constraint : 'deploymentFrequency'}
      >
        <details className="border-t border-line-subtle px-5 py-4 text-sm text-fg-muted sm:px-6">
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
                    <th
                      key={level}
                      scope="col"
                      className={cx('py-1 pr-3 font-medium', TEXT[level])}
                    >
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
            , joined up so every value gets one level. The overall level is the weakest of the four
            rated metrics. Deployment rework rate is not rated: the report gives no levels for it.
          </p>
        </details>
      </ExplorePanel>
    </>
  );
}
