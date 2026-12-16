import { expect, type Page } from '@playwright/test';

/* Staff accounts created by scripts/seed.ts in the throwaway test database. */
export const CASHIER = {
  email: 'cashier@urbanspice.com',
  password: 'cashier123',
  state: 'e2e/.auth/cashier.json',
};
export const ADMIN = {
  email: 'admin@urbanspice.com',
  password: 'admin123',
  state: 'e2e/.auth/admin.json',
};

/** Fills in and sends the staff sign-in form. */
export async function signIn(page: Page, email: string, password: string) {
  await page.getByPlaceholder('Enter registered email').fill(email);
  await page.getByPlaceholder('••••••••').fill(password);
  await page.getByRole('button', { name: /Sign In/ }).click();
}

/** The open modal on the POS (pizza builder, payment, receipt…). */
export const posModal = (page: Page) => page.locator('.fixed.inset-0.z-50').last();

/** Waits for the POS to be ready to take an order. */
export async function openPos(page: Page) {
  await page.goto('/pos');
  await expect(page.getByRole('heading', { name: /Point of Sale/ })).toBeVisible();
}
