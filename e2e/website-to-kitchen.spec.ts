import { expect, test } from '@playwright/test';
import { CASHIER } from './support/staff';
import { addGrilledBurger, checkOutTakeaway } from './support/website';

test('a website order reaches the kitchen and is cooked through every stage', async ({
  page,
  browser,
}) => {
  // The customer: a Grilled Burger with cheese, Rs. 450 + 100.
  await addGrilledBurger(page, { cheese: true });
  const checkout = await checkOutTakeaway(page, 'Browser Test Customer');
  await checkout.getByRole('button', { name: 'Place order · Rs. 550' }).click();

  await expect(page.getByText('Thank you for your order!')).toBeVisible();
  const invoiceNo = (await page.locator('strong', { hasText: /^INV-\d{6}$/ }).innerText()).trim();

  // The kitchen, signed in as the cashier in another browser.
  const staff = await browser.newContext({ storageState: CASHIER.state });
  const kitchen = await staff.newPage();
  await kitchen.goto('/kitchen');
  const column = (name: string) => kitchen.getByRole('region', { name });
  const order = (name: string) => column(name).getByRole('article', { name: `Order ${invoiceNo}` });

  await expect(order('Pending New Orders')).toContainText('Grilled Burger (with Fries)');
  await order('Pending New Orders').getByRole('button', { name: 'Start Preparing' }).click();

  await order('Cooking / In Oven').getByRole('button', { name: 'Mark Ready for Pickup' }).click();

  await order('Ready for Dispatch').getByRole('button', { name: 'Complete & Dispatch' }).click();
  await expect(kitchen.getByRole('article', { name: `Order ${invoiceNo}` })).toHaveCount(0);

  await staff.close();
});
