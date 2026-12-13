import { expect, test } from '@playwright/test';

test('observer time is labelled as local time with its UTC offset', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();
  await expect(page.locator('header')).toContainText(/LT \(UTC[+-]\d{2}:\d{2}\)/);
  await expect(page.locator('header')).not.toContainText('(LMT)');
});

test('observer controls can collapse on mobile while retaining the position and time summary', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();

  const toggle = page.getByRole('button', { name: 'Collapse' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await toggle.click();

  await expect(page.locator('#observer-input-controls')).toBeHidden();
  await expect(page.getByTestId('observer-mobile-summary')).toContainText(/LT \(UTC[+-]\d{2}:\d{2}\)/);
  await page.getByRole('button', { name: 'Edit position' }).click();
  await expect(page.locator('#observer-input-controls')).toBeVisible();
});

test('saved waypoints can be selected and removed using the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();

  await page.getByRole('button', { name: 'Waypoints' }).click();
  await page.getByRole('button', { name: /Cape Horn/ }).click();
  await page.getByLabel('Waypoint name').fill('Test Cape Horn');
  await page.getByRole('button', { name: 'Cache Waypoint' }).click();

  const useWaypoint = page.getByRole('button', { name: /Use waypoint Test Cape Horn/ });
  await useWaypoint.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Latitude degrees')).toHaveValue('56');
  await expect(page.getByLabel('Latitude hemisphere')).toHaveValue('S');

  const removeWaypoint = page.getByRole('button', { name: 'Remove waypoint Test Cape Horn from cache' });
  await removeWaypoint.focus();
  await page.keyboard.press('Enter');
  await expect(useWaypoint).toHaveCount(0);
});

test('star chart points have enlarged hit areas and theme-aware active filter contrast', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('helm_preferences_cache', JSON.stringify({ theme: 'light' }));
  });
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();
  await page.locator('#tab-stars').click();
  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();

  const polaris = page.locator('g[aria-label="Select Polaris"]');
  await expect(polaris).toBeVisible();
  const hitRadius = await polaris.locator('circle').first().getAttribute('r');
  expect(Number(hitRadius)).toBeGreaterThanOrEqual(12);

  await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  const activeFilter = page.getByRole('button', { name: 'Above Horizon Only' });
  const lightColors = await activeFilter.evaluate((element) => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(element).backgroundColor,
  }));
  expect(lightColors).toEqual({ foreground: 'rgb(255, 255, 255)', background: 'rgb(47, 107, 79)' });

  await page.evaluate(() => {
    const preferences = JSON.parse(localStorage.getItem('helm_preferences_cache') ?? '{}');
    localStorage.setItem('helm_preferences_cache', JSON.stringify({ ...preferences, theme: 'dark' }));
  });
  await page.reload();
  await expect(page.locator('#tab-almanac')).toBeVisible();
  await page.locator('#tab-stars').click();
  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();
  const darkColors = await activeFilter.evaluate((element) => ({
    foreground: getComputedStyle(element).color,
    background: getComputedStyle(element).backgroundColor,
  }));
  expect(darkColors).toEqual({ foreground: 'rgb(14, 18, 16)', background: 'rgb(143, 203, 168)' });

  await polaris.focus();
  await page.keyboard.press('Enter');
  await expect(polaris).toHaveAttribute('aria-pressed', 'true');
});
