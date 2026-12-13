import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('signed-out visitor', () => {
  test('front page shows the live demo numbers and opens the demo in one click', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Bifrost/);
    // The hero reads the demo's real deployments from the public showcase endpoint.
    await expect(page.getByText(/real deployments from the demo/)).toBeVisible();
    await expect(page.getByText('Deployment frequency').first()).toBeVisible();

    // FAQ: one answer open at a time.
    const first = page.getByRole('button', { name: /What counts as a failed deployment/ });
    const second = page.getByRole('button', { name: /Do I need to change my pipeline/ });
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await second.click();
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');

    // One click signs in as the demo user: no form for a reviewer to fill in.
    await page.getByRole('button', { name: 'Explore the live demo' }).click();
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByText('Storefront Web').first()).toBeVisible();
    await expect(page.getByText('Checkout API').first()).toBeVisible();

    // Signed in, the front page sends you straight back to your projects.
    await page.goto('/');
    await expect(page).toHaveURL(/\/projects$/);
  });

  test('protected pages send you to log in, then back to where you were going', async ({
    page,
  }) => {
    await page.goto('/projects?from=e2e');
    await expect(page).toHaveURL(/\/login/);
    await page.getByRole('button', { name: 'Log in as the demo user' }).click();
    await expect(page).toHaveURL(/\/projects\?from=e2e$/);
    await expect(page.getByRole('heading', { name: 'Projects', level: 1 })).toBeVisible();
  });

  test('health endpoints and the API answer in JSON', async ({ request }) => {
    const health = await request.get('/healthz');
    expect(health.ok()).toBe(true);
    const ready = await request.get('/readyz');
    expect(await ready.json()).toMatchObject({ status: 'ready' });

    const missing = await request.get('/api/v1/nope');
    expect(missing.status()).toBe(404);
    expect(await missing.json()).toMatchObject({ error: { code: expect.any(String) } });

    const me = await request.get('/api/v1/auth/me');
    expect(me.status()).toBe(401);
  });

  test('security headers are set on every response', async ({ request }) => {
    const response = await request.get('/');
    const headers = response.headers();
    expect(headers['content-security-policy']).toBeTruthy();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
    expect(headers['x-request-id']).toBeTruthy();
  });
});

test('public pages have no accessibility violations', async ({ browser }) => {
  // The front page fades sections in as they scroll into view, so before that they are dim
  // on purpose. Under "reduce motion" everything is drawn in its final state at once, which
  // is what a reader sees after scrolling, and what axe should judge.
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  for (const path of ['/', '/login', '/register', '/no-such-page']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(violations.map((v) => `${path}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  }
  await context.close();
});
