import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateMeridianAltitudeFromLatitude, calculateMeridianLatitude } from '../src/utils/sightCalculations/meridianPassage';

describe('calculateMeridianAltitudeFromLatitude', () => {
  it('calculates upper-transit altitude north of the zenith', () => {
    const result = calculateMeridianAltitudeFromLatitude({ latitudeDegrees: 10, declinationDegrees: 20, transit: 'upper' });
    assert.equal(result.altitudeDegrees, 80);
    assert.equal(result.zenithDistanceDegrees, 10);
  });

  it('calculates upper-transit altitude south of the zenith', () => {
    const result = calculateMeridianAltitudeFromLatitude({ latitudeDegrees: 10, declinationDegrees: -20, transit: 'upper' });
    assert.equal(result.altitudeDegrees, 60);
  });

  it('calculates visible lower-transit altitude in either hemisphere', () => {
    const north = calculateMeridianAltitudeFromLatitude({ latitudeDegrees: 60, declinationDegrees: 40, transit: 'lower' });
    const south = calculateMeridianAltitudeFromLatitude({ latitudeDegrees: -60, declinationDegrees: -40, transit: 'lower' });
    assert.equal(north.altitudeDegrees, 10);
    assert.equal(south.altitudeDegrees, 10);
  });

  it('round-trips upper and lower geometry through the existing latitude solver', () => {
    const cases = [
      { latitudeDegrees: 10, declinationDegrees: 20, transit: 'upper' as const, bodyBearing: 'north' as const },
      { latitudeDegrees: 10, declinationDegrees: -20, transit: 'upper' as const, bodyBearing: 'south' as const },
      { latitudeDegrees: 60, declinationDegrees: 40, transit: 'lower' as const, bodyBearing: 'north' as const },
      { latitudeDegrees: -60, declinationDegrees: -40, transit: 'lower' as const, bodyBearing: 'south' as const },
    ];
    for (const input of cases) {
      const altitude = calculateMeridianAltitudeFromLatitude(input);
      const latitude = calculateMeridianLatitude({
        transit: input.transit,
        observedAltitudeDegrees: altitude.altitudeDegrees,
        declinationDegrees: input.declinationDegrees,
        bodyBearing: input.bodyBearing,
      });
      assert.equal(latitude.selectedLatitudeDegrees, input.latitudeDegrees);
    }
  });

  it('rejects invalid coordinates and a body below the horizon', () => {
    assert.throws(() => calculateMeridianAltitudeFromLatitude({ latitudeDegrees: 91, declinationDegrees: 0, transit: 'upper' }), RangeError);
    assert.throws(() => calculateMeridianAltitudeFromLatitude({ latitudeDegrees: 10, declinationDegrees: 20, transit: 'lower' }), RangeError);
  });
});
