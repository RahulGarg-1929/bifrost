import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, doraProfile } from '@bifrost/shared';
import { useId } from 'react';
import { Badge, Card } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';

const REPORT_URL = 'https://services.google.com/fh/files/misc/2024_final_dora_report.pdf';

// The level is always written out, so it never depends on colour alone.
const LEVEL_TONES = { elite: 'indigo', high: 'green', medium: 'amber', low: 'red' };
const LEVEL_TEXT = {
  elite: 'text-indigo-700',
  high: 'text-emerald-700',
  medium: 'text-amber-700',
  low: 'text-red-700',
};

const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);

function LevelBadge({ level }) {
  if (!level) return <Badge>No data</Badge>;
  return <Badge tone={LEVEL_TONES[level]}>{DORA_LEVEL_LABELS[level]}</Badge>;
}

/**
 * Where this window's metrics sit against the DORA benchmarks: an overall level, the level of
 * each rated metric, and the one to work on next (the weakest). The rules live in
 * @bifrost/shared (doraLevels.js); this component only shows them.
 */
export function PerformanceSummary({ metrics }) {
  const headingId = useId();
  const { levels, overall, constraint, next } = doraProfile(metrics);
  if (!overall) return null;

  return (
    <Card as="section" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 id={headingId} className="text-sm font-medium text-slate-600">
            DORA performance level
          </h3>
          <p className={cx('mt-1 text-2xl font-semibold tracking-tight', LEVEL_TEXT[overall])}>
            {DORA_LEVEL_LABELS[overall]}
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Set by the weakest of the four rated metrics.
          </p>
        </div>
        <p className="max-w-sm text-sm text-slate-700">
          {next ? (
            <>
              <span className="font-medium">Focus next: {DORA_BENCHMARKS[constraint].label}.</span>{' '}
              To reach {DORA_LEVEL_LABELS[next.level]}, {next.goal}.
            </>
          ) : (
            <span className="font-medium">Every rated metric is at the elite level.</span>
          )}
        </p>
      </div>

      <ul
        aria-label="Level of each metric"
        className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        {Object.entries(DORA_BENCHMARKS).map(([key, benchmark]) => (
          <li
            key={key}
            className={cx(
              'flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm',
              key === constraint && next ? 'border-amber-300 bg-amber-50/50' : 'border-slate-200',
            )}
          >
            <span className="text-slate-700">{benchmark.label}</span>
            <LevelBadge level={levels[key]} />
          </li>
        ))}
      </ul>

      <details className="mt-4 text-sm text-slate-600">
        <summary className="cursor-pointer font-medium text-indigo-600 hover:underline">
          How levels are worked out
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-xs">
            <caption className="sr-only">What each DORA level takes</caption>
            <thead className="text-slate-500">
              <tr>
                <th scope="col" className="py-1 pr-3 font-medium">
                  Metric
                </th>
                {['elite', 'high', 'medium'].map((level) => (
                  <th key={level} scope="col" className="py-1 pr-3 font-medium">
                    {DORA_LEVEL_LABELS[level]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Object.entries(DORA_BENCHMARKS).map(([key, benchmark]) => (
                <tr key={key}>
                  <th scope="row" className="py-1.5 pr-3 font-medium text-slate-700">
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
          , joined up so every value gets one level. Deployment rework rate is not rated: the report
          gives no levels for it.
        </p>
      </details>
    </Card>
  );
}
