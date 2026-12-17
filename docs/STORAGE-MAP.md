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
| `helm_preferences_cache` | Theme, units, time and coordinate preferences, default tab and optional default position | Included |\n| `helm_sight_calculation_defaults` | Default height of eye and index correction | Included in v3 |\n| `helm_deviation_cards` | Saved ship deviation tables | Included in v2 and v3 |\n| `helm_active_deviation_card` | Active ship deviation card ID | Included in v2 and v3 |

## Legacy waypoint migration

When `helm_positions_cache` has no valid positions, `loadSavedPositions` reads the legacy waypoint key. It validates coordinates, maps `lat`/`lon` into `latitude`/`longitude`, supplies a UTC offset of zero when the legacy offset is invalid, and writes the migrated list to the current key.

The legacy key is retained. Migration does not delete the source records.

## Retention

- Saved calculations: up to 50.
- Recent history: up to 15.
- Saved positions and vessels: no application-level count cap is set in the current storage module.

## Backup details

Backup version 3 includes the observer, legacy waypoints when present, positions, calculations, history, vessels, preferences, deviation cards, the active deviation card and Sight Reduction defaults. Version 2 also includes deviation cards but predates Sight Reduction defaults; version 1 predates both. The active tab is never included. Import replaces the keys supported by the selected backup version; keys absent from that version are removed, while data introduced in later versions is preserved.

See [Data and storage](DATA-AND-STORAGE.md) before changing this format.
