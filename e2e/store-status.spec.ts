import { expect, test, type Page } from '@playwright/test';
import { ADMIN } from './support/staff';
import { addGrilledBurger, checkOutTakeaway } from './support/website';

const CLOSED_MESSAGE =
  'Sorry, we are closed right now and not taking orders. Please try again when we are open.';

async function setStore(admin: Page, open: boolean) {
  await admin.goto('/pos');
  if (open) {
    await admin.getByRole('button', { name: 'Open Store' }).click();
    await expect(admin.getByText(/Store Open ·/)).toBeVisible();
  } else {
    await admin.getByRole('button', { name: 'Close Store' }).click();
    await admin.getByRole('button', { name: 'Close Store' }).last().click();
    await expect(admin.getByText('Store Closed', { exact: true })).toBeVisible();
  }
}

test('closing the store stops website orders until it is opened again', async ({
  page,
  browser,
}) => {
  const staff = await browser.newContext({ storageState: ADMIN.state });
  const admin = await staff.newPage();

  try {
    await setStore(admin, false);

    await addGrilledBurger(page);
    const checkout = await checkOutTakeaway(page, 'Closed Store Customer');
    await checkout.getByRole('button', { name: /Place order/ }).click();
    await expect(page.getByText(CLOSED_MESSAGE).first()).toBeVisible();
    await expect(page.getByText('Thank you for your order!')).toHaveCount(0);

    await setStore(admin, true);

    await checkout.getByRole('button', { name: /Place order/ }).click();
    await expect(page.getByText('Thank you for your order!')).toBeVisible();
  } finally {
    // Leave the store open for any test that runs after this one.
    await admin.request.post('/api/store-status', { data: { action: 'open' } });
    await staff.close();
  }
});
