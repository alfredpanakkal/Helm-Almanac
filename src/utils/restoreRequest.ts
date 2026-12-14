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
