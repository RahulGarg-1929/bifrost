import { useId } from 'react';
import { Card } from '../../components/ui/index.js';

// Series dates are UTC days ("2026-12-12"), so they are formatted in UTC too: in the reader's
// own zone, anyone west of UTC would see every day labelled one day early.
const dayFormat = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

const formatDay = (date) => dayFormat.format(new Date(`${date}T00:00:00Z`));

const describeDay = (day) =>
  `${formatDay(day.date)}: ${day.deployments} ${day.deployments === 1 ? 'deployment' : 'deployments'}, ${day.failed} failed`;

/**
 * Deployments per day, failed ones in red at the base of each bar. Built from plain elements
 * so it needs no chart library. The bars are hidden from screen readers, which get a table
 * with the same numbers instead.
 */
export function DeploymentsChart({ series, days }) {
  const headingId = useId();
  const busiest = Math.max(1, ...series.map((day) => day.deployments));
  const percentOf = (count) => `${(count / busiest) * 100}%`;

  return (
    <Card as="section" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId} className="font-semibold">
          Deployments per day
        </h3>
        <ul aria-hidden="true" className="flex gap-4 text-xs text-slate-600">
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" /> Succeeded
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-red-500" /> Failed
          </li>
        </ul>
      </div>

      <div aria-hidden="true" className="mt-4 overflow-x-auto">
        <div className="min-w-[32rem]">
          <div className="flex h-40 gap-3">
            <div className="flex w-6 flex-col justify-between text-right text-xs text-slate-500 tabular-nums">
              <span>{busiest}</span>
              <span>0</span>
            </div>
            <div className="flex flex-1 items-end gap-px border-b border-slate-300">
              {series.map((day) => (
                <div
                  key={day.date}
                  title={describeDay(day)}
                  className="flex h-full flex-1 flex-col justify-end gap-0.5 hover:bg-slate-100"
                >
                  {day.deployments > day.failed && (
                    <div
                      className="bg-indigo-500 first:rounded-t-sm"
                      style={{ height: percentOf(day.deployments - day.failed) }}
                    />
                  )}
                  {day.failed > 0 && (
                    <div
                      className="bg-red-500 first:rounded-t-sm"
                      style={{ height: percentOf(day.failed) }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
          {series.length > 0 && (
            <div className="mt-1 ml-9 flex justify-between text-xs text-slate-500">
              <span>{formatDay(series[0].date)}</span>
              <span>{formatDay(series.at(-1).date)}</span>
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-xs text-slate-500">Days are in UTC.</p>

      <table className="sr-only">
        <caption>Deployments per day, last {days} days. Days are in UTC.</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Deployments</th>
            <th scope="col">Failed</th>
          </tr>
        </thead>
        <tbody>
          {series.map((day) => (
            <tr key={day.date}>
              <th scope="row">{formatDay(day.date)}</th>
              <td>{day.deployments}</td>
              <td>{day.failed}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
