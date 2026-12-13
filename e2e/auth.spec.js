import { expect, test } from '@playwright/test';
import { newUser } from './helpers.js';

test('sign up, log out, and log back in through the forms', async ({ page }) => {
  const user = newUser('auth');

  await page.goto('/register');
  // Checked in the browser with the same schema the API uses, before anything is sent.
  await page.getByLabel('Name').fill(user.name);
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page.getByText(/at least 8 characters/i)).toBeVisible();

  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign up' }).click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByText('No projects yet')).toBeVisible();

  // The session is an httpOnly cookie, invisible to page scripts.
  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.httpOnly);
  expect(session).toBeTruthy();
  expect(session.sameSite).toBe('Lax');
  expect(await page.evaluate(() => document.cookie)).not.toContain(session.name);

  // A signed-in visitor never sees the login form.
  await page.goto('/login');
  await expect(page).toHaveURL(/\/projects$/);

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login/);

  // The same message for a wrong password as for an unknown email.
  await page.getByLabel('Email').fill(user.email);
  await page.getByLabel('Password').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  const wrongPassword = page.getByRole('alert');
  await expect(wrongPassword).toBeVisible();
  const message = await wrongPassword.textContent();

  await page.getByLabel('Email').fill(`nobody-${Date.now()}@example.test`);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText(message, { useInnerText: false });
  expect(message).toContain('Invalid email or password');

  await page.getByLabel('Email').fill(user.email.toUpperCase());
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
  await expect(page).toHaveURL(/\/projects$/);
});

test('a second account with the same email is refused', async ({ page }) => {
  const user = newUser('dupe');
  for (const attempt of [1, 2]) {
    await page.context().clearCookies();
    await page.goto('/register');
    await page.getByLabel('Name').fill(user.name);
    await page
      .getByLabel('Email')
      .fill(attempt === 1 ? user.email : ` ${user.email.toUpperCase()} `);
    await page.getByLabel('Password').fill(user.password);
    await page.getByRole('button', { name: 'Sign up' }).click();
    if (attempt === 1) await expect(page).toHaveURL(/\/projects$/);
  }
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByText(/already/i).first()).toBeVisible();
});
