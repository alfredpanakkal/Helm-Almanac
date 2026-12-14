import type { AngularDisplayFormat } from '../types';
import { loadUserPreferences } from './localStore';

function resolveFormat(format?: AngularDisplayFormat): AngularDisplayFormat {
  if (format) return format;
  try { return loadUserPreferences().coordinateFormat; }
  catch { return 'ddm'; }
}

function splitAngle(value: number, format: AngularDisplayFormat): { degrees: number; minutes: number; seconds: number } {
  const absolute = Math.abs(value);
  if (format === 'dms') {
    const totalSeconds = Math.round(absolute * 3600);
    return {
      degrees: Math.floor(totalSeconds / 3600),
      minutes: Math.floor((totalSeconds % 3600) / 60),
      seconds: totalSeconds % 60,
    };
  }
  const totalTenthsOfMinute = Math.round(absolute * 600);
  return {
    degrees: Math.floor(totalTenthsOfMinute / 600),
    minutes: (totalTenthsOfMinute % 600) / 10,
    seconds: 0,
  };
}

/** Format a signed angular value using the device-wide angular display preference. */
export function formatAngle(value: number, format?: AngularDisplayFormat, decimals = 4): string {
  if (!Number.isFinite(value)) return '—';
  const selected = resolveFormat(format);
  const sign = value < 0 ? '−' : '';
  if (selected === 'decimal') return sign + Math.abs(value).toFixed(decimals) + '°';
  const parts = splitAngle(value, selected);
  if (selected === 'dms') return sign + parts.degrees + '° ' + String(parts.minutes).padStart(2, '0') + '′ ' + String(parts.seconds).padStart(2, '0') + '″';
  return sign + parts.degrees + '° ' + parts.minutes.toFixed(1) + '′';
}

/** Format decimal degrees as a latitude or longitude with its hemisphere. */
export function formatNautical(value: number, isLat: boolean, format?: AngularDisplayFormat): string {
  if (!Number.isFinite(value)) return '—';
  const selected = resolveFormat(format);
  const direction = isLat
    ? (value < 0 ? 'S' : 'N')
    : (value < 0 ? 'W' : 'E');
  if (selected === 'decimal') return Math.abs(value).toFixed(4) + '° ' + direction;
  const parts = splitAngle(value, selected);
  if (selected === 'dms') return parts.degrees + '° ' + String(parts.minutes).padStart(2, '0') + '′ ' + String(parts.seconds).padStart(2, '0') + '″ ' + direction;
  return parts.degrees + '° ' + parts.minutes.toFixed(1) + '′ ' + direction;
}
