export function matchesRestoredCorrectionContext(
  restored: Record<string, unknown> | null | undefined,
  current: Record<string, unknown>,
  fields: string[],
): boolean {
  return Boolean(restored) && fields.every(field => restored?.[field] === current[field]);
}

/** True when a saved refraction field contains a value, including zero. */
export function hasRestoredRefractionOverride(inputs: Record<string, unknown>): boolean {
  const value = inputs.refractionMinutes;
  return value !== undefined && value !== null && String(value).trim() !== '';
}
