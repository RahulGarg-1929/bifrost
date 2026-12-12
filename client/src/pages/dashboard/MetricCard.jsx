import { useId } from 'react';
import { Badge, Card } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { compareMetric, isMissing } from './metricCards.js';

// The word is in the badge, so better or worse never depends on colour alone.
const DIRECTIONS = {
  better: { label: 'Better', tone: 'green' },
  worse: { label: 'Worse', tone: 'red' },
  unchanged: { label: 'Unchanged', tone: 'slate' },
};

/**
 * One DORA metric: its value, the numbers behind it, and how it moved since the previous
 * window. A named region, so screen readers (and tests) can jump to it by its title.
 */
export function MetricCard({ card, metric, previous, days, className }) {
  const headingId = useId();
  const value = card.value(metric);
  const change = compareMetric(value, previous ? card.value(previous) : null, card);
  const direction = change && DIRECTIONS[change.direction];

  return (
    <Card
      as="section"
      aria-labelledby={headingId}
      className={cx('flex flex-col p-4! xl:row-span-4 xl:grid xl:grid-rows-subgrid', className)}
    >
      <h3 id={headingId} className="text-[13px] font-medium text-fg-subtle">
        {card.label}
      </h3>
      <p
        className={cx(
          'mt-1.5 text-xl font-semibold tracking-tight',
          isMissing(value) ? 'text-fg-faint' : 'text-fg',
        )}
      >
        {card.format(value)}
      </p>
      <p className="mt-0.5 text-xs text-fg-subtle">{card.detail(metric, days)}</p>
      {change && (
        <p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-3 text-xs text-fg-faint xl:mt-0">
          <Badge tone={direction.tone}>{direction.label}</Badge>
          <span>
            {change.direction !== 'unchanged' && `${card.formatDelta(change.delta)} `}
            vs previous {days} days
          </span>
        </p>
      )}
    </Card>
  );
}
