import { isValidObserverCoordinates } from './inputValidation';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const clampUnit = (value: number) => Math.max(-1, Math.min(1, value));
const normalize360 = (value: number) => ((value % 360) + 360) % 360;

export type HorizonEvent = 'rising' | 'setting';

export interface AmplitudeGeometry {
  sinAmplitude: number;
  signedAmplitude: number;
  amplitudeDegrees: number;
  hourAngle: number;
  trueAzimuth: number;
}

/** True-horizon amplitude: sin(A) = sin(dec) / cos(latitude). */
export function calculateTrueAmplitude(
  latitude: number,
  declination: number,
  event: HorizonEvent
): AmplitudeGeometry {
  if (event !== 'rising' && event !== 'setting') {
    throw new RangeError('Horizon event must be rising or setting.');
  }
  if (!Number.isFinite(latitude) || Math.abs(latitude) >= 90 - 1e-8) {
    throw new RangeError('Amplitude is undefined at or near the geographic poles.');
  }
  if (!Number.isFinite(declination) || Math.abs(declination) > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }

  const latRad = latitude * DEG_TO_RAD;
  const decRad = declination * DEG_TO_RAD;
  const sinAmplitude = Math.sin(decRad) / Math.cos(latRad);

  // At |sin A| = 1 the body only grazes the horizon; there is no distinct rise/set.
  if (!Number.isFinite(sinAmplitude) || Math.abs(sinAmplitude) >= 1 - 1e-12) {
    throw new RangeError('The body has no distinct rising or setting event at this latitude.');
  }

  const signedAmplitude = Math.asin(clampUnit(sinAmplitude)) * RAD_TO_DEG;
  const amplitudeDegrees = Math.abs(signedAmplitude);
  const hourAngle = Math.acos(clampUnit(-Math.tan(latRad) * Math.tan(decRad))) * RAD_TO_DEG;
  const trueAzimuth = normalize360(
    event === 'rising'
      ? (declination >= 0 ? 90 - amplitudeDegrees : 90 + amplitudeDegrees)
      : (declination >= 0 ? 270 + amplitudeDegrees : 270 - amplitudeDegrees)
  );

  return { sinAmplitude, signedAmplitude, amplitudeDegrees, hourAngle, trueAzimuth };
}

export interface AzimuthABCGeometry {
  lha: number;
  p: number;
  aMagnitude: number;
  aName: 'N' | 'S';
  bMagnitude: number;
  bName: 'N' | 'S';
  cMagnitude: number;
  cName: 'N' | 'S' | null;
  azAngle: number;
  trueAzimuth: number;
}

/** A-B-C scientific-calculator method, with East-positive longitude and true azimuth clockwise from North. */
export function calculateAzimuthABC(
  latitude: number,
  longitude: number,
  gha: number,
  declination: number
): AzimuthABCGeometry {
  if (!isValidObserverCoordinates(latitude, longitude) || Math.abs(latitude) >= 90 - 1e-8) {
    throw new RangeError('Azimuth by the A-B-C method requires valid coordinates away from the geographic poles.');
  }
  if (!Number.isFinite(gha) || gha < 0 || gha > 360) {
    throw new RangeError('GHA must be between 0° and 360°.');
  }
  if (!Number.isFinite(declination) || Math.abs(declination) > 90) {
    throw new RangeError('Declination must be between −90° and +90°.');
  }

  const lha = normalize360(gha + longitude);
  const p = lha > 180 ? 360 - lha : lha;
  const pRad = p * DEG_TO_RAD;
  if (Math.abs(Math.sin(pRad)) < 1e-10) {
    throw new RangeError('Azimuth is undefined on the meridian for this A-B-C method.');
  }

  const latRad = latitude * DEG_TO_RAD;
  const decRad = declination * DEG_TO_RAD;
  const aMagnitude = Math.abs(Math.tan(latRad) / Math.tan(pRad));
  const bMagnitude = Math.abs(Math.tan(decRad) / Math.sin(pRad));
  const aName: 'N' | 'S' = (lha < 90 || lha > 270)
    ? (latitude >= 0 ? 'S' : 'N')
    : (latitude >= 0 ? 'N' : 'S');
  const bName: 'N' | 'S' = declination >= 0 ? 'N' : 'S';
  const sameName = aName === bName;
  const cMagnitude = sameName
    ? aMagnitude + bMagnitude
    : Math.abs(aMagnitude - bMagnitude);
  const cName: 'N' | 'S' | null = cMagnitude < 1e-12
    ? null
    : sameName ? aName : (aMagnitude >= bMagnitude ? aName : bName);
  const azSuffix = lha > 180 ? 'E' : 'W';

  // C = 0 is the equatorial/prime-vertical case: the bearing is due East or West.
  const azAngle = cName === null
    ? 90
    : Math.atan(Math.abs(1 / (cMagnitude * Math.cos(latRad)))) * RAD_TO_DEG;
  const trueAzimuth = cName === null
    ? (azSuffix === 'E' ? 90 : 270)
    : normalize360(
        cName === 'N'
          ? (azSuffix === 'E' ? azAngle : 360 - azAngle)
          : (azSuffix === 'E' ? 180 - azAngle : 180 + azAngle)
      );

  if (![aMagnitude, bMagnitude, cMagnitude, azAngle, trueAzimuth].every(Number.isFinite)) {
    throw new RangeError('Azimuth is undefined for these latitude, declination and hour-angle values.');
  }

  return { lha, p, aMagnitude, aName, bMagnitude, bName, cMagnitude, cName, azAngle, trueAzimuth };
}

/** Zenith distance from the P-Z-X spherical triangle (PZ = co-latitude, PX = polar distance). */
export function calculatePzxZenithDistance(
  latitude: number,
  declination: number,
  pAngle: number
): number {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(declination) || Math.abs(declination) > 90 ||
      !Number.isFinite(pAngle) || pAngle < 0 || pAngle > 180) {
    throw new RangeError('PZX inputs must be valid latitude, declination and polar angle values.');
  }

  const hemisphere = latitude >= 0 ? 1 : -1;
  const colatitude = (90 - Math.abs(latitude)) * DEG_TO_RAD;
  const polarDistance = (90 - declination * hemisphere) * DEG_TO_RAD;
  const angle = pAngle * DEG_TO_RAD;
  const cosZenithDistance =
    Math.cos(colatitude) * Math.cos(polarDistance) +
    Math.sin(colatitude) * Math.sin(polarDistance) * Math.cos(angle);

  return Math.acos(clampUnit(cosZenithDistance)) * RAD_TO_DEG;
}

export type Vector3 = [number, number, number];

function normalizeVector(vector: Vector3): Vector3 {
  const length = Math.hypot(...vector);
  if (length < 1e-12) throw new RangeError('Cannot normalize a zero-length vector.');
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

/** Spherical interpolation for unit vectors, including stable handling of antipodal endpoints. */
export function slerpUnitVectors(start: Vector3, end: Vector3, fraction: number): Vector3 {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 1 ||
      !start.every(Number.isFinite) || !end.every(Number.isFinite)) {
    throw new RangeError('Spherical interpolation requires finite vectors and a fraction from 0 to 1.');
  }

  const a = normalizeVector(start);
  const b = normalizeVector(end);
  const cosine = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const angle = Math.acos(cosine);

  if (angle < 1e-8) {
    return normalizeVector([
      a[0] * (1 - fraction) + b[0] * fraction,
      a[1] * (1 - fraction) + b[1] * fraction,
      a[2] * (1 - fraction) + b[2] * fraction
    ]);
  }

  if (Math.PI - angle < 1e-8) {
    // Antipodal endpoints have no unique great-circle arc; choose a stable perpendicular plane.
    const reference: Vector3 = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const axis = normalizeVector([
      a[1] * reference[2] - a[2] * reference[1],
      a[2] * reference[0] - a[0] * reference[2],
      a[0] * reference[1] - a[1] * reference[0]
    ]);
    const theta = Math.PI * fraction;
    return normalizeVector([
      a[0] * Math.cos(theta) + axis[0] * Math.sin(theta),
      a[1] * Math.cos(theta) + axis[1] * Math.sin(theta),
      a[2] * Math.cos(theta) + axis[2] * Math.sin(theta)
    ]);
  }

  const sine = Math.sin(angle);
  const startWeight = Math.sin((1 - fraction) * angle) / sine;
  const endWeight = Math.sin(fraction * angle) / sine;
  return normalizeVector([
    a[0] * startWeight + b[0] * endWeight,
    a[1] * startWeight + b[1] * endWeight,
    a[2] * startWeight + b[2] * endWeight
  ]);
}
