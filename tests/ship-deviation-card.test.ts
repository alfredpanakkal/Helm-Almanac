import test from 'node:test';
import assert from 'node:assert/strict';
import { interpolateDeviationCard, signedAngleDifference } from '../src/utils/compassError';

test('quadrant deviation card interpolates between adjacent compass points', () => {
  const points = [
    { heading: 0, deviation: 0 },
    { heading: 45, deviation: 2 },
    { heading: 90, deviation: 4 },
    { heading: 135, deviation: 2 },
    { heading: 180, deviation: 0 },
    { heading: 225, deviation: -2 },
    { heading: 270, deviation: -4 },
    { heading: 315, deviation: -2 },
  ];
  assert.equal(interpolateDeviationCard(67.5, points), 3);
  assert.equal(interpolateDeviationCard(0, points), 0);
});

test('deviation card interpolation crosses 000 degrees correctly', () => {
  const points = [
    { heading: 45, deviation: 2 },
    { heading: 180, deviation: 0 },
    { heading: 315, deviation: -2 },
  ];
  assert.equal(interpolateDeviationCard(0, points), -2.6666666666666665);
  assert.equal(interpolateDeviationCard(360, points), -2.6666666666666665);
});

test('live deviation comparison is signed as live minus card value', () => {
  assert.equal(signedAngleDifference(3.5, 1.5), 2);
  assert.equal(signedAngleDifference(-2, 1), -3);
  assert.equal(signedAngleDifference(179, -179), -2);
});

test('deviation card rejects duplicate headings and invalid ranges', () => {
  assert.throws(() => interpolateDeviationCard(10, [
    { heading: 0, deviation: 1 }, { heading: 360, deviation: 2 },
  ]), /unique/);
  assert.throws(() => interpolateDeviationCard(10, [
    { heading: 0, deviation: 181 }, { heading: 90, deviation: 2 },
  ]), /invalid/);
});
