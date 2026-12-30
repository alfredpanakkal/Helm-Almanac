import { writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

async function openFreshApp(page: import('@playwright/test').Page) {
  // Keep optional feature prefetch disabled so this reflects a first visit on a
  // constrained connection, not an idle prefetch on a fast desktop connection.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'connection', {
      configurable: true,
      get: () => ({ effectiveType: '2g', saveData: true }),
    });
  });
  await page.goto('/');
  await page.waitForFunction(
    () => Boolean(navigator.serviceWorker?.controller),
    undefined,
    { timeout: 60_000 },
  );
  await expect.poll(async () => (
    await page.getByRole('navigation', { name: 'Mobile workspaces' }).isVisible()
    || await page.getByRole('navigation', { name: 'Main workspaces' }).isVisible()
  )).toBe(true);
}


async function openNavigationTool(
  page: import('@playwright/test').Page,
  tool: 'Compass Error' | 'Sight Reduction',
) {
  const mobileNavigation = page.getByRole('navigation', { name: 'Mobile workspaces' });
  if ((page.viewportSize()?.width ?? 1024) < 640) {
    await expect(mobileNavigation).toBeVisible();
    await mobileNavigation.getByRole('button', { name: 'Navigation' }).click();
  } else {
    const desktopNavigation = page.getByRole('navigation', { name: 'Main workspaces' });
    await expect(desktopNavigation).toBeVisible();
    await desktopNavigation.getByRole('button', { name: 'Navigation' }).click();
  }
  await page.getByRole('button', { name: tool, exact: true }).click();
}

async function openMyHelm(page: import('@playwright/test').Page) {
  if ((page.viewportSize()?.width ?? 1024) < 640) {
    const mobileProfile = page.getByRole('button', { name: 'Open My Helm' });
    await expect(mobileProfile).toBeVisible();
    await mobileProfile.click();
  } else {
    const desktopNavigation = page.getByRole('navigation', { name: 'Main workspaces' });
    await expect(desktopNavigation).toBeVisible();
    await desktopNavigation.getByRole('button', { name: 'My Helm' }).click();
  }
}

async function readAppCachePaths(page: import('@playwright/test').Page) {
  return page.evaluate(async () => {
    const cacheName = (await caches.keys()).find((name) => name.startsWith('helm-almanac-'));
    if (!cacheName) return [];
    const cache = await caches.open(cacheName);
    return (await cache.keys()).map((request) => new URL(request.url).pathname);
  });
}

test('first visit caches the shell and unified Almanac including its star chart', async ({ page }) => {
  await openFreshApp(page);

  const timezoneOptions = await page.locator('#observer-timezone option').allTextContents();
  expect(timezoneOptions).toHaveLength(57);
  expect(timezoneOptions[0]).toBe('UTC-14');
  expect(timezoneOptions.at(-1)).toBe('UTC+14');

  const manifest = await page.evaluate(async () => (await fetch('/manifest.json')).json()) as Record<string, { file?: string }>;
  const almanacEntry = Object.entries(manifest).find(([key]) => key.endsWith('/AlmanacTab.tsx'));
  expect(almanacEntry?.[1].file).toBeTruthy();
  // The star chart is now a static child of the Almanac, not a separately
  // lazy-loaded feature. It must be available with the initial Almanac chunk.
  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();
  expect(Object.keys(manifest).some((key) => key.endsWith('/StarChartTab.tsx'))).toBe(false);

  const cachedPaths = await readAppCachePaths(page);
  expect(cachedPaths).toContain('/');
  expect(cachedPaths).toContain('/' + almanacEntry![1].file);
});

test('downloads lazy workspaces and opens them after a full offline restart', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);
  await openMyHelm(page);
  await page.getByRole('button', { name: 'Preferences' }).click();

  await expect(page.getByRole('heading', { name: 'Offline Status' })).toBeVisible();
  await page.getByRole('button', { name: 'Download for offline' }).click();
  await expect(page.getByText('Ready offline')).toBeVisible({ timeout: 60_000 });

  await page.getByRole('navigation', { name: 'Mobile workspaces' })
    .getByRole('button', { name: 'Almanac' }).click();
  await context.setOffline(true);
  await page.reload();

  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();
  await openNavigationTool(page, 'Compass Error');
  await expect(page.getByRole('heading', { name: 'Quick Compass Error' })).toBeVisible();
  await page.getByRole('button', { name: 'Sight Reduction', exact: true }).click();
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  await page.getByRole('navigation', { name: 'Mobile workspaces' })
    .getByRole('button', { name: 'Help' }).click();
  await expect(page.getByRole('heading', { name: 'About Helm Almanac' })).toBeVisible();

  await page.getByRole('button', { name: 'Open My Helm' }).click();
  await page.getByRole('button', { name: 'Preferences' }).click();
  await expect(page.getByRole('heading', { name: 'Offline Status' })).toBeVisible();
});

test('My Helm saves a deviation card and Compass Error uses it as the reference', async ({ page, context }) => {
  await openFreshApp(page);
  await openMyHelm(page);
  await page.getByRole('button', { name: /Deviation Cards/ }).click();

  await page.getByLabel('Card / vessel name').fill('MV Test');
  await page.getByLabel(/One entry per line/).fill([
    '000, 0.5E',
    '045, 0.8E',
    '090, 0.4E',
    '135, 0.5W',
    '180, 1.4W',
    '225, 2.3W',
    '270, 2.1W',
    '315, 1.2W',
  ].join('\n'));
  await page.getByRole('button', { name: 'Save card' }).click();

  // Compass is a lazy workspace. Load it once while online so this test checks
  // offline use of an already-cached feature, rather than an uncached first visit.
  await openNavigationTool(page, 'Compass Error');
  await expect(page.getByRole('heading', { name: 'Quick Compass Error' })).toBeVisible();
  await openMyHelm(page);

  // A force-close/relaunch must not lose local user data. Re-open the saved
  // card from the cached app shell while the browser context is offline.
  await context.setOffline(true);
  await page.reload();
  // My Helm is the persisted workspace in this test. Verify the cached app
  // shell has relaunched, without assuming the default Almanac tab is active.
  await expect.poll(async () => (
    await page.getByRole('navigation', { name: 'Mobile workspaces' }).isVisible()
    || await page.getByRole('navigation', { name: 'Main workspaces' }).isVisible()
  )).toBe(true);
  await openMyHelm(page);
  await page.getByRole('button', { name: /Deviation Cards/ }).click();
  await expect(page.getByRole('img', { name: 'Deviation curve for MV Test' }).first()).toBeVisible();
  const activeCard = page.locator('select[aria-label="Active ship deviation card"]');
  await expect(activeCard).toHaveValue(/.+/);
  const activeCardId = await activeCard.inputValue();

  await openNavigationTool(page, 'Compass Error');
  const compassCard = page.getByLabel('Select active ship deviation card');
  await expect(compassCard).toHaveValue(activeCardId);

  const quickInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await expect(quickInputs).toHaveCount(5);
  await quickInputs.nth(0).fill('120');
  await quickInputs.nth(1).fill('119');
  await quickInputs.nth(2).fill('100');
  await quickInputs.nth(3).fill('99');
  await page.locator('#quick-magnetic-variation').fill('1');
  await page.locator('#quick-magnetic-variation-direction').selectOption('E');

  await expect(page.getByTestId('deviation-card-comparison')).toBeVisible();
  await expect(page.getByText(/Ship card deviation at/)).toBeVisible();
  await expect(page.getByText('Present deviation', { exact: true })).toBeVisible();
  await expect(page.getByText('Difference from ship card', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Amplitude', exact: true }).click();
  await page.getByRole('button', { name: 'Calculate Amplitude Sight' }).click();
  await expect(page.getByText('Ship card expected deviation:', { exact: true })).toBeVisible();
  await expect(page.getByText('Difference from card:', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Azimuth', exact: true }).click();
  await page.getByRole('button', { name: 'Calculate Azimuth Sight' }).click();
  await expect(page.getByText('Ship card expected deviation:', { exact: true })).toBeVisible();
  await expect(page.getByText('Difference from card:', { exact: true })).toBeVisible();
});

test('restores a saved sight refraction override with its advanced field visible', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');

  await page.getByLabel('Sextant altitude (Hs) °').fill('35');
  await page.getByRole('button', { name: 'Show atmospheric and tabular corrections' }).click();
  await page.getByLabel('Tabular refraction (′)').fill('-1.2');
  await page.getByRole('button', { name: 'Calculate sight' }).click();
  await page.getByRole('button', { name: 'Save calculation' }).click();

  await openMyHelm(page);
  await page.getByRole('button', { name: /Calculations/ }).click();
  await expect(page.getByText(/Sight · Intercept Method/)).toBeVisible();
  await page.getByRole('button', { name: 'Restore Inputs' }).click();

  await expect(page.getByRole('button', { name: 'Hide atmospheric and tabular corrections' })).toBeVisible();
  await expect(page.getByLabel('Tabular refraction (′)')).toHaveValue('-1.2');
  await expect(page.getByRole('button', { name: 'Show SD/HP overrides' })).toBeVisible();

  await openMyHelm(page);
  await page.getByRole('button', { name: /Calculations/ }).click();
  await page.getByRole('button', { name: 'Restore Inputs' }).click();
  await expect(page.getByLabel('Tabular refraction (′)')).toHaveValue('-1.2');
});

test('restores all saved Quick Compass Error inputs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);
  await openNavigationTool(page, 'Compass Error');

  const quickInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await quickInputs.nth(0).fill('120');
  await quickInputs.nth(1).fill('119');
  await quickInputs.nth(2).fill('100');
  await quickInputs.nth(3).fill('99');
  await page.locator('#quick-magnetic-variation').fill('2.5');
  await page.locator('#quick-magnetic-variation-direction').selectOption('E');
  await page.getByRole('button', { name: 'Save observation' }).click();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quick Compass Error' })).toBeVisible();
  await openMyHelm(page);
  await page.getByRole('button', { name: /Calculations/ }).click();
  await expect(page.getByText('Quick Compass Error', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore Inputs' }).click();

  const restoredInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await expect(restoredInputs.nth(0)).toHaveValue('120');
  await expect(restoredInputs.nth(1)).toHaveValue('119');
  await expect(restoredInputs.nth(2)).toHaveValue('100');
  await expect(restoredInputs.nth(3)).toHaveValue('99');
  await expect(page.locator('#quick-magnetic-variation')).toHaveValue('2.5');
  await expect(page.locator('#quick-magnetic-variation-direction')).toHaveValue('E');
});



test('restores legacy Quick Compass inputs from the saved result summary', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);
  await openNavigationTool(page, 'Compass Error');

  const quickInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await quickInputs.nth(0).fill('247.2');
  await quickInputs.nth(1).fill('247');
  await quickInputs.nth(2).fill('218');
  await quickInputs.nth(3).fill('225');
  await page.locator('#quick-magnetic-variation').fill('2.6');
  await page.locator('#quick-magnetic-variation-direction').selectOption('W');
  await page.getByRole('button', { name: 'Save observation' }).click();

  // Recreate a pre-PR-79 snapshot: only the method and observer context were stored,
  // while the displayed result summary retained the original readings.
  await page.evaluate(() => {
    const key = 'helm_calculations_cache';
    const calculations = JSON.parse(localStorage.getItem(key) || '[]');
    const calculation = calculations.find((item: { title?: string }) => item.title === 'Quick Compass Error');
    if (!calculation) throw new Error('Saved Quick Compass Error calculation was not found.');
    calculation.inputParameters = {
      method: 'quick',
      date: calculation.inputParameters.date,
      time: calculation.inputParameters.time,
      lat: calculation.inputParameters.lat,
      lon: calculation.inputParameters.lon,
      timezone: calculation.inputParameters.timezone,
    };
    localStorage.setItem(key, JSON.stringify(calculations));
  });

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Quick Compass Error' })).toBeVisible();
  await openMyHelm(page);
  await page.getByRole('button', { name: /Calculations/ }).click();
  await page.getByRole('button', { name: 'Restore Inputs' }).click();

  const restoredInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await expect(restoredInputs.nth(0)).toHaveValue('247.2');
  await expect(restoredInputs.nth(1)).toHaveValue('247');
  await expect(restoredInputs.nth(2)).toHaveValue('218');
  await expect(restoredInputs.nth(3)).toHaveValue('225');
  await expect(page.locator('#quick-magnetic-variation')).toHaveValue('2.6');
  await expect(page.locator('#quick-magnetic-variation-direction')).toHaveValue('W');
});

test('Almanac and integrated star chart survive an offline reload', async ({ page, context }) => {
  await openFreshApp(page);

  await page.evaluate(() => localStorage.setItem('phase5-user-data-check', 'preserved'));
  await context.setOffline(true);
  await page.reload();
  await expect.poll(async () => (
    await page.getByRole('navigation', { name: 'Mobile workspaces' }).isVisible()
    || await page.getByRole('navigation', { name: 'Main workspaces' }).isVisible()
  )).toBe(true);
  await expect(page.locator('#tab-almanac')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('phase5-user-data-check'))).toBe('preserved');

  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();
});

test('a lazy feature works offline after its first online visit', async ({ page, context }) => {
  await openFreshApp(page);

  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  const manifest = await page.evaluate(async () => (await fetch('/manifest.json')).json()) as Record<string, { file?: string }>;
  const sightEntry = Object.entries(manifest).find(([key]) => key.endsWith('/SightCalculationTab.tsx'));
  expect(sightEntry?.[1].file).toBeTruthy();

  const cachedPaths = await readAppCachePaths(page);
  expect(cachedPaths).toContain('/' + sightEntry![1].file);

  await context.setOffline(true);
  await page.reload();
  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();
});


test('Sight Calculation loads, runs a reverse sight and remains available offline', async ({ page, context }) => {
  await openFreshApp(page);

  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  await page.getByTestId('sight-mode-reverse').click();
  await page.getByTestId('sight-reverse-method').selectOption('expected-altitude');
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await expect(page.getByText('Computed altitude (Hc)')).toBeVisible();
  await page.getByRole('button', { name: 'Position line' }).click();
  await expect(page.getByRole('img', { name: /Position line diagram/ })).toBeVisible();

  const manifest = await page.evaluate(async () => (await fetch('/manifest.json')).json()) as Record<string, { file?: string }>;
  const sightEntry = Object.entries(manifest).find(([key]) => key.endsWith('/SightCalculationTab.tsx'));
  expect(sightEntry?.[1].file).toBeTruthy();

  const cachedPaths = await readAppCachePaths(page);
  expect(cachedPaths).toContain('/' + sightEntry![1].file);

  await context.setOffline(true);
  await page.reload();
  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();
});


test('Sight Calculation accepts Almanac star data and reverses a sextant sight', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  await page.getByTestId('sight-body-select').selectOption('star');
  await page.getByTestId('sight-star-sha').fill('100');
  await page.getByTestId('sight-star-dec').fill('20');
  page.on('dialog', async dialog => {
    expect(dialog.message()).toContain('Sun is above the horizon');
    await dialog.accept();
  });
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await expect(page.getByText('User-supplied Nautical Almanac SHA and declination')).toBeVisible();
  await expect(page.getByText(/rounded static star catalogue/)).toHaveCount(0);

  await page.getByTestId('sight-mode-reverse').click();
  await page.getByTestId('sight-reverse-method').selectOption('sextant');
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await expect(page.getByText('Calculated sextant altitude (Hs)')).toBeVisible();

  await page.getByTestId('sight-reverse-method').selectOption('time');
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByText(/Time solution/).first()).toBeVisible();

  await page.getByTestId('sight-reverse-method').selectOption('meridian');
  await page.getByTestId('sight-calculate').click();
  await expect(page.getByText('Meridian passage UTC')).toBeVisible();
  await expect(page.getByText('Precision')).toBeVisible();
});

test('first visit renders the Almanac under a reproducible 2G-like network profile', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 800,
    downloadThroughput: (256 * 1024) / 8,
    uploadThroughput: (64 * 1024) / 8,
    connectionType: 'cellular2g',
  });

  const startedAt = Date.now();
  await openFreshApp(page);
  const elapsedMs = Date.now() - startedAt;
  const metrics = await page.evaluate(() => {
    const paints = performance.getEntriesByType('paint');
    const fcp = paints.find((entry) => entry.name === 'first-contentful-paint')?.startTime ?? null;
    const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
    return {
      firstContentfulPaintMs: fcp,
      transferredBytes: resources.reduce((sum, entry) => sum + entry.transferSize, 0),
      resourceCount: resources.length,
    };
  });

  const metricsReport = {
    profile: { latencyMs: 800, downloadKbps: 256, uploadKbps: 64 },
    timeToAlmanacMs: elapsedMs,
    ...metrics,
  };
  await writeFile(
    test.info().outputPath('2g-first-visit-metrics.json'),
    JSON.stringify(metricsReport, null, 2),
    'utf8',
  );
  await test.info().attach('2g-first-visit-metrics.json', {
    body: JSON.stringify(metricsReport, null, 2),
    contentType: 'application/json',
  });

  expect(metrics.firstContentfulPaintMs).not.toBeNull();
  expect(elapsedMs).toBeLessThan(120_000);
  await session.detach();
});


test('Sight Calculation defaults to the existing US correction convention', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  await expect(page.getByTestId('sight-convention-us')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('sight-convention-uk')).toHaveAttribute('aria-pressed', 'false');

  await expect(page.getByTestId('sight-overrides-toggle')).toBeVisible();
  await expect(page.getByPlaceholder('Automatic value used; enter override')).toHaveCount(0);
  await page.getByTestId('sight-overrides-toggle').click();
  await expect(page.getByPlaceholder('Automatic value used; enter override')).toHaveCount(2);
  await page.getByTestId('sight-overrides-toggle').click();
  await expect(page.getByPlaceholder('Automatic value used; enter override')).toHaveCount(0);

  await expect(page.getByText('Pressure (hPa)')).toHaveCount(0);
  await page.getByTestId('sight-advanced-toggle').click();
  await expect(page.getByText('Pressure (hPa)')).toBeVisible();

  await page.getByTestId('sight-calculate').click();
  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await expect(page.getByText('Observed altitude (Ho)')).toBeVisible();
  await expect(page.getByText('UK Total Correction (Ha → Ho)')).toHaveCount(0);
});


test('UK lunar SD summary follows a manually overridden HP', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await expect(page.getByTestId('sight-calculation-heading')).toBeVisible();

  await page.getByTestId('sight-body-select').selectOption('moon');
  await page.getByTestId('sight-convention-uk').click();
  await page.getByTestId('sight-overrides-toggle').click();
  const overrides = page.getByPlaceholder('Automatic value used; enter override');
  await expect(overrides).toHaveCount(2);
  await overrides.nth(1).fill('58');

  await expect(page.getByText('HP override', { exact: true })).toBeVisible();
  await expect(page.getByText('15.80′')).toBeVisible();

  await overrides.nth(0).fill('16.2');
  await expect(page.getByText('SD override', { exact: true })).toBeVisible();
  await overrides.nth(1).fill('59');
  await expect(overrides.nth(0)).toHaveValue('');
  await expect(page.getByText('SD override', { exact: true })).toHaveCount(0);
  await expect(page.getByText('16.07′')).toBeVisible();
});


test('changing correction convention clears SD override but retains date-specific HP override', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await page.getByTestId('sight-body-select').selectOption('moon');
  await page.getByTestId('sight-overrides-toggle').click();

  const overrides = page.getByPlaceholder('Automatic value used; enter override');
  await expect(overrides).toHaveCount(2);
  await overrides.nth(0).fill('16');
  await overrides.nth(1).fill('58');

  await page.getByTestId('sight-convention-uk').click();
  await expect(overrides.nth(0)).toHaveValue('');
  await expect(overrides.nth(1)).toHaveValue('58');
});


test('clears tabular refraction override when the sight inputs or convention change', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await page.getByTestId('sight-advanced-toggle').click();
  const refraction = page.getByPlaceholder('Optional negative value');
  await refraction.fill('-1.2');
  await page.getByTestId('sight-body-select').selectOption('moon');
  await expect(refraction).toHaveValue('');

  await refraction.fill('-1.1');
  await page.getByLabel('Sextant altitude (Hs)').fill('31.5');
  await expect(refraction).toHaveValue('');

  await refraction.fill('-1.0');
  await page.getByTestId('sight-convention-uk').click();
  await expect(refraction).toHaveValue('');
});


test('shows correction convention only for calculations that apply sight corrections', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await page.getByTestId('sight-mode-reverse').click();

  const usConvention = page.getByTestId('sight-convention-us');
  await page.getByTestId('sight-reverse-method').selectOption('intercept');
  await expect(usConvention).toHaveCount(0);

  await page.getByTestId('sight-reverse-method').selectOption('sextant');
  await expect(usConvention).toBeVisible();
});

test('clears date-specific manual SD and HP overrides when body or UTC date changes', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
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
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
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


test('Meridian Passage reverse check calculates Hs from a known observed latitude', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Sight Reduction');
  await page.getByTestId('sight-mode-reverse').click();
  await page.getByTestId('sight-reverse-method').selectOption('meridian-hs');
  await page.getByTestId('sight-meridian-latitude-source').selectOption('observed');
  await page.getByTestId('sight-meridian-observed-latitude').fill('10.07');
  await page.getByTestId('sight-calculate').click();

  await expect(page.getByTestId('sight-calculation-result')).toBeVisible();
  await expect(page.getByText('Expected sextant altitude (Hs)', { exact: true })).toBeVisible();
});


test.describe('timezone mismatch dialog accessibility', () => {
  test.use({ timezoneId: 'UTC' });

  test('traps keyboard focus, closes with Escape and restores the invoking control', async ({ page, context }) => {
    await openFreshApp(page);
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 14.5995, longitude: 120.9842 });

    const gpsButton = page.getByRole('button', { name: 'Get GPS' });
    await gpsButton.focus();
    await gpsButton.click();

    const dialog = page.getByRole('dialog', { name: 'Timezone Mismatch Detected' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');

    const closeButton = dialog.getByRole('button', { name: 'Close timezone mismatch warning' });
    const keepDeviceTimeButton = dialog.getByRole('button', { name: /Keep Device Time/ });

    await expect(closeButton).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(keepDeviceTimeButton).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closeButton).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(gpsButton).toBeFocused();
  });
});


test('responsive app shell fits target viewports and preserves touch and motion preferences', async ({ page }, testInfo) => {
  await openFreshApp(page);
  await expect(page.getByText('Sunrise, Sunset & Twilight')).toBeVisible();

  const widths = [1440, 1024, 768, 390, 320];
  const workspaceLabels = ['Almanac', 'Navigation', 'My Helm', 'Help'];

  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    const navigation = page.getByRole('navigation', { name: 'Main workspaces' });
    const mobileNavigation = page.getByRole('navigation', { name: 'Mobile workspaces' });
    if (width < 640) {
      await expect(navigation).toBeHidden();
      await expect(mobileNavigation).toBeVisible();
    } else {
      await expect(navigation).toBeVisible();
      await expect(mobileNavigation).toBeHidden();
    }

    const metrics = await page.evaluate(() => {
      const nav = document.querySelector('nav[aria-label="Main workspaces"]');
      const tabLabels = Array.from(nav?.querySelectorAll('button') ?? [])
        .map((button) => button.innerText.trim());
      const formControls = Array.from(document.querySelectorAll(
        'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="hidden"]), select, textarea',
      )).filter((element) => element.getClientRects().length > 0);
      const touchTargets = Array.from(document.querySelectorAll(
        '.tab-strip > button, .mobile-bottom-nav__item, button.min-h-11',
      )).filter((element) => element.getClientRects().length > 0);
      const almanacTable = document.querySelector('section[aria-labelledby="almanac-data-heading"] table');
      const tableViewport = almanacTable?.parentElement;
      const firstNauticalValue = almanacTable?.querySelector('tbody td:nth-child(2)');

      return {
        viewportWidth: window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        tabLabels,
        formControlHeights: formControls.map((element) => element.getBoundingClientRect().height),
        formControlDetails: formControls.map((element) => ({
          tag: element.tagName.toLowerCase(),
          type: (element as HTMLInputElement).type || '',
          label: element.getAttribute('aria-label') || element.closest('label')?.textContent?.trim() || '',
          height: element.getBoundingClientRect().height,
          minHeight: getComputedStyle(element).minHeight,
          className: element.className,
        })),
        touchTargetHeights: touchTargets.map((element) => element.getBoundingClientRect().height),
        almanacTableScrolls: Boolean(almanacTable && tableViewport && almanacTable.scrollWidth > tableViewport.clientWidth),
        almanacValueWhiteSpace: firstNauticalValue ? getComputedStyle(firstNauticalValue).whiteSpace : '',
      };
    });

    expect(metrics.documentWidth).toBeLessThanOrEqual(metrics.viewportWidth);
    expect(metrics.formControlHeights.every((height) => height >= 43.9), JSON.stringify(metrics.formControlDetails.filter((control) => control.height < 43.9))).toBe(true);
    // Allow sub-pixel layout rounding (for example, 43.99997px for a 44px minimum).
    expect(metrics.touchTargetHeights.every((height) => height >= 43.9)).toBe(true);
    if (width >= 640) expect(metrics.tabLabels).toEqual(workspaceLabels);
    if (width < 640) {
      expect(metrics.almanacTableScrolls).toBe(true);
      expect(metrics.almanacValueWhiteSpace).toBe('nowrap');
      await expect(page.getByText('Swipe horizontally to view all values')).toBeVisible();
    }

    await page.screenshot({
      path: testInfo.outputPath(`viewport-${width}.png`),
      fullPage: true,
    });
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    document.documentElement.dataset.theme = 'dark';
  });
  await page.screenshot({
    path: testInfo.outputPath('viewport-390-dark.png'),
    fullPage: true,
  });

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const motion = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.className = 'animate-pulse transition-all';
    document.body.appendChild(probe);

    const toMilliseconds = (value: string) => Math.max(...value.split(',').map((part) => {
      const token = part.trim();
      const duration = Number.parseFloat(token);
      return token.endsWith('ms') ? duration : duration * 1000;
    }));

    const result = {
      scrollBehavior: getComputedStyle(document.documentElement).scrollBehavior,
      animationDuration: toMilliseconds(getComputedStyle(probe).animationDuration),
      transitionDuration: toMilliseconds(getComputedStyle(probe).transitionDuration),
    };
    probe.remove();
    return result;
  });

  expect(motion.scrollBehavior).toBe('auto');
  expect(motion.animationDuration).toBeLessThanOrEqual(0.02);
  expect(motion.transitionDuration).toBeLessThanOrEqual(0.02);
});


test('magnetic variation helper fields stack on mobile and retain columns on wider screens', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);
  await openNavigationTool(page, 'Compass Error');
  await page.getByRole('button', { name: 'Calculate from chart' }).click();

  const panel = page.locator('#magnetic-variation-helper-panel');
  const mobileColumns = await panel.locator(':scope > div.grid').evaluateAll((grids) =>
    grids.map((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length),
  );
  expect(mobileColumns).toEqual([1, 1, 1]);

  const calculateButton = panel.getByRole('button', { name: 'Calculate variation' });
  const mobileButtonWidth = await calculateButton.evaluate((button) => button.getBoundingClientRect().width);
  const panelContentWidth = await panel.evaluate((element) => element.clientWidth - 24);
  expect(Math.abs(mobileButtonWidth - panelContentWidth)).toBeLessThanOrEqual(1);
  await expect(calculateButton).toHaveCSS('min-height', '44px');

  await page.setViewportSize({ width: 768, height: 900 });
  const widerColumns = await panel.locator(':scope > div.grid').evaluateAll((grids) =>
    grids.map((grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length),
  );
  expect(widerColumns).toEqual([2, 3, 3]);
});

test('magnetic variation helper stays optional and applies the calculated value in all compass methods', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Compass Error');

  const calculateFromChart = page.getByRole('button', { name: 'Calculate from chart' });
  await expect(calculateFromChart).toBeVisible();
  await calculateFromChart.click();

  const variationInput = page.getByLabel('Magnetic variation (°)');
  await expect(variationInput).toHaveValue('');
  await page.getByLabel('Reference year').fill('2025');
  await page.getByLabel('Target year').fill('2026');
  await page.getByLabel('Chart variation (°)').fill('2');
  await page.getByLabel('Minutes (′)').fill('30');
  await page.locator('#magnetic-variation-helper-panel select').nth(0).selectOption('E');
  await page.getByLabel('Annual change (′/year)').fill('5');
  await page.getByLabel('Target month').selectOption('7');
  await page.getByRole('button', { name: 'Calculate variation' }).click();

  await expect(page.getByText('2° 37.5′ E')).toBeVisible();
  await page.getByLabel('Annual change (′/year)').fill('6');
  await expect(page.getByText('2° 37.5′ E')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Use value' })).toHaveCount(0);
  await page.getByLabel('Annual change (′/year)').fill('5');
  await page.getByRole('button', { name: 'Calculate variation' }).click();
  await expect(page.getByText('2° 37.5′ E')).toBeVisible();

  await expect(variationInput).toHaveValue('');
  await page.getByRole('button', { name: 'Use value' }).click();
  await expect(variationInput).toHaveValue('2.625');
  await expect(page.getByLabel('Variation direction')).toHaveValue('E');

  await variationInput.fill('2.999999');
  await calculateFromChart.click();
  await expect(page.getByLabel('Chart variation (°)')).toHaveValue('3');
  await expect(page.getByLabel('Minutes (′)')).toHaveValue('0');
  await calculateFromChart.click();

  await page.getByRole('button', { name: 'Amplitude' }).click();
  await expect(page.getByRole('button', { name: 'Calculate from chart' })).toBeVisible();

  await page.getByRole('button', { name: 'Azimuth' }).click();
  await expect(page.getByRole('button', { name: 'Calculate from chart' })).toBeVisible();
});


test('angular display preference updates the shared observer header immediately', async ({ page }) => {
  await openFreshApp(page);

  await openMyHelm(page);
  await page.getByRole('button', { name: 'Preferences' }).click();

  const formatSelect = page.getByLabel('Angular display format');
  const observerHeader = page.locator('header');
  await expect(formatSelect).toHaveValue('ddm');

  await formatSelect.selectOption('dms');
  await expect(observerHeader.getByText(/10° 04′ 12″ N/).last()).toBeVisible();

  await formatSelect.selectOption('decimal');
  await expect(observerHeader.getByText(/10\.0700° N/).last()).toBeVisible();

  await formatSelect.selectOption('ddm');
  await expect(observerHeader.getByText(/10° 4\.2′ N/).last()).toBeVisible();
});


test('restores the same saved Quick Compass observation repeatedly without changing its stored record', async ({ page }) => {
  await openFreshApp(page);
  await openNavigationTool(page, 'Compass Error');

  const quickInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await quickInputs.nth(0).fill('247.2');
  await quickInputs.nth(1).fill('247');
  await quickInputs.nth(2).fill('218');
  await quickInputs.nth(3).fill('225');
  await page.locator('#quick-magnetic-variation').fill('2.6');
  await page.locator('#quick-magnetic-variation-direction').selectOption('W');
  await page.getByRole('button', { name: 'Save observation' }).click();

  const savedRecordBeforeRestore = await page.evaluate(() => {
    const calculations = JSON.parse(localStorage.getItem('helm_calculations_cache') || '[]');
    const calculation = calculations.find((item: { title?: string }) => item.title === 'Quick Compass Error');
    return calculation ? JSON.stringify(calculation) : null;
  });
  expect(savedRecordBeforeRestore).not.toBeNull();

  const restoreSavedCalculation = async () => {
    await openMyHelm(page);
    await page.getByRole('button', { name: /Calculations/ }).click();
    await page.getByRole('button', { name: 'Restore Inputs' }).click();
  };

  const expectOriginalInputs = async () => {
    const restoredInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
    await expect(restoredInputs.nth(0)).toHaveValue('247.2');
    await expect(restoredInputs.nth(1)).toHaveValue('247');
    await expect(restoredInputs.nth(2)).toHaveValue('218');
    await expect(restoredInputs.nth(3)).toHaveValue('225');
    await expect(page.locator('#quick-magnetic-variation')).toHaveValue('2.6');
    await expect(page.locator('#quick-magnetic-variation-direction')).toHaveValue('W');
  };

  await restoreSavedCalculation();
  await expectOriginalInputs();

  // Change the live form, then restore the exact same saved record again.
  const liveInputs = page.locator('section[aria-labelledby="quick-compass-heading"] input[type="number"]');
  await liveInputs.nth(0).fill('111.1');
  await liveInputs.nth(1).fill('110');
  await liveInputs.nth(2).fill('100');
  await liveInputs.nth(3).fill('99');
  await page.locator('#quick-magnetic-variation').fill('1.5');

  await restoreSavedCalculation();
  await expectOriginalInputs();

  const savedRecordAfterRestore = await page.evaluate(() => {
    const calculations = JSON.parse(localStorage.getItem('helm_calculations_cache') || '[]');
    const calculation = calculations.find((item: { title?: string }) => item.title === 'Quick Compass Error');
    return calculation ? JSON.stringify(calculation) : null;
  });
  expect(savedRecordAfterRestore).toBe(savedRecordBeforeRestore);
});


test('restores saved Compass amplitude and azimuth calculations with their own inputs', async ({ page }) => {
  const savedAt = '2026-12-14T12:00:00.000Z';
  const observerPosition = { lat: 10.07, lon: 76.36, timezone: 5.5 };
  const savedCalculations = [
    {
      id: 'saved-azimuth-1',
      title: 'Azimuth Sight (MOON)',
      type: 'compass',
      dateTime: '2026-12-14 12:00:00',
      observerPosition,
      inputParameters: {
        method: 'azimuth', date: '2026-12-14', time: '12:00:00',
        azBody: 'moon', azDecDeg: '23', azDecMin: '45.6', azDecDir: 'N',
        azGHA: '123.4', azObsBearing: '089', azVariation: '1.2', azVarDir: 'E',
      },
      resultSummary: { TrueZn: '123.4°' },
      createdAt: savedAt,
      updatedAt: savedAt,
    },
    {
      id: 'saved-amplitude-1',
      title: 'Amplitude Sight (SUN)',
      type: 'compass',
      dateTime: '2026-12-14 12:00:00',
      observerPosition,
      inputParameters: {
        method: 'amplitude', date: '2026-12-14', time: '12:00:00',
        ampBody: 'sun', ampDecDeg: '12', ampDecMin: '34.5', ampDecDir: 'S',
        ampObsBearing: '070', ampRiseSet: 'setting', ampVariation: '2.1', ampVarDir: 'E',
      },
      resultSummary: { Amplitude: '070°' },
      createdAt: savedAt,
      updatedAt: savedAt,
    },
  ];

  await page.addInitScript((calculations) => {
    localStorage.setItem('helm_calculations_cache', JSON.stringify(calculations));
  }, savedCalculations);
  await openFreshApp(page);

  const storedSnapshot = await page.evaluate(() => localStorage.getItem('helm_calculations_cache'));
  const openSavedCalculations = async () => {
    await openMyHelm(page);
    await page.getByRole('button', { name: /Calculations/ }).click();
  };

  await openSavedCalculations();
  await page.getByRole('button', { name: 'Restore Inputs' }).nth(0).click();

  await expect(page.getByRole('button', { name: 'Azimuth', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const azimuthDeclination = page.getByText('Dec Direction', { exact: true }).locator('..');
  await expect(azimuthDeclination.locator('input').nth(0)).toHaveValue('23');
  await expect(azimuthDeclination.locator('input').nth(1)).toHaveValue('45.6');
  await expect(azimuthDeclination.locator('select')).toHaveValue('N');
  await expect(page.getByText('GHA of Body', { exact: true }).locator('..').locator('input')).toHaveValue('123.4');

  await openSavedCalculations();
  await page.getByRole('button', { name: 'Restore Inputs' }).nth(1).click();

  await expect(page.getByRole('button', { name: 'Amplitude', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const amplitudeDeclination = page.getByText('Declination (Dec)', { exact: true }).locator('..');
  await expect(amplitudeDeclination.locator('input').nth(0)).toHaveValue('12');
  await expect(amplitudeDeclination.locator('input').nth(1)).toHaveValue('34.5');
  await expect(amplitudeDeclination.locator('select')).toHaveValue('S');
  await expect(page.getByText('Obs Bearing (°C)', { exact: true }).locator('..').locator('input')).toHaveValue('070');

  const storedSnapshotAfterRestore = await page.evaluate(() => localStorage.getItem('helm_calculations_cache'));
  expect(storedSnapshotAfterRestore).toBe(storedSnapshot);
});


test('mobile shell keeps My Helm in the header and exposes three bottom workspaces', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFreshApp(page);

  const bottomNavigation = page.getByRole('navigation', { name: 'Mobile workspaces' });
  await expect(bottomNavigation).toBeVisible();
  await expect(bottomNavigation.getByRole('button')).toHaveCount(3);
  await expect(bottomNavigation.getByRole('button', { name: 'Almanac' })).toBeVisible();
  await expect(bottomNavigation.getByRole('button', { name: 'Navigation' })).toBeVisible();
  await expect(bottomNavigation.getByRole('button', { name: 'Help' })).toBeVisible();
  await expect(bottomNavigation.getByRole('button', { name: 'My Helm' })).toHaveCount(0);

  const myHelmButton = page.getByRole('button', { name: 'Open My Helm' });
  await expect(myHelmButton).toBeVisible();

  const observerSummary = page.locator('.mobile-observer-summary');
  const observerEditor = page.locator('#mobile-observer-editor');
  await expect(observerEditor).toBeHidden();
  await observerSummary.click();
  await expect(observerEditor).toBeVisible();
  await observerSummary.click();
  await expect(observerEditor).toBeHidden();

  await myHelmButton.click();
  await expect(page.getByRole('heading', { name: 'My Helm', exact: true })).toBeVisible();
  await bottomNavigation.getByRole('button', { name: 'Navigation' }).click();
  await expect(bottomNavigation.getByRole('button', { name: 'Navigation' })).toHaveAttribute('aria-current', 'page');
  await bottomNavigation.getByRole('button', { name: 'Help' }).click();
  await expect(bottomNavigation.getByRole('button', { name: 'Help' })).toHaveAttribute('aria-current', 'page');

  await page.setViewportSize({ width: 768, height: 900 });
  await expect(page.getByRole('navigation', { name: 'Main workspaces' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Main workspaces' }).getByRole('button')).toHaveCount(4);
  await expect(bottomNavigation).toBeHidden();
  await expect(myHelmButton).toBeHidden();
});