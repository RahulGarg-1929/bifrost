import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

// A tiny stand-in for client/dist, so these tests need no client build.
const dist = mkdtempSync(path.join(tmpdir(), 'bifrost-dist-'));
mkdirSync(path.join(dist, 'assets'));
writeFileSync(path.join(dist, 'index.html'), '<!doctype html><title>Bifrost</title>');
writeFileSync(path.join(dist, 'assets', 'index-abc123.js'), 'console.log("hi")');
writeFileSync(path.join(dist, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');

const app = createApp({ clientDist: dist });

afterAll(() => rmSync(dist, { recursive: true, force: true }));

describe('serving the client build', () => {
  it('lets browsers keep hashed assets for a year', async () => {
    const res = await request(app).get('/assets/index-abc123.js').expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=31536000, immutable');
  });

  it('answers a missing asset with 404 instead of the app shell', async () => {
    const res = await request(app).get('/assets/index-gone.js').expect(404);
    expect(res.text).not.toContain('<title>Bifrost</title>');
  });

  it('makes browsers revalidate files whose names never change', async () => {
    const res = await request(app).get('/favicon.svg').expect(200);
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('serves the app shell, uncached, for client-side routes', async () => {
    const res = await request(app).get('/projects/123/incidents').expect(200);
    expect(res.text).toContain('<title>Bifrost</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('keeps unknown API paths as JSON 404s', async () => {
    const res = await request(app).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('still serves the API when there is no client build', async () => {
    const apiOnly = createApp({ clientDist: path.join(dist, 'missing') });

    await request(apiOnly).get('/healthz').expect(200);
    const res = await request(apiOnly).get('/projects').expect(404);
    expect(res.text).not.toContain('<title>Bifrost</title>');
  });
});
