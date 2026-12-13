import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateMagneticVariation } from '../src/utils/magneticVariation';

describe('calculateMagneticVariation', () => {
  it('applies an easterly annual change over 18 months', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2026,
      targetMonth: 7,
      initialDegrees: 2,
      initialMinutes: 30,
      initialDirection: 'E',
      annualChangeMinutes: 5,
      annualChangeDirection: 'E'
    });

    assert.equal(result.elapsedYears, 1.5);
    assert.equal(result.appliedChangeMinutes, 7.5);
    assert.equal(result.degrees, 2);
    assert.equal(result.minutes, 37.5);
    assert.equal(result.direction, 'E');
  });

  it('applies a westerly annual change to an easterly initial variation', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2026,
      targetMonth: 7,
      initialDegrees: 2,
      initialMinutes: 30,
      initialDirection: 'E',
      annualChangeMinutes: 5,
      annualChangeDirection: 'W'
    });

    assert.equal(result.finalSignedMinutes, 142.5);
    assert.equal(result.degrees, 2);
    assert.equal(result.minutes, 22.5);
    assert.equal(result.direction, 'E');
  });

  it('changes from east to west when annual change crosses zero', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2056,
      targetMonth: 1,
      initialDegrees: 2,
      initialMinutes: 30,
      initialDirection: 'E',
      annualChangeMinutes: 5,
      annualChangeDirection: 'W'
    });

    assert.equal(result.finalSignedMinutes, -5);
    assert.equal(result.degrees, 0);
    assert.equal(result.minutes, 5);
    assert.equal(result.direction, 'W');
  });

  it('changes from west to east when annual change crosses zero', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2026,
      targetMonth: 7,
      initialDegrees: 0,
      initialMinutes: 5,
      initialDirection: 'W',
      annualChangeMinutes: 10,
      annualChangeDirection: 'E'
    });

    assert.equal(result.finalSignedMinutes, 10);
    assert.equal(result.degrees, 0);
    assert.equal(result.minutes, 10);
    assert.equal(result.direction, 'E');
  });

  it('supports historical target dates', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2024,
      targetMonth: 1,
      initialDegrees: 2,
      initialMinutes: 30,
      initialDirection: 'E',
      annualChangeMinutes: 5,
      annualChangeDirection: 'E'
    });

    assert.equal(result.elapsedYears, -1);
    assert.equal(result.finalSignedMinutes, 145);
    assert.equal(result.direction, 'E');
  });

  it('treats zero annual change as a valid value', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2026,
      targetMonth: 1,
      initialDegrees: 1,
      initialMinutes: 15,
      initialDirection: 'W',
      annualChangeMinutes: 0,
      annualChangeDirection: 'E'
    });

    assert.equal(result.finalSignedMinutes, -75);
    assert.equal(result.direction, 'W');
  });

  it('preserves fractional minutes without rounding', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2025,
      targetMonth: 7,
      initialDegrees: 0,
      initialMinutes: 0,
      initialDirection: 'E',
      annualChangeMinutes: 1,
      annualChangeDirection: 'W'
    });

    assert.equal(result.minutes, 0.5);
    assert.equal(result.direction, 'W');
  });

  it('normalises the signed result at the 180-degree boundary', () => {
    const result = calculateMagneticVariation({
      referenceYear: 2025,
      targetYear: 2025,
      targetMonth: 1,
      initialDegrees: 180,
      initialMinutes: 0,
      initialDirection: 'E',
      annualChangeMinutes: 0,
      annualChangeDirection: 'E'
    });

    assert.equal(result.finalSignedMinutes, 10800);
    assert.equal(result.direction, 'E');
  });

  it('rejects invalid years, months, variation and annual change', () => {
    const base = {
      referenceYear: 2025,
      targetYear: 2026,
      targetMonth: 1,
      initialDegrees: 2,
      initialMinutes: 30,
      initialDirection: 'E' as const,
      annualChangeMinutes: 5,
      annualChangeDirection: 'E' as const
    };

    assert.throws(() => calculateMagneticVariation({ ...base, referenceYear: 0 }), RangeError);
    assert.throws(() => calculateMagneticVariation({ ...base, targetMonth: 13 }), RangeError);
    assert.throws(() => calculateMagneticVariation({ ...base, initialMinutes: 60 }), RangeError);
    assert.throws(() => calculateMagneticVariation({ ...base, initialDegrees: 181 }), RangeError);
    assert.throws(() => calculateMagneticVariation({ ...base, annualChangeMinutes: -1 }), RangeError);
  });
});
