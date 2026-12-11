export function parseLocalTimeToMinutes(value: string): number | null {
  const match = /^(?:([01]\d|2[0-3])):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Returns the shortest difference between two clock times, including across midnight. */
export function circularMinuteDifference(actual: number | null, reference: number): number | null {
  if (actual === null || !Number.isInteger(actual) || actual < 0 || actual >= 1440 || !Number.isInteger(reference) || reference < 0 || reference >= 1440) return null;
  const difference = Math.abs(actual - reference);
  return Math.min(difference, 1440 - difference);
}

export function averageOrNull(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function maximumOrNull(values: number[]): number | null {
  return values.length === 0 ? null : Math.max(...values);
}
