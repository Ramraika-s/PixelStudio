/// <reference lib="webworker" />

import { readJpegExifOrientation } from '@/lib/processors/exif-orientation';
import {
  postWorkerError,
  postWorkerProgress,
  postWorkerResult,
  releaseOffscreenCanvas,
} from './worker-utils';

export {};

type PdfWorkerRequest =
  | { type: 'abort' }
  | { tool: 'image-to-pdf'; payload: { files: File[] } };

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

    if (data.tool === 'image-to-pdf') {
      await handleImageToPdf(data.payload.files);
    } else {
      const exhaustive: never = data.tool;
      throw new Error(`Unknown tool in pdf.worker: ${String(exhaustive)}`);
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

async function normalizeOrientedJpegBytes(file: File): Promise<ArrayBuffer> {
  // createImageBitmap applies EXIF orientation automatically (default imageOrientation: 'from-image')
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;
  try {
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize canvas context to normalize JPEG orientation.');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
    const jpegBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
    return jpegBlob.arrayBuffer();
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
        const rawBuf = await file.arrayBuffer();
        const orientation = readJpegExifOrientation(rawBuf);
        const jpegBuf =
          orientation === 1 ? rawBuf : await normalizeOrientedJpegBytes(file);
        img = await pdfDoc.embedJpg(jpegBuf);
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
