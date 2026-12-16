export interface VisibleStar {
  name: string;
  mag: number;
  alt: number;
}

export type SkyCondition =
  | 'Daylight'
  | 'Civil twilight'
  | 'Nautical twilight'
  | 'Astronomical twilight'
  | 'Astronomical darkness'
  | 'Unknown';

export type StarObservability =
  | 'Below horizon'
  | 'Daylight'
  | 'Twilight-limited'
  | 'Potentially observable'
  | 'Favourable dark-sky conditions'
  | 'Unknown';

/**
 * Classifies the sky from the Sun's geometric altitude.
 * Boundaries follow the conventional 0°, -6°, -12° and -18° twilight limits.
 */
export function getSkyCondition(sunAltitude: number): SkyCondition {
  if (!Number.isFinite(sunAltitude)) return 'Unknown';
  if (sunAltitude >= 0) return 'Daylight';
  if (sunAltitude >= -6) return 'Civil twilight';
  if (sunAltitude >= -12) return 'Nautical twilight';
  if (sunAltitude >= -18) return 'Astronomical twilight';
  return 'Astronomical darkness';
}

/**
 * Gives a conservative planning cue, not a prediction or guarantee of naked-eye visibility.
 * It uses only Sun altitude, star magnitude and star altitude; weather, haze,
 * light pollution, moonlight and observer eyesight are not modelled.
 */
export function getStarObservability(star: VisibleStar, sunAltitude: number): StarObservability {
  if (!Number.isFinite(star.alt) || !Number.isFinite(star.mag) || !Number.isFinite(sunAltitude)) {
    return 'Unknown';
  }
  if (star.alt <= 0) return 'Below horizon';
  if (sunAltitude >= 0) return 'Daylight';
  if (sunAltitude >= -6) return 'Twilight-limited';
  if (sunAltitude >= -12) return star.mag <= 0.5 ? 'Potentially observable' : 'Twilight-limited';
  if (sunAltitude >= -18) return star.mag <= 1.5 ? 'Potentially observable' : 'Twilight-limited';
  return star.mag <= 2 && star.alt >= 15
    ? 'Favourable dark-sky conditions'
    : 'Potentially observable';
}

/**
 * Returns the five brightest stars currently above the horizon.
 * Apparent magnitude is ordered ascending (more negative is brighter);
 * altitude is used only to break equal-magnitude ties.
 */
export function getRecommendedStars<T extends VisibleStar>(stars: readonly T[], limit = 5): T[] {
  if (!Number.isInteger(limit) || limit <= 0) return [];

  return stars
    .filter((star) => Number.isFinite(star.mag) && Number.isFinite(star.alt) && star.alt > 0)
    .slice()
    .sort((a, b) => a.mag - b.mag || b.alt - a.alt || a.name.localeCompare(b.name))
    .slice(0, limit);
}
