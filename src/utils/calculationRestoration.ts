import { ObserverPosition, SavedCalculation } from '../types';
import { isValidDateString, isValidObserverCoordinates, isValidTimeString, isValidUtcOffset } from './inputValidation';

function parseFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Restore only a complete, geographically valid saved observer snapshot.
 * Malformed or legacy-incomplete fields leave the current observer value intact.
 */
export function restoreObserverFromCalculation(
  calculation: Pick<SavedCalculation, 'inputParameters' | 'observerPosition'>,
  current: ObserverPosition,
): ObserverPosition {
  const inputs = calculation.inputParameters || {};
  const inputLat = parseFiniteNumber(inputs.lat);
  const inputLon = parseFiniteNumber(inputs.lon);
  const savedPositionLat = parseFiniteNumber(calculation.observerPosition?.lat);
  const savedPositionLon = parseFiniteNumber(calculation.observerPosition?.lon);

  let lat = current.lat;
  let lon = current.lon;
  if (inputLat !== null && inputLon !== null && isValidObserverCoordinates(inputLat, inputLon)) {
    lat = inputLat;
    lon = inputLon;
  } else if (savedPositionLat !== null && savedPositionLon !== null &&
      isValidObserverCoordinates(savedPositionLat, savedPositionLon)) {
    lat = savedPositionLat;
    lon = savedPositionLon;
  }

  const timezoneCandidates = [
    parseFiniteNumber(inputs.timezone),
    parseFiniteNumber(calculation.observerPosition?.timezone),
  ];
  const timezone = timezoneCandidates.find((value): value is number =>
    value !== null && isValidUtcOffset(value),
  ) ?? current.timezone;
  const date = isValidDateString(inputs.date) ? inputs.date : current.date;
  const time = isValidTimeString(inputs.time) ? inputs.time : current.time;

  return { ...current, lat, lon, timezone, date, time };
}
