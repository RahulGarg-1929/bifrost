// Builds a realistic deployment and incident history for one demo project, as plain objects.
// Nothing here touches the database, so the output can be tested directly.
import { createRng } from './random.js';

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const SEVERITY_WEIGHTS = [
  ['sev1', 0.1],
  ['sev2', 0.3],
  ['sev3', 0.4],
  ['sev4', 0.2],
];

const lerp = (range, progress) => range.old + (range.new - range.old) * progress;

function severity(rng) {
  let roll = rng.next();
  for (const [name, weight] of SEVERITY_WEIGHTS) {
    if (roll < weight) return name;
    roll -= weight;
  }
  return 'sev4';
}

/**
 * The random numbers for one calendar day of one project. Each day draws from its own
 * sequence, seeded by its date, rather than all days sharing one sequence from the first day.
 * With one sequence, the weekday the demo happened to be seeded on reshuffled every draw,
 * and a Sunday seed turned Storefront Web from Medium to Low. Per-day draws make a re-seed
 * a day later a small change, so the live demo (which re-seeds itself) tells the same story.
 */
export function rngForDay(seed, dayStartMs) {
  const dayNumber = Math.floor(dayStartMs / DAY_MS);
  return createRng((Math.imul(seed, 0x9e3779b1) ^ Math.imul(dayNumber, 0x85ebca6b)) >>> 0);
}

/**
 * @returns {{ deployments: object[], incidents: object[] }} deployments sorted oldest first;
 *   an incident's `deploymentIndex` points into `deployments` (undefined when not linked).
 */
export function generateHistory({ profile, now, days }) {
  const events = [];
  const incidents = [];
  let runId = profile.firstRunId;
  const [production] = profile.project.environments.slice(-1);
  const staging = profile.project.environments.at(-2);

  const firstDay =
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - days * DAY_MS;

  const add = (fields) => {
    if (fields.deployedAt > now) return null;
    runId += 1;
    const deployment = {
      externalId: `gh-${runId}-1`,
      ref: 'main',
      url: `${profile.project.repoUrl}/actions/runs/${runId}`,
      isHotfix: false,
      ...fields,
    };
    events.push(deployment);
    return deployment;
  };

  for (let day = firstDay; day <= now.getTime(); day += DAY_MS) {
    const rng = rngForDay(profile.seed, day);
    const progress = (day - firstDay) / (days * DAY_MS); // 0 at the start, 1 today
    const weekday = ![0, 6].includes(new Date(day).getUTCDay());
    const count = rng.poisson(
      weekday ? lerp(profile.deploysPerWeekday, progress) : profile.deploysPerWeekendDay,
    );

    for (let n = 0; n < count; n += 1) {
      // Working hours in India: 09:30 to 19:30 IST is 04:00 to 14:00 UTC.
      const deployedAt = new Date(day + rng.between(4, 14) * HOUR_MS);
      const leadMs = lerp(profile.leadTimeHours, progress) * rng.between(0.4, 1.6) * HOUR_MS;
      const committedAt = new Date(deployedAt.getTime() - leadMs);
      const commitSha = rng.hex(40);

      // Every production deploy is tried on staging first.
      if (staging) {
        add({
          environment: staging,
          status: rng.chance(0.05) ? 'failed' : 'success',
          commitSha,
          committedAt,
          // Somewhere between the commit and the production deploy.
          deployedAt: new Date(committedAt.getTime() + leadMs * rng.between(0.2, 0.8)),
        });
      }

      // Some teams' deployments fail more on Fridays, or when a change has waited over a
      // day; the dashboard's insights should be able to find that in the demo.
      const risk =
        (new Date(day).getUTCDay() === 5 ? (profile.fridayRisk ?? 1) : 1) *
        (leadMs > DAY_MS ? (profile.staleChangeRisk ?? 1) : 1);
      const fails = rng.chance(Math.min(0.9, lerp(profile.failureRate, progress) * risk));
      const kind = !fails
        ? 'ok'
        : rng.pick(['rolled_back', 'rolled_back', 'incident', 'incident', 'failed']);

      const deployment = add({
        environment: production,
        status: kind === 'ok' || kind === 'incident' ? 'success' : kind,
        commitSha,
        committedAt,
        deployedAt,
      });
      if (!deployment || kind === 'ok') continue;

      if (kind === 'failed') {
        // The pipeline is fixed and re-run a little later: a normal deploy, not a hotfix.
        add({
          environment: production,
          status: 'success',
          commitSha,
          committedAt,
          deployedAt: new Date(deployedAt.getTime() + rng.between(20, 90) * MINUTE_MS),
        });
        continue;
      }

      // Rolled back or broke production: users were hit, someone opened an incident,
      // and an unplanned hotfix went out to end it.
      const startedAt = new Date(deployedAt.getTime() + rng.between(5, 30) * MINUTE_MS);
      if (startedAt > now) continue; // deployed moments ago: nothing has gone wrong yet
      const durationMs =
        lerp(profile.recoveryMinutes, progress) * rng.between(0.5, 1.5) * MINUTE_MS;
      const resolvedAt = new Date(startedAt.getTime() + durationMs);

      incidents.push({
        deployment,
        title: rng.pick(profile.incidentTitles),
        severity: severity(rng),
        environment: production,
        startedAt,
        resolvedAt: resolvedAt > now ? null : resolvedAt,
      });

      // The fix is committed while the incident is open and ships just before it is resolved.
      const hotfixAt = new Date(resolvedAt.getTime() - 2 * MINUTE_MS);
      add({
        environment: production,
        status: 'success',
        commitSha: rng.hex(40),
        committedAt: new Date(startedAt.getTime() + (hotfixAt - startedAt) * rng.between(0.2, 0.6)),
        deployedAt: hotfixAt,
        isHotfix: true,
      });
    }
  }

  if (profile.openIncident) {
    incidents.push({
      deployment: null,
      title: profile.openIncident.title,
      severity: profile.openIncident.severity,
      environment: production,
      startedAt: new Date(now.getTime() - profile.openIncident.startedHoursAgo * HOUR_MS),
      resolvedAt: null,
    });
  }

  const deployments = events.sort((a, b) => a.deployedAt - b.deployedAt);
  return {
    deployments,
    incidents: incidents.map(({ deployment, ...incident }) => ({
      ...incident,
      deploymentIndex: deployment ? deployments.indexOf(deployment) : undefined,
    })),
  };
}
