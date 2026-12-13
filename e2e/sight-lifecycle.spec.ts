import { expect, test } from '@playwright/test';

async function openSightCalculation(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(
    () => Boolean(navigator.serviceWorker?.controller),
    undefined,
    { timeout: 60_000 },
  );
  await expect(page.locator('#tab-almanac')).toBeVisible();
  await page.locator('#tab-sight').click();
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();
}

test('clears date-specific manual SD and HP overrides when body or UTC date changes', async ({ page }) => {
  await openSightCalculation(page);
  await page.getByTestId('sight-body-select').selectOption('moon');
  await page.getByTestId('sight-overrides-toggle').click();

  const overrides = page.getByPlaceholder('Automatic value used; enter override');
  await expect(overrides).toHaveCount(2);
  await overrides.nth(0).fill('15.9');
  await overrides.nth(1).fill('57.8');

  await page.getByTestId('sight-body-select').selectOption('sun');
  await expect(overrides.nth(0)).toHaveValue('');
  await expect(overrides.nth(1)).toHaveValue('');

  await page.getByTestId('sight-body-select').selectOption('moon');
  await overrides.nth(0).fill('15.8');
  await overrides.nth(1).fill('57.7');

  const date = page.getByLabel('Observation date (UTC)');
  const currentDate = await date.inputValue();
  const nextDate = new Date(currentDate + 'T00:00:00Z');
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  await date.fill(nextDate.toISOString().slice(0, 10));

  await expect(overrides.nth(0)).toHaveValue('');
  await expect(overrides.nth(1)).toHaveValue('');
});

test('saves the selected correction convention with the local sight calculation', async ({ page }) => {
  await openSightCalculation(page);
  await page.getByTestId('sight-convention-uk').click();
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await page.getByRole('button', { name: 'Save calculation' }).click();
  await expect(page.getByRole('button', { name: 'Saved locally' })).toBeVisible();

  const savedConvention = await page.evaluate(() => {
    const calculations = JSON.parse(localStorage.getItem('helm_calculations_cache') || '[]');
    const latest = calculations.find((item: { type?: string }) => item.type === 'sight');
    return latest?.inputParameters?.correctionConvention;
  });

  expect(savedConvention).toBe('uk');
});
