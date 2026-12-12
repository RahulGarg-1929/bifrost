import { useId } from 'react';
import { Card } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';

// A risk is worth acting on; good news is worth knowing. The word is in the list too
// (visually hidden), so the meaning never rests on the dot's colour alone.
const TONES = {
  risk: { dot: 'bg-warn', label: 'Risk' },
  good: { dot: 'bg-ok', label: 'Good' },
};

/**
 * Patterns behind this window's numbers, from the rules in server/src/modules/metrics/
 * insights.js. Renders nothing if the API sent no insights field.
 */
export function InsightsPanel({ insights }) {
  const headingId = useId();
  if (!insights) return null;

  return (
    <Card as="section" aria-labelledby={headingId}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id={headingId} className="font-semibold">
          What stands out
        </h3>
        <p className="text-xs text-fg-subtle">
          Simple rules, shown only with enough deployments to tell a pattern from luck.
        </p>
      </div>

      {insights.length === 0 ? (
        <p className="mt-3 text-sm text-fg-muted">
          Nothing stands out in this window: no weekday, stale-change or recovery pattern is strong
          enough to call.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-line-subtle">
          {insights.map((insight) => (
            <li key={insight.id} className="flex gap-3 py-3 first:pt-1 last:pb-0">
              <span
                aria-hidden="true"
                className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', TONES[insight.tone]?.dot)}
              />
              <div>
                <p className="text-sm font-medium text-fg">
                  <span className="sr-only">{TONES[insight.tone]?.label}: </span>
                  {insight.title}
                </p>
                <p className="mt-0.5 text-sm text-fg-muted">{insight.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
