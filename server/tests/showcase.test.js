import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { seedDemo } from '../src/demo/seedDemo.js';

const app = createApp();

describe('GET /api/v1/showcase', () => {
  it('is a 404 until the demo exists, then shows its storefront without a sign-in', async () => {
    await request(app).get('/api/v1/showcase').expect(404);

    await seedDemo({ now: new Date() });
    const res = await request(app).get('/api/v1/showcase').expect(200);
    const { data } = res.body;

    expect(res.headers['cache-control']).toBe('public, max-age=300');
    expect(data).toMatchObject({ slug: 'storefront-web', environment: 'production', days: 30 });
    expect(data.deployments).toHaveLength(data.total);
    expect(data.deployments.filter((d) => d.failed)).toHaveLength(data.failed);
    expect(['low', 'medium', 'high', 'elite']).toContain(data.level);
    // Only what the hero draws: no commits, ids or incident titles.
    expect(Object.keys(data.deployments[0]).sort()).toEqual([
      'deployedAt',
      'failed',
      'isHotfix',
      'leadSeconds',
      'recoverySeconds',
    ]);
    expect(data.metrics.changeFailRate.failed).toBe(data.failed);
  });
});
