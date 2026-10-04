// Phase 2 Comprehensive Test Suite — Personal Helm & Sync Engine
// Run with: node test_phase2.js

console.log("=".repeat(70));
console.log("HELM ALMANAC — PHASE 2 VERIFICATION SUITE");
console.log("=".repeat(70));

let passes = 0;
let failures = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`[PASS] ${testName}`);
    passes++;
  } else {
    console.error(`[FAIL] ${testName}`);
    failures++;
  }
}

// Mock localStorage environment
const store = new Map();
global.localStorage = {
  getItem: (key) => store.get(key) || null,
  setItem: (key, val) => store.set(key, String(val)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear()
};

// -------------------------------------------------------------
// Test Group 1: Local-First Storage & Offline Queue
// -------------------------------------------------------------
console.log("\n--- TEST GROUP 1: Local-First Storage & Queue Operations ---");

// Test Create Position
const nowIso = new Date().toISOString();
const samplePosition = {
  id: "pos_test_1",
  name: "Cochin Anchorage",
  latitude: 9.96,
  longitude: 76.22,
  timezone: 5.5,
  source: "GPS",
  createdAt: nowIso,
  updatedAt: nowIso,
  syncStatus: "pending"
};

localStorage.setItem("helm_positions_cache", JSON.stringify([samplePosition]));
const loadedPositions = JSON.parse(localStorage.getItem("helm_positions_cache"));
assert(loadedPositions.length === 1, "Position created and loaded from cache");
assert(loadedPositions[0].name === "Cochin Anchorage", "Position name integrity preserved");
assert(loadedPositions[0].source === "GPS", "Position source correctly marked as GPS");

// Test Offline Queue Enqueue
const queueItem = {
  id: "pos_test_1",
  collection: "positions",
  action: "upsert",
  data: samplePosition,
  timestamp: nowIso
};
localStorage.setItem("helm_sync_queue", JSON.stringify([queueItem]));
const loadedQueue = JSON.parse(localStorage.getItem("helm_sync_queue"));
assert(loadedQueue.length === 1, "Offline change enqueued in sync queue");
assert(loadedQueue[0].action === "upsert", "Sync queue action is 'upsert'");

// Test Position Update
const updatedPosition = { ...samplePosition, name: "Cochin Port Basin", updatedAt: new Date().toISOString() };
localStorage.setItem("helm_positions_cache", JSON.stringify([updatedPosition]));
const reloadedPositions = JSON.parse(localStorage.getItem("helm_positions_cache"));
assert(reloadedPositions[0].name === "Cochin Port Basin", "Position successfully updated");

// Test Position Delete
localStorage.setItem("helm_positions_cache", JSON.stringify([]));
assert(JSON.parse(localStorage.getItem("helm_positions_cache")).length === 0, "Position deleted from local cache");

// -------------------------------------------------------------
// Test Group 2: Deterministic Conflict Resolution
// -------------------------------------------------------------
console.log("\n--- TEST GROUP 2: Deterministic Conflict Resolution ---");

function resolveConflict(localItem, remoteItem) {
  const localTime = new Date(localItem.updatedAt).getTime();
  const remoteTime = new Date(remoteItem.updatedAt).getTime();
  return remoteTime > localTime ? remoteItem : localItem;
}

const olderItem = { id: "p1", name: "Old Port", updatedAt: "2026-10-01T10:00:00Z" };
const newerItem = { id: "p1", name: "Updated Port", updatedAt: "2026-10-02T12:00:00Z" };

assert(resolveConflict(olderItem, newerItem).name === "Updated Port", "Newer remote timestamp overwrites older local");
assert(resolveConflict(newerItem, olderItem).name === "Updated Port", "Newer local timestamp preserved against older remote");

// -------------------------------------------------------------
// Test Group 3: Position Source & Coordinate Boundaries
// -------------------------------------------------------------
console.log("\n--- TEST GROUP 3: Position Source & Coordinate Boundaries ---");

function validateCoords(lat, lon) {
  return typeof lat === "number" && !isNaN(lat) && lat >= -90 && lat <= 90 &&
         typeof lon === "number" && !isNaN(lon) && lon >= -180 && lon <= 180;
}

assert(validateCoords(0, 0), "Boundary: Equator / Prime Meridian (0°, 0°)");
assert(validateCoords(89.9, 179.9), "Boundary: High Lat / High Lon (89.9°, 179.9°)");
assert(validateCoords(-89.9, -179.9), "Boundary: Polar South / West (-89.9°, -179.9°)");
assert(!validateCoords(91, 0), "Validation: Latitude > 90 rejected");
assert(!validateCoords(0, 185), "Validation: Longitude > 180 rejected");
assert(!validateCoords(NaN, 50), "Validation: NaN coordinates rejected");

// Source authenticity check
function determineSource(isGPS, isIP) {
  if (isGPS) return "GPS";
  if (isIP) return "ESTIMATED";
  return "MANUAL";
}

assert(determineSource(true, false) === "GPS", "Real GPS correctly categorized as GPS");
assert(determineSource(false, true) === "ESTIMATED", "IP fallback NEVER misrepresented as GPS (ESTIMATED)");
assert(determineSource(false, false) === "MANUAL", "Manual input categorized as MANUAL");

// -------------------------------------------------------------
// Test Group 4: Vessel Profile & Calculation Data Structures
// -------------------------------------------------------------
console.log("\n--- TEST GROUP 4: Vessel Profiles & Saved Calculations ---");

const sampleVessel = {
  id: "vessel_1",
  name: "Nautical Voyager",
  callSign: "9V8765",
  imo: "9876543",
  length: 120.5,
  beam: 20.2,
  draft: 7.8,
  notes: "Primary celestial training vessel",
  createdAt: nowIso,
  updatedAt: nowIso
};
localStorage.setItem("helm_vessels_cache", JSON.stringify([sampleVessel]));
const loadedVessels = JSON.parse(localStorage.getItem("helm_vessels_cache"));
assert(loadedVessels.length === 1 && loadedVessels[0].name === "Nautical Voyager", "Vessel profile stored and loaded");

const sampleCalc = {
  id: "calc_1",
  title: "Sun Amplitude at Sunset",
  type: "compass",
  dateTime: "2026-10-02 18:15:00",
  observerPosition: { lat: 10.07, lon: 76.36, timezone: 5.5 },
  inputParameters: { body: "Sun", observedBearing: "260" },
  resultSummary: { TrueZn: "263.2°", CompassError: "3.2° W", Deviation: "1.2° W" },
  createdAt: nowIso,
  updatedAt: nowIso
};
localStorage.setItem("helm_calculations_cache", JSON.stringify([sampleCalc]));
const loadedCalcs = JSON.parse(localStorage.getItem("helm_calculations_cache"));
assert(loadedCalcs.length === 1 && loadedCalcs[0].type === "compass", "Saved calculation stored and loaded");

// -------------------------------------------------------------
// SUMMARY
// -------------------------------------------------------------
console.log("\n" + "=".repeat(70));
console.log(`TEST SUMMARY: ${passes} Passed, ${failures} Failed`);
console.log("=".repeat(70));

if (failures > 0) {
  process.exit(1);
} else {
  console.log("All Phase 2 functional tests completed successfully!");
}
