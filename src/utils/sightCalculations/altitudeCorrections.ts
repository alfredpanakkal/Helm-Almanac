import {
  AdditionalAltitudeCorrection,
  AltitudeCorrectionEntry,
  AltitudeCorrectionWarning,
  CorrectedSextantAltitude,
  CorrectSextantAltitudeInput,
  SightBodyKind,
} from './types';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const ARC_MINUTES_PER_DEGREE = 60;

function assertRange(name: string, value: number, minimum: number, maximum: number): void {
  if (!Number.isFinite(value) || value < minimum || value > maximum) {
    throw new RangeError(name + ' must be a finite value between ' + minimum + ' and ' + maximum + '.');
  }
}

function validateSource(source: string): asserts source is 'manual' | 'nautical-almanac' {
  if (source !== 'manual' && source !== 'nautical-almanac') {
    throw new RangeError('Correction source must be manual or nautical-almanac.');
  }
}

function validateAdditionalCorrections(corrections: AdditionalAltitudeCorrection[] | undefined): void {
  if (corrections === undefined) return;
  if (!Array.isArray(corrections) || corrections.length > 10) {
    throw new RangeError('At most 10 additional altitude corrections are supported.');
  }

  for (const correction of corrections) {
    if (!correction || typeof correction.label !== 'string' || correction.label.trim().length === 0 ||
        correction.label.length > 80) {
      throw new RangeError('Each additional correction must have a label of 1 to 80 characters.');
    }
    assertRange('Additional correction', correction.valueMinutes, -120, 120);
    validateSource(correction.source);
  }
}

function validateBodyAndLimb(input: CorrectSextantAltitudeInput): void {
  const validBodies: SightBodyKind[] = ['sun', 'moon', 'star', 'planet'];
  if (!validBodies.includes(input.body)) {
    throw new RangeError('Celestial body must be Sun, Moon, star or planet.');
  }

  const validLimbs = ['lower', 'upper', 'center', 'not-applicable'];
  if (!validLimbs.includes(input.limb)) {
    throw new RangeError('Invalid limb selection.');
  }

  if (input.body === 'star') {
    if (input.limb !== 'not-applicable') {
      throw new RangeError('Star sights must use limb not-applicable.');
    }
    if (input.horizontalParallaxMinutes !== undefined ||
        input.horizontalParallaxSource !== undefined ||
        input.parallaxCorrection !== undefined) {
      throw new RangeError('Parallax correction is not accepted for navigational star sights.');
    }
    if (input.semidiameter !== undefined) {
      throw new RangeError('Semidiameter correction is not applicable to star sights.');
    }
    return;
  }

  if (input.body === 'sun' || input.body === 'moon') {
    if (input.limb !== 'lower' && input.limb !== 'upper' && input.limb !== 'center') {
      throw new RangeError('Sun and Moon sights must specify lower limb, upper limb or centre.');
    }
    if (input.limb === 'center' && input.semidiameter !== undefined) {
      throw new RangeError('Do not apply semidiameter when the centre is observed.');
    }
    if ((input.limb === 'lower' || input.limb === 'upper') && !input.semidiameter) {
      throw new RangeError('A Nautical Almanac or manual semidiameter is required for a limb sight.');
    }
    if (input.body === 'moon' && (input.limb === 'lower' || input.limb === 'upper') &&
        input.horizontalParallaxMinutes === undefined) {
      throw new RangeError('Moon limb sights require horizontal parallax to calculate semidiameter augmentation.');
    }
  }

  if (input.body === 'planet') {
    if (input.limb !== 'center' && input.limb !== 'not-applicable') {
      throw new RangeError('Planet sights must use centre or not-applicable limb selection.');
    }
    if (input.semidiameter !== undefined) {
      throw new RangeError('Planet semidiameter and phase corrections must be supplied as an explicit additional correction.');
    }
  }

  if (input.horizontalParallaxMinutes !== undefined && input.horizontalParallaxSource === undefined) {
    throw new RangeError('Horizontal parallax source must be identified as computed, manual or Nautical Almanac.');
  }
  if (input.horizontalParallaxMinutes !== undefined) {
    correctionSource(input.horizontalParallaxSource!);
    if (input.body === 'moon' && input.horizontalParallaxMinutes <= 0) {
      throw new RangeError('Moon horizontal parallax must be greater than zero.');
    }
  }
  if (input.horizontalParallaxMinutes === undefined && input.horizontalParallaxSource !== undefined) {
    throw new RangeError('Horizontal parallax source cannot be supplied without a horizontal parallax value.');
  }
  if (input.parallaxCorrection !== undefined && input.horizontalParallaxMinutes !== undefined) {
    throw new RangeError('Supply either a direct parallax-in-altitude correction or horizontal parallax, not both.');
  }
}

function calculateDipMinutes(heightOfEyeMeters: number): number {
  // Standard marine dip approximation: 1.76 × sqrt(height in metres), subtracted.
  return heightOfEyeMeters === 0 ? 0 : -1.76 * Math.sqrt(heightOfEyeMeters);
}

/**
 * Bennett's apparent-altitude formula. Returns a positive refraction magnitude
 * in arcminutes; the caller applies it as a negative altitude correction.
 * Standard atmosphere is scaled by observed pressure and temperature.
 */
export function calculateRefractionMagnitudeMinutes(
  apparentAltitudeDegrees: number,
  pressureHpa = 1010,
  temperatureCelsius = 10,
): number {
  assertRange('Apparent altitude for refraction', apparentAltitudeDegrees, -1, 90);
  assertRange('Atmospheric pressure', pressureHpa, 800, 1100);
  assertRange('Air temperature', temperatureCelsius, -80, 60);

  if (apparentAltitudeDegrees >= 89.9) return 0;

  const denominator = apparentAltitudeDegrees + 4.4;
  if (Math.abs(denominator) < 1e-9) {
    throw new RangeError('Refraction formula is undefined at this apparent altitude.');
  }

  const argumentDegrees = apparentAltitudeDegrees + 7.31 / denominator;
  const tangent = Math.tan(argumentDegrees * DEG_TO_RAD);
  if (!Number.isFinite(tangent) || tangent <= 0) {
    throw new RangeError('Refraction is undefined for this apparent altitude.');
  }

  const standardMagnitude = 1 / tangent;
  const atmosphereScale = (pressureHpa / 1010) * (283 / (273 + temperatureCelsius));
  return Math.max(0, standardMagnitude * atmosphereScale);
}

/**
 * Parallax in altitude from horizontal parallax and apparent altitude:
 * sin(PA) = sin(HP) × cos(Ha). HP and PA are angular quantities.
 */
export function calculateParallaxInAltitudeMinutes(
  horizontalParallaxMinutes: number,
  apparentAltitudeDegrees: number,
): number {
  assertRange('Horizontal parallax', horizontalParallaxMinutes, 0, 120);
  assertRange('Apparent altitude for parallax', apparentAltitudeDegrees, -90, 90);

  const hpRadians = (horizontalParallaxMinutes / 60) * DEG_TO_RAD;
  const altitudeRadians = apparentAltitudeDegrees * DEG_TO_RAD;
  const sinParallax = Math.sin(hpRadians) * Math.cos(altitudeRadians);
  return Math.asin(Math.max(-1, Math.min(1, sinParallax))) * RAD_TO_DEG * ARC_MINUTES_PER_DEGREE;
}


/**
 * Calculates lunar semidiameter augmentation from geocentric SD, horizontal
 * parallax and apparent altitude. Uses sin(s') = sin(s) cos(h) / cos(h + p),
 * where p is parallax in altitude and s' is the topocentric semidiameter.
 */
export function calculateMoonSemidiameterAugmentationMinutes(
  semidiameterMinutes: number,
  horizontalParallaxMinutes: number,
  apparentAltitudeDegrees: number,
): number {
  assertRange('Moon semidiameter', semidiameterMinutes, 0.0001, 60);
  assertRange('Moon horizontal parallax', horizontalParallaxMinutes, 0.0001, 120);
  assertRange('Apparent altitude for lunar augmentation', apparentAltitudeDegrees, -1, 90);

  const hpRadians = (horizontalParallaxMinutes / ARC_MINUTES_PER_DEGREE) * DEG_TO_RAD;
  const altitudeRadians = apparentAltitudeDegrees * DEG_TO_RAD;
  const parallaxRadians = Math.asin(Math.sin(hpRadians) * Math.cos(altitudeRadians));
  const geocentricAltitudeRadians = altitudeRadians + parallaxRadians;

  const distanceRatio = apparentAltitudeDegrees >= 89.999999
    ? 1 / (1 - Math.sin(hpRadians))
    : Math.cos(altitudeRadians) / Math.cos(geocentricAltitudeRadians);
  const sinTopocentricSemidiameter =
    Math.sin((semidiameterMinutes / ARC_MINUTES_PER_DEGREE) * DEG_TO_RAD) * distanceRatio;

  if (!Number.isFinite(sinTopocentricSemidiameter) ||
      sinTopocentricSemidiameter < 0 ||
      sinTopocentricSemidiameter > 1) {
    throw new RangeError('Lunar semidiameter augmentation is outside the valid geometric range.');
  }

  const topocentricSemidiameterMinutes =
    Math.asin(sinTopocentricSemidiameter) * RAD_TO_DEG * ARC_MINUTES_PER_DEGREE;
  return Math.max(0, topocentricSemidiameterMinutes - semidiameterMinutes);
}

function addCorrection(
  corrections: AltitudeCorrectionEntry[],
  kind: AltitudeCorrectionEntry['kind'],
  label: string,
  valueMinutes: number,
  source: AltitudeCorrectionEntry['source'],
  note?: string,
): void {
  if (!Number.isFinite(valueMinutes)) {
    throw new RangeError(label + ' correction must be finite.');
  }
  corrections.push({ kind, label, valueMinutes: Object.is(valueMinutes, -0) ? 0 : valueMinutes, source, note });
}

function correctionSource(source: AltitudeCorrectionEntry['source']): AltitudeCorrectionEntry['source'] {
  if (source !== 'computed' && source !== 'manual' && source !== 'nautical-almanac') {
    throw new RangeError('Correction source must be computed, manual or nautical-almanac.');
  }
  return source;
}

/**
 * Converts sextant altitude (Hs) to observed altitude (Ho).
 *
 * Hs → Ha: index correction + dip.
 * Ha → Ho: refraction + parallax in altitude + semidiameter + additional corrections.
 *
 * Bennett refraction is explicitly labelled as an approximation. Supply the
 * applicable Nautical Almanac correction to use a tabular value instead.
 */
export function correctSextantAltitude(
  input: CorrectSextantAltitudeInput,
): CorrectedSextantAltitude {
  if (!input || typeof input !== 'object') {
    throw new RangeError('Sight altitude correction input is required.');
  }
  validateBodyAndLimb(input);
  const convention = input.correctionConvention ?? 'us';
  if (convention !== 'us' && convention !== 'uk') throw new RangeError('Correction convention must be us or uk.');
  if (input.planetParallaxApplicable !== undefined &&
      (input.body !== 'planet' || typeof input.planetParallaxApplicable !== 'boolean')) {
    throw new RangeError('Planet parallax applicability must be a boolean supplied only for planet sights.');
  }
  if (convention === 'uk' && input.body === 'planet' && input.planetParallaxApplicable === undefined) {
    throw new RangeError('UK planet sights must explicitly identify whether parallax applies (Venus/Mars: yes; Jupiter/Saturn: no).');
  }
  if (convention === 'uk' && input.body === 'planet' && input.planetParallaxApplicable === true &&
      (input.horizontalParallaxMinutes === undefined || input.horizontalParallaxMinutes <= 0) && input.parallaxCorrection === undefined) {
    throw new RangeError('UK Venus/Mars sights require positive horizontal parallax or a supplied parallax-in-altitude correction.');
  }
  if (convention === 'uk' && input.body === 'sun' &&
      (input.horizontalParallaxMinutes === undefined || input.horizontalParallaxMinutes <= 0) && input.parallaxCorrection === undefined) {
    throw new RangeError('UK Sun sights require positive horizontal parallax or a supplied parallax-in-altitude correction.');
  }
  if (convention === 'uk' && input.body === 'planet' &&
      input.planetParallaxApplicable === false && input.parallaxCorrection?.valueMinutes !== undefined &&
      input.parallaxCorrection.valueMinutes !== 0) {
    throw new RangeError('The UK correction convention does not apply parallax to Jupiter or Saturn.');
  }

  assertRange('Sextant altitude', input.hsDegrees, 0, 90);
  assertRange('Index correction', input.indexCorrectionMinutes, -120, 120);
  assertRange('Height of eye', input.heightOfEyeMeters, 0, 200);

  const pressure = input.pressureHpa ?? 1010;
  const temperature = input.temperatureCelsius ?? 10;
  assertRange('Atmospheric pressure', pressure, 800, 1100);
  assertRange('Air temperature', temperature, -80, 60);

  if (input.horizontalParallaxMinutes !== undefined) {
    assertRange('Horizontal parallax', input.horizontalParallaxMinutes, 0, 120);
  }
  if (input.semidiameter) {
    assertRange('Semidiameter magnitude', input.semidiameter.magnitudeMinutes, 0.0001, 60);
    correctionSource(input.semidiameter.source);
  }
  if (input.refractionCorrection) {
    assertRange('Refraction correction', input.refractionCorrection.valueMinutes, -60, 0);
    correctionSource(input.refractionCorrection.source);
  }
  if (input.parallaxCorrection) {
    assertRange('Parallax correction', input.parallaxCorrection.valueMinutes, 0, 120);
    correctionSource(input.parallaxCorrection.source);
  }
  validateAdditionalCorrections(input.additionalCorrections);

  const warnings: AltitudeCorrectionWarning[] = [];
  const corrections: AltitudeCorrectionEntry[] = [];

  addCorrection(corrections, 'index', 'Index correction', input.indexCorrectionMinutes, 'manual',
    'Signed correction supplied for this sextant.');
  const dipMinutes = calculateDipMinutes(input.heightOfEyeMeters);
  addCorrection(corrections, 'dip', 'Dip of horizon', dipMinutes, 'computed',
    '1.76 × square root of height of eye in metres.');

  const instrumentalAndDip = input.indexCorrectionMinutes + dipMinutes;
  const haDegrees = input.hsDegrees + instrumentalAndDip / ARC_MINUTES_PER_DEGREE;
  if (!Number.isFinite(haDegrees) || haDegrees < -1 || haDegrees > 90) {
    throw new RangeError('Apparent altitude after index and dip corrections is outside the supported range.');
  }

  if (input.refractionCorrection) {
    addCorrection(corrections, 'refraction', 'Atmospheric refraction',
      input.refractionCorrection.valueMinutes, correctionSource(input.refractionCorrection.source),
      input.refractionCorrection.note ?? 'Supplied correction; negative values lower the altitude.');
  } else {
    const refractionMagnitude = calculateRefractionMagnitudeMinutes(haDegrees, pressure, temperature);
    addCorrection(corrections, 'refraction', 'Atmospheric refraction', -refractionMagnitude, 'computed',
      'Bennett apparent-altitude approximation; not a Nautical Almanac tabular value.');
    warnings.push({
      code: 'APPROXIMATE_REFRACTION',
      severity: 'warning',
      message: 'Refraction uses an empirical approximation. Use the applicable Nautical Almanac correction for a navigational result.',
    });
    if (haDegrees < 5) {
      warnings.push({
        code: 'LOW_ALTITUDE_REFRACTION',
        severity: 'warning',
        message: 'Below 5° apparent altitude, refraction is especially sensitive to local atmospheric conditions; verify against the applicable Nautical Almanac correction.',
      });
    }
    if (input.pressureHpa === undefined || input.temperatureCelsius === undefined) {
      const missingAtmosphereInputs = [input.pressureHpa === undefined ? 'pressure' : '', input.temperatureCelsius === undefined ? 'temperature' : ''].filter(Boolean);
      warnings.push({
        code: 'STANDARD_ATMOSPHERE_ASSUMED',
        severity: 'warning',
        message: 'Missing ' + missingAtmosphereInputs.join(' and ') + (missingAtmosphereInputs.length === 1 ? ' was' : ' were') + ' defaulted to ' + (input.pressureHpa === undefined ? '1010 hPa' : 'the supplied pressure') + ' and ' + (input.temperatureCelsius === undefined ? '10°C' : 'the supplied temperature') + '.',
      });
    }
  }

  if (input.parallaxCorrection) {
    addCorrection(corrections, 'parallax', 'Parallax in altitude',
      input.parallaxCorrection.valueMinutes, correctionSource(input.parallaxCorrection.source),
      input.parallaxCorrection.note ?? 'Supplied correction; positive values raise the altitude.');
  } else if (input.body === 'star') {
    addCorrection(corrections, 'parallax', 'Parallax in altitude', 0, 'computed',
      'Neglected for ordinary navigational stars.');
  } else if (convention === 'uk' && input.body === 'planet' && input.planetParallaxApplicable !== true) {
    addCorrection(corrections, 'parallax', 'Parallax in altitude', 0, 'computed',
      'Omitted for Jupiter and Saturn in the UK correction convention.');
  } else if (input.horizontalParallaxMinutes !== undefined) {
    const parallaxMinutes = calculateParallaxInAltitudeMinutes(input.horizontalParallaxMinutes, haDegrees);
    const parallaxInputSource = input.horizontalParallaxSource === 'nautical-almanac'
      ? 'Nautical Almanac horizontal parallax'
      : input.horizontalParallaxSource === 'computed'
        ? 'computed geocentric ephemeris distance'
        : 'manually entered horizontal parallax';
    addCorrection(corrections, 'parallax', 'Parallax in altitude', parallaxMinutes, 'computed',
      'Calculated from ' + parallaxInputSource + ' and apparent altitude.');
  } else {
    if (input.body === 'moon') {
      throw new RangeError('Moon sights require horizontal parallax or an explicit parallax-in-altitude correction.');
    }
    addCorrection(corrections, 'parallax', 'Parallax in altitude', 0, 'computed',
      'Omitted because horizontal parallax was not supplied.');
    warnings.push({
      code: 'PARALLAX_OMITTED',
      severity: 'warning',
      message: 'Parallax was omitted because no horizontal parallax or tabular correction was supplied.',
    });
  }

  if (input.body === 'sun' || input.body === 'moon') {
    if (input.limb === 'lower' || input.limb === 'upper') {
      const semidiameter = input.semidiameter!;
      const signedSemidiameter = input.limb === 'lower'
        ? semidiameter.magnitudeMinutes
        : -semidiameter.magnitudeMinutes;
      const semidiameterLabel = convention === 'uk' && input.body === 'moon'
        ? 'UK lunar semidiameter (' + input.limb + ' limb)'
        : 'Geocentric semidiameter (' + input.limb + ' limb)';
      addCorrection(corrections, 'semidiameter', semidiameterLabel,
        signedSemidiameter, correctionSource(semidiameter.source),
        semidiameter.note ?? 'Geocentric value; lower limb is added and upper limb is subtracted.');
      if (input.body === 'moon' && convention === 'us') {
        const augmentation = calculateMoonSemidiameterAugmentationMinutes(
          semidiameter.magnitudeMinutes,
          input.horizontalParallaxMinutes!,
          haDegrees,
        );
        const signedAugmentation = input.limb === 'lower' ? augmentation : -augmentation;
        addCorrection(corrections, 'semidiameter', 'Lunar semidiameter augmentation',
          signedAugmentation, 'computed',
          'Calculated from geocentric semidiameter, horizontal parallax and apparent altitude.');
      }
    } else {
      addCorrection(corrections, 'semidiameter', 'Semidiameter (centre observed)', 0, 'computed',
        'No semidiameter correction when the centre is observed.');
    }
  } else {
    addCorrection(corrections, 'semidiameter', 'Semidiameter', 0, 'computed',
      'No semidiameter correction applied for this body/input mode.');
  }

  for (const additional of input.additionalCorrections ?? []) {
    addCorrection(corrections, 'additional', additional.label, additional.valueMinutes,
      correctionSource(additional.source), additional.note);
  }

  const totalCorrectionMinutes = corrections.reduce((total, correction) => total + correction.valueMinutes, 0);
  const mainCorrectionMinutes = corrections.filter(correction => correction.kind !== 'index' && correction.kind !== 'dip')
    .reduce((total, correction) => total + correction.valueMinutes, 0);
  const hoDegrees = input.hsDegrees + totalCorrectionMinutes / ARC_MINUTES_PER_DEGREE;
  if (!Number.isFinite(hoDegrees) || hoDegrees < -1 || hoDegrees > 90) {
    throw new RangeError('Observed altitude after all corrections is outside the supported range.');
  }

  return {
    hsDegrees: input.hsDegrees,
    haDegrees,
    hoDegrees,
    totalCorrectionMinutes,
    mainCorrectionMinutes,
    corrections,
    warnings,
  };
}
