/// <reference lib="webworker" />

import { buildOutputFileName } from '@/lib/processors/mime-utils';
import {
  postWorkerError,
  postWorkerProgress,
  postWorkerResult,
  releaseOffscreenCanvas,
  type WorkerMultiResultMessage,
} from './worker-utils';

export {};

type PdfWorkerRequest =
  | { type: 'abort' }
  | { tool: 'image-to-pdf'; payload: { files: File[] } }
  | { tool: 'pdf-to-image'; payload: { file: File } };

let aborted = false;

function assertNotAborted(): void {
  if (aborted) {
    throw new Error('Operation cancelled by user.');
  }
}

self.onmessage = async (event: MessageEvent<PdfWorkerRequest>) => {
  const data = event.data;
  if ('type' in data && data.type === 'abort') {
    aborted = true;
    return;
  }

  if (!('tool' in data)) {
    postWorkerError(self, new Error('Invalid message sent to pdf.worker.'));
    return;
  }

  try {
    aborted = false;

    switch (data.tool) {
      case 'image-to-pdf':
        await handleImageToPdf(data.payload.files);
        break;
      case 'pdf-to-image':
        await handlePdfToImage(data.payload.file);
        break;
      default: {
        const exhaustive: never = data;
        throw new Error(`Unknown tool in pdf.worker: ${String(exhaustive)}`);
      }
    }
  } catch (err: unknown) {
    postWorkerError(self, err);
  }
};

/* ================================
   Image -> PDF
================================ */

async function rasterizeToPngBytes(file: File): Promise<ArrayBuffer> {
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;
  try {
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas context to convert image for PDF.');
    }
    ctx.drawImage(bitmap, 0, 0);
    const pngBlob = await canvas.convertToBlob({ type: 'image/png' });
    return pngBlob.arrayBuffer();
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleImageToPdf(files: File[]): Promise<void> {
  if (!files || files.length === 0) {
    throw new Error('Please add at least one image to convert to PDF.');
  }

  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.create();
  let embeddedCount = 0;
  const skippedFiles: string[] = [];

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    const file = files[i];
    postWorkerProgress(
      self,
      Math.round(((i + 1) / files.length) * 90),
      `Processing ${i + 1}/${files.length}: ${file.name}`
    );

    try {
      const mime = file.type.toLowerCase();
      let img;

      if (mime === 'image/jpeg' || mime === 'image/jpg') {
        const buf = await file.arrayBuffer();
        img = await pdfDoc.embedJpg(buf);
      } else if (mime === 'image/png') {
        const buf = await file.arrayBuffer();
        img = await pdfDoc.embedPng(buf);
      } else {
        // Convert WebP or other browser-decodable image formats to PNG before embedding
        const pngBuf = await rasterizeToPngBytes(file);
        img = await pdfDoc.embedPng(pngBuf);
      }

      const page = pdfDoc.addPage([img.width, img.height]);
      page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
      embeddedCount += 1;
    } catch {
      skippedFiles.push(file.name);
    }
  }

  if (embeddedCount === 0) {
    throw new Error(
      `Could not embed any of the selected images (${skippedFiles.join(', ')}). Please use valid JPG, PNG, or WebP files.`
    );
  }

  postWorkerProgress(self, 95, 'Finalizing PDF...');
  const bytes = await pdfDoc.save();
  postWorkerResult(
    self,
    new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
    'converted.pdf'
  );
}

/* ================================
   PDF -> Image (retained during Phase 2 for backward compatibility;
   moved to main-thread pdf.js rendering in Phase 3)
================================ */

async function handlePdfToImage(file: File): Promise<void> {
  postWorkerProgress(self, 5, 'Loading PDF library...');
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';

  const scale = 2;
  const quality = 0.85;

  postWorkerProgress(self, 15, 'Reading PDF file...');
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(buf).promise;

  try {
    const results: { blob: Blob; name: string }[] = [];
    const numPages = pdf.numPages;

    for (let i = 0; i < numPages; i++) {
      assertNotAborted();
      const progress = 20 + Math.round(((i + 1) / numPages) * 70);
      postWorkerProgress(self, progress, `Rendering page ${i + 1} of ${numPages}`);

      const page = await pdf.getPage(i + 1);
      let canvas: OffscreenCanvas | null = null;
      try {
        const viewport = page.getViewport({ scale });
        canvas = new OffscreenCanvas(viewport.width, viewport.height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Could not initialize canvas context for PDF rendering.');
        }

        await page.render({
          canvas: null,
          canvasContext: ctx as unknown as CanvasRenderingContext2D,
          viewport,
        }).promise;

        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        results.push({
          blob,
          name: buildOutputFileName(file.name, '.jpg', `_page_${i + 1}`),
        });
      } finally {
        page.cleanup();
        releaseOffscreenCanvas(canvas);
      }
    }

    postWorkerProgress(self, 95, 'Finalizing results...');
    const message: WorkerMultiResultMessage = { type: 'result-multi', results };
    self.postMessage(message);
  } finally {
    await pdf.destroy();
  }
}
