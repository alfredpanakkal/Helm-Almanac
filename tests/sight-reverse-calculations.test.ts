import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  reverseAltitudeFromIntercept,
  reverseExpectedAltitude,
  reverseMeridianPassageTime,
  reverseObservationTimeFromAltitude,
  reverseObservedAltitudeFromExMeridian,
  reverseLongitudeByChronometer,
  reverseLatitudeFromMeridian,
  reverseSextantReading,
} from '../src/utils/sightCalculations/reverseCalculations';
import { calculateExMeridian } from '../src/utils/sightCalculations/exMeridian';
import { correctSextantAltitude } from '../src/utils/sightCalculations/altitudeCorrections';
import { calculateIntercept } from '../src/utils/sightCalculations/interceptMethod';
import { getSunCoordinates, getAltAz, getGHAAries, norm360 } from '../src/utils/astronomy';
import { findStarMeridianPassageUtc } from '../src/utils/sightCalculations/meridianPassage';

const toRad = (degrees: number) => degrees * Math.PI / 180;

describe('reverse altitude and longitude calculations', () => {
  it('calculates expected altitude from a known position and time', () => {
    const result = reverseExpectedAltitude({
      ghaDegrees: 64,
      declinationDegrees: 22,
      latitudeDegrees: 40,
      longitudeDegrees: 16,
    });
    const expected = getAltAz(64, 22, 40, 16);
    assert.ok(Math.abs(result.altitudeDegrees - expected.alt) < 1e-12);
    assert.ok(Math.abs(result.lhaDegrees - 80) < 1e-12);
  });

  it('reverses an intercept back to observed altitude', () => {
    const forward = calculateIntercept({
      observedAltitudeDegrees: 21 + 42.5 / 60,
      ghaDegrees: 64 + 1 / 60,
      declinationDegrees: 22 + 51.5 / 60,
      estimatedLatitudeDegrees: 40,
      estimatedLongitudeDegrees: 16,
    });
    const reverse = reverseAltitudeFromIntercept({
      computedAltitudeDegrees: forward.computedAltitudeDegrees,
      interceptNm: forward.interceptNm,
    });
    assert.ok(Math.abs(reverse.observedAltitudeDegrees - forward.observedAltitudeDegrees) < 1e-10);
  });


  it('reverses a known meridian altitude to latitude', () => {
    const result = reverseLatitudeFromMeridian({
      transit: 'upper',
      observedAltitudeDegrees: 60,
      declinationDegrees: 10,
      bodyBearing: 'south',
    });
    assert.ok(Math.abs(result.selectedLatitudeDegrees! - 40) < 1e-10);
  });


  it('reverses Ho to the original sextant altitude using the shared correction engine', () => {
    const correctionInputs = {
      body: 'star' as const,
      limb: 'not-applicable' as const,
      indexCorrectionMinutes: 1.2,
      heightOfEyeMeters: 10,
      pressureHpa: 1010,
      temperatureCelsius: 10,
    };
    const forward = correctSextantAltitude({
      ...correctionInputs,
      hsDegrees: 31.123,
    });
    const reverse = reverseSextantReading({
      ...correctionInputs,
      targetHoDegrees: forward.hoDegrees,
    });
    assert.ok(Math.abs(reverse.hsDegrees - 31.123) < 1e-7);
    assert.ok(Math.abs(reverse.corrected.hoDegrees - forward.hoDegrees) < 1e-8);
  });

  it('reuses the forward longitude solver for reverse longitude', () => {
    const result = reverseLongitudeByChronometer({
      observedAltitudeDegrees: 21 + 42.5 / 60,
      latitudeDegrees: 40,
      ghaDegrees: 64 + 1 / 60,
      declinationDegrees: 22 + 51.5 / 60,
      bodyMeridianSide: 'west',
    });
    assert.equal(result.solutions.length, 1);
    assert.ok(Math.abs(result.selectedLongitudeDegrees! - 16.1800316) < 1e-5);
  });
});

describe('reverse ex-meridian calculation', () => {
  it('reverses an upper-transit reduction to the original observed altitude', () => {
    const latitude = 40;
    const declination = 20;
    const gha = 5;
    const observedAltitude = Math.asin(
      Math.sin(toRad(latitude)) * Math.sin(toRad(declination)) +
      Math.cos(toRad(latitude)) * Math.cos(toRad(declination)) * Math.cos(toRad(gha)),
    ) * 180 / Math.PI;
    const forward = calculateExMeridian({
      observedAltitudeDegrees: observedAltitude,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      transit: 'upper',
    });
    const reverse = reverseObservedAltitudeFromExMeridian({
      meridianAltitudeDegrees: forward.meridianAltitudeDegrees,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      transit: 'upper',
    });
    assert.ok(Math.abs(reverse.observedAltitudeDegrees - observedAltitude) < 1e-8);
  });

  it('reverses a lower-transit reduction to the original observed altitude', () => {
    const latitude = 80;
    const declination = 20;
    const gha = 170;
    const observedAltitude = Math.asin(
      Math.sin(toRad(latitude)) * Math.sin(toRad(declination)) +
      Math.cos(toRad(latitude)) * Math.cos(toRad(declination)) * Math.cos(toRad(gha)),
    ) * 180 / Math.PI;
    const forward = calculateExMeridian({
      observedAltitudeDegrees: observedAltitude,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      transit: 'lower',
    });
    const reverse = reverseObservedAltitudeFromExMeridian({
      meridianAltitudeDegrees: forward.meridianAltitudeDegrees,
      estimatedLatitudeDegrees: latitude,
      longitudeDegrees: 0,
      ghaDegrees: gha,
      declinationDegrees: declination,
      transit: 'lower',
    });
    assert.ok(Math.abs(reverse.observedAltitudeDegrees - observedAltitude) < 1e-8);
  });
});

describe('reverse observation time', () => {
  it('finds rising and setting Sun times for a target altitude', () => {
    const knownTime = new Date('2026-06-21T08:00:00Z');
    const jd = knownTime.getTime() / 86400000 + 2440587.5;
    const sun = getSunCoordinates(jd);
    const knownAltitude = getAltAz(sun.gha, sun.dec, 40, 16).alt;
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'sun',
      targetAltitudeDegrees: knownAltitude,
      latitudeDegrees: 40,
      longitudeDegrees: 16,
      scanStepMinutes: 7,
    });
    assert.ok(result.solutions.length >= 1);
    assert.ok(result.solutions.some(solution =>
      Math.abs(new Date(solution.utc).getTime() - knownTime.getTime()) < 60000));
    assert.ok(result.warnings.some(w => w.code === 'MULTIPLE_REVERSE_TIME_SOLUTIONS'));
  });


  it('supports lunar reverse-time searches', () => {
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-07-19',
      body: 'moon',
      targetAltitudeDegrees: 0,
      latitudeDegrees: 0,
      longitudeDegrees: 0,
      scanStepMinutes: 5,
    });
    assert.ok(result.solutions.length >= 1);
  });


  it('supports planetary reverse-time searches', () => {
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'venus',
      targetAltitudeDegrees: 0,
      latitudeDegrees: 0,
      longitudeDegrees: 0,
      scanStepMinutes: 5,
    });
    assert.ok(result.solutions.length >= 1);
  });

  it('finds a star altitude time using SHA and declination', () => {
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'star',
      targetAltitudeDegrees: 30,
      latitudeDegrees: 20,
      longitudeDegrees: 10,
      shaDegrees: 100,
      declinationDegrees: 20,
      shaSource: 'nautical-almanac',
    });
    assert.ok(result.solutions.length >= 1);
    assert.ok(result.solutions.every(solution => solution.direction !== 'tangent'));
  });


  it('finds two close branches around a near-zenith star transit', () => {
    const transit = findStarMeridianPassageUtc({
      dateUtc: '2026-06-21',
      longitudeDegrees: 10,
      shaDegrees: 100,
      shaSource: 'nautical-almanac',
    });
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'star',
      targetAltitudeDegrees: 89.99,
      latitudeDegrees: 20,
      longitudeDegrees: 10,
      shaDegrees: 100,
      declinationDegrees: 20,
      shaSource: 'nautical-almanac',
      scanStepMinutes: 15,
    });
    assert.equal(result.solutions.length, 2);
    assert.deepEqual(result.solutions.map(solution => solution.direction), ['rising', 'setting']);
    assert.ok(result.solutions.every(solution =>
      Math.abs(new Date(solution.utc).getTime() - new Date(transit.transitUtc).getTime()) < 60000));
  });


  it('returns a tangent solution when the target is exactly at culmination', () => {
    const transit = findStarMeridianPassageUtc({
      dateUtc: '2026-06-21',
      longitudeDegrees: 10,
      shaDegrees: 100,
      shaSource: 'nautical-almanac',
    });
    const transitJd = new Date(transit.transitUtc).getTime() / 86400000 + 2440587.5;
    const transitGha = norm360(getGHAAries(transitJd) + 100);
    const targetAltitude = getAltAz(transitGha, 20, 20, 10).alt;
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'star',
      targetAltitudeDegrees: targetAltitude,
      latitudeDegrees: 20,
      longitudeDegrees: 10,
      shaDegrees: 100,
      declinationDegrees: 20,
      shaSource: 'nautical-almanac',
      scanStepMinutes: 15,
    });
    assert.equal(result.solutions.length, 1);
    assert.equal(result.solutions[0].direction, 'tangent');
  });

  it('returns no-solution warning when the target altitude is never reached', () => {
    const result = reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21',
      body: 'sun',
      targetAltitudeDegrees: 90,
      latitudeDegrees: 0,
      longitudeDegrees: 0,
    });
    assert.ok(result.warnings.some(w => w.code === 'NO_REVERSE_TIME_SOLUTION'));
  });

  it('rejects invalid date, position and scan interval', () => {
    assert.throws(() => reverseObservationTimeFromAltitude({
      dateUtc: '2026-02-30', body: 'sun', targetAltitudeDegrees: 20,
      latitudeDegrees: 0, longitudeDegrees: 0,
    }), RangeError);
    assert.throws(() => reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21', body: 'sun', targetAltitudeDegrees: 20,
      latitudeDegrees: 91, longitudeDegrees: 0,
    }), RangeError);
    assert.throws(() => reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21', body: 'star', targetAltitudeDegrees: 20,
      latitudeDegrees: 0, longitudeDegrees: 0,
    }), RangeError);
    assert.throws(() => reverseObservationTimeFromAltitude({
      dateUtc: '2026-06-21', body: 'sun', targetAltitudeDegrees: 20,
      latitudeDegrees: 0, longitudeDegrees: 0, scanStepMinutes: 30,
    }), RangeError);
  });
});

describe('reverse meridian passage time', () => {
  it('delegates body transit to the ephemeris solver', () => {
    const result = reverseMeridianPassageTime({
      kind: 'body',
      body: 'sun',
      dateUtc: '2026-06-21',
      latitudeDegrees: 40,
      longitudeDegrees: 16,
    });
    assert.equal(result.precision, 'ephemeris');
    assert.ok(Number.isFinite(new Date(result.transitUtc).getTime()));
  });

  it('delegates star transit to the GHA Aries/SHA solver', () => {
    const result = reverseMeridianPassageTime({
      kind: 'star',
      dateUtc: '2026-06-21',
      longitudeDegrees: 16,
      shaDegrees: 100,
      shaSource: 'nautical-almanac',
    });
    assert.equal(result.precision, 'almanac-input');
    assert.ok(Number.isFinite(new Date(result.transitUtc).getTime()));
  });
});
