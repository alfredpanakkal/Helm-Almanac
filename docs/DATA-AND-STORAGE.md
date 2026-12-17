# Data and storage

Helm Almanac keeps application records in the browser profile that created them. It has no account system, remote database, cloud backup or cross-device sync.

## What the app stores

| Record | Stored information |
| --- | --- |
| Observer | Latitude, longitude, date, time and UTC offset |
| Positions | Named coordinates, source, notes and timestamps |
| Calculations | Calculation type, inputs, observer snapshot, result summary and notes |
| History | Recent calculation title, summary, timestamp and optional observer position |
| Vessels | Name, optional vessel identifiers, dimensions and notes |
| Preferences | Theme, units, time format, angular display format (DMS, DDM or decimal degrees), default tab and optional default position |\n| Sight defaults | Height of eye and index correction defaults used by Sight Reduction |\n| Deviation cards | Saved ship deviation tables and the active card selection |
| Active tab | Last selected application view |

The exact local-storage keys are listed in [Storage map](STORAGE-MAP.md).

## Limits

The storage layer keeps up to 50 saved calculations and 15 recent history entries. Browser storage quotas and private-browsing behaviour vary by browser. The app catches storage errors, but a failed write can mean a change was not saved.

## Position migration

Older releases stored waypoints under `helm_saved_waypoints_cache` using `lat` and `lon` fields. When the current positions list is empty, `localStore.ts` validates those legacy records and copies valid entries into `helm_positions_cache` using the current position shape.

The legacy key remains in storage. Do not remove it as part of unrelated cleanup.

## Backup format

My Helm exports a JSON file with a top-level version number, export timestamp and data object. The current format is version 3. It includes the observer when available, the legacy waypoint key when present, positions, calculations, history, vessels, preferences, deviation cards, the active deviation-card selection and Sight Reduction defaults (height of eye and index correction). The active-tab key is not included.

Import supports versions 1, 2 and 3 and validates supported record shapes before writing. Version 1 restores the original record set and leaves deviation cards and Sight Reduction defaults untouched. Version 2 restores deviation cards but leaves Sight Reduction defaults untouched. Version 3 restores all supported records. For keys belonging to the selected backup version, import replaces stored values; keys absent from that backup are removed. This is a restore, not a merge.

The restore function records existing values and attempts to roll back if a storage write fails. A browser quota or storage failure can still prevent a perfect rollback, so keep the original backup file until the restored data has been checked.

## User procedure

Before clearing site data, changing browser profiles or moving to another device:

1. Open **My Helm**.
2. Open **Preferences**.
3. Choose **Export backup** and keep the downloaded JSON file.
4. On the destination browser, open the same section and import that file.
5. Check the restored positions, calculations, vessels and preferences.

Do not assume that signing into the same browser account transfers this data. The app does not sync it.

## Change rules

A storage-key or record-shape change needs a migration path, backup validation updates and tests. Preserve old keys until the migration has been tested against real legacy-shaped data. Never silently discard user records.
