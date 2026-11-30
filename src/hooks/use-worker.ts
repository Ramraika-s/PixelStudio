"use client";

import { useCallback, useEffect, useRef } from 'react';

export interface UseWorkerOptions<TResponse> {
  onMessage: (data: TResponse) => void;
  onError?: (errorMessage: string) => void;
}

export interface UseWorkerReturn<TRequest> {
  postMessage: (message: TRequest, transfer?: Transferable[]) => void;
  abort: () => void;
  terminate: () => void;
}

/**
 * Manages a dedicated Web Worker lifecycle with proper `onerror`, `onmessageerror`,
 * and unmount termination. Pass a stable `createWorker` factory (module-scope or `useCallback`).
 */
export function useWorker<TRequest, TResponse>(
  createWorker: () => Worker,
  options: UseWorkerOptions<TResponse>
): UseWorkerReturn<TRequest> {
  const workerRef = useRef<Worker | null>(null);
  const onMessageRef = useRef(options.onMessage);
  const onErrorRef = useRef(options.onError);

  useEffect(() => {
    onMessageRef.current = options.onMessage;
  }, [options.onMessage]);

  useEffect(() => {
    onErrorRef.current = options.onError;
  }, [options.onError]);

  useEffect(() => {
    let worker: Worker;
    try {
      worker = createWorker();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to initialize background worker.';
      onErrorRef.current?.(msg);
      return;
    }

    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<TResponse>) => {
      onMessageRef.current(event.data);
    };

    worker.onerror = (event: ErrorEvent) => {
      event.preventDefault();
      const msg = event.message || 'Background worker encountered an unexpected error.';
      onErrorRef.current?.(msg);
    };

    worker.onmessageerror = () => {
      onErrorRef.current?.('Failed to deserialize response from background worker.');
    };

    return () => {
      worker.terminate();
      if (workerRef.current === worker) {
        workerRef.current = null;
      }
    };
  }, [createWorker]);

  const postMessage = useCallback((message: TRequest, transfer?: Transferable[]) => {
    const worker = workerRef.current;
    if (!worker) {
      onErrorRef.current?.('Background worker is not available.');
      return;
    }
    if (transfer && transfer.length > 0) {
      worker.postMessage(message, transfer);
    } else {
      worker.postMessage(message);
    }
  }, []);

  const abort = useCallback(() => {
    workerRef.current?.postMessage({ type: 'abort' });
  }, []);

  const terminate = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  return { postMessage, abort, terminate };
}
