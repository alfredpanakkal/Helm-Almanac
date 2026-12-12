export type SightBodyKind = 'sun' | 'moon' | 'star' | 'planet';
export type SightLimb = 'lower' | 'upper' | 'center' | 'not-applicable';
export type AltitudeCorrectionSource = 'computed' | 'nautical-almanac' | 'manual';
export type SightCorrectionConvention = 'us' | 'uk';

export interface SuppliedAltitudeCorrection {
  /** Signed correction in arcminutes. */
  valueMinutes: number;
  source: 'nautical-almanac' | 'manual';
  note?: string;
}

export interface SuppliedSemidiameter {
  /** Unsigned semidiameter magnitude in arcminutes; limb determines the sign. */
  magnitudeMinutes: number;
  source: AltitudeCorrectionSource;
  note?: string;
}

export interface AdditionalAltitudeCorrection {
  label: string;
  /** Signed correction in arcminutes. */
  valueMinutes: number;
  source: 'nautical-almanac' | 'manual';
  note?: string;
}

export interface CorrectSextantAltitudeInput {
  body: SightBodyKind;
  /** US preserves the existing correction sequence; UK uses a distinct body-specific main correction. */
  correctionConvention?: SightCorrectionConvention;
  /** Required for UK planet sights: true for Venus/Mars, false for Jupiter/Saturn. */
  planetParallaxApplicable?: boolean;
  limb: SightLimb;
  hsDegrees: number;
  /** Signed instrument correction in arcminutes. */
  indexCorrectionMinutes: number;
  heightOfEyeMeters: number;
  pressureHpa?: number;
  temperatureCelsius?: number;
  /** Horizontal parallax from the applicable almanac, in arcminutes. */
  horizontalParallaxMinutes?: number;
  /** Required when horizontalParallaxMinutes is supplied. */
  horizontalParallaxSource?: AltitudeCorrectionSource;
  /** Manual or Nautical Almanac refraction correction, signed in arcminutes. */
  refractionCorrection?: SuppliedAltitudeCorrection;
  /** Manual or Nautical Almanac parallax-in-altitude correction, signed in arcminutes. */
  parallaxCorrection?: SuppliedAltitudeCorrection;
  /** Required for lower/upper limb Sun and Moon sights. Magnitude is unsigned. */
  semidiameter?: SuppliedSemidiameter;
  additionalCorrections?: AdditionalAltitudeCorrection[];
}

export interface AltitudeCorrectionEntry {
  kind: 'index' | 'dip' | 'refraction' | 'parallax' | 'semidiameter' | 'additional';
  label: string;
  /** Signed correction in arcminutes. */
  valueMinutes: number;
  source: AltitudeCorrectionSource;
  note?: string;
}

export interface AltitudeCorrectionWarning {
  code: string;
  severity: 'warning';
  message: string;
}

export interface CorrectedSextantAltitude {
  hsDegrees: number;
  haDegrees: number;
  hoDegrees: number;
  /** Sum of every signed correction, in arcminutes. */
  totalCorrectionMinutes: number;
  /** Main correction from Ha to Ho, excluding index correction and dip. */
  mainCorrectionMinutes: number;
  corrections: AltitudeCorrectionEntry[];
  warnings: AltitudeCorrectionWarning[];
}
