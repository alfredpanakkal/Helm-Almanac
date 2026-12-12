import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  toRad,
  toDeg,
  norm360,
  formatTime,
  dmsToDeg,
  degToDMS,
  formatNautical,
  getJulianDate,
  getGHAAries,
  getSunCoordinates,
  getMoonCoordinates,
  getPlanetCoordinates,
  getAltAz,
  calculateRiseSetTwilight,
  formatUTCOffset
} from '../src/utils/astronomy';
import { Body, GeoVector, Horizon, MakeTime, Observer } from 'astronomy-engine';
import { NAV_STARS } from '../src/types';

const ARCMIN_PER_DEG = 60;

function arcminDelta(computed: number, reference: number): number {
  return Math.abs(computed - reference) * ARCMIN_PER_DEG;
}

describe('angle helpers', () => {
  it('normalises angles into [0, 360)', () => {
    assert.equal(norm360(0), 0);
    assert.equal(norm360(360), 0);
    assert.equal(norm360(-360), 0);
    assert.equal(norm360(-90), 270);
    assert.equal(norm360(450), 90);
    assert.equal(norm360(-0.0001), 359.9999);
  });

  it('converts between radians and degrees', () => {
    assert.ok(Math.abs(toDeg(toRad(123.456)) - 123.456) < 1e-9);
    assert.equal(toDeg(Math.PI), 180);
  });
});

describe('formatTime', () => {
  it('formats decimal hours', () => {
    assert.equal(formatTime(12.5), '12:30');
    assert.equal(formatTime(0), '00:00');
    assert.equal(formatTime(23.999), '23:59');
  });

  it('returns an em dash for invalid input', () => {
    assert.equal(formatTime(NaN), '—');
    assert.equal(formatTime(-0.5), '—');
    assert.equal(formatTime(24), '—');
    assert.equal(formatTime(25), '—');
  });
});

describe('degree/minute/second conversion', () => {
  it('round-trips coordinates', () => {
    for (const v of [0, 12.345, 51.48, 89.999, -0.001, -33.86, -90, 90, 179.999, -179.5]) {
      const { d, m, s, sign } = degToDMS(v);
      const restored = dmsToDeg(d, m, s, sign);
      assert.ok(Math.abs(restored - v) < 1e-9, `round-trip failed for ${v}: got ${restored}`);
    }
  });

  it('keeps minutes and seconds below 60', () => {
    for (const v of [59.9999999, 89.9999999, 179.999999, 0.9999999, -59.9999999]) {
      const { m, s } = degToDMS(v);
      assert.ok(m >= 0 && m < 60, `minutes out of range for ${v}: ${m}`);
      assert.ok(s >= 0 && s < 60 + 1e-9, `seconds out of range for ${v}: ${s}`);
    }
  });

  it('applies the sign to the whole angle', () => {
    assert.equal(dmsToDeg(59, 30, 0, -1), -59.5);
    assert.equal(dmsToDeg(59, 30, 0, 1), 59.5);
    assert.equal(dmsToDeg(0, 30, 0, -1), -0.5);
  });
});

describe('formatNautical', () => {
  it('formats coordinates with decimal minutes', () => {
    assert.equal(formatNautical(51.48, true), '51° 28.8′ N');
    assert.equal(formatNautical(-33.86, true), '33° 51.6′ S');
    assert.equal(formatNautical(0, false), '0° 0.0′ E');
  });

  it('carries minutes into degrees when rounding reaches 60.0', () => {
    assert.equal(formatNautical(1.99999999, true), '2° 0.0′ N');
    assert.equal(formatNautical(59.99999999, true), '60° 0.0′ N');
    assert.equal(formatNautical(-179.9999999, false), '180° 0.0′ W');
  });

  it('keeps values just below the carry threshold unchanged', () => {
    assert.equal(formatNautical(1.998, true), '1° 59.9′ N');
  });
});

describe('getJulianDate', () => {
  it('matches the J2000.0 epoch', () => {
    assert.equal(getJulianDate('2000-01-01', '12:00:00'), 2451545.0);
    assert.equal(getJulianDate('2000-01-01', '00:00:00'), 2451544.5);
  });

  it('handles leap days and year transitions', () => {
    assert.equal(getJulianDate('2024-02-29', '00:00:00'), 2460369.5);
    assert.equal(getJulianDate('2024-03-01', '00:00:00'), 2460370.5);
    assert.equal(getJulianDate('2025-01-01', '00:00:00'), 2460676.5);
  });

  it('treats seconds as optional', () => {
    assert.equal(getJulianDate('2000-01-01', '12:00'), 2451545.0);
  });

  it('rejects invalid calendar dates and times instead of normalising them', () => {
    for (const date of ['2025-02-29', '2026-13-01', '2026-04-31', '26-01-01', '2026-1-01']) {
      assert.throws(() => getJulianDate(date, '12:00:00'), RangeError, date);
    }
    for (const time of ['24:00', '12:60', '12:00:60', '1:00', '12:00:00.1', '12:00:']) {
      assert.throws(() => getJulianDate('2026-01-01', time), RangeError, time);
    }
  });

  it('handles years below 100 correctly', () => {
    const actual = getJulianDate('0099-01-01', '00:00:00');
    const expected = MakeTime(new Date('0099-01-01T00:00:00Z')).ut + 2451545.0;
    assert.equal(actual, expected);
  });
});

describe('nautical almanac benchmarks', () => {
  it('matches USNO references for the J2000.0 epoch', () => {
    const jd = getJulianDate('2000-01-01', '12:00:00');
    const sun = getSunCoordinates(jd);
    assert.ok(arcminDelta(sun.gha, 359.178715) < 1.5, `Sun GHA off by ${arcminDelta(sun.gha, 359.178715)}'`);
    assert.ok(arcminDelta(sun.dec, -23.032432) < 1.5, `Sun Dec off by ${arcminDelta(sun.dec, -23.032432)}'`);
    assert.ok(arcminDelta(getGHAAries(jd), 280.457072) < 1.5);
  });

  it('matches USNO references for the 2026 summer solstice', () => {
    const jd = getJulianDate('2026-06-21', '12:00:00');
    const sun = getSunCoordinates(jd);
    assert.ok(arcminDelta(sun.gha, 359.545561) < 1.5, `Sun GHA off by ${arcminDelta(sun.gha, 359.545561)}'`);
    assert.ok(arcminDelta(sun.dec, 23.437851) < 1.5, `Sun Dec off by ${arcminDelta(sun.dec, 23.437851)}'`);
    assert.ok(arcminDelta(getGHAAries(jd), 89.701353) < 1.5);
  });

  it('matches USNO references for the Moon', () => {
    const moon = getMoonCoordinates(getJulianDate('2026-07-19', '07:30:00'));
    assert.ok(arcminDelta(moon.gha, 229.404669) < 1.5, `Moon GHA off by ${arcminDelta(moon.gha, 229.404669)}'`);
    assert.ok(arcminDelta(moon.dec, -3.033258) < 1.5, `Moon Dec off by ${arcminDelta(moon.dec, -3.033258)}'`);
  });

  it('matches USNO references for Venus', () => {
    const venus = getPlanetCoordinates('venus', getJulianDate('2026-10-15', '06:00:00'));
    assert.ok(arcminDelta(venus.gha, 263.042236) < 1.5, `Venus GHA off by ${arcminDelta(venus.gha, 263.042236)}'`);
    assert.ok(arcminDelta(venus.dec, -20.465857) < 1.5, `Venus Dec off by ${arcminDelta(venus.dec, -20.465857)}'`);
  });


  it('matches USNO references for all four major planets', () => {
    const jd = getJulianDate('2026-06-21', '12:00:00');
    const references = [
      ['venus', 317.376373, 19.82964],
      ['mars', 37.197428, 18.55859],
      ['jupiter', 329.35519, 20.950716],
      ['saturn', 76.175582, 3.250983]
    ] as const;

    for (const [planet, gha, dec] of references) {
      const computed = getPlanetCoordinates(planet, jd);
      assert.ok(arcminDelta(computed.gha, gha) < 1.5, `${planet} GHA differs from USNO`);
      assert.ok(arcminDelta(computed.dec, dec) < 1.5, `${planet} declination differs from USNO`);
    }
  });

  it('matches USNO Aries GHA for the lunar and Venus reference epochs', () => {
    const moonDate = getJulianDate('2026-07-19', '07:30:00');
    const venusDate = getJulianDate('2026-10-15', '06:00:00');
    assert.ok(arcminDelta(getGHAAries(moonDate), 49.614997) < 1.5);
    assert.ok(arcminDelta(getGHAAries(venusDate), 113.790096) < 1.5);
  });

  it('checks the rounded static Sirius catalogue against an independent USNO value', () => {
    // USNO CelNav API v4.0.1, 2026-06-21 12:00 UT1 at 51.48° N, 0° E.
    // This is an approximate catalogue sanity check only, not a precision benchmark.
    const sirius = NAV_STARS.find(star => star.name === 'Sirius');
    assert.ok(sirius, 'Sirius must exist in the navigation-star catalogue');
    const ariesGha = 89.7013528806279;
    const catalogueGha = norm360(ariesGha + sirius.sha);
    assert.ok(arcminDelta(catalogueGha, 348.126829) < 6);
    assert.ok(arcminDelta(sirius.dec, -16.752652) < 6);
  });});

describe('geocentric ephemeris distance', () => {
  it('exposes GeoVector distance in astronomical units without changing its vector magnitude', () => {
    const cases = [
      { name: 'Sun', body: Body.Sun, result: getSunCoordinates(getJulianDate('2026-01-01', '00:00:00')) },
      { name: 'Moon', body: Body.Moon, result: getMoonCoordinates(getJulianDate('2026-07-19', '07:30:00')) },
      { name: 'Venus', body: Body.Venus, result: getPlanetCoordinates('venus', getJulianDate('2026-10-15', '06:00:00')) },
      { name: 'Mars', body: Body.Mars, result: getPlanetCoordinates('mars', getJulianDate('2026-06-21', '12:00:00')) },
      { name: 'Jupiter', body: Body.Jupiter, result: getPlanetCoordinates('jupiter', getJulianDate('2026-06-21', '12:00:00')) },
      { name: 'Saturn', body: Body.Saturn, result: getPlanetCoordinates('saturn', getJulianDate('2026-06-21', '12:00:00')) },
    ];

    for (const item of cases) {
      const jd = item.name === 'Sun'
        ? getJulianDate('2026-01-01', '00:00:00')
        : item.name === 'Moon'
          ? getJulianDate('2026-07-19', '07:30:00')
          : item.name === 'Venus'
            ? getJulianDate('2026-10-15', '06:00:00')
            : getJulianDate('2026-06-21', '12:00:00');
      const vector = GeoVector(item.body, MakeTime(jd - 2451545.0), true);
      const expectedAu = Math.sqrt(vector.x * vector.x + vector.y * vector.y + vector.z * vector.z);
      assert.ok(Number.isFinite(item.result.distanceAu), item.name + ' distance must be finite');
      assert.ok(item.result.distanceAu > 0, item.name + ' distance must be positive');
      assert.ok(Math.abs(item.result.distanceAu - expectedAu) < 1e-12, item.name + ' distance must equal GeoVector magnitude in AU');
    }
  });

  it('keeps the Sun distance within the independent 2026 geocentric ephemeris reference range', () => {
    // JPL DE405-derived geocentric ephemeris, 2026-01-01 00:00 UTC: 0.983327 AU.
    // This is a broad model sanity check, not a precision certification.
    const sun = getSunCoordinates(getJulianDate('2026-01-01', '00:00:00'));
    assert.ok(Math.abs(sun.distanceAu - 0.983327) < 0.0001, 'Sun geocentric distance should agree within 0.0001 AU');
  });

  it('returns plausible geocentric distance ranges for the Sun and Moon', () => {
    const sun = getSunCoordinates(getJulianDate('2026-06-21', '12:00:00'));
    const moon = getMoonCoordinates(getJulianDate('2026-07-19', '07:30:00'));
    assert.ok(sun.distanceAu > 0.98 && sun.distanceAu < 1.02);
    assert.ok(moon.distanceAu > 0.0023 && moon.distanceAu < 0.0028);
  });
});

describe('USNO celestial-navigation altitude and azimuth benchmark', () => {
  it('matches the USNO Sun Hc and Zn at the equator on the 2026 solstice', () => {
    // USNO Celestial Navigation Data API:
    // https://aa.usno.navy.mil/api/celnav?date=2026-6-21&time=12:00&coords=0,0
    // Sun: Hc 66.557993°, Zn 1.048118° (rounded reference output).
    const jd = getJulianDate('2026-06-21', '12:00:00');
    const sun = getSunCoordinates(jd);
    const result = getAltAz(sun.gha, sun.dec, 0, 0);
    assert.ok(arcminDelta(result.alt, 66.557993) < 1.5, `Sun Hc differs by ${arcminDelta(result.alt, 66.557993)}′`);
    assert.ok(result.az !== null, 'azimuth should be defined away from the nadir');
    const azDelta = Math.abs(((result.az - 1.048118 + 540) % 360) - 180) * 60;
    assert.ok(azDelta < 1.5, `Sun Zn differs by ${azDelta}′`);
  });


  it('matches USNO Hc and Zn at Greenwich', () => {
    // USNO Celestial Navigation Data API v4.0.1, 2026-06-21 12:00 UT1, 51.48° N, 0° E.
    // Sun: Hc 61.955660°, Zn 179.113151°.
    const sun = getSunCoordinates(getJulianDate('2026-06-21', '12:00:00'));
    const result = getAltAz(sun.gha, sun.dec, 51.48, 0);
    assert.ok(arcminDelta(result.alt, 61.955660) < 1.5);
    assert.ok(result.az !== null);
    const azDelta = Math.abs(((result.az - 179.113151 + 540) % 360) - 180) * 60;
    assert.ok(azDelta < 1.5);
  });
});

describe('getAltAz', () => {
  const jd = getJulianDate('2026-07-22', '14:00:00');
  const sun = getSunCoordinates(jd);
  const ra = norm360(getGHAAries(jd) - sun.gha);
  const time = MakeTime(jd - 2451545.0);

  const sites: Array<[string, number, number]> = [
    ['Greenwich', 51.48, 0],
    ['Sydney', -33.86, 151.21],
    ['Cape Town', -33.92, 18.42],
    ['Papeete', -17.53, -149.57],
    ['Reykjavik', 64.14, -21.9],
    ['Ushuaia', -54.8, -68.3]
  ];

  for (const [name, lat, lon] of sites) {
    it(`matches astronomy-engine Horizon at ${name}`, () => {
      const computed = getAltAz(sun.gha, sun.dec, lat, lon);
      const truth = Horizon(time, new Observer(lat, lon, 0), ra / 15, sun.dec, null);
      assert.ok(Math.abs(computed.alt - truth.altitude) < 1e-6);
      assert.ok(computed.az !== null, 'azimuth should be defined for these ordinary sight cases');
      const azDelta = Math.abs(((computed.az - truth.azimuth + 540) % 360) - 180);
      assert.ok(azDelta < 1e-6);
    });
  }

  it('reports undefined azimuth at the nadir and finite azimuth near it', () => {
    const nadir = getAltAz(180, 0, 0, 0);
    assert.equal(nadir.alt, -90);
    assert.equal(nadir.az, null);

    const nearNadir = getAltAz(179.9999, 0, 0, 0);
    assert.ok(nearNadir.az !== null && Number.isFinite(nearNadir.az));
  });

  it('reports undefined azimuth at the exact zenith and finite azimuth near it', () => {
    const zenith = getAltAz(0, 0, 0, 0);
    assert.equal(zenith.alt, 90);
    assert.equal(zenith.az, null);

    const nearZenith = getAltAz(0.0001, 0, 0, 0);
    assert.ok(nearZenith.az !== null && Number.isFinite(nearZenith.az));
  });

  it('reports azimuth as undefined at either geographic pole', () => {
    const northPole = getAltAz(sun.gha, sun.dec, 90, 0);
    const southPole = getAltAz(sun.gha, sun.dec, -90, 0);
    assert.equal(northPole.az, null);
    assert.equal(southPole.az, null);
  });
});

describe('calculateRiseSetTwilight', () => {
  it('orders events consistently at a mid-latitude site in summer', () => {
    const r = calculateRiseSetTwilight(51.48, 0, '2026-06-21', 0);
    const events = [
      r.nauticalTwilightAM,
      r.civilTwilightAM,
      r.sunrise,
      r.merpass,
      r.sunset,
      r.civilTwilightPM,
      r.nauticalTwilightPM
    ];
    for (const value of events) {
      assert.match(value, /^\d{2}:\d{2}$/, `expected a time, got "${value}"`);
    }
    for (let i = 1; i < events.length; i++) {
      assert.ok(events[i - 1] <= events[i], `${events[i - 1]} should not follow ${events[i]}`);
    }
  });

  it('matches USNO rise, set and civil-twilight references at Cochin', () => {
    // USNO RSTT API v4.0.1: https://aa.usno.navy.mil/api/rstt/oneday?date=2026-7-19&coords=10.07,76.36&tz=5.5
    // Sunrise 06:12, upper transit 12:31, sunset 18:50, civil twilight AM 05:49 (local UTC+05:30).
    const result = calculateRiseSetTwilight(10.07, 76.36, '2026-07-19', 5.5);
    const toMinutes = (value: string) => {
      const [hours, minutes] = value.split(':').map(Number);
      return hours * 60 + minutes;
    };
    const difference = (actual: string, expected: number) => {
      const delta = Math.abs(toMinutes(actual) - expected);
      return Math.min(delta, 1440 - delta);
    };

    assert.ok(difference(result.sunrise, 6 * 60 + 12) <= 1);
    assert.ok(difference(result.merpass, 12 * 60 + 31) <= 1);
    assert.ok(difference(result.sunset, 18 * 60 + 50) <= 1);
    assert.ok(difference(result.civilTwilightAM, 5 * 60 + 49) <= 1);
  });

  it('reports no sunrise during polar night', () => {
    const r = calculateRiseSetTwilight(78.22, 15.65, '2026-12-21', 0);
    assert.equal(r.sunrise, '—');
    assert.equal(r.sunset, '—');
  });

  it('accepts exact geographic poles without shifting their latitude', () => {
    for (const latitude of [-90, 90]) {
      const result = calculateRiseSetTwilight(latitude, 0, '2026-06-21', 0);
      assert.equal(typeof result.sunrise, 'string');
      assert.equal(typeof result.sunset, 'string');
    }
  });

  it('rejects invalid observer coordinates, dates and UTC offsets', () => {
    assert.throws(() => calculateRiseSetTwilight(90.1, 0, '2026-06-21', 0), RangeError);
    assert.throws(() => calculateRiseSetTwilight(0, Number.POSITIVE_INFINITY, '2026-06-21', 0), RangeError);
    assert.throws(() => calculateRiseSetTwilight(0, 0, '2026-02-30', 0), RangeError);
    assert.throws(() => calculateRiseSetTwilight(0, 0, '2026-06-21', 14.5), RangeError);
  });

  it('normalises out-of-range longitudes', () => {
    const a = calculateRiseSetTwilight(51.48, 0, '2026-06-21', 0);
    const b = calculateRiseSetTwilight(51.48, 360, '2026-06-21', 0);
    assert.equal(a.sunrise, b.sunrise);
    assert.equal(a.sunset, b.sunset);
  });
});

describe('formatUTCOffset', () => {
  it('formats positive, negative and fractional offsets with an explicit sign', () => {
    assert.equal(formatUTCOffset(0), 'UTC+0');
    assert.equal(formatUTCOffset(5.5), 'UTC+5:30');
    assert.equal(formatUTCOffset(5.75), 'UTC+5:45');
    assert.equal(formatUTCOffset(-0.5), 'UTC-0:30');
    assert.equal(formatUTCOffset(-3.5), 'UTC-3:30');
    assert.equal(formatUTCOffset(-9.75), 'UTC-9:45');
    assert.equal(formatUTCOffset(14), 'UTC+14');
    assert.equal(formatUTCOffset(-14), 'UTC-14');
  });

  it('rejects offsets outside the supported UTC range', () => {
    assert.throws(() => formatUTCOffset(14.5), RangeError);
    assert.throws(() => formatUTCOffset(Number.NaN), RangeError);
  });
});
