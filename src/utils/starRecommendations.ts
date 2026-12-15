export interface VisibleStar {
  name: string;
  mag: number;
  alt: number;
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
