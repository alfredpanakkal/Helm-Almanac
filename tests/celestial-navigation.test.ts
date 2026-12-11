import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAltAz } from '../src/utils/astronomy';
import { calculateAzimuthABC, calculatePzxZenithDistance, calculateTrueAmplitude, slerpUnitVectors } from '../src/utils/celestialNavigation';
import { signedAngleDifference } from '../src/utils/compassError';

const angularDifference = (a: number, b: number) => Math.abs(signedAngleDifference(a, b));

describe('true amplitude geometry', () => {
  it('matches independent altitude/azimuth geometry for rising and setting cases in all hemispheres', () => {
    const cases: Array<[number, number]> = [
      [-60, -20], [-45, 15], [-30, 20], [0, -30], [0, 0], [25, -15], [50, 20]
    ];

    for (const [latitude, declination] of cases) {
      for (const event of ['rising', 'setting'] as const) {
        const result = calculateTrueAmplitude(latitude, declination, event);
        const lha = event === 'rising' ? 360 - result.hourAngle : result.hourAngle;
        const reference = getAltAz(lha, declination, latitude, 0);

        assert.ok(Math.abs(reference.alt) < 1e-7, `horizon altitude: lat=${latitude}, dec=${declination}, event=${event}`);
        assert.ok(reference.az !== null);
        assert.ok(angularDifference(result.trueAzimuth, reference.az) < 1e-5,
          `azimuth: lat=${latitude}, dec=${declination}, event=${event}`);
      }
    }
  });

  it('handles equatorial zero-declination amplitude explicitly', () => {
    const rising = calculateTrueAmplitude(0, 0, 'rising');
    const setting = calculateTrueAmplitude(0, 0, 'setting');
    assert.equal(rising.amplitudeDegrees, 0);
    assert.equal(rising.hourAngle, 90);
    assert.equal(rising.trueAzimuth, 90);
    assert.equal(setting.trueAzimuth, 270);
  });

  it('rejects polar and tangent/circumpolar cases', () => {
    assert.throws(() => calculateTrueAmplitude(90, 10, 'rising'), RangeError);
    assert.throws(() => calculateTrueAmplitude(0, 90, 'rising'), RangeError);
    assert.throws(() => calculateTrueAmplitude(80, 20, 'setting'), RangeError);
    assert.throws(() => calculateTrueAmplitude(20, 10, 'noon' as 'rising'), RangeError);
  });
});

describe('A-B-C true azimuth geometry', () => {
  it('matches the independent spherical altitude/azimuth formula across quadrants', () => {
    const latitudes = [-75, -60, -45, -30, -10, 0, 10, 30, 45, 60, 75];
    const declinations = [-90, -80, -60, -45, -30, -10, 0, 10, 30, 45, 60, 80, 90];
    const hourAngles = [1, 10, 30, 60, 89, 90, 91, 120, 150, 179, 181, 210, 240, 269, 270, 271, 300, 330, 350, 359];

    for (const latitude of latitudes) {
      for (const declination of declinations) {
        for (const lha of hourAngles) {
          const result = calculateAzimuthABC(latitude, 0, lha, declination);
          const reference = getAltAz(lha, declination, latitude, 0);
          assert.ok(reference.az !== null, `reference azimuth: lat=${latitude}, dec=${declination}, LHA=${lha}`);
          assert.ok(angularDifference(result.trueAzimuth, reference.az) < 1e-5,
            `A-B-C mismatch: lat=${latitude}, dec=${declination}, LHA=${lha}, calculated=${result.trueAzimuth}, reference=${reference.az}`);
        }
      }
    }
  });

  it('handles the zero-C due-East/due-West case', () => {
    const west = calculateAzimuthABC(0, 0, 90, 0);
    const east = calculateAzimuthABC(0, 0, 270, 0);
    assert.equal(west.cMagnitude, 0);
    assert.equal(west.cName, null);
    assert.equal(west.azAngle, 90);
    assert.equal(west.trueAzimuth, 270);
    assert.equal(east.trueAzimuth, 90);
  });

  it('rejects meridian and polar singularities', () => {
    assert.throws(() => calculateAzimuthABC(20, 0, 0, 10), RangeError);
    assert.throws(() => calculateAzimuthABC(20, 0, 180, 10), RangeError);
    assert.throws(() => calculateAzimuthABC(90, 0, 90, 10), RangeError);
  });
});

describe('P-Z-X spherical triangle', () => {
  it('matches zenith distance from the spherical altitude equation', () => {
    for (const latitude of [-70, -35, 0, 35, 70]) {
      for (const declination of [-60, -30, 0, 30, 60]) {
        for (const pAngle of [0, 45, 90, 135, 180]) {
          const zenithDistance = calculatePzxZenithDistance(latitude, declination, pAngle);
          const reference = getAltAz(pAngle, declination, latitude, 0);
          assert.ok(Math.abs(zenithDistance - (90 - reference.alt)) < 1e-8,
            `PZX mismatch: lat=${latitude}, dec=${declination}, P=${pAngle}`);
        }
      }
    }
  });

  it('rejects invalid spherical triangle inputs', () => {
    assert.throws(() => calculatePzxZenithDistance(91, 0, 90), RangeError);
    assert.throws(() => calculatePzxZenithDistance(0, 91, 90), RangeError);
    assert.throws(() => calculatePzxZenithDistance(0, 0, 181), RangeError);
  });
});

describe('PZX vector interpolation', () => {
  it('interpolates identical and orthogonal endpoints as unit vectors', () => {
    const same = slerpUnitVectors([1, 0, 0], [1, 0, 0], 0.5);
    assert.ok(Math.abs(same[0] - 1) < 1e-12);
    assert.ok(Math.abs(Math.hypot(...same) - 1) < 1e-12);

    const middle = slerpUnitVectors([1, 0, 0], [0, 1, 0], 0.5);
    assert.ok(Math.abs(middle[0] - Math.SQRT1_2) < 1e-12);
    assert.ok(Math.abs(middle[1] - Math.SQRT1_2) < 1e-12);
    assert.ok(Math.abs(Math.hypot(...middle) - 1) < 1e-12);
  });

  it('handles antipodal endpoints without NaN or an unstable zero denominator', () => {
    const start: [number, number, number] = [0, 0, 1];
    const end: [number, number, number] = [0, 0, -1];
    const middle = slerpUnitVectors(start, end, 0.5);
    const finish = slerpUnitVectors(start, end, 1);
    assert.ok(middle.every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...middle) - 1) < 1e-12);
    assert.ok(Math.abs(finish[0] - end[0]) < 1e-12);
    assert.ok(Math.abs(finish[1] - end[1]) < 1e-12);
    assert.ok(Math.abs(finish[2] - end[2]) < 1e-12);
  });

  it('rejects invalid interpolation fractions and zero vectors', () => {
    assert.throws(() => slerpUnitVectors([1, 0, 0], [0, 1, 0], 1.1), RangeError);
    assert.throws(() => slerpUnitVectors([0, 0, 0], [0, 1, 0], 0.5), RangeError);
  });
});
