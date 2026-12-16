import { expect, test } from '@playwright/test';
import { CASHIER, openPos, posModal } from './support/staff';

test.use({ storageState: CASHIER.state });

test('the cashier rings up fries and a configured pizza, and gives change', async ({ page }) => {
  await openPos(page);
  await page.getByRole('button', { name: 'Takeaway' }).click();

  // Loaded Fries asks about the extra topping first; added without it.
  await page.getByRole('heading', { name: 'Loaded Fries', level: 3, exact: true }).click();
  await posModal(page).getByRole('button', { name: 'Add to Cart' }).click();

  // Large Malai Boti (Rs. 1,450) with a Large extra topping (Rs. 200).
  await page.getByRole('heading', { name: 'Pizza', level: 3, exact: true }).click();
  const builder = posModal(page);
  await builder.getByRole('button', { name: /^Malai Boti/ }).click();
  await builder.getByRole('button', { name: /^Large/ }).click();
  await builder.getByRole('button', { name: /^Extra Topping Large/ }).click();
  await expect(builder.getByText('Rs. 1,650').filter({ visible: true }).first()).toBeVisible();
  await builder.getByRole('button', { name: 'Add to Cart' }).click();

  const cart = page.getByRole('complementary').last();
  await expect(cart.getByText('2 items')).toBeVisible();
  await cart.getByRole('button', { name: 'Pay & Settle (F8) • Rs. 2,450' }).click();

  const payment = posModal(page);
  await expect(payment.getByRole('heading', { name: 'Payment & Bill Settlement' })).toBeVisible();
  await payment.getByRole('spinbutton', { name: /Tendered Cash/ }).fill('3000');
  await expect(
    payment.getByText('Rs. 550', { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible();
  await payment.getByRole('button', { name: 'Complete Payment (Rs. 2,450)' }).click();

  const receipt = posModal(page);
  await expect(receipt.getByRole('heading', { name: 'Order Completed & Billed' })).toBeVisible();
  await expect(receipt).toContainText(/INV #: INV-\d{6}/);
  // Receipt cells sit side by side with no spaces between them in the text.
  await expect(receipt).toContainText(/Large Malai Boti\s*1 × 1650\s*1650/);
  await expect(receipt).toContainText(/Extra Topping Large/);
  await expect(receipt).toContainText(/Grand Total\s*Rs\. 2450/);
  await expect(receipt).toContainText(/Change Given\s*550/);

  // Ready for the next customer.
  await receipt.getByRole('button', { name: 'New Order (F4)' }).click();
  await expect(cart.getByText('Cart is empty')).toBeVisible();
});

test('an empty cart cannot be paid', async ({ page }) => {
  await openPos(page);
  await expect(page.getByRole('button', { name: /Pay & Settle/ })).toBeDisabled();
});
