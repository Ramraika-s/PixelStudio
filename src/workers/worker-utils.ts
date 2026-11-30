export interface WorkerProgressMessage {
  type: 'progress';
  progress: number;
  message: string;
}

export interface WorkerErrorMessage {
  type: 'error';
  error: string;
}

export interface WorkerResultMessage {
  type: 'result';
  fileName: string;
  blob: Blob;
  /**
   * Backward-compatible URL retained during Phase 2 while existing tools still read `resultUrl`.
   * Removed in Phase 3 once all tool components migrate to `blob` + `useManagedObjectUrl`.
   */
  resultUrl: string;
  originalSize?: number;
  compressedSize?: number;
  resizedSize?: number;
  optimizedSize?: number;
  outputSize?: number;
}

export interface WorkerMultiResultMessage {
  type: 'result-multi';
  results: { blob: Blob; name: string }[];
}

export type WorkerOutgoingMessage =
  | WorkerProgressMessage
  | WorkerErrorMessage
  | WorkerResultMessage
  | WorkerMultiResultMessage;

export function getErrorMessage(err: unknown, fallback = 'An unknown error occurred.'): string {
  if (err instanceof Error && err.message) {
    return err.message;
  }
  if (typeof err === 'string' && err.trim().length > 0) {
    return err;
  }
  return fallback;
}

export function postWorkerProgress(
  workerScope: Pick<DedicatedWorkerGlobalScope, 'postMessage'>,
  progress: number,
  message: string
): void {
  const payload: WorkerProgressMessage = { type: 'progress', progress, message };
  workerScope.postMessage(payload);
}

export function postWorkerError(
  workerScope: Pick<DedicatedWorkerGlobalScope, 'postMessage'>,
  err: unknown,
  fallback?: string
): void {
  const payload: WorkerErrorMessage = {
    type: 'error',
    error: getErrorMessage(err, fallback),
  };
  workerScope.postMessage(payload);
}

export function postWorkerResult(
  workerScope: Pick<DedicatedWorkerGlobalScope, 'postMessage'>,
  blob: Blob,
  fileName: string,
  extra?: Pick<
    WorkerResultMessage,
    'originalSize' | 'compressedSize' | 'resizedSize' | 'optimizedSize' | 'outputSize'
  >
): void {
  const payload: WorkerResultMessage = {
    type: 'result',
    fileName,
    blob,
    resultUrl: URL.createObjectURL(blob),
    ...extra,
  };
  workerScope.postMessage(payload);
}

export function releaseOffscreenCanvas(canvas: OffscreenCanvas | null | undefined): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}
