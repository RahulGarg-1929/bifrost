import { cx } from '../ui/cx.js';

/**
 * Deployments per day as a strip of thin bars, failed ones in red on top: a glance at how
 * steady delivery is. Decorative: the card next to it states the numbers in text.
 */
export function ActivityBars({ series, className }) {
  const peak = Math.max(1, ...series.map((day) => day.deployments));

  return (
    <div aria-hidden="true" className={cx('flex h-10 items-end gap-[3px]', className)}>
      {series.map((day) => (
        <div
          key={day.date}
          className="flex h-full min-w-0 flex-1 flex-col justify-end"
          title={`${day.date}: ${day.deployments} deployed, ${day.failed} failed`}
        >
          {day.deployments === 0 ? (
            <div className="h-px rounded-full bg-line-strong" />
          ) : (
            <div
              className="flex flex-col overflow-hidden rounded-[2px]"
              style={{ height: `${Math.max(12, (day.deployments / peak) * 100)}%` }}
            >
              {day.failed > 0 && <div className="bg-bad" style={{ flexGrow: day.failed }} />}
              <div className="bg-series" style={{ flexGrow: day.deployments - day.failed }} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
