# Phase 2 Data Design — Helm Almanac

## 1. Overview
Helm Almanac operates on a strict **local-first** paradigm. Every user action (saving a position, modifying preferences, creating a vessel profile, or archiving an astronomical sight reduction) is committed directly to browser `localStorage` first, rendering instantaneous UI updates without waiting for network or cloud roundtrips. When the user is authenticated and online, a background synchronization engine replicates and reconciles data with Firebase Firestore.

## 2. Data Categorization

### A. Local Only
- `helm_observer_cache`: Active observer coordinates (latitude, longitude, date, time, timezone).
- `helm_active_tab_cache`: Last active tab identifier for seamless reload restoration.
- `helm_history_cache`: Lightweight recent activity history (maximum 15 items), keeping ephemeral calculation clicks local.

### B. Local + Cloud Synchronized
- `SavedPosition` (`users/{uid}/positions/{positionId}`):
  - `id`: Unique identifier (`pos_...`).
  - `name`: Nautical waypoint or harbor name.
  - `latitude`, `longitude`: Decimal degrees.
  - `timezone`: UTC offset in hours.
  - `source`: Strictly categorized as `'GPS' | 'MANUAL' | 'ESTIMATED' | 'IMPORTED'`. (IP-derived locations are explicitly flagged as `ESTIMATED` and never misrepresented as `GPS`).
  - `notes`: Optional navigational remarks.
  - `createdAt`, `updatedAt`: ISO 8601 timestamps.
  - `syncStatus`: `'synced' | 'pending' | 'failed'`.

- `SavedCalculation` (`users/{uid}/calculations/{calcId}`):
  - `id`: Unique identifier (`calc_...`).
  - `title`: Calculation name (e.g. "Sun Amplitude at Sunset").
  - `type`: `'almanac' | 'compass' | 'sight' | 'star'`.
  - `dateTime`: Observation timestamp.
  - `observerPosition`: Coordinate snapshot `{ lat, lon, timezone }`.
  - `inputParameters`: Input parameters map.
  - `resultSummary`: High-value computed results (True Azimuth, Intercept, Deviation, Error).
  - `notes`: Optional observer notes.
  - `createdAt`, `updatedAt`, `syncStatus`.

- `VesselProfile` (`users/{uid}/vessels/{vesselId}`):
  - `id`: Unique identifier (`vessel_...`).
  - `name`: Vessel name (e.g. "M/V Celestial Voyager").
  - `imo`, `mmsi`, `callSign`: Optional standard maritime identifiers.
  - `length`, `beam`, `draft`: Optional dimensions in meters.
  - `notes`: Bridge height, draft particulars.
  - `createdAt`, `updatedAt`, `syncStatus`.

- `UserPreferences` (`users/{uid}/preferences/default`):
  - `theme`: `'system' | 'light' | 'dark'`.
  - `units`: `'nautical' | 'metric' | 'imperial'`.
  - `timeFormat`: `'24h' | '12h'`.
  - `coordinateFormat`: `'dms' | 'decimal'`.
  - `defaultTab`: Default tab string.
  - `updatedAt`: ISO 8601 timestamp.

### C. Cloud Only
- `logs/site_stats`: Global visit counter and access logs.
- `user_sessions/{sessionId}`: Anonymous active telemetry heartbeats.

### D. Temporary / Session
- `helm_session_id`: Unique tab telemetry identifier.
- `helm_sync_queue`: In-flight queue of offline operations awaiting network sync.

## 3. Conflict Resolution Strategy
Deterministic Last-Write-Wins (LWW) based on verified ISO 8601 `updatedAt` timestamps:
1. **Local vs Cloud Merging**: When downloading remote records, if an item exists both locally and remotely, the record with the newer `updatedAt` timestamp is preserved.
2. **Deletions**: Explicit user deletions produce a `{ action: 'delete' }` item in the sync queue. If a remote document has an `updatedAt` older than the deletion timestamp, the deletion is executed in Firestore.
3. **No Silent Data Loss**: Unsynced local items created while logged out are never wiped on sign-in or sign-out.
