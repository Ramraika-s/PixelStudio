/// <reference lib="webworker" />

import { buildOutputFileName } from '@/lib/processors/mime-utils';
import { optimizeSvgText } from '@/lib/processors/svg-optimizer';
import {
  postWorkerError,
  postWorkerProgress,
  postWorkerResult,
} from './worker-utils';

export {};

type SvgWorkerRequest =
  | { type: 'abort' }
  | { tool: 'svg-optimizer'; payload: { file: File } };

let aborted = false;

function assertNotAborted(): void {
  if (aborted) {
    throw new Error('Operation cancelled by user.');
  }
}

self.onmessage = async (event: MessageEvent<SvgWorkerRequest>) => {
  const data = event.data;
  if ('type' in data && data.type === 'abort') {
    aborted = true;
    return;
  }

  try {
    aborted = false;
    if ('tool' in data && data.tool === 'svg-optimizer') {
      await handleSvgOptimization(data.payload.file);
    } else {
      throw new Error('Unknown tool in svg.worker.');
    }
  } catch (err: unknown) {
    postWorkerError(self, err);
  }
};

async function handleSvgOptimization(file: File): Promise<void> {
  postWorkerProgress(self, 10, 'Reading SVG file...');
  const svgText = await file.text();
  assertNotAborted();

  postWorkerProgress(self, 40, 'Optimizing SVG...');
  const optimizedSvg = await optimizeSvgText(svgText, assertNotAborted);

  postWorkerProgress(self, 90, 'Finalizing SVG...');
  const blob = new Blob([optimizedSvg], { type: 'image/svg+xml' });
  const fileName = buildOutputFileName(file.name, '.svg', '_optimized');

  postWorkerResult(self, blob, fileName, {
    originalSize: file.size,
    optimizedSize: blob.size,
  });
}
