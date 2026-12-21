import { expect, test } from '@playwright/test';

test('sales history filters and order rows remain compact across screen sizes', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/preferences');
  await page.getByLabel('Business name').fill('Responsive sales test');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByText('Preferences saved on this device.')).toBeVisible();
  await page.goto('/inventory');
  await page.getByRole('button', { name: 'New fabric' }).click();
  let dialog = page.getByRole('dialog');
  await dialog.getByLabel('Fabric name').fill('Cotton');
  await dialog.getByLabel('Stock on hand (m)').fill('10');
  await dialog.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Cotton', exact: true })).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Sell fabric', exact: true }).click();
  dialog = page.getByRole('dialog');
  await dialog.getByRole('spinbutton', { name: 'Fabric length 1' }).fill('2');
  await dialog.getByRole('spinbutton', { name: 'Order price' }).fill('8999');
  await dialog.getByRole('button', { name: 'Save sale' }).click();
  const period = page.locator('.ledger-history-period');
  const record = page.getByRole('button', { name: /^View sale / }).first();
  await expect(record).toBeVisible();
  for (const width of [320, 390, 440, 768, 1280, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await period.getByText('All', { exact: true }).click();
    await expect(page.getByLabel('From date')).toHaveCount(0);
    await expect.poll(async () => period.evaluate(node => node.getBoundingClientRect().height)).toBeLessThanOrEqual(64);
    const labelsFit = await period.locator('.ant-segmented-item-label').evaluateAll(nodes => nodes.length === 3 && nodes.every(node => node.scrollWidth <= node.clientWidth + 1));
    expect(labelsFit).toBe(true);
    await period.getByText('Custom', { exact: true }).click();
    await page.getByLabel('From date').fill('2000-01-01');
    await page.getByLabel('To date').fill('2099-12-31');
    await expect(record).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export CSV' })).toBeEnabled();
    await expect.poll(async () => period.evaluate(node => node.getBoundingClientRect().height)).toBeLessThanOrEqual(64);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const row = await record.evaluate(node => {
      const bounds = node.getBoundingClientRect();
      const copy = node.querySelector('.ledger-history-record-main')!.getBoundingClientRect();
      const arrow = node.querySelector('.anticon')!.getBoundingClientRect();
      return { leftInset: copy.left - bounds.left, rightInset: bounds.right - arrow.right, height: bounds.height, separation: arrow.left - copy.right };
    });
    expect(row.leftInset).toBeLessThan(24);
    expect(row.rightInset).toBeLessThan(24);
    expect(row.separation).toBeGreaterThanOrEqual(0);
    expect(row.height).toBeLessThan(112);
    const metrics = await page.locator('.ledger-history-metric').evaluateAll(nodes => nodes.map(node => { const r = node.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, bottom: r.bottom }; }));
    expect(metrics).toHaveLength(3);
    if (width < 640) {
      expect(metrics[0]!.bottom).toBeLessThanOrEqual(metrics[1]!.y);
      expect(Math.abs(metrics[1]!.y - metrics[2]!.y)).toBeLessThan(2);
    } else {
      expect(Math.abs(metrics[0]!.y - metrics[2]!.y)).toBeLessThan(2);
    }
    await page.getByRole('button', { name: 'Clear dates' }).click();
    await expect(page.getByLabel('From date')).toHaveValue('');
    await expect(page.getByLabel('To date')).toHaveValue('');
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await record.focus();
  await record.press('Enter');
  await expect(page.getByRole('dialog').getByText('Cotton · 2 m fabric', { exact: true })).toBeVisible();
});
