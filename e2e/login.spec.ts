import { expect, test } from '@playwright/test';
import { CASHIER, signIn } from './support/staff';

test('a wrong password is refused and the cashier stays on the sign-in page', async ({ page }) => {
  await page.goto('/login');
  await signIn(page, CASHIER.email, 'not-the-password');

  await expect(page.getByText('Invalid email or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('staff pages send signed-out visitors to sign in', async ({ page }) => {
  for (const path of ['/kitchen', '/orders', '/reports']) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login/);
  }
});
