import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAV_STARS, NAV_STARS_REFERENCE } from '../src/types';

const expected: Array<[string, number, number, 1 | -1, number, number]> = [
  ['Alpheratz', 357, 34, 1, 29, 14],
  ['Ankaa', 353, 6, -1, 42, 10],
  ['Schedar', 349, 30, 1, 56, 41],
  ['Diphda', 348, 46, -1, 17, 50],
  ['Achernar', 335, 19, -1, 57, 6],
  ['Polaris', 313, 21, 1, 89, 22.6],
  ['Hamal', 327, 50, 1, 23, 35],
  ['Acamar', 315, 11, -1, 40, 12],
  ['Menkar', 314, 5, 1, 4, 12],
  ['Mirfak', 308, 26, 1, 49, 57],
  ['Aldebaran', 290, 38, 1, 16, 34],
  ['Rigel', 281, 3, -1, 8, 10],
  ['Capella', 280, 20, 1, 46, 1],
  ['Bellatrix', 278, 22, 1, 6, 22],
  ['Elnath', 278, 8, 1, 28, 38],
  ['Alnilam', 275, 36, -1, 1, 11],
  ['Betelgeuse', 270, 51, 1, 7, 25],
  ['Canopus', 263, 52, -1, 52, 43],
  ['Sirius', 258, 25, -1, 16, 45],
  ['Adhara', 255, 5, -1, 29, 0],
  ['Procyon', 244, 50, 1, 5, 9],
  ['Pollux', 243, 16, 1, 27, 58],
  ['Avior', 234, 14, -1, 59, 36],
  ['Suhail', 222, 45, -1, 43, 32],
  ['Miaplacidus', 221, 38, -1, 69, 50],
  ['Alphard', 217, 47, -1, 8, 46],
  ['Regulus', 207, 33, 1, 11, 50],
  ['Dubhe', 193, 40, 1, 61, 36],
  ['Denebola', 182, 24, 1, 14, 25],
  ['Gienah', 175, 42, -1, 17, 41],
  ['Acrux', 172, 59, -1, 63, 15],
  ['Gacrux', 171, 50, -1, 57, 16],
  ['Alioth', 166, 12, 1, 55, 49],
  ['Spica', 158, 21, -1, 11, 18],
  ['Alkaid', 152, 51, 1, 49, 11],
  ['Hadar', 148, 34, -1, 60, 30],
  ['Menkent', 147, 56, -1, 36, 30],
  ['Arcturus', 145, 47, 1, 19, 3],
  ['Rigil Kentaurus', 139, 39, -1, 60, 57],
  ['Kochab', 137, 20, 1, 74, 3],
  ['Zubenelgenubi', 136, 55, -1, 16, 9],
  ['Alphecca', 126, 3, 1, 26, 37],
  ['Antares', 112, 14, -1, 26, 29],
  ['Atria', 107, 7, -1, 69, 4],
  ['Sabik', 102, 1, -1, 15, 45],
  ['Shaula', 96, 9, -1, 37, 7],
  ['Rasalhague', 95, 57, 1, 12, 32],
  ['Eltanin', 90, 42, 1, 51, 29],
  ['Kaus Australis', 83, 31, -1, 34, 22],
  ['Vega', 80, 32, 1, 38, 48],
  ['Nunki', 75, 46, -1, 26, 16],
  ['Altair', 61, 59, 1, 8, 56],
  ['Peacock', 53, 4, -1, 56, 39],
  ['Deneb', 49, 25, 1, 45, 22],
  ['Enif', 33, 38, 1, 10, 0],
  ["Al Na'ir", 27, 31, -1, 46, 50],
  ['Fomalhaut', 15, 13, -1, 29, 29],
  ['Markab', 13, 29, 1, 15, 21],
];

const degrees = (whole: number, minutes: number) => whole + minutes / 60;

describe('USNO Air Almanac 2026 navigational-star catalogue', () => {
  it('records the annual source and coordinate precision', () => {
    assert.equal(NAV_STARS_REFERENCE.edition, 2026);
    assert.equal(NAV_STARS_REFERENCE.coordinatePrecisionArcminutes, 1);
    assert.equal(NAV_STARS_REFERENCE.polarisCoordinatePrecisionArcminutes, 0.1);
    assert.match(NAV_STARS_REFERENCE.starTableUrl, /aira26_all\.pdf/);
    assert.match(NAV_STARS_REFERENCE.polarisTableUrl, /aira26_all\.pdf/);
    assert.equal(NAV_STARS_REFERENCE.polarisTableReference, 'A157');
  });

  it('matches all 57 standard stars and the separately tabulated Polaris', () => {
    assert.equal(NAV_STARS.length, 58);
    assert.equal(expected.length, NAV_STARS.length);

    for (const [name, shaDegrees, shaMinutes, declinationSign, decDegrees, decMinutes] of expected) {
      const star = NAV_STARS.find((item) => item.name === name);
      assert.ok(star, `Missing catalogue star: ${name}`);
      const expectedSha = degrees(shaDegrees, shaMinutes);
      const expectedDec = declinationSign * degrees(decDegrees, decMinutes);
      assert.ok(Math.abs((star!.sha - expectedSha) * 60) < 0.001, `${name} SHA differs from the 2026 reference`);
      assert.ok(Math.abs((star!.dec - expectedDec) * 60) < 0.001, `${name} declination differs from the 2026 reference`);
    }
  });
});
