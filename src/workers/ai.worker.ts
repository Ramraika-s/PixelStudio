/// <reference lib="webworker" />

import type { Config } from '@imgly/background-removal';
import { buildOutputFileName } from '@/lib/processors/mime-utils';
import {
  getErrorMessage,
  postWorkerError,
  postWorkerProgress,
  postWorkerResult,
} from './worker-utils';

export {};

type BgRemovalModule = typeof import('@imgly/background-removal');

type AiWorkerRequest =
  | { type: 'abort' }
  | { tool: 'preload-model' }
  | { tool: 'bg-remover'; payload: { file: File } };

let aborted = false;
let bgModulePromise: Promise<BgRemovalModule> | null = null;
let preloadPromise: Promise<void> | null = null;
let jobQueue: Promise<void> = Promise.resolve();

function assertNotAborted(): void {
  if (aborted) {
    throw new Error('Operation cancelled by user.');
  }
}

function loadBgModule(): Promise<BgRemovalModule> {
  if (!bgModulePromise) {
    bgModulePromise = import('@imgly/background-removal').catch((err: unknown) => {
      bgModulePromise = null;
      throw err;
    });
  }
  return bgModulePromise;
}

self.onmessage = (event: MessageEvent<AiWorkerRequest>) => {
  const data = event.data;
  if ('type' in data && data.type === 'abort') {
    aborted = true;
    return;
  }

  if (!('tool' in data)) {
    postWorkerError(self, new Error('Invalid message sent to ai.worker.'));
    return;
  }

  // Serialize jobs so preload and background removal never race on module loading or abort state.
  jobQueue = jobQueue
    .catch(() => undefined)
    .then(async () => {
      try {
        aborted = false;

        switch (data.tool) {
          case 'preload-model':
            await handlePreload();
            break;
          case 'bg-remover':
            await handleBackgroundRemoval(data.payload.file);
            break;
          default: {
            const exhaustive: never = data;
            throw new Error(`Unknown tool in ai.worker: ${String(exhaustive)}`);
          }
        }
      } catch (err: unknown) {
        postWorkerError(self, err);
      }
    });
};

/* ================================
   Background Remover (AI / WASM)
================================ */

function handlePreload(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = (async () => {
      try {
        const { preload } = await loadBgModule();
        await preload();
      } catch (err: unknown) {
        preloadPromise = null;
        console.error('Preload failed (non-critical):', err);
      }
    })();
  }
  return preloadPromise;
}

async function handleBackgroundRemoval(file: File): Promise<void> {
  postWorkerProgress(self, 5, 'Initializing AI Model...');
  assertNotAborted();

  try {
    const { removeBackground } = await loadBgModule();
    assertNotAborted();

    const config: Config = {
      progress: (key: string, current: number, total: number) => {
        if (aborted) return;
        const fraction = total > 0 ? current / total : 0;
        const percent = Math.max(0, Math.min(100, Math.round(fraction * 100)));

        let message = 'Processing...';
        let uiProgress = 5;

        if (key.includes('fetch')) {
          message = `Downloading AI Model (${percent}%)...`;
          uiProgress = 5 + percent * 0.4; // 5% -> 45%
        } else if (key.includes('compute')) {
          message = `Removing Background (${percent}%)...`;
          uiProgress = 45 + percent * 0.5; // 45% -> 95%
        }

        postWorkerProgress(self, uiProgress, message);
      },
      output: {
        format: 'image/png',
        quality: 0.9,
      },
    };

    const blob = await removeBackground(file, config);
    assertNotAborted();

    postWorkerProgress(self, 95, 'Finalizing...');
    postWorkerResult(self, blob, buildOutputFileName(file.name, '.png', '_nobg'));
  } catch (err: unknown) {
    if (aborted) {
      throw new Error('Operation cancelled by user.');
    }
    throw new Error(`Background removal failed: ${getErrorMessage(err)}`);
  }
}
