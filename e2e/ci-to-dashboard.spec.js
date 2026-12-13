import { expect, test } from '@playwright/test';
import { api, hoursAgo, main, newUser, reportDeployment, signUpViaApi } from './helpers.js';

// The problem Bifrost solves, from start to finish: a team sets up a project, its CI reports
// deployments with an API key, an incident blames one of them, and the dashboard turns that
// into the DORA metrics and a level.

test.describe.configure({ mode: 'serial' });

let page;
let projectId;
let apiKey;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await signUpViaApi(page, newUser('ci'));
});

test.afterAll(async () => {
  await page.close();
});

test('guided setup creates a project and a key, then notices the first CI deployment', async ({
  request,
}) => {
  await page.goto('/projects');
  await main(page).getByRole('link', { name: 'Start the guided setup' }).click();

  await page.getByRole('radio', { name: /Weekly/ }).click();
  await expect(page.getByText('Your first goal:')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByLabel('Name').fill('Payments API');
  await page.getByRole('button', { name: 'Continue' }).click();

  // The key is created as the CI step opens; the snippet points at this very server.
  const key = page.getByLabel('New API key');
  await expect(key).toHaveText(/^bfr_/);
  apiKey = await key.innerText();
  await expect(page.getByLabel('GitHub Actions step')).toContainText('/api/v1/ingest/deployments');
  await page.getByRole('button', { name: 'I added it' }).click();
  await expect(page.getByText('Listening for your first deployment')).toBeVisible();

  // CI reports a deployment whose commit landed three hours earlier.
  const response = await reportDeployment(request, apiKey, {
    externalId: 'gh-100-1',
    environment: 'production',
    status: 'success',
    commitSha: 'a1b2c3d4e5f6a7b8c9d0a1b2c3d4e5f6a7b8c9d0',
    committedAt: hoursAgo(3),
  });
  expect(response.status()).toBe(201);

  // The waiting page polls and moves on by itself.
  await expect(page.getByText('Your first deployment crossed the bridge')).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByText('a1b2c3d reached production.')).toBeVisible();
  await expect(page.getByText('3h', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Open the dashboard' }).click();
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{24}$/);
  projectId = page.url().split('/').pop();
});

test('one deployment in 30 days is rated monthly, Medium (regression)', async () => {
  await expect(main(page).getByText('it ships about once a month').first()).toBeVisible();
  await expect(main(page).getByText('0 more deployments')).toHaveCount(0);
});

test('a retried CI report is stored once', async ({ request }) => {
  const body = {
    externalId: 'gh-101-1',
    environment: 'production',
    status: 'success',
    commitSha: 'b'.repeat(40),
    committedAt: hoursAgo(2),
  };
  const first = await reportDeployment(request, apiKey, body);
  const retry = await reportDeployment(request, apiKey, body);
  expect(first.status()).toBe(201);
  expect(retry.status()).toBe(200);
  expect(retry.headers()['idempotent-replayed']).toBe('true');
  expect((await retry.json()).data.id).toBe((await first.json()).data.id);

  const bad = await reportDeployment(request, apiKey, {
    ...body,
    externalId: 'x',
    environment: 'moon',
  });
  expect(bad.status()).toBe(400);
  const noKey = await reportDeployment(request, 'bfr_not-a-real-key', body);
  expect(noKey.status()).toBe(401);
});

test('a failed deployment and an incident move the dashboard', async ({ request }) => {
  const failed = await reportDeployment(request, apiKey, {
    externalId: 'gh-102-1',
    environment: 'production',
    status: 'success',
    commitSha: 'c'.repeat(40),
    committedAt: hoursAgo(1.5),
  });
  const failedId = (await failed.json()).data.id;

  // An on-call engineer opens an incident in the UI and blames that deployment.
  await page.goto(`/projects/${projectId}/incidents`);
  await main(page).getByRole('button', { name: 'Open incident' }).first().click();
  const form = main(page).locator('form');
  await form.getByLabel('Title').fill('Card payments time out');
  await form.getByLabel('Severity').selectOption({ label: 'SEV1 · critical' });
  await form.getByLabel('Caused by deployment').selectOption({ value: failedId });
  await form.getByRole('button', { name: 'Open incident' }).click();
  await expect(main(page).getByText('Card payments time out').first()).toBeVisible();

  // Resolve it from the incident's own controls.
  await main(page).getByRole('button', { name: 'Mark resolved' }).first().click();
  await expect(main(page).getByText('Resolved').first()).toBeVisible();

  // 3 deployments, 1 blamed by an incident: a third of changes failed.
  await page.goto(`/projects/${projectId}`);
  const metrics = await api(page, `/api/v1/projects/${projectId}/metrics?days=30`);
  expect(metrics.body.data.metrics.changeFailRate).toMatchObject({ failed: 1, total: 3 });
  expect(metrics.body.data.metrics.failedDeploymentRecoveryTime.recovered).toBe(1);
  await expect(main(page).getByText('33.3%').first()).toBeVisible();
  await expect(main(page).getByText('1 of 3 deployments failed').first()).toBeVisible();
});

test('the 90-day window and the staging environment are their own views', async ({ request }) => {
  await reportDeployment(request, apiKey, {
    externalId: 'gh-103-1',
    environment: 'staging',
    status: 'failed',
  });
  await page.goto(`/projects/${projectId}`);
  await main(page).getByRole('button', { name: '90 days' }).click();
  await expect(main(page).getByText('3 deployments in 90 days').first()).toBeVisible();

  await main(page).getByLabel('Environment', { exact: true }).selectOption('staging');
  await expect(main(page).getByText('1 deployment in 90 days').first()).toBeVisible();
  await expect(main(page).getByText('100.0%').first()).toBeVisible();
});
