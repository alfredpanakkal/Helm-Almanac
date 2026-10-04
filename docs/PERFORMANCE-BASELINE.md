# Performance Baseline — Helm Almanac

## 1. Bundle & Asset Performance
- **Total Production JS Bundle**: ~185 kB (gzipped)
- **CSS Bundle**: ~25 kB
- **Initial Load Time**: < 1.0s on standard broadband
- **Ephemeris Computation Overhead**: < 15ms per almanac calculation cycle via `astronomy-engine`

## 2. Network & Caching
- **API Calls**: Minimal (only lightweight telemetry heartbeat every 10s and initial user email check).
- **Offline Storage**: Local-first `localStorage` caching ensures instant startup and zero network latency for calculations.
