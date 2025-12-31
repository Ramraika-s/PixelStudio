/// <reference lib="webworker" />

import heic2any from 'heic2any';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import imageCompression from 'browser-image-compression';


pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.mjs`;

/* ================================
   Abort Handling
================================ */

let aborted = false;

self.onmessage = async (event) => {
  if (event.data?.type === 'abort') {
    aborted = true;
    return;
  }

  const { tool, payload } = event.data;

  try {
    aborted = false;

    switch (tool) {
      case 'jpg-to-png':
      case 'png-to-jpg':
      case 'webp-to-jpg':
      case 'svg-to-png':
        await handleImageConversion(tool, payload.file);
        break;
      
      case 'ico-converter':
        await handleIcoConversion(payload.file);
        break;

      case 'passport-photo-maker':
        await handlePassportPhoto(payload.file);
        break;

      case 'heic-to-jpg':
        await handleHeicToJpg(payload.file);
        break;

      case 'image-to-pdf':
        await handleImageToPdf(payload.files);
        break;

      case 'pdf-to-image':
        await handlePdfToImage(payload.file);
        break;

      default:
        throw new Error('Unknown tool');
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

/* ================================
   Utilities
================================ */

function assertNotAborted() {
  if (aborted) throw new Error('Operation cancelled');
}

function postProgress(progress: number, message: string) {
  self.postMessage({ type: 'progress', progress, message });
}

/* ================================
   Image Conversion
================================ */

async function handleImageConversion(tool: string, file: File) {
  postProgress(10, 'Loading image...');
  assertNotAborted();

  if (tool === 'svg-to-png') {
    const svgText = await file.text();
    const sanitized = svgText.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');

    const svgBlob = new Blob([sanitized], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error('Failed to load SVG image'));
      img.src = url;
    });

    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    URL.revokeObjectURL(url);

    postProgress(70, 'Converting...');
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    sendResult(blob, file.name.replace(/\.svg$/i, '.png'));
    return;
  }

  const bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;

  let type: 'image/png' | 'image/jpeg';
  let name: string;

  if (tool === 'jpg-to-png') {
    type = 'image/png';
    name = file.name.replace(/\.(jpg|jpeg)$/i, '.png');
    ctx.drawImage(bitmap, 0, 0);
  } else { // png-to-jpg, webp-to-jpg
    type = 'image/jpeg';
    name = file.name.replace(/\.(png|webp)$/i, '.jpg');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
  }

  postProgress(70, 'Converting...');
  const blob = await canvas.convertToBlob({ type, quality: 0.9 });
  sendResult(blob, name);
}

async function handleIcoConversion(file: File) {
    postProgress(10, 'Preparing for ICO conversion...');
    assertNotAborted();
    
    const options = {
        maxSizeMB: 1,
        maxWidthOrHeight: 32,
        useWebWorker: false, // Already in a worker
        alwaysKeepResolution: true,
        fileType: 'image/x-icon',
    };

    postProgress(50, 'Converting to ICO...');
    const icoBlob = await imageCompression(file, options);
    
    sendResult(icoBlob, file.name.replace(/\.[^.]+$/, '.ico'));
}

/* ================================
   Passport Photo Maker (India)
================================ */

async function handlePassportPhoto(file: File) {
  postProgress(10, 'Preparing photo...');
  assertNotAborted();

  const bitmap = await createImageBitmap(file);

  const TARGET_W = 413;
  const TARGET_H = 531;
  const ratio = TARGET_W / TARGET_H;

  let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;

  if (bitmap.width / bitmap.height > ratio) {
    sw = sh * ratio;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = sw / ratio;
    sy = (bitmap.height - sh) / 2;
  }

  const canvas = new OffscreenCanvas(TARGET_W, TARGET_H);
  const ctx = canvas.getContext('2d')!;

  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, TARGET_W, TARGET_H);
  ctx.filter = 'contrast(1.05) brightness(1.02)';
  
  // Re-draw with filter applied
  const filteredBitmap = await canvas.transferToImageBitmap();
  ctx.clearRect(0,0, canvas.width, canvas.height);
  ctx.drawImage(filteredBitmap, 0, 0);


  postProgress(60, 'Compressing...');
  let quality = 0.9;
  let blob: Blob;

  while (quality >= 0.6) {
    assertNotAborted();
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (blob.size < 20 * 1024) break;
    quality -= 0.05;
  }

  if (!blob! || blob!.size >= 20 * 1024) {
    throw new Error('Could not compress the image to under 20KB while maintaining reasonable quality.');
  }

  sendResult(blob!, file.name.replace(/\..+$/, '_passport.jpg'));
}

/* ================================
   HEIC → JPG
================================ */

async function handleHeicToJpg(file: File) {
  postProgress(30, 'Converting HEIC...');
  assertNotAborted();

  const result = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });

  const blob = Array.isArray(result) ? result[0] : result;
  sendResult(blob as Blob, file.name.replace(/\.(heic|heif)$/i, '.jpg'));
}

/* ================================
   Image → PDF
================================ */

async function handleImageToPdf(files: File[]) {
  const { PDFDocument } = PDFLib;
  const pdf = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    postProgress(((i + 1) / files.length) * 90, `Processing ${i + 1}/${files.length}`);

    const buf = await files[i].arrayBuffer();
    let img;

    try {
      if (files[i].type === 'image/jpeg') img = await pdf.embedJpg(buf);
      else if (files[i].type === 'image/png') img = await pdf.embedPng(buf);
      else continue;
    } catch (e) {
      console.error(`Skipping unsupported image ${files[i].name}: ${e}`);
      continue;
    }


    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  const bytes = await pdf.save();
  sendResult(new Blob([bytes], { type: 'application/pdf' }), 'converted.pdf');
}

/* ================================
   PDF → Image (pdf.js)
================================ */

async function handlePdfToImage(file: File) {
  const scale = 2;
  const quality = 0.85;

  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(buf).promise;

  const results: { blob: Blob; name: string }[] = [];

  for (let i = 0; i < pdf.numPages; i++) {
    assertNotAborted();
    postProgress(((i + 1) / pdf.numPages) * 90, `Rendering page ${i + 1}`);

    const page = await pdf.getPage(i + 1);
    const viewport = page.getViewport({ scale });

    const canvas = new OffscreenCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d')!;
    await page.render({ canvasContext: ctx, viewport }).promise;

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    results.push({
      blob,
      name: `${file.name.replace(/\.pdf$/i, '')}_page_${i + 1}.jpg`,
    });
  }

  self.postMessage({ type: 'result-multi', results });
}

/* ================================
   Result Helper
================================ */

function sendResult(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  self.postMessage({
    type: 'result',
    fileName: name,
    resultUrl: url,
  });
}
