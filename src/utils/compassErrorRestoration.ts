export interface QuickCompassRestoreInputs {
  body: string;
  trueBearing: string;
  gyroBearing: string;
  gyroHeading: string;
  compassHeading: string;
  variation: string;
  variationDirection: 'E' | 'W';
}

export function normalizeQuickCompassRestoreInputs(
  inputs: Record<string, unknown>,
): QuickCompassRestoreInputs {
  const asText = (value: unknown) => value === undefined || value === null ? '' : String(value);
  const direction = inputs.quickVariationDirection ?? inputs.variationDirection;
  return {
    body: asText(inputs.quickBody ?? inputs.body),
    trueBearing: asText(inputs.quickTrueBearing ?? inputs.trueBearing ?? inputs.bearing),
    gyroBearing: asText(inputs.quickGyroBearing ?? inputs.gyroBearing),
    gyroHeading: asText(inputs.quickGyroHeading ?? inputs.gyroHeading),
    compassHeading: asText(inputs.quickCompassHeading ?? inputs.compassHeading ?? inputs.heading),
    variation: asText(inputs.quickVariation ?? inputs.variation),
    variationDirection: direction === 'E' ? 'E' : 'W',
  };
}
