export interface QuickCompassRestoreInputs {
  body: string;
  trueBearing: string;
  gyroBearing: string;
  gyroHeading: string;
  compassHeading: string;
  variation: string;
  variationDirection: 'E' | 'W';
}

interface ParsedAngle {
  value: string;
  direction?: 'E' | 'W';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function firstDefined(...values: unknown[]): unknown {
  return values.find(value => value !== undefined && value !== null);
}

/** Parse the angle formats produced by formatAngle (decimal, DDM and DMS). */
function parseFormattedAngle(value: unknown): ParsedAngle | null {
  if (value === undefined || value === null) return null;
  const displayValue = String(value).trim();
  const match = displayValue.match(/^([+\-−]?)\s*(\d+(?:\.\d*)?|\.\d+)\s*°?(?:\s*(\d+(?:\.\d*)?|\.\d+)\s*′)?(?:\s*(\d+(?:\.\d*)?|\.\d+)\s*″)?\s*([EW])?$/i);
  if (!match) return null;

  const sign = match[1] === '-' || match[1] === '−' ? -1 : 1;
  const degrees = Number(match[2]);
  const minutes = Number(match[3] || 0);
  const seconds = Number(match[4] || 0);
  if (![degrees, minutes, seconds].every(Number.isFinite) || minutes >= 60 || seconds >= 60) return null;

  const hasSubdegreeParts = match[3] !== undefined || match[4] !== undefined;
  const decimalValue = sign * (degrees + minutes / 60 + seconds / 3600);
  const normalizedValue = hasSubdegreeParts
    ? decimalValue.toFixed(6).replace(/\.?0+$/, '')
    : `${sign < 0 ? '-' : ''}${match[2]}`;

  return {
    value: normalizedValue,
    direction: match[5]?.toUpperCase() as 'E' | 'W' | undefined,
  };
}

function asInputText(value: unknown): string {
  if (value === undefined || value === null) return '';
  return parseFormattedAngle(value)?.value ?? String(value).trim().replace(/\s*°\s*$/, '').trim();
}

function parseVariation(value: unknown): ParsedAngle {
  const displayValue = value === undefined || value === null ? '' : String(value).trim();
  if (!displayValue || /^not entered$/i.test(displayValue)) return { value: '' };

  const parsed = parseFormattedAngle(value);
  if (parsed) return { ...parsed, value: String(Math.abs(Number(parsed.value))) };
  return { value: asInputText(value) };
}

/**
 * Prefer the raw form snapshot. Older Quick Compass records saved before raw
 * inputs were persisted only retained the formatted result summary, so recover
 * their readings from there as a backwards-compatible fallback.
 */
export function normalizeQuickCompassRestoreInputs(
  snapshot: Record<string, unknown> | {
    inputParameters?: Record<string, unknown> | null;
    resultSummary?: Record<string, unknown> | string | null;
  },
): QuickCompassRestoreInputs {
  const source = snapshot as Record<string, unknown>;
  const inputs = isRecord(source.inputParameters) ? source.inputParameters : source;
  const summary = isRecord(source.resultSummary) ? source.resultSummary : {};

  const variation = parseVariation(firstDefined(
    inputs.quickVariation,
    inputs.variation,
    summary.Variation,
    summary.variation,
  ));
  const direction = firstDefined(
    inputs.quickVariationDirection,
    inputs.variationDirection,
    variation.direction,
  );

  return {
    body: String(firstDefined(inputs.quickBody, inputs.body, summary.Body, summary.body) ?? ''),
    trueBearing: asInputText(firstDefined(inputs.quickTrueBearing, inputs.trueBearing, inputs.bearing, summary.TrueBearing, summary.trueBearing)),
    gyroBearing: asInputText(firstDefined(inputs.quickGyroBearing, inputs.gyroBearing, summary.GyroBearing, summary.gyroBearing)),
    gyroHeading: asInputText(firstDefined(inputs.quickGyroHeading, inputs.gyroHeading, summary.GyroHeading, summary.gyroHeading)),
    compassHeading: asInputText(firstDefined(inputs.quickCompassHeading, inputs.compassHeading, inputs.heading, summary.CompassHeading, summary.compassHeading)),
    variation: variation.value,
    variationDirection: direction === 'E' ? 'E' : 'W',
  };
}
