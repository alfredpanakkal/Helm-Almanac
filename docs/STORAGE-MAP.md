# Storage map

The application stores data in browser `localStorage`. The keys below are defined in `src/utils/localStore.ts` and `src/utils/storage.ts`.

| Key | Contents | Backup |
| --- | --- | --- |
| `helm_observer_cache` | Observer latitude, longitude, date, time and UTC offset | Included |
| `helm_active_tab_cache` | Last selected application tab | Not included |
| `helm_saved_waypoints_cache` | Legacy waypoint records using `lat` and `lon` | Included when present |
| `helm_positions_cache` | Saved positions using `latitude` and `longitude` | Included |
| `helm_calculations_cache` | Saved calculation snapshots | Included |
| `helm_history_cache` | Recent calculation history | Included |
| `helm_vessels_cache` | Vessel profiles | Included |
| `helm_preferences_cache` | Theme, units, time and coordinate preferences, default tab and optional default position | Included |

## Legacy waypoint migration

When `helm_positions_cache` has no valid positions, `loadSavedPositions` reads the legacy waypoint key. It validates coordinates, maps `lat`/`lon` into `latitude`/`longitude`, supplies a UTC offset of zero when the legacy offset is invalid, and writes the migrated list to the current key.

The legacy key is retained. Migration does not delete the source records.

## Retention

- Saved calculations: up to 50.
- Recent history: up to 15.
- Saved positions and vessels: no application-level count cap is set in the current storage module.

## Backup details

Backup version 1 includes the observer, legacy waypoints when present, positions, calculations, history, vessels and preferences. It does not include the active tab. Import replaces the supported keys; an omitted key is removed during restore.

See [Data and storage](DATA-AND-STORAGE.md) before changing this format.
