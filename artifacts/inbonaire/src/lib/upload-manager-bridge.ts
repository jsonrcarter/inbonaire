export interface BridgeUploadResult {
  url: string;
  thumbnailUrl: string | null;
}

type BridgeFn = (
  file: File,
  type?: string,
  businessId?: string | number
) => Promise<BridgeUploadResult>;

let _bridge: BridgeFn | null = null;

export function registerUploadBridge(fn: BridgeFn): void {
  _bridge = fn;
}

export function unregisterUploadBridge(): void {
  _bridge = null;
}

export function getUploadBridge(): BridgeFn | null {
  return _bridge;
}
