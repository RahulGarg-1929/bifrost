import { expect, test } from '@playwright/test';
import { api, hoursAgo, main, newUser, reportDeployment, signUpViaApi } from './helpers.js';

// Day-to-day work after setup: deployments recorded by hand and corrected, API keys
// created and revoked, the project renamed, the public badge, and deleting the project.

test.describe.configure({ mode: 'serial' });

let page;
let projectId;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await signUpViaApi(page, newUser('manage'));
});

test.afterAll(async () => {
  await page.close();
});

const toast = (text) => page.locator('[aria-live="polite"]').getByText(text);

test('create a project from the projects page', async () => {
  await page.goto('/projects');
  await main(page).getByRole('button', { name: 'New project' }).click();
  await main(page).getByLabel('Name').fill('Web Shop');
  await main(page)
    .getByRole('button', { name: /Create project/ })
    .click();
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{24}/);
  projectId = page.url().match(/projects\/([a-f0-9]{24})/)[1];
  await expect(main(page).getByRole('heading', { name: 'Web Shop' })).toBeVisible();
});

test('record a deployment by hand, refuse a commit after the deploy', async () => {
  await page.goto(`/projects/${projectId}/deployments`);
  await main(page).getByRole('button', { name: 'Record deployment' }).first().click();
  const form = main(page).locator('form');

  // The same rule the API enforces, checked before anything is sent.
  await form.getByLabel('Committed at (optional)').fill('2026-12-01T12:00');
  await form.getByLabel('Deployed at').fill('2026-12-01T10:00');
  await form.getByRole('button', { name: 'Record deployment' }).click();
  await expect(form.getByText(/before|after/i).first()).toBeVisible();

  await form.getByLabel('Committed at (optional)').fill('2026-12-01T08:00');
  await form.getByLabel('Commit SHA (optional)').fill('deadbee');
  await form.getByRole('button', { name: 'Record deployment' }).click();
  await expect(main(page).getByRole('cell', { name: 'deadbee' })).toBeVisible();
  // 08:00 to 10:00 is the lead time.
  await expect(main(page).getByText('2h', { exact: true }).first()).toBeVisible();
});

test('mark a deployment rolled back and as a hotfix, filter, then delete it', async () => {
  await main(page).getByRole('button', { name: 'Details' }).first().click();
  await main(page).getByLabel('Status', { exact: true }).last().selectOption('rolled_back');
  await expect(toast('Deployment updated')).toBeVisible();
  // Controlled by the server's answer, so it ticks once the update lands.
  await main(page).getByLabel('Hotfix').click();
  await expect(main(page).getByLabel('Hotfix')).toBeChecked();

  const filter = main(page).getByLabel('Status', { exact: true }).first();
  await filter.selectOption({ label: 'Success' });
  await expect(main(page).getByText('No deployments match')).toBeVisible();
  await filter.selectOption({ label: 'Rolled back' });
  await expect(main(page).getByRole('cell', { name: 'deadbee' })).toBeVisible();

  await main(page).getByRole('button', { name: 'Details' }).first().click();
  await main(page).getByRole('button', { name: 'Delete deployment' }).click();
  await main(page).getByRole('button', { name: 'Yes, delete' }).click();
  await expect(toast('Deployment deleted')).toBeVisible();
  await expect(main(page).getByRole('cell', { name: 'deadbee' })).toHaveCount(0);
});

test('an API key works until it is revoked', async ({ request }) => {
  await page.goto(`/projects/${projectId}/settings`);
  await main(page).getByLabel('New key name').fill('Release pipeline');
  await main(page).getByRole('button', { name: 'Create key' }).click();
  const key = await main(page).getByLabel('New API key').innerText();
  expect(key).toMatch(/^bfr_/);
  await main(page).getByRole('button', { name: 'I have saved it' }).click();

  // Shown once: the list has only the prefix, and the API never returns the secret again.
  await expect(main(page).getByText(key)).toHaveCount(0);
  const listed = await api(page, `/api/v1/projects/${projectId}/api-keys`);
  expect(JSON.stringify(listed.body)).not.toContain(key);

  const report = (run) => ({
    externalId: `release-${run}`,
    environment: 'production',
    status: 'success',
    committedAt: hoursAgo(1),
  });
  expect((await reportDeployment(request, key, report(1))).status()).toBe(201);

  await page.reload();
  const row = main(page).getByRole('row', { name: /Release pipeline/ });
  await expect(row).not.toContainText('Never'); // last used just now
  await row.getByRole('button', { name: 'Revoke' }).click();
  await row.getByRole('button', { name: 'Yes, revoke' }).click();
  await expect(row).toContainText('Revoked');
  await expect(toast('API key revoked')).toBeVisible();

  expect((await reportDeployment(request, key, report(2))).status()).toBe(401);
});

test('rename the project and publish its badge', async ({ request }) => {
  const details = main(page).getByRole('region', { name: 'Project details' });
  await details.getByLabel('Name').fill('Web Shop EU');
  await details.getByRole('button', { name: 'Save changes' }).click();
  await expect(main(page).getByRole('heading', { name: 'Web Shop EU' })).toBeVisible();

  // Private until published.
  const badgeUrl = `/api/v1/badges/${projectId}/dora.svg`;
  expect((await request.get(badgeUrl)).status()).toBe(404);

  await main(page).getByLabel('Publish a public badge').click();
  await expect(main(page).getByLabel('Badge Markdown')).toContainText(badgeUrl);
  const badge = await request.get(badgeUrl);
  expect(badge.status()).toBe(200);
  expect(badge.headers()['content-type']).toContain('image/svg+xml');
  expect(await badge.text()).toContain('DORA');
});

test('delete the project after typing its slug', async () => {
  await main(page).getByRole('button', { name: 'Delete project' }).click();
  const confirm = main(page).getByRole('button', { name: 'Delete forever' });
  await expect(confirm).toBeDisabled();
  await main(page)
    .getByLabel(/Type .* to confirm/)
    .fill('web-shop');
  await confirm.click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(main(page).getByText('No projects yet')).toBeVisible();

  const gone = await api(page, `/api/v1/projects/${projectId}`);
  expect(gone.status).toBe(404);
});
