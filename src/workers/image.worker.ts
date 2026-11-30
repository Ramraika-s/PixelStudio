/// <reference lib="webworker" />

import {
  buildOutputFileName,
  mimeToExtension,
  requiresOpaqueBackground,
  resolveOutputMime,
  type SupportedOutputMime,
} from '@/lib/processors/mime-utils';
import { encodePngAsIco, MAX_ICO_DIMENSION } from '@/lib/processors/ico-encoder';
import { applySharpenConvolution } from '@/lib/processors/sharpen';
import {
  compressPngByQuality,
  compressPngToTargetSize,
} from '@/lib/processors/png-compressor';
import {
  postWorkerError,
  postWorkerProgress,
  postWorkerResult,
  releaseOffscreenCanvas,
  type WorkerMultiResultMessage,
} from './worker-utils';

export {};

type AbortMessage = { type: 'abort' };

type ImageWorkerRequest =
  | AbortMessage
  | {
      tool: 'jpg-to-png' | 'png-to-jpg' | 'webp-to-jpg' | 'jpg-to-webp' | 'png-to-webp';
      payload: { file: File };
    }
  | {
      tool: 'ico-converter';
      payload: { file: File; dimension?: number };
    }
  | {
      tool: 'passport-photo-maker' | 'passport-photo-maker-us';
      payload: { file: File };
    }
  | {
      tool: 'image-compressor';
      payload: {
        file: File;
        mode: 'quality' | 'size';
        quality: number;
        targetSizeKB: number;
        convertToWebp?: boolean;
      };
    }
  | {
      tool: 'image-resizer';
      payload: { file: File; width: number; height: number };
    }
  | {
      tool: 'bulk-image-resizer';
      payload: {
        files: File[];
        resizeMode: 'dimensions' | 'percentage';
        width: number;
        height: number;
        percentage: number;
        keepAspectRatio: boolean;
      };
    }
  | {
      tool: 'image-flip-rotate';
      payload: { file: File; rotation: number; flipH: boolean; flipV: boolean };
    }
  | {
      tool: 'rounded-corners';
      payload: { file: File; radius: number };
    }
  | {
      tool: 'grayscale-filter';
      payload: { file: File };
    }
  | {
      tool: 'brightness-contrast-sharpen';
      payload: { file: File; brightness: number; contrast: number; sharpen: number };
    }
  | {
      tool: 'image-blur';
      payload: {
        file: File;
        mode: 'global' | 'vignette' | 'focus';
        radius: number;
        vignette: number;
        focus: { x: number; y: number };
      };
    }
  | {
      tool: 'watermark-adder';
      payload: {
        file: File;
        watermarkType: 'text' | 'image';
        text?: string;
        watermarkImage?: File;
        options: {
          position: string;
          opacity: number;
          size: number;
          color?: string;
        };
      };
    }
  | {
      tool: 'meme-generator';
      payload: { file: File; topText: string; bottomText: string; textSize: number };
    }
  | {
      tool: 'image-cropper';
      payload: { file: File; crop: { x: number; y: number; width: number; height: number } };
    };

let aborted = false;

function assertNotAborted(): void {
  if (aborted) {
    throw new Error('Operation cancelled by user.');
  }
}

function postProgress(progress: number, message: string): void {
  postWorkerProgress(self, progress, message);
}

function get2dContext(canvas: OffscreenCanvas): OffscreenCanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context in worker.');
  }
  return ctx;
}

function validatePositiveDimension(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 1) {
    throw new Error(`Invalid ${label}: must be a number of at least 1.`);
  }
  return Math.round(value);
}

async function encodeCanvas(
  canvas: OffscreenCanvas,
  outputMime: SupportedOutputMime,
  quality?: number
): Promise<Blob> {
  const options: ImageEncodeOptions = { type: outputMime };
  if (outputMime !== 'image/png') {
    options.quality = quality !== undefined ? quality : 0.9;
  }
  return canvas.convertToBlob(options);
}

async function binarySearchLossyCompression(
  canvas: OffscreenCanvas,
  targetSizeKB: number,
  mimeType: 'image/jpeg' | 'image/webp'
): Promise<Blob> {
  const targetBytes = Math.max(1024, Math.round(targetSizeKB * 1024));
  let low = 0.05;
  let high = 1;
  let bestBlob: Blob | null = null;
  let smallestBlob: Blob | null = null;

  for (let i = 0; i < 8; i++) {
    assertNotAborted();
    const quality = (low + high) / 2;
    const tempBlob = await canvas.convertToBlob({ type: mimeType, quality });

    if (!smallestBlob || tempBlob.size < smallestBlob.size) {
      smallestBlob = tempBlob;
    }

    if (tempBlob.size <= targetBytes) {
      bestBlob = tempBlob;
      low = quality;
    } else {
      high = quality;
    }
  }

  if (bestBlob) {
    return bestBlob;
  }

  const floorBlob = await canvas.convertToBlob({ type: mimeType, quality: 0.05 });
  if (smallestBlob && smallestBlob.size < floorBlob.size) {
    return smallestBlob;
  }
  return floorBlob;
}

self.onmessage = async (event: MessageEvent<ImageWorkerRequest>) => {
  const data = event.data;
  if ('type' in data && data.type === 'abort') {
    aborted = true;
    return;
  }

  if (!('tool' in data)) {
    postWorkerError(self, new Error('Invalid worker message.'));
    return;
  }

  try {
    aborted = false;

    switch (data.tool) {
      case 'jpg-to-png':
      case 'png-to-jpg':
      case 'webp-to-jpg':
      case 'jpg-to-webp':
      case 'png-to-webp':
        await handleImageConversion(data.tool, data.payload.file);
        break;

      case 'ico-converter':
        await handleIcoConversion(data.payload.file, data.payload.dimension);
        break;

      case 'passport-photo-maker':
        await handlePassportPhoto(data.payload.file, 'india');
        break;

      case 'passport-photo-maker-us':
        await handlePassportPhoto(data.payload.file, 'us');
        break;

      case 'image-compressor':
        await handleImageCompression(data.payload);
        break;

      case 'image-resizer':
        await handleImageResize(data.payload.file, data.payload.width, data.payload.height);
        break;

      case 'bulk-image-resizer':
        await handleBulkImageResize(data.payload);
        break;

      case 'image-flip-rotate':
        await handleImageFlipRotate(
          data.payload.file,
          data.payload.rotation,
          data.payload.flipH,
          data.payload.flipV
        );
        break;

      case 'rounded-corners':
        await handleRoundedCorners(data.payload.file, data.payload.radius);
        break;

      case 'grayscale-filter':
        await handleGrayscale(data.payload.file);
        break;

      case 'brightness-contrast-sharpen':
        await handleBrightnessContrastSharpen(
          data.payload.file,
          data.payload.brightness,
          data.payload.contrast,
          data.payload.sharpen
        );
        break;

      case 'image-blur':
        await handleImageBlur(data.payload);
        break;

      case 'watermark-adder':
        await handleWatermark(data.payload);
        break;

      case 'meme-generator':
        await handleMemeGenerator(data.payload);
        break;

      case 'image-cropper':
        await handleImageCrop(data.payload.file, data.payload.crop);
        break;

      default: {
        const exhaustive: never = data;
        throw new Error(`Unknown tool in image.worker: ${String(exhaustive)}`);
      }
    }
  } catch (err: unknown) {
    postWorkerError(self, err);
  }
};

/* ================================
   Tool Implementations
================================ */

async function handleImageConversion(
  tool: 'jpg-to-png' | 'png-to-jpg' | 'webp-to-jpg' | 'jpg-to-webp' | 'png-to-webp',
  file: File
): Promise<void> {
  postProgress(10, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    const targetMime: SupportedOutputMime =
      tool === 'jpg-to-png'
        ? 'image/png'
        : tool === 'png-to-jpg' || tool === 'webp-to-jpg'
          ? 'image/jpeg'
          : 'image/webp';

    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = get2dContext(canvas);

    if (requiresOpaqueBackground(targetMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);

    postProgress(70, 'Converting...');
    const blob = await encodeCanvas(canvas, targetMime);
    const name = buildOutputFileName(file.name, mimeToExtension(targetMime));
    postWorkerResult(self, blob, name);
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleIcoConversion(file: File, dimension = 32): Promise<void> {
  const size = validatePositiveDimension(dimension, 'ICO dimension');
  if (size > MAX_ICO_DIMENSION) {
    throw new Error(`ICO size cannot exceed ${MAX_ICO_DIMENSION}x${MAX_ICO_DIMENSION} pixels.`);
  }

  postProgress(10, 'Preparing for ICO conversion...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    canvas = new OffscreenCanvas(size, size);
    const ctx = get2dContext(canvas);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, size, size);

    postProgress(50, `Encoding ${size}x${size} ICO...`);
    const pngBlob = await canvas.convertToBlob({ type: 'image/png' });
    const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
    const icoBytes = encodePngAsIco(pngBytes, size, size);
    const icoBlob = new Blob([icoBytes], { type: 'image/x-icon' });

    postWorkerResult(self, icoBlob, buildOutputFileName(file.name, '.ico'));
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handlePassportPhoto(file: File, type: 'india' | 'us'): Promise<void> {
  postProgress(10, 'Preparing photo...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    let targetW: number;
    let targetH: number;
    if (type === 'us') {
      const dpi = 300;
      targetW = 2 * dpi;
      targetH = 2 * dpi;
    } else {
      const dpi = 300;
      targetW = Math.round((3.5 / 2.54) * dpi);
      targetH = Math.round((4.5 / 2.54) * dpi);
    }
    const targetAspect = targetW / targetH;

    let sx = 0;
    let sy = 0;
    let sWidth = bitmap.width;
    let sHeight = bitmap.height;
    const currentAspect = bitmap.width / bitmap.height;

    if (currentAspect > targetAspect) {
      sWidth = bitmap.height * targetAspect;
      sx = (bitmap.width - sWidth) / 2;
    } else {
      sHeight = bitmap.width / targetAspect;
      sy = (bitmap.height - sHeight) / 2;
    }

    canvas = new OffscreenCanvas(targetW, targetH);
    const ctx = get2dContext(canvas);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(bitmap, sx, sy, sWidth, sHeight, 0, 0, targetW, targetH);

    postProgress(60, 'Compressing...');
    const compressedBlob =
      type === 'india'
        ? await binarySearchLossyCompression(canvas, 20, 'image/jpeg')
        : await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });

    postWorkerResult(
      self,
      compressedBlob,
      buildOutputFileName(file.name, '.jpg', `_passport_${type}`),
      { outputSize: compressedBlob.size }
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleImageCompression(payload: {
  file: File;
  mode: 'quality' | 'size';
  quality: number;
  targetSizeKB: number;
  convertToWebp?: boolean;
}): Promise<void> {
  const { file, mode, quality, targetSizeKB, convertToWebp } = payload;

  postProgress(10, 'Preparing for compression...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    const outputMime: SupportedOutputMime = convertToWebp
      ? 'image/webp'
      : resolveOutputMime(file.type);

    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = get2dContext(canvas);
    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(bitmap, 0, 0);

    let compressedBlob: Blob;

    if (outputMime === 'image/png') {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      if (mode === 'size') {
        postProgress(35, 'Quantizing PNG to target size...');
        const pngBytes = compressPngToTargetSize(
          imageData.data,
          canvas.width,
          canvas.height,
          targetSizeKB,
          assertNotAborted
        );
        compressedBlob = new Blob([pngBytes], { type: 'image/png' });
      } else {
        postProgress(35, 'Quantizing PNG palette...');
        const pngBytes = compressPngByQuality(
          imageData.data,
          canvas.width,
          canvas.height,
          quality
        );
        compressedBlob = new Blob([pngBytes], { type: 'image/png' });
      }
    } else if (mode === 'size') {
      postProgress(30, 'Compressing to target size...');
      compressedBlob = await binarySearchLossyCompression(canvas, targetSizeKB, outputMime);
    } else {
      postProgress(30, 'Compressing with quality setting...');
      compressedBlob = await canvas.convertToBlob({
        type: outputMime,
        quality: Math.max(0.05, Math.min(1, quality)),
      });
    }

    const outName = buildOutputFileName(file.name, mimeToExtension(outputMime));
    postWorkerResult(self, compressedBlob, outName, {
      originalSize: file.size,
      compressedSize: compressedBlob.size,
    });
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleImageResize(file: File, width: number, height: number): Promise<void> {
  const targetWidth = validatePositiveDimension(width, 'width');
  const targetHeight = validatePositiveDimension(height, 'height');

  postProgress(10, 'Preparing for resize...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    const outputMime = resolveOutputMime(file.type);
    postProgress(50, `Resizing image to ${targetWidth}x${targetHeight}...`);
    canvas = new OffscreenCanvas(targetWidth, targetHeight);
    const ctx = get2dContext(canvas);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, targetWidth, targetHeight);
    }
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

    postProgress(80, 'Encoding image...');
    const blob = await encodeCanvas(canvas, outputMime);
    const outName = buildOutputFileName(file.name, mimeToExtension(outputMime));

    postWorkerResult(self, blob, outName, {
      originalSize: file.size,
      resizedSize: blob.size,
    });
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleBulkImageResize(payload: {
  files: File[];
  resizeMode: 'dimensions' | 'percentage';
  width: number;
  height: number;
  percentage: number;
  keepAspectRatio: boolean;
}): Promise<void> {
  const { files, resizeMode, width, height, percentage, keepAspectRatio } = payload;

  if (!files || files.length === 0) {
    throw new Error('Please provide at least one image to resize.');
  }

  if (resizeMode === 'dimensions') {
    validatePositiveDimension(width, 'width');
    if (!keepAspectRatio) {
      validatePositiveDimension(height, 'height');
    }
  } else if (!Number.isFinite(percentage) || percentage <= 0) {
    throw new Error('Invalid percentage: must be greater than 0.');
  }

  const results: { blob: Blob; name: string }[] = [];

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    const file = files[i];
    postProgress(
      Math.round(((i + 1) / files.length) * 100),
      `Resizing ${i + 1}/${files.length}: ${file.name}`
    );

    const bitmap = await createImageBitmap(file);
    let canvas: OffscreenCanvas | null = null;

    try {
      assertNotAborted();

      let newWidth: number;
      let newHeight: number;
      if (resizeMode === 'dimensions') {
        if (keepAspectRatio) {
          const ratio = bitmap.height / bitmap.width;
          newWidth = Math.max(1, Math.round(width));
          newHeight = Math.max(1, Math.round(newWidth * ratio));
        } else {
          newWidth = Math.max(1, Math.round(width));
          newHeight = Math.max(1, Math.round(height));
        }
      } else {
        const factor = percentage / 100;
        newWidth = Math.max(1, Math.round(bitmap.width * factor));
        newHeight = Math.max(1, Math.round(bitmap.height * factor));
      }

      const outputMime = resolveOutputMime(file.type);
      canvas = new OffscreenCanvas(newWidth, newHeight);
      const ctx = get2dContext(canvas);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (requiresOpaqueBackground(outputMime)) {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, newWidth, newHeight);
      }
      ctx.drawImage(bitmap, 0, 0, newWidth, newHeight);

      const blob = await encodeCanvas(canvas, outputMime);
      results.push({
        blob,
        name: buildOutputFileName(file.name, mimeToExtension(outputMime)),
      });
    } finally {
      bitmap.close();
      releaseOffscreenCanvas(canvas);
    }
  }

  const message: WorkerMultiResultMessage = { type: 'result-multi', results };
  self.postMessage(message);
}

async function handleImageFlipRotate(
  file: File,
  rotation: number,
  flipH: boolean,
  flipV: boolean
): Promise<void> {
  postProgress(25, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();
    postProgress(50, 'Applying transformations...');

    const normalizedRotation = ((rotation % 360) + 360) % 360;
    const isSwapped = normalizedRotation === 90 || normalizedRotation === 270;
    const newWidth = isSwapped ? bitmap.height : bitmap.width;
    const newHeight = isSwapped ? bitmap.width : bitmap.height;

    const outputMime = resolveOutputMime(file.type);
    canvas = new OffscreenCanvas(newWidth, newHeight);
    const ctx = get2dContext(canvas);

    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    ctx.translate(canvas.width / 2, canvas.height / 2);
    if (normalizedRotation !== 0) ctx.rotate((normalizedRotation * Math.PI) / 180);
    if (flipH) ctx.scale(-1, 1);
    if (flipV) ctx.scale(1, -1);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);

    postProgress(90, 'Encoding modified image...');
    const blob = await encodeCanvas(canvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_edited')
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleRoundedCorners(file: File, radiusPercent: number): Promise<void> {
  postProgress(10, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();
    const { width, height } = bitmap;

    canvas = new OffscreenCanvas(width, height);
    const ctx = get2dContext(canvas);

    postProgress(50, 'Applying rounded corners...');
    const clampedPercent = Math.max(0, Math.min(50, radiusPercent));
    const radius = Math.min(width, height) * (clampedPercent / 100);

    ctx.beginPath();
    ctx.moveTo(radius, 0);
    ctx.lineTo(width - radius, 0);
    ctx.quadraticCurveTo(width, 0, width, radius);
    ctx.lineTo(width, height - radius);
    ctx.quadraticCurveTo(width, height, width - radius, height);
    ctx.lineTo(radius, height);
    ctx.quadraticCurveTo(0, height, 0, height - radius);
    ctx.lineTo(0, radius);
    ctx.quadraticCurveTo(0, 0, radius, 0);
    ctx.closePath();
    ctx.clip();

    ctx.drawImage(bitmap, 0, 0);

    postProgress(90, 'Encoding image...');
    // Must use PNG to preserve corner transparency
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    postWorkerResult(self, blob, buildOutputFileName(file.name, '.png', '_rounded'));
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleGrayscale(file: File): Promise<void> {
  postProgress(10, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    const outputMime = resolveOutputMime(file.type);
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = get2dContext(canvas);

    postProgress(50, 'Applying grayscale filter...');
    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.filter = 'grayscale(100%)';
    ctx.drawImage(bitmap, 0, 0);

    postProgress(90, 'Encoding grayscale image...');
    const blob = await encodeCanvas(canvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_grayscale')
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleBrightnessContrastSharpen(
  file: File,
  brightness: number,
  contrast: number,
  sharpen: number
): Promise<void> {
  postProgress(10, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();

    const outputMime = resolveOutputMime(file.type);
    canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = get2dContext(canvas);

    postProgress(30, 'Applying brightness & contrast...');
    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.filter = `brightness(${brightness}) contrast(${contrast})`;
    ctx.drawImage(bitmap, 0, 0);
    ctx.filter = 'none';

    if (sharpen > 0) {
      postProgress(60, 'Applying sharpness...');
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const sharpened = applySharpenConvolution(
        imageData.data,
        canvas.width,
        canvas.height,
        sharpen,
        assertNotAborted
      );
      imageData.data.set(sharpened);
      ctx.putImageData(imageData, 0, 0);
    }

    postProgress(90, 'Encoding adjusted image...');
    const blob = await encodeCanvas(canvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_adjusted')
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleImageBlur(payload: {
  file: File;
  mode: 'global' | 'vignette' | 'focus';
  radius: number;
  vignette: number;
  focus: { x: number; y: number };
}): Promise<void> {
  const { file, mode, radius, vignette, focus } = payload;
  postProgress(10, 'Loading image...');

  const bitmap = await createImageBitmap(file);
  let outputCanvas: OffscreenCanvas | null = null;
  let blurCanvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();
    const { width, height } = bitmap;
    const outputMime = resolveOutputMime(file.type);
    const safeRadius = Math.max(0, radius);

    outputCanvas = new OffscreenCanvas(width, height);
    const outCtx = get2dContext(outputCanvas);

    if (requiresOpaqueBackground(outputMime)) {
      outCtx.fillStyle = '#FFFFFF';
      outCtx.fillRect(0, 0, width, height);
    }

    postProgress(40, 'Processing blur...');

    if (mode === 'global') {
      outCtx.filter = `blur(${safeRadius}px)`;
      outCtx.drawImage(bitmap, 0, 0);
      outCtx.filter = 'none';
    } else {
      // Base layer: sharp original image
      outCtx.drawImage(bitmap, 0, 0);

      // Top layer: blurred copy on a separate canvas with the sharp focal zone punched out
      blurCanvas = new OffscreenCanvas(width, height);
      const blurCtx = get2dContext(blurCanvas);
      blurCtx.filter = `blur(${safeRadius}px)`;
      blurCtx.drawImage(bitmap, 0, 0);
      blurCtx.filter = 'none';

      blurCtx.globalCompositeOperation = 'destination-out';

      const maxDim = Math.max(width, height);
      let gradient: CanvasGradient;

      if (mode === 'vignette') {
        const centerX = width / 2;
        const centerY = height / 2;
        const outerRadius = Math.hypot(width / 2, height / 2);
        const clearRadius = outerRadius * (1 - Math.max(0, Math.min(0.9, vignette)));
        const stopPos = Math.max(0, Math.min(1, clearRadius / outerRadius));

        gradient = blurCtx.createRadialGradient(centerX, centerY, 0, centerX, centerY, outerRadius);
        gradient.addColorStop(0, 'rgba(0,0,0,1)');
        gradient.addColorStop(stopPos, 'rgba(0,0,0,1)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        const centerX = width * Math.max(0, Math.min(1, focus.x));
        const centerY = height * Math.max(0, Math.min(1, focus.y));
        const focusSize = maxDim * (0.15 + 0.2 * (1 - Math.max(0, Math.min(1, vignette))));
        const feather = focusSize * 0.5;
        const totalRadius = Math.max(1, focusSize + feather);

        gradient = blurCtx.createRadialGradient(centerX, centerY, 0, centerX, centerY, totalRadius);
        gradient.addColorStop(0, 'rgba(0,0,0,1)');
        gradient.addColorStop(focusSize / totalRadius, 'rgba(0,0,0,1)');
        gradient.addColorStop(1, 'rgba(0,0,0,0)');
      }

      blurCtx.fillStyle = gradient;
      blurCtx.fillRect(0, 0, width, height);
      blurCtx.globalCompositeOperation = 'source-over';

      // Composite masked blur layer over sharp base layer
      outCtx.drawImage(blurCanvas, 0, 0);
    }

    postProgress(90, 'Encoding output...');
    const blob = await encodeCanvas(outputCanvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_blurred')
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(blurCanvas);
    releaseOffscreenCanvas(outputCanvas);
  }
}

function calculateWatermarkPosition(
  position: string,
  imgW: number,
  imgH: number,
  wmW: number,
  wmH: number,
  margin: number
): { x: number; y: number } {
  const lower = position.toLowerCase();
  let x = (imgW - wmW) / 2;
  let y = (imgH - wmH) / 2;

  if (lower.includes('left')) {
    x = margin;
  } else if (lower.includes('right')) {
    x = imgW - wmW - margin;
  }

  if (lower.includes('top')) {
    y = margin;
  } else if (lower.includes('bottom')) {
    y = imgH - wmH - margin;
  }

  return { x, y };
}

async function handleWatermark(payload: {
  file: File;
  watermarkType: 'text' | 'image';
  text?: string;
  watermarkImage?: File;
  options: {
    position: string;
    opacity: number;
    size: number;
    color?: string;
  };
}): Promise<void> {
  const { file, watermarkType, text, watermarkImage, options } = payload;

  postProgress(10, 'Loading main image...');
  const mainBitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;
  let wmBitmap: ImageBitmap | null = null;

  try {
    assertNotAborted();
    const { width, height } = mainBitmap;
    const outputMime = resolveOutputMime(file.type);

    canvas = new OffscreenCanvas(width, height);
    const ctx = get2dContext(canvas);

    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(mainBitmap, 0, 0);

    postProgress(40, 'Processing watermark...');
    const safeSize = Number.isFinite(options.size) && options.size > 0 ? options.size : 10;
    ctx.globalAlpha = Math.max(0, Math.min(1, options.opacity));
    const margin = Math.min(width, height) * 0.02;

    if (watermarkType === 'text') {
      if (!text || text.trim() === '') {
        throw new Error('Watermark text cannot be empty.');
      }

      const fontSize = Math.max(10, Math.round((safeSize / 100) * width));
      const lineHeight = fontSize * 1.25;
      const lines = text.split(/\r?\n/);

      ctx.font = `${fontSize}px sans-serif`;
      ctx.fillStyle = options.color || '#FFFFFF';
      ctx.textBaseline = 'top';

      let maxLineWidth = 0;
      for (const line of lines) {
        const w = ctx.measureText(line).width;
        if (w > maxLineWidth) maxLineWidth = w;
      }
      const totalHeight = lines.length * lineHeight;

      const pos = calculateWatermarkPosition(
        options.position,
        width,
        height,
        maxLineWidth,
        totalHeight,
        margin
      );

      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 4;

      lines.forEach((line, idx) => {
        const lineWidth = ctx.measureText(line).width;
        const lineX = pos.x + (maxLineWidth - lineWidth) / 2;
        ctx.fillText(line, lineX, pos.y + idx * lineHeight);
      });
    } else if (watermarkType === 'image') {
      if (!watermarkImage) {
        throw new Error('Please select a watermark image.');
      }
      postProgress(50, 'Loading watermark image...');
      wmBitmap = await createImageBitmap(watermarkImage);
      assertNotAborted();

      const wmWidth = Math.max(1, width * (safeSize / 100));
      const ratio = wmBitmap.height / wmBitmap.width;
      const wmHeight = wmWidth * ratio;

      const pos = calculateWatermarkPosition(
        options.position,
        width,
        height,
        wmWidth,
        wmHeight,
        margin
      );

      ctx.drawImage(wmBitmap, pos.x, pos.y, wmWidth, wmHeight);
    }

    ctx.globalAlpha = 1.0;

    postProgress(90, 'Encoding output...');
    const blob = await encodeCanvas(canvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_watermarked')
    );
  } finally {
    mainBitmap.close();
    wmBitmap?.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleMemeGenerator(payload: {
  file: File;
  topText: string;
  bottomText: string;
  textSize: number;
}): Promise<void> {
  const { file, topText, bottomText, textSize } = payload;
  postProgress(10, 'Loading image...');

  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();
    const { width, height } = bitmap;
    const outputMime = resolveOutputMime(file.type);

    canvas = new OffscreenCanvas(width, height);
    const ctx = get2dContext(canvas);

    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(bitmap, 0, 0);

    postProgress(50, 'Rendering text...');
    const percentage = textSize && textSize > 0 ? textSize : 10;
    const fontSize = Math.max(10, Math.floor(width * (percentage / 100)));
    const lineHeight = fontSize * 1.2;
    const padding = fontSize;
    const maxWidth = Math.max(1, width - padding * 2);

    ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Helvetica Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#000000';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.lineWidth = fontSize / 8;

    const getLines = (raw: string): string[] => {
      const trimmed = raw.trim();
      if (!trimmed) return [];
      const words = trimmed.toUpperCase().split(/\s+/);
      const lines: string[] = [];
      let currentLine = words[0];

      for (let i = 1; i < words.length; i++) {
        const word = words[i];
        const testLine = `${currentLine} ${word}`;
        if (ctx.measureText(testLine).width < maxWidth) {
          currentLine = testLine;
        } else {
          lines.push(currentLine);
          currentLine = word;
        }
      }
      lines.push(currentLine);
      return lines;
    };

    const drawTextLines = (lines: string[], startY: number, alignBottom: boolean) => {
      lines.forEach((line, index) => {
        let y: number;
        if (alignBottom) {
          const totalBlockHeight = lines.length * lineHeight;
          y = startY - totalBlockHeight + index * lineHeight + lineHeight * 0.8;
        } else {
          y = startY + index * lineHeight;
        }
        const x = width / 2;
        ctx.strokeText(line, x, y);
        ctx.fillText(line, x, y);
      });
    };

    ctx.textBaseline = 'alphabetic';

    if (topText.trim()) {
      drawTextLines(getLines(topText), padding, false);
    }

    if (bottomText.trim()) {
      drawTextLines(getLines(bottomText), height - padding, true);
    }

    postProgress(90, 'Encoding meme...');
    const blob = await encodeCanvas(canvas, outputMime, 0.9);
    const ext = mimeToExtension(outputMime);
    const outName = `meme_${buildOutputFileName(file.name, ext)}`;

    postWorkerResult(self, blob, outName);
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}

async function handleImageCrop(
  file: File,
  crop: { x: number; y: number; width: number; height: number }
): Promise<void> {
  const cropWidth = validatePositiveDimension(crop.width, 'crop width');
  const cropHeight = validatePositiveDimension(crop.height, 'crop height');

  postProgress(10, 'Loading image for cropping...');
  const bitmap = await createImageBitmap(file);
  let canvas: OffscreenCanvas | null = null;

  try {
    assertNotAborted();
    const outputMime = resolveOutputMime(file.type);

    canvas = new OffscreenCanvas(cropWidth, cropHeight);
    const ctx = get2dContext(canvas);
    if (requiresOpaqueBackground(outputMime)) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cropWidth, cropHeight);
    }

    postProgress(50, 'Cropping image...');
    ctx.drawImage(bitmap, crop.x, crop.y, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);

    postProgress(90, 'Encoding cropped image...');
    const blob = await encodeCanvas(canvas, outputMime);
    postWorkerResult(
      self,
      blob,
      buildOutputFileName(file.name, mimeToExtension(outputMime), '_cropped')
    );
  } finally {
    bitmap.close();
    releaseOffscreenCanvas(canvas);
  }
}
