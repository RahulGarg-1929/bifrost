import { DEMO_ACCOUNT, doraProfile } from '@bifrost/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { generateHistory } from '../src/demo/history.js';
import { DEMO_PROJECTS } from '../src/demo/profiles.js';
import { createRng } from '../src/demo/random.js';
import { refreshDemoIfStale, seedDemo } from '../src/demo/seedDemo.js';
import { computeDoraMetrics, DAY_MS } from '../src/modules/metrics/dora.js';
import { Deployment } from '../src/modules/deployments/deployment.model.js';
import { Project } from '../src/modules/projects/project.model.js';
import { signedInAgent } from './helpers/auth.js';

const now = new Date('2026-12-12T09:00:00Z');
const history = (profile) => generateHistory({ profile, now, days: 180 });

describe('createRng', () => {
  it('gives the same numbers for the same seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a.next(), a.next(), a.hex(8)]).toEqual([b.next(), b.next(), b.hex(8)]);
    expect(createRng(43).next()).not.toBe(createRng(42).next());
  });
});

describe.each(DEMO_PROJECTS)('generateHistory for $project.name', (profile) => {
  const { deployments, incidents } = history(profile);

  it('is the same every time', () => {
    expect(history(profile)).toEqual({ deployments, incidents });
  });

  it('produces data the API itself would accept', () => {
    const environments = profile.project.environments;
    expect(deployments.length).toBeGreaterThan(100);

    for (const d of deployments) {
      expect(environments).toContain(d.environment);
      expect(d.deployedAt.getTime()).toBeLessThanOrEqual(now.getTime());
      expect(d.committedAt.getTime()).toBeLessThanOrEqual(d.deployedAt.getTime());
      expect(d.commitSha).toMatch(/^[0-9a-f]{40}$/);
    }
    expect(new Set(deployments.map((d) => d.externalId)).size).toBe(deployments.length);

    for (const incident of incidents) {
      expect(incident.startedAt.getTime()).toBeLessThanOrEqual(now.getTime());
      if (incident.resolvedAt) expect(incident.resolvedAt > incident.startedAt).toBe(true);
      if (incident.deploymentIndex !== undefined) {
        expect(deployments[incident.deploymentIndex].environment).toBe(incident.environment);
      }
    }
  });

  it('keeps deployments sorted oldest first', () => {
    const times = deployments.map((d) => d.deployedAt.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });
});

describe('the demo story', () => {
  const metricsFor = (profile, daysAgoFrom, daysAgoTo) => {
    const { deployments, incidents } = history(profile);
    const incidentsByDeployment = new Map();
    for (const incident of incidents) {
      if (incident.deploymentIndex === undefined) continue;
      const key = String(incident.deploymentIndex);
      incidentsByDeployment.set(key, [...(incidentsByDeployment.get(key) ?? []), incident]);
    }
    const production = deployments
      .map((d, index) => ({ ...d, _id: String(index) }))
      .filter((d) => d.environment === 'production');
    return computeDoraMetrics({
      deployments: production,
      incidentsByDeployment,
      from: new Date(now - daysAgoFrom * DAY_MS),
      to: new Date(now - daysAgoTo * DAY_MS),
    });
  };

  it('shows Checkout API improving: last 90 days beat the 90 before', () => {
    const checkout = DEMO_PROJECTS[0];
    const recent = metricsFor(checkout, 90, 0);
    const before = metricsFor(checkout, 180, 90);

    expect(recent.deploymentFrequency.perWeek).toBeGreaterThan(before.deploymentFrequency.perWeek);
    expect(recent.changeLeadTime.medianSeconds).toBeLessThan(before.changeLeadTime.medianSeconds);
    expect(recent.changeFailRate.rate).toBeLessThan(before.changeFailRate.rate);
    expect(recent.failedDeploymentRecoveryTime.medianSeconds).toBeLessThan(
      before.failedDeploymentRecoveryTime.medianSeconds,
    );
  });

  it('has every metric filled in for the last 30 days', () => {
    for (const profile of DEMO_PROJECTS) {
      const metrics = metricsFor(profile, 30, 0);
      expect(metrics.changeLeadTime.medianSeconds).not.toBeNull();
      expect(metrics.changeFailRate.rate).not.toBeNull();
      expect(metrics.failedDeploymentRecoveryTime.medianSeconds).not.toBeNull();
      expect(metrics.deploymentReworkRate.rate).not.toBeNull();
    }
  });
});

describe('seedDemo', () => {
  const app = createApp();

  it('creates the demo account, and the dashboard works for it', async () => {
    const result = await seedDemo({ days: 60 });
    expect(result.projects.map((p) => p.name)).toEqual(['Checkout API', 'Storefront Web']);

    const agent = request.agent(app);
    await agent
      .post('/api/v1/auth/login')
      .send({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password })
      .expect(200);

    const projects = await agent.get('/api/v1/projects').expect(200);
    expect(projects.body.data).toHaveLength(2);

    const metrics = await agent
      .get(`/api/v1/projects/${result.projects[0].id}/metrics`)
      .expect(200);
    expect(metrics.body.data.metrics.deploymentFrequency.total).toBeGreaterThan(0);
  });

  it('rebuilds instead of piling up when run again', async () => {
    await seedDemo({ days: 30 });
    const first = await Deployment.countDocuments();
    await seedDemo({ days: 30 });

    expect(await Deployment.countDocuments()).toBe(first);
    expect(await Project.countDocuments()).toBe(2);
  });

  it('never touches other users’ projects', async () => {
    const { agent } = await signedInAgent(app);
    await agent.post('/api/v1/projects').send({ name: 'Mine' }).expect(201);

    await seedDemo({ days: 30 });
    await seedDemo({ days: 30 });

    const res = await agent.get('/api/v1/projects').expect(200);
    expect(res.body.data.map((p) => p.name)).toEqual(['Mine']);
  });
});

describe('the demo story over time', () => {
  // Rates the production environment of one project for a seed on `seedDay`, the way the
  // dashboard does right after a seed.
  const levelOn = (profile, seedDay) => {
    const day = new Date(seedDay);
    const { deployments, incidents } = generateHistory({ profile, now: day, days: 180 });
    const production = profile.project.environments.at(-1);
    const withIds = deployments.map((d, index) => ({ ...d, _id: index }));
    const byDeployment = new Map();
    for (const incident of incidents) {
      if (incident.deploymentIndex === undefined) continue;
      const key = String(incident.deploymentIndex);
      byDeployment.set(key, [...(byDeployment.get(key) ?? []), incident]);
    }
    const to = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate() + 1));
    const metrics = computeDoraMetrics({
      deployments: withIds.filter((d) => d.environment === production),
      incidentsByDeployment: byDeployment,
      from: new Date(to - 30 * DAY_MS),
      to,
    });
    return doraProfile(metrics).overall;
  };

  // Regression: one random sequence from the first day meant the day of the seed reshuffled
  // everything, and a Sunday seed dropped Storefront Web to Low. The live demo re-seeds
  // itself, so its story has to hold whichever day that happens.
  it('keeps Storefront Web at Medium and Checkout API at High for weeks of re-seeds', () => {
    const [checkout, storefront] = DEMO_PROJECTS;
    for (let offset = 0; offset < 21; offset += 1) {
      const seedDay = Date.UTC(2026, 11, 12, 11) + offset * DAY_MS;
      expect(levelOn(storefront, seedDay), new Date(seedDay).toISOString()).toBe('medium');
      expect(levelOn(checkout, seedDay), new Date(seedDay).toISOString()).toBe('high');
    }
  });
});

describe('refreshDemoIfStale', () => {
  const HOUR_MS = 60 * 60 * 1000;
  const demoProjectIds = async () => {
    const projects = await Project.find({ slug: { $in: ['storefront-web', 'checkout-api'] } });
    return projects.map((project) => String(project._id)).sort();
  };

  it('does nothing when there is no demo account', async () => {
    expect(await refreshDemoIfStale({ maxAgeHours: 12, now })).toEqual({
      refreshed: false,
      latest: null,
    });
    expect(await Project.countDocuments()).toBe(0);
  });

  it('leaves a fresh demo alone and re-seeds a stale one up to now', async () => {
    // Seeded three days ago: the real clock, since the models refuse dates in the future.
    const realNow = new Date();
    await seedDemo({ now: new Date(realNow.getTime() - 3 * DAY_MS) });
    const before = await demoProjectIds();
    const seededLatest = (await Deployment.findOne().sort({ deployedAt: -1 })).deployedAt;
    const ageHours = (realNow - seededLatest) / HOUR_MS;

    // Younger than the limit: untouched.
    const fresh = await refreshDemoIfStale({ maxAgeHours: Math.ceil(ageHours) + 1, now: realNow });
    expect(fresh).toEqual({ refreshed: false, latest: seededLatest });
    expect(await demoProjectIds()).toEqual(before);

    // Older than the limit: rebuilt, with history running up to now.
    const stale = await refreshDemoIfStale({ maxAgeHours: 12, now: realNow });
    expect(stale.refreshed).toBe(true);
    const after = await demoProjectIds();
    expect(after).toHaveLength(2);
    expect(after).not.toEqual(before);
    const newest = await Deployment.findOne().sort({ deployedAt: -1 });
    expect(newest.deployedAt.getTime()).toBeGreaterThan(seededLatest.getTime() + DAY_MS);
    expect(newest.deployedAt.getTime()).toBeLessThanOrEqual(realNow.getTime());
  });
});
