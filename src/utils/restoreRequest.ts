import type { SavedCalculation } from '../types';

/**
 * Creates an isolated restore payload with a fresh identity for the tab effect.
 * The original saved calculation remains unchanged in local storage.
 */
export function createRestoreRequest(
  calculation: SavedCalculation,
  sequence: number
): SavedCalculation {
  return {
    ...calculation,
    id: `${calculation.id}:${sequence}`,
  };
}

/**
 * A fresh Almanac azimuth takes precedence over a previously requested Compass restore.
 */
export function shouldApplyCompassRestore(
  restoreRequest: SavedCalculation | null | undefined,
  hasAzimuthTransfer: boolean
): boolean {
  return restoreRequest?.type === 'compass' && !hasAzimuthTransfer;
}
