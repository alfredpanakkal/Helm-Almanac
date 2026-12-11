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
