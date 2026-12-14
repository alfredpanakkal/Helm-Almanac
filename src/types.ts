export interface Star {
  name: string;
  sha: number; // Sidereal Hour Angle
  dec: number; // Declination (positive for North, negative for South)
  mag: number; // Magnitude
}

export interface CelestialBody {
  name: string;
  gha: number;
  dec: number;
  mag: number;
  type: 'sun' | 'moon' | 'planet' | 'star';
  alt?: number;
  az?: number;
  lha?: number;
}

export interface ObserverPosition {
  lat: number; // Decimal degrees, positive for North, negative for South
  lon: number; // Decimal degrees, positive for East, negative for West
  date: string; // YYYY-MM-DD
  time: string; // HH:MM:SS
  timezone: number; // Offset in hours (e.g., +5.5 for UTC+5:30)
}

export interface AlmanacResults {
  sunrise: string;
  sunset: string;
  merpass: string;
  civilTwilightAM: string;
  civilTwilightPM: string;
  nauticalTwilightAM: string;
  nauticalTwilightPM: string;
  moonrise: string;
  moonset: string;
  moonPhase: string;
}

export type PositionSource = 'GPS' | 'MANUAL' | 'ESTIMATED' | 'IMPORTED';

export interface SavedPosition {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  timezone: number;
  source: PositionSource;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CalculationType = 'almanac' | 'compass' | 'sight' | 'star';

export interface SavedCalculation {
  id: string;
  title: string;
  type: CalculationType;
  dateTime: string;
  observerPosition: {
    lat: number;
    lon: number;
    timezone?: number;
  };
  inputParameters: Record<string, any>;
  resultSummary: Record<string, any> | string;
  notes?: string;
  createdAt: string;
  updatedAt: string;

}

export interface RecentHistoryItem {
  id: string;
  title: string;
  type: CalculationType;
  summary: string;
  timestamp: string;
  observerPosition?: {
    lat: number;
    lon: number;
  };
}

export interface VesselProfile {
  id: string;
  name: string;
  imo?: string;
  mmsi?: string;
  callSign?: string;
  length?: number; // meters
  beam?: number; // meters
  draft?: number; // meters
  notes?: string;
  createdAt: string;
  updatedAt: string;

}

export type AngularDisplayFormat = 'dms' | 'ddm' | 'decimal';

export interface UserPreferences {
  theme: 'system' | 'light' | 'dark';
  units: 'nautical' | 'metric' | 'imperial';
  timeFormat: '24h' | '12h';
  coordinateFormat: AngularDisplayFormat;
  /** Version 2 distinguishes the new DMS option from the legacy DDM-labelled `dms` value. */
  coordinateFormatVersion?: 2;
  defaultTab: string;
  defaultPosition?: {
    lat: number;
    lon: number;
    timezone: number;
  };
  updatedAt: string;
}

/**
 * Rounded static SHA/declination values. The source epoch and proper-motion metadata are not stored,
 * so these are approximate chart/selection values, not date-specific almanac coordinates or benchmarks.
 */
export const NAV_STARS: Star[] = [
  { name: "Alpheratz", sha: 357.6, dec: 29.1, mag: 2.1 },
  { name: "Ankaa", sha: 353.2, dec: -42.3, mag: 2.4 },
  { name: "Schedar", sha: 349.7, dec: 56.5, mag: 2.2 },
  { name: "Diphda", sha: 349.0, dec: -17.9, mag: 2.0 },
  { name: "Achernar", sha: 335.4, dec: -57.2, mag: 0.5 },
  { name: "Polaris", sha: 316.0, dec: 89.4, mag: 2.0 },
  { name: "Hamal", sha: 327.9, dec: 23.5, mag: 2.0 },
  { name: "Acamar", sha: 315.2, dec: -40.3, mag: 3.1 },
  { name: "Menkar", sha: 314.2, dec: 4.1, mag: 2.5 },
  { name: "Mirfak", sha: 308.6, dec: 49.9, mag: 1.8 },
  { name: "Aldebaran", sha: 290.6, dec: 16.5, mag: 0.9 },
  { name: "Rigel", sha: 281.3, dec: -8.2, mag: 0.1 },
  { name: "Capella", sha: 280.6, dec: 46.0, mag: 0.1 },
  { name: "Bellatrix", sha: 278.7, dec: 6.3, mag: 1.6 },
  { name: "Elnath", sha: 278.4, dec: 28.6, mag: 1.7 },
  { name: "Alnilam", sha: 276.0, dec: -1.2, mag: 1.7 },
  { name: "Betelgeuse", sha: 270.9, dec: 7.4, mag: 0.5 },
  { name: "Canopus", sha: 263.9, dec: -52.7, mag: -0.7 },
  { name: "Sirius", sha: 258.5, dec: -16.7, mag: -1.4 },
  { name: "Adhara", sha: 255.2, dec: -29.0, mag: 1.5 },
  { name: "Procyon", sha: 244.9, dec: 5.2, mag: 0.4 },
  { name: "Pollux", sha: 243.4, dec: 28.0, mag: 1.1 },
  { name: "Avior", sha: 233.9, dec: -59.5, mag: 1.9 },
  { name: "Suhail", sha: 222.2, dec: -43.4, mag: 2.2 },
  { name: "Miaplacidus", sha: 221.4, dec: -69.7, mag: 1.7 },
  { name: "Alphard", sha: 217.9, dec: -8.7, mag: 2.0 },
  { name: "Regulus", sha: 207.6, dec: 11.9, mag: 1.4 },
  { name: "Dubhe", sha: 193.7, dec: 61.7, mag: 1.8 },
  { name: "Denebola", sha: 182.2, dec: 14.6, mag: 2.1 },
  { name: "Gienah", sha: 175.8, dec: -17.5, mag: 2.6 },
  { name: "Acrux", sha: 173.4, dec: -63.1, mag: 0.8 },
  { name: "Gacrux", sha: 171.9, dec: -57.1, mag: 1.6 },
  { name: "Alioth", sha: 166.3, dec: 56.0, mag: 1.8 },
  { name: "Spica", sha: 158.2, dec: -11.2, mag: 1.0 },
  { name: "Alkaid", sha: 152.7, dec: 49.3, mag: 1.9 },
  { name: "Hadar", sha: 148.6, dec: -60.4, mag: 0.6 },
  { name: "Menkent", sha: 148.2, dec: -36.4, mag: 2.1 },
  { name: "Arcturus", sha: 145.9, dec: 19.1, mag: -0.05 },
  { name: "Rigil Kentaurus", sha: 139.7, dec: -60.8, mag: -0.3 },
  { name: "Kochab", sha: 137.1, dec: 74.1, mag: 2.1 },
  { name: "Zubenelgenubi", sha: 137.0, dec: -16.0, mag: 2.8 },
  { name: "Alphecca", sha: 126.4, dec: 26.7, mag: 2.2 },
  { name: "Antares", sha: 112.3, dec: -26.4, mag: 1.0 },
  { name: "Atria", sha: 107.6, dec: -69.0, mag: 1.9 },
  { name: "Sabik", sha: 102.0, dec: -15.7, mag: 2.4 },
  { name: "Shaula", sha: 96.5, dec: -37.1, mag: 1.6 },
  { name: "Rasalhague", sha: 96.0, dec: 12.6, mag: 2.1 },
  { name: "Eltanin", sha: 90.9, dec: 51.5, mag: 2.2 },
  { name: "Kaus Australis", sha: 83.9, dec: -34.4, mag: 1.8 },
  { name: "Vega", sha: 80.8, dec: 38.8, mag: 0.0 },
  { name: "Nunki", sha: 76.0, dec: -26.3, mag: 2.0 },
  { name: "Altair", sha: 62.2, dec: 8.9, mag: 0.8 },
  { name: "Peacock", sha: 53.4, dec: -56.7, mag: 1.9 },
  { name: "Deneb", sha: 49.4, dec: 45.3, mag: 1.3 },
  { name: "Enif", sha: 33.9, dec: 9.9, mag: 2.4 },
  { name: "Al Na'ir", sha: 28.1, dec: -47.0, mag: 1.7 },
  { name: "Fomalhaut", sha: 15.5, dec: -29.6, mag: 1.2 },
  { name: "Markab", sha: 13.7, dec: 15.2, mag: 2.5 }
];
