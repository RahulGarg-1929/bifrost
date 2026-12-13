import { expect, test } from '@playwright/test';
import { api, main } from './helpers.js';

// The same app on a phone (Pixel 7, 412 px wide): nothing scrolls sideways, and the menu
// reaches every page.

const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('every page fits a phone screen and the menu gets around', async ({ page }) => {
  for (const path of ['/', '/login', '/register']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    expect(await overflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }

  await page.goto('/login');
  await page.getByRole('button', { name: 'Log in as the demo user' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  const { body } = await api(page, '/api/v1/projects');
  const checkout = body.data.find((project) => project.slug === 'checkout-api');

  for (const suffix of ['', '/deployments', '/incidents', '/settings']) {
    const path = `/projects/${checkout.id}${suffix}`;
    await page.goto(path);
    await expect(main(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(await overflow(page), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }

  // The menu opens, lists the projects, and closes after navigating.
  await page.getByRole('button', { name: 'Open menu' }).click();
  const nav = page.getByRole('navigation', { name: 'Primary' });
  await expect(nav).toBeVisible();
  await nav
    .getByRole('link', { name: /Storefront Web/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects\/[a-f0-9]{24}$/);
  await expect(page.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
    'aria-expanded',
    'false',
  );
});
