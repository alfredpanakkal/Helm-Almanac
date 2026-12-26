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
 * Annual navigational-star reference coordinates from the USNO Air Almanac 2026.
 * The 57-star list is tabulated to the nearest arcminute; Polaris is taken from its
 * separate 2026 table (A157). These are static annual reference values, not a live
 * date-dependent star ephemeris.
 */
export const NAV_STARS_REFERENCE = Object.freeze({
  edition: 2026,
  source: "U.S. Naval Observatory, The Air Almanac 2026",
  starTableUrl: "https://aa.usno.navy.mil/downloads/publications/aira26_all.pdf",
  polarisTableUrl: "https://aa.usno.navy.mil/downloads/publications/aira26_all.pdf",\n  polarisTableReference: "A157",
  coordinatePrecisionArcminutes: 1,
  polarisCoordinatePrecisionArcminutes: 0.1,
  note: "USNO states that star SHA and declination vary slowly and may be treated as constant to about 1.5 arcminutes in SHA and 0.9 arcminutes in declination for the stated reference."
});

export const NAV_STARS: Star[] = [
  { name: "Alpheratz", sha: 357.566667, dec: 29.233333, mag: 2.1 },
  { name: "Ankaa", sha: 353.100000, dec: -42.166667, mag: 2.4 },
  { name: "Schedar", sha: 349.500000, dec: 56.683333, mag: 2.2 },
  { name: "Diphda", sha: 348.766667, dec: -17.833333, mag: 2 },
  { name: "Achernar", sha: 335.316667, dec: -57.100000, mag: 0.5 },
  { name: "Polaris", sha: 313.350000, dec: 89.376667, mag: 2 },
  { name: "Hamal", sha: 327.833333, dec: 23.583333, mag: 2 },
  { name: "Acamar", sha: 315.183333, dec: -40.200000, mag: 3.2 },
  { name: "Menkar", sha: 314.083333, dec: 4.200000, mag: 2.5 },
  { name: "Mirfak", sha: 308.433333, dec: 49.950000, mag: 1.8 },
  { name: "Aldebaran", sha: 290.633333, dec: 16.566667, mag: 0.9 },
  { name: "Rigel", sha: 281.050000, dec: -8.166667, mag: 0.1 },
  { name: "Capella", sha: 280.333333, dec: 46.016667, mag: 0.1 },
  { name: "Bellatrix", sha: 278.366667, dec: 6.366667, mag: 1.6 },
  { name: "Elnath", sha: 278.133333, dec: 28.633333, mag: 1.7 },
  { name: "Alnilam", sha: 275.600000, dec: -1.183333, mag: 1.7 },
  { name: "Betelgeuse", sha: 270.850000, dec: 7.416667, mag: 0.5 },
  { name: "Canopus", sha: 263.866667, dec: -52.716667, mag: -0.7 },
  { name: "Sirius", sha: 258.416667, dec: -16.750000, mag: -1.5 },
  { name: "Adhara", sha: 255.083333, dec: -29.000000, mag: 1.5 },
  { name: "Procyon", sha: 244.833333, dec: 5.150000, mag: 0.4 },
  { name: "Pollux", sha: 243.266667, dec: 27.966667, mag: 1.1 },
  { name: "Avior", sha: 234.233333, dec: -59.600000, mag: 1.9 },
  { name: "Suhail", sha: 222.750000, dec: -43.533333, mag: 2.2 },
  { name: "Miaplacidus", sha: 221.633333, dec: -69.833333, mag: 1.7 },
  { name: "Alphard", sha: 217.783333, dec: -8.766667, mag: 2 },
  { name: "Regulus", sha: 207.550000, dec: 11.833333, mag: 1.4 },
  { name: "Dubhe", sha: 193.666667, dec: 61.600000, mag: 1.8 },
  { name: "Denebola", sha: 182.400000, dec: 14.416667, mag: 2.1 },
  { name: "Gienah", sha: 175.700000, dec: -17.683333, mag: 2.6 },
  { name: "Acrux", sha: 172.983333, dec: -63.250000, mag: 1.3 },
  { name: "Gacrux", sha: 171.833333, dec: -57.266667, mag: 1.6 },
  { name: "Alioth", sha: 166.200000, dec: 55.816667, mag: 1.8 },
  { name: "Spica", sha: 158.350000, dec: -11.300000, mag: 1 },
  { name: "Alkaid", sha: 152.850000, dec: 49.183333, mag: 1.9 },
  { name: "Hadar", sha: 148.566667, dec: -60.500000, mag: 0.6 },
  { name: "Menkent", sha: 147.933333, dec: -36.500000, mag: 2.1 },
  { name: "Arcturus", sha: 145.783333, dec: 19.050000, mag: 0 },
  { name: "Rigil Kentaurus", sha: 139.650000, dec: -60.950000, mag: -0.3 },
  { name: "Kochab", sha: 137.333333, dec: 74.050000, mag: 2.1 },
  { name: "Zubenelgenubi", sha: 136.916667, dec: -16.150000, mag: 2.8 },
  { name: "Alphecca", sha: 126.050000, dec: 26.616667, mag: 2.2 },
  { name: "Antares", sha: 112.233333, dec: -26.483333, mag: 1 },
  { name: "Atria", sha: 107.116667, dec: -69.066667, mag: 1.9 },
  { name: "Sabik", sha: 102.016667, dec: -15.750000, mag: 2.4 },
  { name: "Shaula", sha: 96.150000, dec: -37.116667, mag: 1.6 },
  { name: "Rasalhague", sha: 95.950000, dec: 12.533333, mag: 2.1 },
  { name: "Eltanin", sha: 90.700000, dec: 51.483333, mag: 2.2 },
  { name: "Kaus Australis", sha: 83.516667, dec: -34.366667, mag: 1.9 },
  { name: "Vega", sha: 80.533333, dec: 38.800000, mag: 0 },
  { name: "Nunki", sha: 75.766667, dec: -26.266667, mag: 2 },
  { name: "Altair", sha: 61.983333, dec: 8.933333, mag: 0.8 },
  { name: "Peacock", sha: 53.066667, dec: -56.650000, mag: 1.9 },
  { name: "Deneb", sha: 49.416667, dec: 45.366667, mag: 1.3 },
  { name: "Enif", sha: 33.633333, dec: 10.000000, mag: 2.4 },
  { name: "Al Na'ir", sha: 27.516667, dec: -46.833333, mag: 1.7 },
  { name: "Fomalhaut", sha: 15.216667, dec: -29.483333, mag: 1.2 },
  { name: "Markab", sha: 13.483333, dec: 15.350000, mag: 2.5 }
];
