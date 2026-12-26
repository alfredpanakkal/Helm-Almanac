import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateIntercept } from '../src/utils/sightCalculations/interceptMethod';

const read = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');
const guide = (slug: string) => read(`public/guides/${slug}/index.html`);
const knowledge = (slug: string) => read(`public/knowledge/${slug}/index.html`);
const decimal = (degrees: number, minutes = 0) => degrees + minutes / 60;
const normalise = (angle: number) => ((angle % 360) + 360) % 360;

describe('editorial article examples', () => {
  it('keeps all guide and knowledge pages on the shared theme-aware shell', () => {
    const pages = [
      'public/guides/index.html',
      ...[
        'gha-sha-declination',
        'latitude-longitude-celestial-navigation',
        'sun-sights',
        'star-sight-planning',
        'sight-reduction-intercept-method',
        'compass-error-calculations',
        'twilight-calculations',
      ].map((slug) => `public/guides/${slug}/index.html`),
      ...[
        'compass-corrections',
        'gha-sha-declination',
        'latitude-longitude',
        'sight-reduction',
        'sun-and-star-sights',
        'twilight-planning',
      ].map((slug) => `public/knowledge/${slug}/index.html`),
    ];

    for (const path of pages) {
      const html = read(path);
      assert.match(html, /\/styles\/editorial\.css/, path);
      assert.match(html, /\/scripts\/editorial-theme\.js/, path);
      assert.match(html, /href="\/">Open calculator/, path);
    }
  });

  it('provides one answer-disclosure exercise on each practical guide', () => {
    const slugs = [
      'gha-sha-declination',
      'latitude-longitude-celestial-navigation',
      'sun-sights',
      'star-sight-planning',
      'sight-reduction-intercept-method',
      'compass-error-calculations',
      'twilight-calculations',
    ];
    for (const slug of slugs) {
      const html = guide(slug);
      assert.match(html, /id="try-it-yourself"/, slug);
      assert.match(html, /<details><summary>Show the worked answer<\/summary>/, slug);
    }
  });

  it('checks the GHA/SHA exercise arithmetic', () => {
    const html = guide('gha-sha-declination');
    assert.match(html, /100° 10\.0′/);
    assert.match(html, /258° 30\.0′/);
    const gha = normalise(decimal(100, 10) + decimal(258, 30));
    const lha = normalise(gha + 5);
    assert.ok(Math.abs(gha - decimal(358, 40)) < 1e-9);
    assert.ok(Math.abs(lha - decimal(3, 40)) < 1e-9);
  });

  it('checks the meridian-altitude latitude example', () => {
    const html = guide('latitude-longitude-celestial-navigation');
    assert.match(html, /40&deg; 00\.0&prime; N/);
    const zenithDistance = 90 - 62;
    assert.equal(zenithDistance + 12, 40);
  });

  it('checks the Sun correction total and observed altitude', () => {
    const html = guide('sun-sights');
    for (const value of ['+2.0&prime;', '&minus;5.3&prime;', '&minus;1.0&prime;', '+0.1&prime;', '+15.8&prime;', '45&deg; 24.2&prime;']) {
      assert.ok(html.includes(value), `Sun-sight example is missing ${value}`);
    }
    const total = 2 - 5.3 - 1 + 0.1 + 15.8;
    assert.ok(Math.abs(total - 11.6) < 1e-9);
    assert.ok(Math.abs((45 + 12.6 / 60) + total / 60 - (45 + 24.2 / 60)) < 1e-9);
  });

  it('checks the star-planning azimuth spread', () => {
    const html = guide('star-sight-planning');
    const azimuths = [40, 160, 280];
    assert.match(html, /well-spread triangle/);
    assert.deepEqual(
      azimuths.map((azimuth, index) => normalise(azimuths[(index + 1) % 3] - azimuth)),
      [120, 120, 120],
    );
  });

  it('recalculates the practical guide sight-reduction example', () => {
    const html = guide('sight-reduction-intercept-method');
    assert.match(html, /Ho = 21&deg; 42\.5&prime;/);
    assert.match(html, /GHA 64&deg; 01\.0&prime;/);
    assert.match(html, /declination 22&deg; 51\.5&prime; N/);
    const result = calculateIntercept({
      observedAltitudeDegrees: decimal(21, 42.5),
      ghaDegrees: decimal(64, 1),
      declinationDegrees: decimal(22, 51.5),
      estimatedLatitudeDegrees: 40,
      estimatedLongitudeDegrees: 16,
    });
    assert.ok(Math.abs(result.computedAltitudeDegrees - decimal(21, 50.6)) < 0.02 / 60);
    assert.ok(Math.abs((result.azimuthDegrees ?? 0) - 282.1) < 0.1);
    assert.ok(Math.abs(result.interceptNm + 8.1) < 0.1);
    assert.equal(result.interceptDirection, 'away');
  });

  it('recalculates the concise knowledge-page sight example', () => {
    const html = knowledge('sight-reduction');
    assert.match(html, /Hc 24&deg;48\.0'/);
    const result = calculateIntercept({
      observedAltitudeDegrees: decimal(24, 30),
      ghaDegrees: 120,
      declinationDegrees: 15,
      estimatedLatitudeDegrees: 40,
      estimatedLongitudeDegrees: -50,
    });
    assert.ok(Math.abs(result.computedAltitudeDegrees - decimal(24, 48)) < 0.05 / 60);
    assert.ok(Math.abs((result.azimuthDegrees ?? 0) - 269.1) < 0.1);
    assert.ok(Math.abs(result.interceptNm + 18) < 0.1);
    assert.equal(result.interceptDirection, 'away');
  });

  it('checks compass-course correction signs', () => {
    const html = guide('compass-error-calculations');
    assert.match(html, /209° C/);
    const magnetic = 210 - 3;
    const compass = magnetic + 2;
    assert.equal(compass, 209);
  });

  it('checks the LMT-to-UTC and morning observation sequence', () => {
    const html = guide('twilight-calculations');
    assert.match(html, /shoot <em>eastern<\/em> stars first/);
    assert.match(html, /00:16 UTC/);
    assert.equal(5 * 60 + 16 - 5 * 60, 16);
  });

  it('keeps the Aldebaran example internally consistent with the 2026 USNO reference', () => {
    const html = knowledge('gha-sha-declination');
    assert.match(html, /Aldebaran SHA 290&deg;38'/);
    assert.match(html, /211&deg;05\.4'/);
    const gha = normalise(decimal(280, 27.4) + decimal(290, 38));
    const lha = normalise(gha - 70);
    assert.ok(Math.abs(gha - decimal(211, 5.4)) < 1e-9);
    assert.ok(Math.abs(lha - decimal(141, 5.4)) < 1e-9);
  });
  it('links each knowledge article to its practical guide exercise', () => {
    const links: Array<[string, string[]]> = [
      ['compass-corrections', ['/guides/compass-error-calculations/#try-it-yourself']],
      ['gha-sha-declination', ['/guides/gha-sha-declination/#try-it-yourself']],
      ['latitude-longitude', ['/guides/latitude-longitude-celestial-navigation/#try-it-yourself']],
      ['sight-reduction', ['/guides/sight-reduction-intercept-method/#try-it-yourself']],
      ['sun-and-star-sights', ['/guides/sun-sights/#try-it-yourself', '/guides/star-sight-planning/#try-it-yourself']],
      ['twilight-planning', ['/guides/twilight-calculations/#try-it-yourself']],
    ];
    for (const [slug, destinations] of links) {
      const html = knowledge(slug);
      for (const destination of destinations) {
        assert.ok(html.includes(`href="${destination}"`), `${slug} is missing ${destination}`);
      }
    }
  });

  it('uses the 2026 Vega reference consistently in the star guides and tool pages', () => {
    const guideHtml = guide('gha-sha-declination');
    const planningHtml = guide('star-sight-planning');
    const almanacHtml = read('public/nautical-almanac/index.html');
    const chartHtml = read('public/star-chart/index.html');
    for (const html of [guideHtml, almanacHtml, chartHtml]) {
      assert.ok(html.includes('80&deg; 32'), 'Vega SHA should use the 2026 USNO value');
      assert.ok(html.includes('41&deg; 04.1'), 'Vega GHA should match the 2026 USNO example');
    }
    assert.ok(planningHtml.includes('80&deg; 32'), 'Star planning should identify the 2026 Vega SHA');
    assert.ok(planningHtml.includes('46&deg; 39.8'), 'Vega altitude should match the updated coordinates');
    assert.ok(planningHtml.includes('287.6&deg;'), 'Vega azimuth should use the corrected LHA quadrant');
    assert.ok(chartHtml.includes('287.6&deg;'), 'Star chart page should use the corrected LHA quadrant');
  });

});
