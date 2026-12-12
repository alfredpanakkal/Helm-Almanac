import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { solveLongitudeByChronometer } from '../src/utils/sightCalculations/longitudeByChron';

describe('longitude by chronometer', () => {
  const workedExample = {
    observedAltitudeDegrees: 21 + 42.5 / 60,
    latitudeDegrees: 40,
    ghaDegrees: 64 + 1 / 60,
    declinationDegrees: 22 + 51.5 / 60,
  };

  it('solves the west-of-meridian branch and returns east longitude', () => {
    const result = solveLongitudeByChronometer({
      ...workedExample,
      bodyMeridianSide: 'west',
    });
    assert.equal(result.solutions.length, 1);
    assert.ok(Math.abs(result.solutions[0].longitudeDegrees - 16.18003) < 1e-4);
    assert.equal(result.solutions[0].longitudeHemisphere, 'east');
    assert.ok(Math.abs(result.solutions[0].computedAltitudeDegrees -
      workedExample.observedAltitudeDegrees) < 1e-8);
    assert.ok(result.solutions[0].azimuthDegrees !== null);
    assert.ok(Math.abs(result.solutions[0].azimuthDegrees! - 282.2243) < 0.01);
    assert.ok(result.solutions[0].positionLineBearingDegrees !== null);
  });

  it('solves the east-of-meridian branch and returns west longitude', () => {
    const result = solveLongitudeByChronometer({
      ...workedExample,
      bodyMeridianSide: 'east',
    });
    assert.equal(result.solutions.length, 1);
    assert.ok(Math.abs(result.solutions[0].longitudeDegrees + 144.21336) < 1e-4);
    assert.equal(result.solutions[0].longitudeHemisphere, 'west');
  });

  it('returns both valid branches when the body's meridian side is unknown', () => {
    const result = solveLongitudeByChronometer(workedExample);
    assert.equal(result.solutions.length, 2);
    assert.equal(result.selectedLongitudeDegrees, null);
    assert.ok(result.warnings.some(w => w.code === 'LONGITUDE_BRANCH_AMBIGUOUS'));
  });

  it('normalizes longitude across the 000°/360° boundary', () => {
    const result = solveLongitudeByChronometer({
      observedAltitudeDegrees: 85,
      latitudeDegrees: 0,
      ghaDegrees: 359.5,
      declinationDegrees: 0,
      bodyMeridianSide: 'west',
    });
    assert.ok(Math.abs(result.selectedLongitudeDegrees! - 5.5) < 1e-8);
    assert.equal(result.solutions[0].longitudeHemisphere, 'east');
  });


  it('labels the antimeridian without forcing east or west', () => {
    const result = solveLongitudeByChronometer({
      observedAltitudeDegrees: 0,
      latitudeDegrees: 0,
      ghaDegrees: 270,
      declinationDegrees: 0,
      bodyMeridianSide: 'west',
    });
    assert.equal(result.selectedLongitudeDegrees, -180);
    assert.equal(result.solutions[0].longitudeHemisphere, 'antimeridian');
  });

  it('deduplicates the two branches at meridian passage', () => {
    const result = solveLongitudeByChronometer({
      observedAltitudeDegrees: 90,
      latitudeDegrees: 0,
      ghaDegrees: 120,
      declinationDegrees: 0,
    });
    assert.equal(result.solutions.length, 1);
    assert.equal(result.solutions[0].lhaDegrees, 0);
  });

  it('warns near the zenith and handles undefined azimuth', () => {
    const result = solveLongitudeByChronometer({
      observedAltitudeDegrees: 90,
      latitudeDegrees: 0,
      ghaDegrees: 0,
      declinationDegrees: 0,
    });
    assert.ok(result.warnings.some(w => w.code === 'LONGITUDE_NEAR_ZENITH'));
    assert.ok(result.warnings.some(w => w.code === 'LONGITUDE_AZIMUTH_UNDEFINED'));
  });

  it('rejects impossible spherical geometry and singular inputs', () => {
    assert.throws(() => solveLongitudeByChronometer({
      observedAltitudeDegrees: 90,
      latitudeDegrees: 40,
      ghaDegrees: 0,
      declinationDegrees: 20,
    }), /valid PZX triangle/);
    assert.throws(() => solveLongitudeByChronometer({
      observedAltitudeDegrees: 30,
      latitudeDegrees: 90,
      ghaDegrees: 0,
      declinationDegrees: 10,
    }), /singular/);
    assert.throws(() => solveLongitudeByChronometer({
      observedAltitudeDegrees: -1,
      latitudeDegrees: 40,
      ghaDegrees: 0,
      declinationDegrees: 10,
    }), RangeError);
  });
});
