const ASTRONOMICAL_UNIT_KM = 149_597_870.7;
const EARTH_EQUATORIAL_RADIUS_KM = 6_378.1366;
const SUN_RADIUS_KM = 695_700;
const MOON_MEAN_RADIUS_KM = 1_737.4;
const RADIANS_TO_ARCMINUTES = 180 * 60 / Math.PI;

export interface AutomaticSightCorrections {
  horizontalParallaxMinutes: number;
  semidiameterMinutes?: number;
}

type EphemerisBody = 'sun' | 'moon' | 'venus' | 'mars' | 'jupiter' | 'saturn';

/** Geocentric horizontal parallax using the adopted Earth equatorial radius. */
export function calculateHorizontalParallaxMinutes(distanceAu: number): number {
  if (!Number.isFinite(distanceAu) || distanceAu <= 0) {
    throw new RangeError('Geocentric distance must be finite and greater than zero.');
  }
  const distanceKm = distanceAu * ASTRONOMICAL_UNIT_KM;
  const ratio = EARTH_EQUATORIAL_RADIUS_KM / distanceKm;
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio >= 1) {
    throw new RangeError('Geocentric distance is outside the valid horizontal-parallax range.');
  }
  return Math.asin(ratio) * RADIANS_TO_ARCMINUTES;
}

/** Geocentric angular semidiameter from the adopted spherical body radius. */
export function calculateGeocentricSemidiameterMinutes(
  body: 'sun' | 'moon',
  distanceAu: number,
): number {
  if (!Number.isFinite(distanceAu) || distanceAu <= 0) {
    throw new RangeError('Geocentric distance must be finite and greater than zero.');
  }
  const radiusKm = body === 'sun' ? SUN_RADIUS_KM : MOON_MEAN_RADIUS_KM;
  const ratio = radiusKm / (distanceAu * ASTRONOMICAL_UNIT_KM);
  if (!Number.isFinite(ratio) || ratio <= 0 || ratio >= 1) {
    throw new RangeError('Geocentric distance is outside the valid semidiameter range.');
  }
  return Math.asin(ratio) * RADIANS_TO_ARCMINUTES;
}

/**
 * Derives corrections from geocentric centre-to-centre ephemeris distance.
 * SD is supplied only for Sun/Moon limb sights. Planet sights observe the
 * centre of light; their small geocentric HP is still calculated.
 */
export function getAutomaticSightCorrections(
  body: EphemerisBody,
  distanceAu: number,
): AutomaticSightCorrections {
  const horizontalParallaxMinutes = calculateHorizontalParallaxMinutes(distanceAu);
  if (body === 'sun' || body === 'moon') {
    return {
      horizontalParallaxMinutes,
      semidiameterMinutes: calculateGeocentricSemidiameterMinutes(body, distanceAu),
    };
  }
  return { horizontalParallaxMinutes };
}


/**
 * UK geometric lunar semidiameter relation, with HP and SD in arcminutes.
 * The caller supplies the same HP value used for the lunar parallax correction.
 */
export function calculateUkMoonSemidiameterMinutes(horizontalParallaxMinutes: number): number {
  if (!Number.isFinite(horizontalParallaxMinutes) ||
      horizontalParallaxMinutes <= 0 || horizontalParallaxMinutes > 120) {
    throw new RangeError('Moon horizontal parallax must be finite and greater than zero.');
  }
  return 0.2724 * horizontalParallaxMinutes;
}
