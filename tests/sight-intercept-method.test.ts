import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateIntercept, destinationPoint } from '../src/utils/sightCalculations/interceptMethod';

describe('Marcq St. Hilaire intercept method', () => {
  const workedExample = {
    observedAltitudeDegrees: 21 + 42.5 / 60,
    ghaDegrees: 64 + 1 / 60,
    declinationDegrees: 22 + 51.5 / 60,
    estimatedLatitudeDegrees: 40,
    estimatedLongitudeDegrees: 16,
  };

  it('calculates Hc, Zn and an away intercept from a worked sight', () => {
    const result = calculateIntercept(workedExample);
    assert.ok(Math.abs(result.computedAltitudeDegrees - (21 + 50.59 / 60)) < 0.02 / 60);
    assert.ok(Math.abs(result.azimuthDegrees! - 282.12) < 0.1);
    assert.ok(Math.abs(result.interceptNm + 8.09) < 0.05);
    assert.equal(result.interceptDirection, 'away');
    assert.ok(result.interceptPoint !== null);
    const lat1 = 40 * Math.PI / 180;
    const lat2 = result.interceptPoint!.latitudeDegrees * Math.PI / 180;
    const dLat = lat2 - lat1;
    const dLon = (result.interceptPoint!.longitudeDegrees - 16) * Math.PI / 180;
    const hav = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const distanceNm = 2 * Math.asin(Math.sqrt(hav)) * 180 / Math.PI * 60;
    assert.ok(Math.abs(distanceNm - Math.abs(result.interceptNm)) < 1e-6);
    assert.ok(result.positionLineSegment !== null);
    assert.ok(Math.abs(result.positionLineOrientationDegrees! - 12.12) < 0.1);
  });

  it('plots a positive intercept towards the body', () => {
    const base = calculateIntercept(workedExample);
    const result = calculateIntercept({
      ...workedExample,
      observedAltitudeDegrees: base.computedAltitudeDegrees + 10 / 60,
    });
    assert.ok(Math.abs(result.interceptNm - 10) < 1e-8);
    assert.equal(result.interceptDirection, 'towards');
  });

  it('plots a negative intercept away from the body', () => {
    const base = calculateIntercept(workedExample);
    const result = calculateIntercept({
      ...workedExample,
      observedAltitudeDegrees: base.computedAltitudeDegrees - 10 / 60,
    });
    assert.ok(Math.abs(result.interceptNm + 10) < 1e-8);
    assert.equal(result.interceptDirection, 'away');
  });

  it('returns the DR position for a zero intercept', () => {
    const base = calculateIntercept(workedExample);
    const result = calculateIntercept({
      ...workedExample,
      observedAltitudeDegrees: base.computedAltitudeDegrees,
    });
    assert.equal(result.interceptDirection, 'on');
    assert.equal(result.interceptNm, 0);
    assert.ok(Math.abs(result.interceptPoint!.latitudeDegrees - 40) < 1e-10);
    assert.ok(Math.abs(result.interceptPoint!.longitudeDegrees - 16) < 1e-10);
  });

  it('wraps destination longitudes across the antimeridian', () => {
    const result = destinationPoint(
      { latitudeDegrees: 0, longitudeDegrees: 179.99 },
      90,
      10,
    );
    assert.ok(result.longitudeDegrees < -179.8);
    assert.ok(Math.abs(result.latitudeDegrees) < 1e-8);
  });


  it('uses one nautical mile per minute of equatorial arc', () => {
    const result = destinationPoint(
      { latitudeDegrees: 0, longitudeDegrees: 0 },
      90,
      60,
    );
    assert.ok(Math.abs(result.longitudeDegrees - 1) < 1e-10);
  });

  it('constructs a position line segment perpendicular to azimuth', () => {
    const result = calculateIntercept(workedExample);
    const start = result.positionLineSegment!.start;
    const end = result.positionLineSegment!.end;
    assert.ok(Math.abs(start.latitudeDegrees - end.latitudeDegrees) > 0.01);
    assert.ok(Math.abs(start.longitudeDegrees - end.longitudeDegrees) > 0.01);
  });

  it('warns for large intercepts and low-altitude sights', () => {
    const large = calculateIntercept({
      observedAltitudeDegrees: 80,
      ghaDegrees: 180,
      declinationDegrees: 0,
      estimatedLatitudeDegrees: 0,
      estimatedLongitudeDegrees: 0,
    });
    assert.ok(large.warnings.some(w => w.code === 'LARGE_INTERCEPT'));

    const low = calculateIntercept({
      observedAltitudeDegrees: 2,
      ghaDegrees: 90,
      declinationDegrees: 0,
      estimatedLatitudeDegrees: 0,
      estimatedLongitudeDegrees: 0,
    });
    assert.ok(low.warnings.some(w => w.code === 'LOW_ALTITUDE_SIGHT'));
  });

  it('handles undefined azimuth at the zenith', () => {
    const result = calculateIntercept({
      observedAltitudeDegrees: 90,
      ghaDegrees: 0,
      declinationDegrees: 0,
      estimatedLatitudeDegrees: 0,
      estimatedLongitudeDegrees: 0,
    });
    assert.equal(result.azimuthDegrees, null);
    assert.equal(result.positionLineSegment, null);
    assert.ok(result.warnings.some(w => w.code === 'INTERCEPT_AZIMUTH_UNDEFINED'));
  });

  it('rejects invalid coordinates, altitude and line length', () => {
    assert.throws(() => calculateIntercept({
      ...workedExample, estimatedLatitudeDegrees: 91,
    }), RangeError);
    assert.throws(() => calculateIntercept({
      ...workedExample, observedAltitudeDegrees: -1,
    }), RangeError);
    assert.throws(() => calculateIntercept({
      ...workedExample, lineHalfLengthNm: 0,
    }), RangeError);
    assert.throws(() => destinationPoint(
      { latitudeDegrees: 91, longitudeDegrees: 0 }, 90, 10,
    ), RangeError);
    assert.throws(() => destinationPoint(null as unknown as { latitudeDegrees: number; longitudeDegrees: number }, 90, 10), RangeError);
  });
});
