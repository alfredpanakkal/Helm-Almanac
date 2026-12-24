import { expect, test } from '@playwright/test';

test('mobile observer summary opens the existing position and time editor', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const summary = page.locator('.mobile-observer-summary');
  const editor = page.locator('#mobile-observer-editor');
  await expect(summary).toBeVisible();
  await expect(editor).toBeHidden();

  await summary.click();
  await expect(editor).toBeVisible();
  await expect(page.getByLabel('Latitude degrees')).toBeVisible();

  await summary.click();
  await expect(editor).toBeHidden();
});

test('mobile navigation tool selectors meet the 44px touch target', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await page.getByRole('button', { name: 'Navigation', exact: true }).click();

  const navigationTools = page.getByRole('navigation', { name: 'Navigation tools' });
  const selectors = [
    navigationTools.getByRole('button', { name: 'Compass Error' }),
    navigationTools.getByRole('button', { name: 'Sight Reduction' }),
  ];

  for (const selector of selectors) {
    await expect(selector).toBeVisible();
    await expect(selector).toHaveCSS('min-height', '44px');
  }
});

test('star catalogue uses page scrolling on mobile and contained scrolling on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const catalogue = page.getByRole('heading', { name: 'Stars Catalogue' }).locator('..');
  const starList = catalogue.locator('div.divide-y');
  const countLabel = catalogue.getByText(/\d+ Navigational Stars/);
  const displayedCount = Number((await countLabel.textContent())?.match(/\d+/)?.[0]);
  expect(displayedCount).toBeGreaterThan(0);
  await expect(starList.getByRole('button')).toHaveCount(displayedCount);
  await expect(starList).toHaveCSS('overflow-y', 'visible');

  const lastStar = starList.getByRole('button').last();
  await lastStar.scrollIntoViewIfNeeded();
  await expect(lastStar).toBeInViewport();

  await page.setViewportSize({ width: 1024, height: 900 });
  await expect(starList).toHaveCSS('overflow-y', 'auto');
});

test('My Helm backup and section controls meet 44px mobile touch targets', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'Open My Helm' }).click();

  const exportBackup = page.getByRole('button', { name: 'Export backup' });
  const importBackup = page.locator('label').filter({ hasText: 'Import backup' });
  await expect(exportBackup).toHaveCSS('min-height', '44px');
  await expect(importBackup).toHaveCSS('min-height', '44px');

  const sections = page.getByRole('navigation', { name: 'My Helm sections' }).getByRole('button');
  await expect(sections).toHaveCount(6);
  for (const section of await sections.all()) {
    await expect(section).toHaveCSS('min-height', '44px');
  }

  await expect(page.getByRole('button', { name: 'Save Current Position' })).toHaveCSS('min-height', '44px');
});

test('selected star filters maintain accessible contrast in light and dark themes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const setTheme = async (theme: 'light' | 'dark') => {
    await page.getByRole('button', { name: 'Open My Helm' }).click();
    await page.getByRole('button', { name: 'Preferences', exact: true }).click();
    await page.getByLabel('Appearance theme').selectOption(theme);
    await page.getByRole('button', { name: 'Almanac', exact: true }).click();
  };

  const contrastRatio = (filter: ReturnType<typeof page.getByRole>) => filter.evaluate(element => {
    const channel = (value: number) => {
      const normalized = value / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (color: string) => {
      const values = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];
      return 0.2126 * channel(values[0]) + 0.7152 * channel(values[1]) + 0.0722 * channel(values[2]);
    };
    const style = getComputedStyle(element);
    const foreground = luminance(style.color);
    const background = luminance(style.backgroundColor);
    return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05);
  });

  await setTheme('light');
  let filter = page.getByRole('button', { name: 'Above Horizon Only' });
  if (await filter.getAttribute('aria-pressed') !== 'true') await filter.click();
  expect(await contrastRatio(filter)).toBeGreaterThanOrEqual(4.5);

  await setTheme('dark');
  filter = page.getByRole('button', { name: 'Above Horizon Only' });
  if (await filter.getAttribute('aria-pressed') !== 'true') await filter.click();
  expect(await contrastRatio(filter)).toBeGreaterThanOrEqual(4.5);
});

test('mobile observer summary accessible name includes its visible date and position', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const summary = page.locator('.mobile-observer-summary');
  await expect(summary).toHaveAccessibleName(/\d{4}-\d{2}-\d{2}/);
  await expect(summary).toHaveAttribute('title', 'Edit observation date, time and position');
});

test('initial Almanac hydration keeps the application footer layout stable', async ({ page }) => {
  await page.addInitScript(() => {
    const shifts: number[] = [];
    (window as Window & { __layoutShifts: number[] }).__layoutShifts = shifts;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { hadRecentInput?: boolean; value?: number }>) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') shifts.push(entry.value);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();
  await page.waitForTimeout(500);

  const cumulativeLayoutShift = await page.evaluate(() =>
    (window as Window & { __layoutShifts: number[] }).__layoutShifts.reduce((total, value) => total + value, 0)
  );
  expect(cumulativeLayoutShift).toBeLessThan(0.1);
});

test('waypoint selection and deletion are separate keyboard-accessible actions', async ({ page }) => {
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

  const deleteWaypoint = page.getByRole('button', { name: 'Remove waypoint Test Cape Horn from cache' });
  await expect(deleteWaypoint).toHaveCSS('min-width', '44px');
  await deleteWaypoint.focus();
  await page.keyboard.press('Enter');
  await expect(useWaypoint).toHaveCount(0);
});

test('star chart keyboard selection works and enlarged pointer targets avoid overlap', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();
  // The star chart is now integrated into the Almanac view; no separate tab is expected.
  await expect(page.getByText('Sky View (Stereographic Polar Projection)')).toBeVisible();

  const polaris = page.locator('g[aria-label="Select Polaris"]');
  await expect(polaris).toBeVisible();
  await polaris.focus();
  await page.keyboard.press('Enter');
  await expect(polaris).toHaveAttribute('aria-pressed', 'true');

  const targetMetrics = await page.locator('g.chart-point > circle[fill="transparent"]').evaluateAll((circles) =>
    circles.map((circle) => {
      const radius = Number(circle.getAttribute('r'));
      const group = circle.parentElement;
      const x = Number(circle.getAttribute('cx'));
      const y = Number(circle.getAttribute('cy'));
      const nearest = Array.from(group?.parentElement?.querySelectorAll('g.chart-point > circle[fill="transparent"]') ?? [])
        .filter((other) => other !== circle)
        .reduce((distance, other) => Math.min(distance, Math.hypot(
          x - Number(other.getAttribute('cx')),
          y - Number(other.getAttribute('cy')),
        )), Number.POSITIVE_INFINITY);
      return { radius, nearest };
    }),
  );
  expect(targetMetrics.length).toBeGreaterThan(0);
  expect(targetMetrics.every(({ radius, nearest }) => radius > 0 && (nearest === Number.POSITIVE_INFINITY || radius * 2 <= nearest))).toBe(true);
});

test('observer header labels local time and explicit UTC offset', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#tab-almanac')).toBeVisible();
  await expect(page.locator('header')).toContainText(/LT \(UTC[+-]\d{2}:\d{2}\)/);
  await expect(page.locator('header')).not.toContainText('(LMT)');
});

test('mobile observer summary displays the configured UTC offset', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const summary = page.locator('.mobile-observer-summary');
  await expect(summary).toHaveAccessibleName(/\d{4}-\d{2}-\d{2}.*UTC[+-]\d{2}:\d{2}.*[NS].*[EW]/);
  await expect(summary).toContainText('UTC+05:30');
  await summary.click();
  await page.locator('#observer-timezone').selectOption('-4');
  await expect(summary).toContainText('UTC-04:00');
});

test('About follows the approved reading order and remains usable at every target width', async ({ page }) => {
  const widths = [1440, 1024, 768, 390, 320];
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Mobile workspaces' }).getByRole('button', { name: 'Help', exact: true }).click();

  const about = page.locator('[data-about-root]');
  await expect(about).toBeVisible();
  await expect(about).toHaveCSS('opacity', '1');

  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await expect(about.locator('h2[id], h3[id]')).toHaveText([
      'About Helm Almanac',
      'Getting started',
      'Use at sea',
      'Offline use and saved data',
      'Accuracy & verification',
      'Maritime reading library',
      'Feedback',
      'Credits and licence',
    ]);
    await expect(about.getByRole('heading', { name: 'Use at sea' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    if (width === 390 || width === 1440) {
      await page.screenshot({ path: 'test-results/about-after-' + width + '.png', fullPage: true });
    }
  }

  const disclosure = about.getByRole('button', { name: 'Open comparison tools' });
  await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
  const disclosureBox = await disclosure.boundingBox();
  expect(disclosureBox?.height ?? 0).toBeGreaterThanOrEqual(44);

  await disclosure.focus();
  await page.keyboard.press('Enter');
  const closeDisclosure = about.getByRole('button', { name: 'Close comparison tools' });
  await expect(closeDisclosure).toHaveAttribute('aria-expanded', 'true');
  await expect(about.locator('#accuracy-verification-content')).toBeVisible();
  await expect(closeDisclosure).toBeFocused();

  const focusOutline = await closeDisclosure.evaluate(element => getComputedStyle(element).outlineStyle);
  expect(focusOutline).not.toBe('none');

  await page.keyboard.press('Space');
  await expect(about.getByRole('button', { name: 'Open comparison tools' })).toHaveAttribute('aria-expanded', 'false');
  await expect(about.locator('#accuracy-verification-content')).toBeHidden();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  const chevronTransitionProperty = await about.getByRole('button', { name: 'Open comparison tools' }).locator('svg').evaluate(element => getComputedStyle(element).transitionProperty);
  expect(chevronTransitionProperty).toBe('none');

  const setTheme = async (theme: 'light' | 'dark') => {
    await page.getByRole('button', { name: 'Open My Helm' }).click();
    await page.getByRole('button', { name: 'Preferences', exact: true }).click();
    await page.getByLabel('Appearance theme').selectOption(theme);
    await page.getByRole('navigation', { name: 'Mobile workspaces' }).getByRole('button', { name: 'Help', exact: true }).click();
  };

  const AxeBuilder = (await import('@axe-core/playwright')).default;
  const axeTags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];
  for (const theme of ['light', 'dark'] as const) {
    await setTheme(theme);
    await expect(about).toHaveCSS('opacity', '1');
    const toggle = about.getByRole('button', { name: 'Open comparison tools' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    const expanded = about.getByRole('button', { name: 'Close comparison tools' });
    await expect(expanded).toHaveAttribute('aria-expanded', 'true');
    await expect(about.locator('#accuracy-verification-content')).toBeVisible();
    await expect(about.locator('#accuracy-benchmark-tab')).toHaveCSS('opacity', '1');
    expect(await expanded.evaluate(element => element.matches(':focus-visible'))).toBe(true);
    await expect(about.locator('#evaluation-table-wrapper')).toHaveAttribute('tabindex', '0');
    await expect(about.getByRole('region', { name: 'Accuracy comparison table' })).toBeVisible();

    const expandedAboutAccessibility = await new AxeBuilder({ page })
      .include('#accuracy-verification-content')
      .withTags(axeTags)
      .analyze();
    expect(expandedAboutAccessibility.violations, 'Expanded About accessibility violations in ' + theme + ' theme').toEqual([]);

    const accuracyAccessibility = await new AxeBuilder({ page })
      .include('#accuracy-benchmark-tab')
      .withTags(axeTags)
      .analyze();
    expect(accuracyAccessibility.violations, 'Accuracy component accessibility violations in ' + theme + ' theme').toEqual([]);

    await page.keyboard.press('Space');
    await expect(about.getByRole('button', { name: 'Open comparison tools' })).toHaveAttribute('aria-expanded', 'false');
    const collapsedAboutAccessibility = await new AxeBuilder({ page })
      .include('[data-about-root]')
      .withTags(axeTags)
      .analyze();
    expect(collapsedAboutAccessibility.violations, 'Collapsed About accessibility violations in ' + theme + ' theme').toEqual([]);
  }
});

test('Accuracy comparison text meets WCAG AA contrast in light and dark themes', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const mobileWorkspaces = page.getByRole('navigation', { name: 'Mobile workspaces' });
  await mobileWorkspaces.getByRole('button', { name: 'Help', exact: true }).click();

  const about = page.locator('[data-about-root]');
  const setTheme = async (theme: 'light' | 'dark') => {
    await page.getByRole('button', { name: 'Open My Helm' }).click();
    await page.getByRole('button', { name: 'Preferences', exact: true }).click();
    await page.getByLabel('Appearance theme').selectOption(theme);
    await mobileWorkspaces.getByRole('button', { name: 'Help', exact: true }).click();
  };

  for (const theme of ['light', 'dark'] as const) {
    await setTheme(theme);
    await expect(about).toHaveCSS('opacity', '1');
    await about.getByRole('button', { name: 'Open comparison tools' }).click();
    const accuracy = about.locator('#accuracy-benchmark-tab');
    await expect(accuracy).toBeVisible();
    await expect(accuracy).toHaveCSS('opacity', '1');

    const measureContrast = async () => accuracy.evaluate(root => {
      const parseColor = (value: string) => {
        const values = value.match(/[\d.]+/g)?.map(Number) ?? [];
        return { r: values[0] ?? 0, g: values[1] ?? 0, b: values[2] ?? 0, a: values[3] ?? 1 };
      };
      const backgroundFor = (element: HTMLElement) => {
        let current: HTMLElement | null = element;
        while (current) {
          const background = parseColor(getComputedStyle(current).backgroundColor);
          if (background.a > 0.99) return background;
          current = current.parentElement;
        }
        return parseColor(getComputedStyle(document.body).backgroundColor);
      };
      const linear = (value: number) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (color: { r: number; g: number; b: number }) =>
        0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
      const candidates = Array.from(root.querySelectorAll<HTMLElement>('*')).filter(element => {
        const hasDirectText = Array.from(element.childNodes).some(
          node => node.nodeType === Node.TEXT_NODE && Boolean(node.textContent?.trim()),
        );
        const style = getComputedStyle(element);
        return hasDirectText && style.display !== 'none' && style.visibility !== 'hidden';
      });

      return candidates.map(element => {
        const style = getComputedStyle(element);
        const foreground = parseColor(style.color);
        const background = backgroundFor(element);
        let opacity = 1;
        let current: HTMLElement | null = element;
        while (current) {
          opacity *= Number.parseFloat(getComputedStyle(current).opacity);
          current = current.parentElement;
        }
        const alpha = foreground.a * opacity;
        const visibleForeground = {
          r: foreground.r * alpha + background.r * (1 - alpha),
          g: foreground.g * alpha + background.g * (1 - alpha),
          b: foreground.b * alpha + background.b * (1 - alpha),
        };
        const first = luminance(visibleForeground);
        const second = luminance(background);
        const ratio = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
        const fontSize = Number.parseFloat(style.fontSize);
        const fontWeight = Number.parseFloat(style.fontWeight);
        const threshold = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700) ? 3 : 4.5;
        return {
          text: element.textContent?.trim().slice(0, 80) ?? '',
          foreground: style.color,
          background: (() => {
            const color = backgroundFor(element);
            return `rgb(${Math.round(color.r)}, ${Math.round(color.g)}, ${Math.round(color.b)})`;
          })(),
          ratio: Number(ratio.toFixed(2)),
          threshold,
        };
      });
    });
    const contrastResults = await measureContrast();

    expect(contrastResults.length, 'Expected to inspect visible Accuracy text in ' + theme + ' theme').toBeGreaterThan(0);
    console.info('[accuracy-contrast]', theme, JSON.stringify(contrastResults));
    for (const result of contrastResults) {
      expect(
        result.ratio,
        theme + ': "' + result.text + '" (' + result.foreground + ' on ' + result.background + ')',
      ).toBeGreaterThanOrEqual(result.threshold);
    }

    // Render the dynamic discrepancy state so the semantic error token is measured too.
    await accuracy.locator('#calib-input').fill('180.000');
    await accuracy.locator('#btn-evaluate-custom').click();
    await expect(accuracy.locator('#manual-results-panel')).toContainText('Absolute Delta (Discrepancy):');
    const evaluatedContrastResults = await measureContrast();
    console.info('[accuracy-contrast-evaluated]', theme, JSON.stringify(evaluatedContrastResults));
    for (const result of evaluatedContrastResults) {
      expect(
        result.ratio,
        theme + ' after manual evaluation: "' + result.text + '" (' + result.foreground + ' on ' + result.background + ')',
      ).toBeGreaterThanOrEqual(result.threshold);
    }
    await page.screenshot({ path: 'test-results/about-accuracy-' + theme + '-390.png', fullPage: true });
    await about.getByRole('button', { name: 'Close comparison tools' }).click();
  }
});

test('capture base-branch About baseline screenshots before the change', async ({ browser }) => {
  test.skip(!process.env.ABOUT_BASELINE_URL, 'Base-branch screenshots are captured only for pull requests');
  for (const width of [390, 1440]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
    await page.goto(process.env.ABOUT_BASELINE_URL!, { waitUntil: 'domcontentloaded' });
    const workspace = page.getByRole('navigation', { name: width < 600 ? 'Mobile workspaces' : 'Main workspaces' });
    await workspace.getByRole('button', { name: 'Help', exact: true }).click();
    const heading = page.getByRole('heading', { name: 'About Helm Almanac' });
    await expect(heading).toBeVisible();
    // The base branch predates data-about-root; wait on the shared fade-in
    // wrapper instead of a marker introduced by the change under test.
    const about = page.locator('.animate-fadeIn').filter({ has: heading });
    await expect(about).toHaveCSS('opacity', '1');
    await page.screenshot({ path: 'test-results/about-before-' + width + '.png', fullPage: true });
    await page.close();
  }
});
