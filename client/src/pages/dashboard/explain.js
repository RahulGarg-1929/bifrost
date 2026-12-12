import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, nextLevelGap } from '@bifrost/shared';
import { formatDuration } from '../../lib/format.js';
import { formatPerWeek, formatRate, isMissing } from './metricCards.js';

// The sum behind each metric, from the same deployments the server counted (the metrics
// API's `timeline`), so the dashboard can show its working: "10 failed / 60 deployments =
// 16.7%", and what those 10 were. Pure functions, tested in explain.test.js.

const PLURALS = { hotfix: 'hotfixes', recovery: 'recoveries' };
const plural = (count, noun) => `${count} ${count === 1 ? noun : (PLURALS[noun] ?? `${noun}s`)}`;

// What a metric needs for the next level, or to stay Elite, as a short phrase for a tile.
function target(key, metric, days, level) {
  if (!DORA_BENCHMARKS[key] || !level) return null;
  if (level === 'elite') return { label: 'Elite already', value: '✓' };
  const gap = nextLevelGap(key, metric, days);
  const name = DORA_LEVEL_LABELS[gap.level];
  switch (gap.kind) {
    case 'fewerFailures':
      return {
        label: `failures allowed for ${name}`,
        value: `≤ ${metric.failed - gap.count}`,
      };
    case 'moreDeployments':
      return { label: `more deployments for ${name}`, value: `+${gap.count}` };
    default:
      return {
        label: `median needed for ${name}`,
        value: `< ${formatDuration(gap.targetSeconds)}`,
      };
  }
}

/**
 * { top, bottom, times, result, rule, parts, highlight } for one metric, or null when the
 * metric has no data. `parts` are the counts it is made of ({ label, value, tone });
 * `highlight(deployment)` says which deployments the number is about. Without a timeline
 * (an older server), only the sum is shown.
 */
export function explainMetric(key, metric, timeline, days, level) {
  if (!metric) return null;
  const rows = timeline ?? [];
  const goal = target(key, metric, days, level);
  const withGoal = (parts) => (goal ? [...parts, goal] : parts);

  switch (key) {
    case 'deploymentFrequency':
      return {
        top: plural(metric.total, 'deployment'),
        bottom: `${days} days`,
        times: '× 7',
        result: formatPerWeek(metric.perWeek),
        rule: 'Every deployment to this environment counts, failed or not.',
        parts: withGoal([
          { label: 'deployments', value: metric.total },
          {
            label: 'days with at least one',
            value: new Set(rows.map((d) => String(d.deployedAt).slice(0, 10))).size,
          },
          { label: 'hotfixes among them', value: rows.filter((d) => d.isHotfix).length },
        ]),
        highlight: null,
      };

    case 'changeLeadTime': {
      if (isMissing(metric.medianSeconds)) return null;
      const leads = rows.map((d) => d.leadSeconds).filter((s) => s !== null && s !== undefined);
      return {
        top: 'median of',
        bottom: plural(metric.sampleSize, 'change'),
        result: formatDuration(metric.medianSeconds),
        rule: 'From commit to deploy, for successful deployments that report their commit time. The median, so one slow change does not hide what is typical.',
        parts: withGoal([
          { label: 'fastest', value: leads.length ? formatDuration(Math.min(...leads)) : '—' },
          { label: 'slowest', value: leads.length ? formatDuration(Math.max(...leads)) : '—' },
          {
            label: 'over a day',
            value: leads.filter((s) => s >= 24 * 3600).length,
          },
        ]),
        highlight: (d) => d.leadSeconds !== null && d.leadSeconds !== undefined,
      };
    }

    case 'changeFailRate': {
      if (isMissing(metric.rate)) return null;
      const byStatus = rows.filter((d) => d.cause === 'status').length;
      const byIncident = rows.filter((d) => d.cause === 'incident').length;
      return {
        top: `${metric.failed} failed`,
        bottom: plural(metric.total, 'deployment'),
        result: formatRate(metric.rate),
        rule: 'A deployment counts as failed if it failed or was rolled back, or if an incident was linked to it afterwards. Same rule as the 2024 DORA report.',
        parts: withGoal(
          timeline
            ? [
                { label: 'failed or rolled back', value: byStatus, tone: byStatus ? 'bad' : null },
                {
                  label: 'shipped, then caused an incident',
                  value: byIncident,
                  tone: byIncident ? 'bad' : null,
                },
                { label: 'shipped cleanly', value: metric.total - metric.failed },
              ]
            : [{ label: 'shipped cleanly', value: metric.total - metric.failed }],
        ),
        highlight: (d) => d.failed,
      };
    }

    case 'failedDeploymentRecoveryTime': {
      if (isMissing(metric.medianSeconds)) return null;
      const times = rows.map((d) => d.recoverySeconds).filter((s) => s !== null && s !== undefined);
      return {
        top: 'median of',
        bottom: plural(metric.recovered, 'recovery'),
        result: formatDuration(metric.medianSeconds),
        rule: 'For a failure with incidents, from the first incident starting to the last one resolved. Without one, from the deploy to the next healthy deploy.',
        parts: withGoal([
          { label: 'recovered', value: metric.recovered },
          {
            label: 'not recovered yet',
            value: metric.unresolved,
            tone: metric.unresolved ? 'bad' : null,
          },
          {
            label: 'longest',
            value: times.length ? formatDuration(Math.max(...times)) : '—',
          },
        ]),
        highlight: (d) => d.failed,
      };
    }

    case 'deploymentReworkRate':
      if (isMissing(metric.rate)) return null;
      return {
        top: plural(metric.rework, 'hotfix'),
        bottom: plural(metric.total, 'deployment'),
        result: formatRate(metric.rate),
        rule: 'Hotfixes are unplanned deployments, flagged by CI. The DORA report gives no levels for this one, so it is not rated.',
        parts: [
          { label: 'hotfixes', value: metric.rework },
          { label: 'planned', value: metric.total - metric.rework },
        ],
        highlight: (d) => d.isHotfix,
      };

    default:
      return null;
  }
}
