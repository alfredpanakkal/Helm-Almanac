import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatAngle, formatNautical } from '../src/utils/formatNautical';
import { loadUserPreferences } from '../src/utils/localStore';

describe('shared angular display formatting', () => {
  it('formats coordinates as DDM by default to preserve the previous display', () => {
    assert.equal(formatNautical(51.48, true), '51° 28.8′ N');
    assert.equal(formatNautical(-33.86, true), '33° 51.6′ S');
    assert.equal(formatNautical(76.36, false), '76° 21.6′ E');
    assert.equal(formatNautical(-123.12, false), '123° 7.2′ W');
  });

  it('supports DMS, DDM and decimal degrees for coordinates', () => {
    assert.equal(formatNautical(12.582222, true, 'dms'), '12° 34′ 56″ N');
    assert.equal(formatNautical(12.582222, true, 'ddm'), '12° 34.9′ N');
    assert.equal(formatNautical(12.582222, true, 'decimal'), '12.5822° N');
  });

  it('supports all formats for signed angular values', () => {
    assert.equal(formatAngle(-12.582222, 'dms'), '−12° 34′ 56″');
    assert.equal(formatAngle(-12.582222, 'ddm'), '−12° 34.9′');
    assert.equal(formatAngle(-12.582222, 'decimal'), '−12.5822°');
  });

  it('carries rounded minutes and seconds into the degree value', () => {
    assert.equal(formatNautical(1.99999999, true, 'ddm'), '2° 0.0′ N');
    assert.equal(formatNautical(1.99999999, true, 'dms'), '2° 00′ 00″ N');
    assert.equal(formatNautical(-179.9999999, false, 'ddm'), '180° 0.0′ W');
  });

  it('preserves the hemisphere convention for zero and negative zero', () => {
    assert.equal(formatNautical(0, true, 'ddm'), '0° 0.0′ N');
    assert.equal(formatNautical(-0, false, 'ddm'), '0° 0.0′ E');
  });

  it('returns an em dash for non-finite values', () => {
    assert.equal(formatAngle(Number.NaN, 'dms'), '—');
    assert.equal(formatNautical(Number.POSITIVE_INFINITY, true, 'ddm'), '—');
  });
});


describe('angular display preference migration', () => {
  it('maps the legacy dms preference to DDM so existing displays do not change', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const storage = { value: JSON.stringify({ coordinateFormat: 'dms' }), getItem() { return this.value; }, setItem(_key: string, value: string) { this.value = value; } };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    try {
      assert.equal(loadUserPreferences().coordinateFormat, 'ddm');
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });

  it('keeps an explicitly selected DMS format after the preference schema upgrade', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const storage = { value: JSON.stringify({ coordinateFormat: 'dms', coordinateFormatVersion: 2 }), getItem() { return this.value; }, setItem(_key: string, value: string) { this.value = value; } };
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
    try {
      assert.equal(loadUserPreferences().coordinateFormat, 'dms');
    } finally {
      if (original) Object.defineProperty(globalThis, 'localStorage', original);
      else delete (globalThis as typeof globalThis & { localStorage?: Storage }).localStorage;
    }
  });
});
