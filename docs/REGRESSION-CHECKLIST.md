# Regression Checklist — Helm Almanac

## 1. Location & Observer Controls
- [ ] Manual latitude input (degrees, minutes, N/S selector)
- [ ] Manual longitude input (degrees, minutes, E/W selector)
- [ ] DMS input formatting and conversion to decimal degrees
- [ ] GPS acquisition via browser geolocation API with IP fallback (`ipapi.co`)
- [ ] Timezone detection and UTC offset selection (including half-hour zones)
- [ ] Observer position persistence in `localStorage`
- [ ] Offline location caching and waypoint saving/deletion
- [ ] Timezone mismatch warning modal when GPS coordinates differ from device clock timezone

## 2. Almanac & Calculations
- [ ] Sunrise and sunset calculation
- [ ] Civil twilight (AM/PM) calculation (-6° altitude)
- [ ] Nautical twilight (AM/PM) calculation (-12° altitude)
- [ ] Astronomical twilight calculation (-18° altitude)
- [ ] Meridian passage (Merpass) calculation
- [ ] Moon rise, set, and phase calculation (illumination percentage, age, magnitude)
- [ ] Planet ephemerides (Venus, Mars, Jupiter, Saturn GHA, Dec, Magnitude)

## 3. Navigation & Sight Reduction
- [ ] Greenwih Hour Angle (GHA) of Aries and celestial bodies
- [ ] Local Hour Angle (LHA) calculation
- [ ] True Altitude (Alt) and Azimuth (Az) calculation
- [ ] Amplitude calculation and sunrise/sunset bearing
- [ ] Compass error sight reduction workflows

## 4. Star Chart
- [ ] Star chart rendering with navigational stars
- [ ] Altitude/Azimuth coordinate grid projection
- [ ] Star selection and synchronization with almanac

## 5. Authentication & Session
- [ ] Google Sign-In via Firebase Auth popup
- [ ] User logout
- [ ] Session state persistence across page reloads
- [ ] Protected tab gating (Star chart and Compass require authentication)
- [ ] Admin Dashboard access control (`yoursalfred@gmail.com` or admin password)

## 6. Persistence & Offline
- [ ] `localStorage` caching of observer state, active tab, and waypoints
- [ ] Firestore synchronization for cloud settings when authenticated
- [ ] Online/offline status indicator in header

## 7. API Routes
- [ ] `GET /api/user-email` header inspection and fallback
- [ ] `GET /api/client-info` IP and device extraction
- [ ] `GET /api/health` health check response
