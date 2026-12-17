export interface NetworkConnectionInfo {
  effectiveType?: string;
  saveData?: boolean;
}

/** Only prefetch optional feature chunks when the browser confirms a suitable connection. */
export function shouldPrefetchFeatureAssets(
  connection: NetworkConnectionInfo | undefined,
  online: boolean
): boolean {
  if (!online || connection?.saveData) return false;
  // Browsers without the Network Information API are common on mobile Safari.
  // Treat an unknown connection as eligible unless the user explicitly enables data saving.
  return connection?.effectiveType === undefined
    || ['3g', '4g', '5g'].includes(connection.effectiveType);
}
