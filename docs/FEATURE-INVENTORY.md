# Feature Inventory — Helm Almanac

## 1. HeaderControls & Observer Assumed Position
- **Location**: Top of main dashboard (`src/components/HeaderControls.tsx`)
- **Component**: `HeaderControls`
- **Dependencies**: `astronomy-engine`, `lucide-react`, `storage.ts`
- **Data source**: Local state & `localStorage` cache
- **Storage**: `localStorage` (`helm_observer_cache`, `helm_saved_waypoints_cache`)
- **API**: None (Client-side geolocation API + `ipapi.co` fallback)
- **Offline capability**: Fully operational offline
- **Authentication requirement**: None (optional Google login for cloud sync)
- **Current status**: Active & Fully Functional

## 2. AlmanacTab (Celestial Almanac)
- **Location**: Tab 1 (`src/components/AlmanacTab.tsx`)
- **Component**: `AlmanacTab`
- **Dependencies**: `astronomy.ts`, `astronomy-engine`
- **Data source**: Local ephemeris computation
- **Storage**: None (computed dynamically)
- **API**: None
- **Offline capability**: Fully operational offline
- **Authentication requirement**: None
- **Current status**: Active & Fully Functional

## 3. StarChartTab (Interactive Star Chart)
- **Location**: Tab 2 (`src/components/StarChartTab.tsx`)
- **Component**: `StarChartTab`
- **Dependencies**: `astronomy.ts`, `astronomy-engine`
- **Data source**: Local ephemeris computation
- **Storage**: None
- **API**: None
- **Offline capability**: Fully operational offline
- **Authentication requirement**: Requires login for access (gated feature)
- **Current status**: Active & Fully Functional

## 4. CompassTab (Compass Error Calculator)
- **Location**: Tab 3 (`src/components/CompassTab.tsx`)
- **Component**: `CompassTab`
- **Dependencies**: `astronomy.ts`, `astronomy-engine`
- **Data source**: Local computation
- **Storage**: None
- **API**: None
- **Offline capability**: Fully operational offline
- **Authentication requirement**: Requires login for access (gated feature)
- **Current status**: Active & Fully Functional

## 5. AccuracyTab (Admin Dashboard)
- **Location**: Tab 4 (`src/components/AccuracyTab.tsx`)
- **Component**: `AdminDashboard`
- **Dependencies**: Firebase Firestore (`db`), `astronomy.ts`
- **Data source**: Firestore telemetry collections & site stats
- **Storage**: Firestore database
- **API**: Firestore SDK queries
- **Offline capability**: Read-only offline cache
- **Authentication requirement**: Requires admin password (`Helm15#`) or `yoursalfred@gmail.com`
- **Current status**: Active & Fully Functional

## 6. AboutTab (Documentation & Handbook)
- **Location**: Tab 5 (`src/components/AboutTab.tsx`)
- **Component**: `AboutTab`
- **Dependencies**: Lucide React
- **Data source**: Static handbook content
- **Storage**: None
- **API**: None
- **Offline capability**: Fully operational offline
- **Authentication requirement**: None
- **Current status**: Active & Fully Functional

## 7. Express API Endpoints
- **Location**: `/server.ts`
- **Endpoints**:
  - `GET /api/user-email`: Extracts user email from request headers (`x-goog-authenticated-user-email`, etc.) or query params.
  - `GET /api/client-info`: Extracts client IP, user agent, and device type.
  - `GET /api/health`: Health check endpoint.
- **Offline capability**: Requires server running (local dev or hosting platform).
