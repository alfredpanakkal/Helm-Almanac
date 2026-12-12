import { isValidUtcOffset } from './inputValidation';

export function getDeviceTimeAndOffset() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const dateStr = `${year}-${month}-${day}`;

  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  const timeStr = `${hours}:${minutes}:${seconds}`;

  // getTimezoneOffset() returns minutes difference: UTC - Local
  // Offset in hours = -now.getTimezoneOffset() / 60
  const offsetMinutes = -now.getTimezoneOffset();
  const offsetHours = offsetMinutes / 60;

  let timeZoneName = '';
  try {
    timeZoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch (e) {
    timeZoneName = '';
  }

  return { dateStr, timeStr, offsetHours, timeZoneName, now };
}

export function getExpectedTimezoneOffsetFromCoords(lat: number, lon: number): number {
  // Regional special cases for half-hour timezones
  if (lat >= 8 && lat <= 37 && lon >= 68 && lon <= 90) {
    // India & Sri Lanka region (UTC+5.5)
    return 5.5;
  }
  if (lat >= 25 && lat <= 40 && lon >= 44 && lon <= 63) {
    // Iran region (UTC+3.5)
    return 3.5;
  }
  if (lat >= 15 && lat <= 29 && lon >= 92 && lon <= 101) {
    // Myanmar region (UTC+6.5)
    return 6.5;
  }
  if (lat >= -40 && lat <= -10 && lon >= 129 && lon <= 142) {
    // Central/South Australia region (UTC+9.5)
    return 9.5;
  }
  if (lat >= 46 && lat <= 52 && lon >= -60 && lon <= -52) {
    // Newfoundland region (UTC-3.5)
    return -3.5;
  }

  // Standard longitude-based solar timezone estimate
  const rawOffset = lon / 15;
  // Round to nearest 0.5 hour
  const roundedHalfHour = Math.round(rawOffset * 2) / 2;
  return Math.min(14, Math.max(-12, roundedHalfHour));
}

export function formatUTCOffset(offset: number): string {
  if (!isValidUtcOffset(offset)) {
    throw new RangeError('UTC offset must be between −14 and +14 hours.');
  }

  const totalMinutes = Math.round(offset * 60);
  const sign = totalMinutes < 0 ? '-' : '+';
  const absoluteMinutes = Math.abs(totalMinutes);
  const hours = Math.floor(absoluteMinutes / 60);
  const minutes = absoluteMinutes % 60;

  return minutes === 0
    ? `UTC${sign}${hours}`
    : `UTC${sign}${hours}:${String(minutes).padStart(2, '0')}`;
}
