import { DORA_LEVEL_LABELS, nextLevelGap } from '@bifrost/shared';
import { formatDuration } from '../../lib/format.js';

const plural = (count, noun) => `${count} ${count === 1 ? noun : `${noun}s`}`;

/**
 * One sentence on what would lift a metric to the next level, from the numbers in
 * nextLevelGap (shared/src/doraLevels.js), or null when there is no next level.
 * Example: "1 fewer failed deployment out of 67 would make it High."
 */
export function describeLevelGap(key, metric, days) {
  const gap = nextLevelGap(key, metric, days);
  if (!gap) return null;
  const level = DORA_LEVEL_LABELS[gap.level];

  switch (gap.kind) {
    case 'moreDeployments':
      return `${plural(gap.count, 'more deployment')} in ${days} days would make it ${level}.`;
    case 'fewerFailures':
      return `${plural(gap.count, 'fewer failed deployment')} out of ${gap.total} would make it ${level}.`;
    case 'fasterMedian':
      return `A median under ${formatDuration(gap.targetSeconds)} (now ${formatDuration(
        gap.currentSeconds,
      )}) would make it ${level}.`;
    default:
      return null;
  }
}
