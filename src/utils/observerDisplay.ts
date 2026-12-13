export function formatObserverTimeLabel(date: string, time: string, utcOffsetHours: number): string {
  const sign = utcOffsetHours < 0 ? '-' : '+';
  const absoluteOffset = Math.abs(utcOffsetHours);
  const hours = Math.floor(absoluteOffset);
  const minutes = Math.round((absoluteOffset - hours) * 60);

  return `${date} @ ${time} LT (UTC${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')})`;
}

export function getAltitudeStatus(altitude: number | null): string {
  if (altitude === null || !Number.isFinite(altitude)) return 'Unavailable';
  return altitude > 0 ? `${altitude.toFixed(1)}°` : 'Below horizon';
}
