import { expect } from '@playwright/test';

let counter = 0;

/** A fresh account for one test file, so files never see each other's data. */
export function newUser(tag) {
  counter += 1;
  return {
    name: `E2E ${tag}`,
    email: `e2e-${tag}-${Date.now()}-${counter}@example.test`,
    password: 'correct-horse-battery',
  };
}

/**
 * Signs up through the API inside the page, so the browser holds the session cookie.
 * Faster than the form, which has its own test in auth.spec.js.
 */
export async function signUpViaApi(page, user) {
  await page.goto('/login');
  const status = await page.evaluate(async (body) => {
    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return response.status;
  }, user);
  expect(status).toBe(201);
}

/** Calls the API with the page's session cookie and returns { status, body }. */
export function api(page, path, { method = 'GET', body } = {}) {
  return page.evaluate(
    async ({ path, method, body }) => {
      const response = await fetch(path, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : {},
        body: body ? JSON.stringify(body) : undefined,
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    { path, method, body },
  );
}

/** What a CI pipeline does: POST one deployment with an API key (no browser session). */
export async function reportDeployment(request, key, deployment) {
  return request.post('/api/v1/ingest/deployments', {
    headers: { Authorization: `Bearer ${key}` },
    data: deployment,
  });
}

export const hoursAgo = (hours) => new Date(Date.now() - hours * 3600 * 1000).toISOString();

/** The main content area, so a button in the header or footer never matches by accident. */
export const main = (page) => page.getByRole('main');
