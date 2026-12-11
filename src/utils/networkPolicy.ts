export interface NetworkConnectionInfo {
  effectiveType?: string;
  saveData?: boolean;
}

/** Only prefetch optional feature chunks when the browser confirms a suitable connection. */
export function shouldPrefetchFeatureAssets(
  connection: NetworkConnectionInfo | undefined,
  online: boolean
): boolean {
  return online
    && Boolean(connection)
    && !connection?.saveData
    && ['3g', '4g', '5g'].includes(connection?.effectiveType || '');
}
