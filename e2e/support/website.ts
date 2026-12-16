import { expect, type Page } from '@playwright/test';

/** Adds a Grilled Burger (Rs. 450), with cheese (+Rs. 100) if asked, from the customer menu. */
export async function addGrilledBurger(page: Page, { cheese = false } = {}) {
  await page.goto('/');
  await page
    .getByRole('group', { name: 'Menu categories' })
    .getByRole('button', { name: 'Burger' })
    .click();
  await page.getByRole('button', { name: 'Add Grilled Burger (with Fries) to order' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add to cart?' });
  if (cheese) await dialog.getByRole('button', { name: /With Cheese/ }).click();
  await dialog.getByRole('button', { name: 'Yes, add it' }).click();
  await expect(dialog).toBeHidden();
}

/** Checks out the cart as a takeaway order for the given customer. */
export async function checkOutTakeaway(page: Page, name: string, phone = '0300 1234567') {
  await page.getByRole('button', { name: 'Open cart' }).click();
  await page.getByRole('button', { name: 'Continue to checkout' }).click();
  const checkout = page.getByRole('dialog', { name: 'Checkout' });
  await checkout.getByRole('button', { name: 'Takeaway' }).click();
  await checkout.getByRole('textbox', { name: 'Name' }).fill(name);
  await checkout.getByRole('textbox', { name: 'Phone' }).fill(phone);
  return checkout;
}
