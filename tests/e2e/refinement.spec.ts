import { expect, test } from '@playwright/test';

test('dashboard choices persist; Profile keeps existing settings; large pickers and compact orders', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/preferences');
  await page.getByLabel('Business name').fill('Refinement test');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Preferences saved on this device.')).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Customize dashboard' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByRole('switch', { name: 'Show Revenue chart' }).click();
  await dialog.getByRole('radio', { name: 'Quick sales', exact: true }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Customize dashboard' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('switch', { name: 'Show Revenue chart' })).toHaveAttribute('aria-checked', 'false');
  await expect(dialog.getByRole('radio', { name: 'Quick sales', exact: true })).toBeChecked();
  await dialog.getByRole('button', { name: 'Reset to default' }).click();
  await dialog.getByRole('button', { name: 'Done' }).click();
  const nav = page.getByRole('navigation', { name: 'Main navigation' });
  await nav.getByRole('button', { name: 'Profile' }).click();
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
  await expect(page.getByLabel('Business name')).not.toBeVisible();
  await page.getByText('Preferences', { exact: true }).click();
  await expect(page.getByLabel('Business name')).toHaveValue('Refinement test');
  await nav.getByRole('button', { name: 'Inventory' }).click();
  for (const name of ['Cotton', 'Linen', 'Silk', 'Wool']) {
    await page.getByRole('button', { name: 'New fabric' }).click(); dialog = page.getByRole('dialog');
    await dialog.getByLabel('Fabric name').fill(name); await dialog.getByLabel('Stock on hand (m)').fill('10');
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'New sale', exact: true }).click(); dialog = page.getByRole('dialog');
  await dialog.getByText('Fabric', { exact: true }).first().click();
  await expect(dialog.getByRole('button', { name: /^Add fabric / })).toHaveCount(3);
  await dialog.getByRole('combobox', { name: 'Find fabric' }).fill('Wool');
  await dialog.getByRole('combobox', { name: 'Find fabric' }).press('Enter');
  await dialog.getByRole('spinbutton', { name: 'Fabric length 1' }).fill('2');
  await dialog.getByRole('spinbutton', { name: 'Order price' }).fill('1200');
  await dialog.getByRole('button', { name: 'Save sale' }).click();
  const order = page.getByRole('button', { name: /View sale / }).first();
  await expect(order).toBeVisible(); await expect(order).toContainText(/ago/);
  await expect(order).not.toContainText('Wool');
  await order.click(); dialog = page.getByRole('dialog');
  await expect(dialog.getByText('Wool · 2 m fabric', { exact: true })).toBeVisible();
  await expect(dialog.getByText('Date and time', { exact: true })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page.getByRole('button', { name: 'New sale', exact: true }).click(); dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Add fabric Wool' })).toBeVisible();
});

test('article picker shows all three, then searches a fourth without changing quantity controls', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/preferences');
  await page.getByLabel('Business name').fill('Article picker');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Preferences saved on this device.')).toBeVisible();
  await page.goto('/inventory');
  await page.getByRole('button', { name: 'New fabric' }).click(); let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Fabric name').fill('Cotton'); await dialog.getByLabel('Stock on hand (m)').fill('100');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('tab', { name: 'Articles' }).click();
  async function create(name: string) { await page.getByRole('button', { name: 'New article' }).click(); const modal = page.getByRole('dialog'); await modal.getByLabel('Article name').fill(name); await modal.getByLabel('Length per piece (m)').fill('2'); await modal.getByRole('button', { name: 'Save', exact: true }).click(); await expect(page.getByText(name, { exact: true })).toBeVisible(); }
  for (const name of ['Article A', 'Article B', 'Article C']) await create(name);
  await page.getByRole('button', { name: 'New sale', exact: true }).click(); dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /^Add Article / })).toHaveCount(3);
  await expect(dialog.getByRole('combobox', { name: 'Find article' })).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await page.goto('/inventory?tab=templates'); await create('Article D');
  await page.getByRole('button', { name: 'New sale', exact: true }).click(); dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /^Add Article / })).toHaveCount(3);
  await dialog.getByRole('combobox', { name: 'Find article' }).fill('Article D');
  await dialog.getByRole('combobox', { name: 'Find article' }).press('Enter');
  const qty = dialog.getByRole('spinbutton', { name: /Quantity of Article D/ }); await expect(qty).toHaveValue('1');
  await dialog.getByRole('button', { name: /^Add Article D/ }).click(); await expect(qty).toHaveValue('2');
  await dialog.getByRole('spinbutton', { name: 'Order price' }).fill('600');
  await dialog.getByRole('button', { name: 'Save sale' }).click(); await expect(page.getByRole('button', { name: /View sale / })).toBeVisible();
  await page.getByRole('button', { name: 'New sale', exact: true }).click();
  await expect(page.getByRole('dialog').getByRole('button', { name: /^Add Article D/ })).toBeVisible();
});

test('dashboard uses the intended desktop hierarchy and keeps one column on narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 }); await page.goto('/');
  const heading = page.locator('.dashboard-heading');
  await expect(heading.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  const header = await heading.boundingBox(), action = await heading.getByRole('button', { name: 'Customize dashboard' }).boundingBox();
  expect(header).not.toBeNull(); expect(action).not.toBeNull();
  expect(action!.y).toBeGreaterThanOrEqual(header!.y - 1); expect(action!.y + action!.height).toBeLessThanOrEqual(header!.y + header!.height + 1);
  const grid = page.locator('.dashboard-activity-columns');
  await expect(grid).toBeVisible();
  expect(await grid.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(2);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await grid.evaluate(node => getComputedStyle(node).gridTemplateColumns.split(' ').length)).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
