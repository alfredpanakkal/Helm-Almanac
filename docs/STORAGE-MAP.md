# Storage Map — Helm Almanac

All personal application data is stored in the current browser profile. There are no user accounts, remote backups, cloud sync queues or telemetry sessions.

## Browser local storage

| Key | Contents |
|---|---|
| `helm_observer_cache` | Observer latitude, longitude, date, time and UTC offset |
| `helm_saved_waypoints_cache` | Legacy saved waypoints; retained as a migration source |
| `helm_positions_cache` | Saved navigation positions |
| `helm_calculations_cache` | Saved calculation snapshots |
| `helm_history_cache` | Recent calculation history (up to 15 entries) |
| `helm_vessels_cache` | Local vessel profiles |
| `helm_preferences_cache` | Theme, units, time and coordinate preferences |
| `helm_active_tab_cache` | Last selected application tab |

## Legacy waypoint migration

When the current positions list is empty, valid entries from `helm_saved_waypoints_cache` are copied into `helm_positions_cache`. The legacy key is not deleted. Invalid coordinates are ignored.

## Backup and restore

- My Helm exports a versioned JSON backup (version 1) containing the supported local keys.
- Import validates the backup version, data shape and observer coordinates before writing.
- Restore requires explicit confirmation and attempts to roll back partial writes if browser storage rejects an update.
- Backups should be exported before clearing browser data or moving to another device.

## Offline behaviour

The service worker caches the application shell and same-origin static assets after the first successful visit. Local calculations and stored records do not require a network connection.
