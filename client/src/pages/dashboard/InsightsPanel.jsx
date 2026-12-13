import { Lightbulb, ShieldCheck, TriangleAlert } from 'lucide-react';
import { useId } from 'react';
import { Card } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';

// A risk is worth acting on; good news is worth knowing. The word is in the list too
// (visually hidden), so the meaning never rests on the icon's colour alone.
const TONES = {
  risk: { Icon: TriangleAlert, chip: 'bg-warn/12 text-warn ring-warn/30', label: 'Risk' },
  good: { Icon: ShieldCheck, chip: 'bg-ok/12 text-ok ring-ok/30', label: 'Good' },
};

/**
 * Patterns behind this window's numbers, from the rules in server/src/modules/metrics/
 * insights.js. Renders nothing if the API sent no insights field.
 */
export function InsightsPanel({ insights }) {
  const headingId = useId();
  if (!insights) return null;

  // With nothing to call, a quiet line instead of a whole card.
  if (insights.length === 0) {
    return (
      <p className="order-2 flex items-center gap-2 px-1 text-xs text-fg-faint">
        <Lightbulb aria-hidden="true" className="size-3.5" />
        Nothing stands out in this window: no weekday, stale-change or recovery pattern is strong
        enough to call.
      </p>
    );
  }

  return (
    <Card as="section" aria-labelledby={headingId} className="order-2">
      <h3 id={headingId} className="flex items-center gap-2 font-semibold">
        <Lightbulb aria-hidden="true" className="size-4 text-fg-subtle" />
        What stands out
      </h3>
      <p className="mt-1 text-xs text-fg-faint">
        Simple rules, shown only with enough deployments to tell a pattern from luck.
      </p>
      {/* Rows on the card itself, split by hairlines: a boxed tile inside a boxed card was one
          frame too many. */}
      <ul className="mt-3 divide-y divide-line-subtle border-t border-line-subtle">
        {insights.map((insight) => {
          const tone = TONES[insight.tone] ?? TONES.risk;
          return (
            <li key={insight.id} className="flex gap-3 pt-3.5 pb-0.5 [&:not(:last-child)]:pb-3.5">
              <span
                aria-hidden="true"
                className={cx(
                  'grid size-7 shrink-0 place-items-center rounded-md ring-1 ring-inset',
                  tone.chip,
                )}
              >
                <tone.Icon className="size-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-fg">
                  <span className="sr-only">{tone.label}: </span>
                  {insight.title}
                </p>
                <p className="mt-0.5 text-sm text-fg-subtle">{insight.detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
