export interface QuickCompassRestoreInputs {
  body: string;
  trueBearing: string;
  gyroBearing: string;
  gyroHeading: string;
  compassHeading: string;
  variation: string;
  variationDirection: 'E' | 'W';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function firstDefined(...values: unknown[]): unknown {
  return values.find(value => value !== undefined && value !== null);
}

function asInputText(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).trim().replace(/\s*°\s*$/, '').trim();
}

function parseVariation(value: unknown): { value: string; direction?: 'E' | 'W' } {
  const displayValue = value === undefined || value === null ? '' : String(value).trim();
  if (!displayValue || /^not entered$/i.test(displayValue)) return { value: '' };

  const match = displayValue.match(/^(\d+(?:\.\d*)?|\.\d+)\s*°?\s*([EW])?$/i);
  if (match) {
    return {
      value: match[1],
      direction: match[2]?.toUpperCase() as 'E' | 'W' | undefined,
    };
  }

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
    body: asInputText(firstDefined(inputs.quickBody, inputs.body, summary.Body, summary.body)),
    trueBearing: asInputText(firstDefined(inputs.quickTrueBearing, inputs.trueBearing, inputs.bearing, summary.TrueBearing, summary.trueBearing)),
    gyroBearing: asInputText(firstDefined(inputs.quickGyroBearing, inputs.gyroBearing, summary.GyroBearing, summary.gyroBearing)),
    gyroHeading: asInputText(firstDefined(inputs.quickGyroHeading, inputs.gyroHeading, summary.GyroHeading, summary.gyroHeading)),
    compassHeading: asInputText(firstDefined(inputs.quickCompassHeading, inputs.compassHeading, inputs.heading, summary.CompassHeading, summary.compassHeading)),
    variation: variation.value,
    variationDirection: direction === 'E' ? 'E' : 'W',
  };
}
