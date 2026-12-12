import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { renderBadge } from '../src/modules/badges/badgeSvg.js';
import { signedInAgent } from './helpers/auth.js';
import { projectWithKey } from './helpers/project.js';

const app = createApp();
const MISSING_ID = '64b7f0c2a1b2c3d4e5f60718';
const HOUR = 60 * 60 * 1000;

// A project with healthy production deployments, three a day for the last two weeks (about
// 10 a week in the 30-day window): every rated metric is elite (lead time 2h, nothing failed).
// Recovery time has no data, which is not rated.
async function eliteProject({ publicBadge = true } = {}) {
  const { agent } = await signedInAgent(app);
  const { project, auth } = await projectWithKey(agent);
  for (let i = 0; i < 42; i += 1) {
    const deployedAt = new Date(Date.now() - (i + 1) * 8 * HOUR);
    await request(app)
      .post('/api/v1/ingest/deployments')
      .set('Authorization', auth)
      .send({
        externalId: `run-${i}`,
        environment: 'production',
        status: 'success',
        deployedAt: deployedAt.toISOString(),
        committedAt: new Date(deployedAt.getTime() - 2 * HOUR).toISOString(),
      })
      .expect(201);
  }
  if (publicBadge) {
    await agent.patch(`/api/v1/projects/${project.id}`).send({ publicBadge: true }).expect(200);
  }
  return { agent, project };
}

const badgeUrl = (id, query = '') => `/api/v1/badges/${id}/dora.svg${query}`;

describe('GET /api/v1/badges/:projectId/dora.svg', () => {
  it('draws the DORA level of a project that switched its badge on, without signing in', async () => {
    const { project } = await eliteProject();

    const res = await request(app).get(badgeUrl(project.id)).expect(200);

    expect(res.headers['content-type']).toMatch(/^image\/svg\+xml/);
    expect(res.headers['cache-control']).toBe('public, max-age=300');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    const svg = res.body.toString();
    expect(svg).toContain('<title>DORA level: Elite</title>');
    expect(svg).toContain('#5f97ff');
    // The app's colours: a navy label, and dark text on the light level colour.
    expect(svg).toContain('fill="#1e2638"');
    expect(svg).toContain('fill="#0e1626"');
  });

  it('says no data for an environment with no deployments', async () => {
    const { project } = await eliteProject();

    const res = await request(app).get(badgeUrl(project.id, '?environment=staging')).expect(200);

    expect(res.body.toString()).toContain('<title>DORA level: no data</title>');
  });

  it('is a 404 while the badge is switched off, the same as for a missing project', async () => {
    const { project } = await eliteProject({ publicBadge: false });

    const off = await request(app).get(badgeUrl(project.id)).expect(404);
    const missing = await request(app).get(badgeUrl(MISSING_ID)).expect(404);

    expect(off.body.error.message).toBe(missing.body.error.message);
  });

  it('rejects an unknown environment and a malformed id', async () => {
    const { project } = await eliteProject();

    await request(app).get(badgeUrl(project.id, '?environment=moon')).expect(400);
    await request(app).get(badgeUrl('not-an-id')).expect(400);
  });

  it('shows publicBadge on the project, off by default, and lets the owner switch it', async () => {
    const { agent } = await signedInAgent(app);
    const { project } = await projectWithKey(agent);
    expect(project.publicBadge).toBe(false);

    const res = await agent
      .patch(`/api/v1/projects/${project.id}`)
      .send({ publicBadge: true })
      .expect(200);
    expect(res.body.data.publicBadge).toBe(true);
  });
});

describe('renderBadge', () => {
  it('escapes text so a label can never inject markup', () => {
    const svg = renderBadge({ label: '<script>', message: 'a & "b"', color: '#000' });
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).toContain('a &amp; &quot;b&quot;');
  });

  it('makes the badge wide enough for both parts', () => {
    const short = renderBadge({ label: 'DORA level', message: 'Low', color: '#000' });
    const long = renderBadge({ label: 'DORA level', message: 'Medium', color: '#000' });
    const width = (svg) => Number(svg.match(/width="(\d+)"/)[1]);
    expect(width(long)).toBeGreaterThan(width(short));
  });
});
