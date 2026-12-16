import { expect, test as setup } from '@playwright/test';
import { ADMIN, CASHIER, signIn } from './support/staff';

/* Signs the staff in once; the other tests reuse their sessions. */

setup('a cashier sent to /login from the POS can sign in', async ({ page }) => {
  await page.goto('/pos');
  await expect(page).toHaveURL(/\/login\?from=%2Fpos/);

  await signIn(page, CASHIER.email, CASHIER.password);

  await expect(page).toHaveURL(/\/pos$/);
  await expect(page.getByRole('heading', { name: /Point of Sale/ })).toBeVisible();
  await page.context().storageState({ path: CASHIER.state });
});

setup('the admin signs in from the admin link', async ({ page }) => {
  await page.goto('/admin');
  await expect(page.getByText('Admin Sign In')).toBeVisible();

  await signIn(page, ADMIN.email, ADMIN.password);

  // The dashboard forwards to the POS (see src/proxy.ts).
  await expect(page).toHaveURL(/\/pos$/);
  // Admin-only pages open for the admin; a cashier would be sent back to /pos.
  await page.goto('/reports');
  await expect(page).toHaveURL(/\/reports$/);
  await page.context().storageState({ path: ADMIN.state });
});
