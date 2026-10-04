# Storage Map — Helm Almanac

## 1. Local Storage (`localStorage`)
- **Key**: `helm_observer_cache`
  - **Purpose**: Caches the last used observer position (latitude, longitude, date, time, timezone).
  - **Expiration**: Persistent until cleared.
  - **User-Specific**: Device-local.
  - **Offline**: Fully supported.
  - **Cloud-Synced**: Optional sync to Firestore when logged in (`users/{uid}/settings/default`).

- **Key**: `helm_saved_waypoints_cache`
  - **Purpose**: Stores custom saved navigation waypoints and presets created by the user.
  - **Expiration**: Persistent.
  - **User-Specific**: Device-local.
  - **Offline**: Fully supported.
  - **Cloud-Synced**: Local cache layer.

- **Key**: `helm_active_tab_cache`
  - **Purpose**: Remembers the last active tab (`almanac`, `stars`, `compass`, `accuracy`, `about`).
  - **Expiration**: Persistent.
  - **User-Specific**: Device-local.
  - **Offline**: Fully supported.

## 2. Session Storage (`sessionStorage`)
- **Key**: `helm_session_id`
  - **Purpose**: Generates and maintains a unique telemetry session ID for analytics and heartbeat tracking.
  - **Expiration**: Cleared on browser session end.

## 3. Cloud Database (Firebase Firestore)
- **Collection**: `users/{uid}/settings/default`
  - **Purpose**: Cloud backup of user default observer position and preferences.
  - **Cloud-Synced**: Real-time sync on save.

- **Collection**: `user_sessions/{sessionId}`
  - **Purpose**: Active telemetry heartbeat tracking IP, user agent, lat/lon, active tab, and duration.

- **Collection**: `logs/site_stats`
  - **Purpose**: Global site visit counters.
