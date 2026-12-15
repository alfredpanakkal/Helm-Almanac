export function formatObserverTimeLabel(date: string, time: string, utcOffsetHours: number): string {
  if (!Number.isFinite(utcOffsetHours) || utcOffsetHours < -14 || utcOffsetHours > 14) {
    return `${date} @ ${time} LT (UTC offset unavailable)`;
  }

  const totalMinutes = Math.round(Math.abs(utcOffsetHours) * 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const sign = utcOffsetHours < 0 ? '-' : '+';

  return `${date} @ ${time} LT (UTC${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')})`;
}

export function getAltitudeStatus(altitude: number | null): string {
  if (altitude === null || !Number.isFinite(altitude)) return 'Unavailable';
  if (altitude === 0) return 'At horizon';
  return altitude > 0 ? `${altitude.toFixed(1)}°` : 'Below horizon';
}
