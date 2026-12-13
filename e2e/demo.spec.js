import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { api, main } from './helpers.js';

// What a reviewer sees first: the shared demo account with 180 days of generated history.

test.describe.configure({ mode: 'serial' });

let context;
let page;
let storefront;

test.beforeAll(async ({ browser }) => {
  // A context of its own: axe needs one, and it keeps this file's session separate.
  context = await browser.newContext();
  page = await context.newPage();
  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in as the demo user' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const projects = await api(page, '/api/v1/projects');
  storefront = projects.body.data.find((project) => project.slug === 'storefront-web');
});

test.afterAll(async () => {
  await context.close();
});

test('projects page shows both demo projects with their levels', async () => {
  await expect(
    main(page)
      .getByRole('link', { name: /Storefront Web/ })
      .first(),
  ).toBeVisible();
  await expect(
    main(page)
      .getByRole('link', { name: /Checkout API/ })
      .first(),
  ).toBeVisible();
  await expect(
    main(page)
      .getByText(/Elite|High|Medium|Low/)
      .first(),
  ).toBeVisible();
});

test('dashboard: level, headline, five metrics and every explore tab', async () => {
  await page.goto(`/projects/${storefront.id}`);
  await expect(main(page).getByText('DORA level', { exact: true }).first()).toBeVisible();
  for (const name of [
    'Deployment frequency',
    'Change lead time',
    'Change fail rate',
    'Failed deployment recovery time',
    'Deployment rework rate',
  ]) {
    await expect(
      main(page).getByText(name, { exact: true }).filter({ visible: true }).first(),
    ).toBeVisible();
  }

  const tabs = main(page).getByRole('tablist', { name: 'Metric' }).getByRole('tab');
  await expect(tabs).toHaveCount(5);
  for (const tab of await tabs.all()) {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
    // Each tab shows the working behind its number.
    await expect(main(page).getByRole('tabpanel')).toContainText('How this number is worked out');
  }

  await main(page).getByRole('button', { name: '90 days' }).click();
  await expect(
    main(page)
      .getByText(/in 90 days/)
      .first(),
  ).toBeVisible();
});

test('deployments and incidents pages page through the history', async () => {
  await page.goto(`/projects/${storefront.id}/deployments`);
  await expect(main(page).getByText(/Page 1 of \d+/)).toBeVisible();
  await main(page).getByRole('button', { name: 'Next' }).click();
  await expect(main(page).getByText(/Page 2 of \d+/)).toBeVisible();

  await page.goto(`/projects/${storefront.id}/incidents`);
  await expect(main(page).getByText('At a glance, last 30 days')).toBeVisible();
  await main(page)
    .getByLabel('Severity', { exact: true })
    .last()
    .selectOption({ label: 'SEV1 · critical' });
  const list = main(page).getByRole('table').last();
  await expect(list.getByRole('cell', { name: 'SEV2' })).toHaveCount(0);
  await expect(list.getByRole('cell', { name: 'SEV1' }).first()).toBeVisible();
});

test('the shared demo cannot be deleted or renamed', async () => {
  const rename = await api(page, `/api/v1/projects/${storefront.id}`, {
    method: 'PATCH',
    body: { name: 'Vandalised' },
  });
  expect(rename.status).toBe(403);
  const remove = await api(page, `/api/v1/projects/${storefront.id}`, { method: 'DELETE' });
  expect(remove.status).toBe(403);

  await page.goto(`/projects/${storefront.id}/settings`);
  await main(page).getByRole('button', { name: 'Delete project' }).click();
  await main(page)
    .getByLabel(/Type .* to confirm/)
    .fill('storefront-web');
  await main(page).getByRole('button', { name: 'Delete forever' }).click();
  await expect(main(page).getByText(/shared demo account cannot delete/)).toBeVisible();
});

test('another account cannot see the demo projects', async ({ browser }) => {
  const stranger = await browser.newPage();
  await stranger.goto('/login');
  await stranger.evaluate(() =>
    fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Stranger',
        email: `stranger-${Date.now()}@example.test`,
        password: 'correct-horse-battery',
      }),
    }),
  );
  const response = await api(stranger, `/api/v1/projects/${storefront.id}/metrics`);
  expect(response.status).toBe(404);
  await stranger.goto(`/projects/${storefront.id}`);
  await expect(stranger.getByText(/not found|could not find/i).first()).toBeVisible();
  await stranger.close();
});

test('no accessibility violations on the main pages', async () => {
  for (const path of [
    '/projects',
    `/projects/${storefront.id}`,
    `/projects/${storefront.id}/deployments`,
    `/projects/${storefront.id}/incidents`,
    `/projects/${storefront.id}/settings`,
  ]) {
    await page.goto(path);
    await expect(main(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(
      violations.map((v) => `${path}: ${v.id} (${v.nodes.length})`),
      'axe violations',
    ).toEqual([]);
  }
});
