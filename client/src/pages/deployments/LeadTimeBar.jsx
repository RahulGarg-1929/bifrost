import { classifyMetric, DORA_LEVEL_LABELS } from '@bifrost/shared';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';
import { formatDuration } from '../../lib/format.js';

// A day on the bar is a quarter of its width, a week the whole of it; longer is pinned full.
// On a log scale, so an hour and a day are both visible next to each other.
const FULL = 7 * 24 * 3600;
const width = (seconds) =>
  Math.max(4, Math.min(100, (Math.log(Math.max(seconds, 60) / 60) / Math.log(FULL / 60)) * 100));

/**
 * One change's lead time as a bar coloured by the level it would earn on its own (under a
 * day is Elite, under a week High), with the time in words next to it.
 */
export function LeadTimeBar({ seconds }) {
  if (seconds === null || seconds === undefined) return <span className="text-fg-faint">—</span>;
  const level = classifyMetric('changeLeadTime', { medianSeconds: seconds });
  return (
    <span className="flex items-center gap-2" title={`${DORA_LEVEL_LABELS[level]} pace`}>
      <span aria-hidden="true" className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
        <span
          className={cx('block h-full rounded-full', LEVEL_STYLES[level].bg)}
          style={{ width: `${width(seconds)}%` }}
        />
      </span>
      {formatDuration(seconds)}
    </span>
  );
}
