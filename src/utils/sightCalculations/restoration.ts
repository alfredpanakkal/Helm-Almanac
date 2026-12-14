export function matchesRestoredCorrectionContext(
  restored: Record<string, unknown> | null | undefined,
  current: Record<string, unknown>,
  fields: string[],
): boolean {
  return Boolean(restored) && fields.every(field => restored?.[field] === current[field]);
}
