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

/** Aggregate only finite measurements; invalid outputs must not poison summaries. */
export function averageOrNull(values: number[]): number | null {
  const validValues = values.filter(Number.isFinite);
  return validValues.length === 0 ? null : validValues.reduce((sum, value) => sum + value, 0) / validValues.length;
}

export function maximumOrNull(values: number[]): number | null {
  const validValues = values.filter(Number.isFinite);
  return validValues.length === 0 ? null : Math.max(...validValues);
}


/** Returns the absolute angular difference in arcminutes; GHA uses the shortest arc. */
export function calculateAngularDifferenceArcminutes(
  computed: number,
  reference: number,
  parameter: 'gha' | 'dec'
): number | null {
  if (!Number.isFinite(computed) || !Number.isFinite(reference)) return null;
  if (parameter === 'gha') {
    if (computed < 0 || computed >= 360 || reference < 0 || reference >= 360) return null;
    const difference = Math.abs(computed - reference);
    return Math.min(difference, 360 - difference) * 60;
  }
  if (computed < -90 || computed > 90 || reference < -90 || reference > 90) return null;
  return Math.abs(computed - reference) * 60;
}


/** True when two observer settings represent the same instant for celestial calculations. */
export function sameCalculationInstant(
  first: { date: string; time: string; timezone: number },
  second: { date: string; time: string; timezone: number }
): boolean {
  return first.date === second.date && first.time === second.time && first.timezone === second.timezone;
}


export type AccuracyBody = 'sun' | 'moon' | 'aries' | 'venus';

/** Aries comparisons always use GHA, regardless of the previously selected factor. */
export function getAccuracyParameter(body: AccuracyBody, selected: 'gha' | 'dec'): 'gha' | 'dec' {
  return body === 'aries' ? 'gha' : selected;
}

/** Parses a decimal GHA or declination reference without treating blank input as zero. */
export function parseAngularReferenceValue(value: string, parameter: 'gha' | 'dec'): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  if (parameter === 'gha' && (parsed < 0 || parsed >= 360)) return null;
  if (parameter === 'dec' && (parsed < -90 || parsed > 90)) return null;
  return parsed;
}
