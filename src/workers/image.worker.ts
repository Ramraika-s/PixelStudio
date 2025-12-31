/// <reference lib="webworker" />

import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import imageCompression from 'browser-image-compression';
import { Image } from 'image-js';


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
      case 'jpg-to-webp':
      case 'png-to-webp':
        await handleImageConversion(tool, payload.file);
        break;
      
      case 'ico-converter':
        await handleIcoConversion(payload.file, payload.dimension);
        break;

      case 'passport-photo-maker':
        await handlePassportPhoto(payload.file);
        break;

      case 'passport-photo-maker-us':
        await handlePassportPhotoUS(payload.file);
        break;

      case 'image-compressor':
        await handleImageCompression(payload.file, payload.options);
        break;
      
      case 'image-resizer':
        await handleImageResize(payload.file, payload.width, payload.height);
        break;
      
      case 'bulk-image-resizer':
        await handleBulkImageResize(payload);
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

  const bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;

  let type: 'image/png' | 'image/jpeg' | 'image/webp';
  let name: string;
  let quality: number | undefined = 0.9;

  if (tool === 'jpg-to-png') {
    type = 'image/png';
    name = file.name.replace(/\.(jpg|jpeg)$/i, '.png');
    ctx.drawImage(bitmap, 0, 0);
    quality = undefined; // PNG is lossless
  } else if (tool === 'png-to-jpg' || tool === 'webp-to-jpg') {
    type = 'image/jpeg';
    name = file.name.replace(/\.(png|webp)$/i, '.jpg');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0);
  } else if (tool === 'jpg-to-webp' || tool === 'png-to-webp') {
    type = 'image/webp';
    name = file.name.replace(/\.(jpg|jpeg|png)$/i, '.webp');
    ctx.drawImage(bitmap, 0, 0);
  }
   else {
    throw new Error('Unsupported conversion type');
  }

  postProgress(70, 'Converting...');
  const blob = await canvas.convertToBlob({ type, quality });
  sendResult(blob, name);
}

async function handleIcoConversion(file: File, dimension: number = 32) {
    postProgress(10, 'Preparing for ICO conversion...');
    assertNotAborted();
    
    const options = {
        maxSizeMB: 1,
        maxWidthOrHeight: dimension,
        useWebWorker: false, // Already in a worker
        alwaysKeepResolution: true,
        fileType: 'image/x-icon',
    };

    postProgress(50, `Converting to ${dimension}x${dimension} ICO...`);
    const icoBlob = await imageCompression(file, options);
    
    sendResult(icoBlob, file.name.replace(/\.[^.]+$/, '.ico'));
}

/* ================================
   Passport Photo Maker (India)
================================ */

async function handlePassportPhoto(file: File) {
  postProgress(10, 'Preparing photo...');
  assertNotAborted();

  const buffer = await file.arrayBuffer();
  const image = await Image.load(buffer);

  const TARGET_W_CM = 3.5;
  const TARGET_H_CM = 4.5;
  const DPI = 300;
  const TARGET_W_PX = Math.round(TARGET_W_CM / 2.54 * DPI);
  const TARGET_H_PX = Math.round(TARGET_H_CM / 2.54 * DPI);

  postProgress(30, 'Cropping and resizing...');
  const cropped = image.crop({
    width: image.width,
    height: Math.round(image.width * (TARGET_H_PX / TARGET_W_PX))
  }).resize({
    width: TARGET_W_PX,
    height: TARGET_H_PX
  });


  postProgress(60, 'Compressing...');
  const jpegBuffer = await cropped.toBuffer('jpeg', { quality: 90 });
  
  const options = {
    maxSizeMB: 0.019, // 20KB
    useWebWorker: false,
  };

  const compressedBlob = await imageCompression(new File([jpegBuffer], file.name, {type: 'image/jpeg'}), options);

  sendResult(compressedBlob, file.name.replace(/\..+$/, '_passport.jpg'));
}


/* ================================
   Passport Photo Maker (US)
================================ */
async function handlePassportPhotoUS(file: File) {
    postProgress(10, 'Preparing US photo...');
    assertNotAborted();
  
    const buffer = await file.arrayBuffer();
    const image = await Image.load(buffer);
  
    const TARGET_SIZE_INCHES = 2;
    const DPI = 300;
    const TARGET_PX = TARGET_SIZE_INCHES * DPI; // 600px
  
    postProgress(30, 'Cropping to square...');
    const cropped = image.crop({
      width: Math.min(image.width, image.height),
      height: Math.min(image.width, image.height)
    }).resize({
      width: TARGET_PX,
      height: TARGET_PX
    });
  
    postProgress(70, 'Converting to JPEG...');
    const jpegBuffer = await cropped.toBuffer('jpeg', { quality: 95 });
  
    sendResult(new Blob([jpegBuffer], { type: 'image/jpeg' }), file.name.replace(/\..+$/, '_passport_us.jpg'));
}

/* ================================
   Image Compressor
================================ */
async function handleImageCompression(file: File, opts: { mode: 'quality' | 'size', quality: number, targetSize: number }) {
    postProgress(10, 'Preparing for compression...');
    assertNotAborted();

    const options = {
      maxSizeMB: opts.mode === 'size' ? opts.targetSize : 2, // Use target size if specified
      initialQuality: opts.mode === 'quality' ? opts.quality : undefined, // Use quality if specified
      useWebWorker: false,
      onProgress: (p: number) => {
        postProgress(10 + (p * 0.8), 'Compressing image...');
      }
    };
    
    const compressedBlob = await imageCompression(file, options);
    
    self.postMessage({
        type: 'result',
        fileName: file.name,
        resultUrl: URL.createObjectURL(compressedBlob),
        originalSize: file.size,
        compressedSize: compressedBlob.size,
    });
}

/* ================================
   Image Resizer
================================ */
async function handleImageResize(file: File, width: number, height: number) {
    postProgress(10, 'Preparing for resize...');
    assertNotAborted();
    
    const buffer = await file.arrayBuffer();
    const image = await Image.load(buffer);

    postProgress(50, `Resizing image to ${width}x${height}...`);
    const resized = image.resize({ width, height });

    postProgress(80, `Encoding image...`);
    const ext = file.name.split('.').pop()?.toLowerCase();
    let outputBuffer: ArrayBuffer;
    let mimeType: string;

    if (ext === 'png') {
      outputBuffer = await resized.toBuffer('png');
      mimeType = 'image/png';
    } else {
      outputBuffer = await resized.toBuffer('jpeg');
      mimeType = 'image/jpeg';
    }

    const blob = new Blob([outputBuffer], { type: mimeType });

    self.postMessage({
        type: 'result',
        fileName: file.name,
        resultUrl: URL.createObjectURL(blob),
        originalSize: file.size,
        resizedSize: blob.size,
    });
}

async function handleBulkImageResize(payload: any) {
    const { files, resizeMode, width, height, percentage, keepAspectRatio } = payload;
    const results: { blob: Blob; name: string }[] = [];

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        postProgress(((i + 1) / files.length) * 100, `Resizing ${i + 1}/${files.length}: ${file.name}`);
        assertNotAborted();
        
        const buffer = await file.arrayBuffer();
        const image = await Image.load(buffer);

        let newWidth, newHeight;
        if (resizeMode === 'dimensions') {
            if (keepAspectRatio) {
                const resized = image.resize({width});
                newWidth = resized.width;
                newHeight = resized.height;
            } else {
                newWidth = width;
                newHeight = height;
            }
        } else { // percentage
            const factor = percentage / 100;
            newWidth = Math.round(image.width * factor);
            newHeight = Math.round(image.height * factor);
        }

        const resized = image.resize({ width: newWidth, height: newHeight });
        
        const ext = file.name.split('.').pop()?.toLowerCase();
        let outputBuffer: ArrayBuffer;
        let mimeType: string;

        if (ext === 'png') {
            outputBuffer = await resized.toBuffer('png');
            mimeType = 'image/png';
        } else {
            outputBuffer = await resized.toBuffer('jpeg');
            mimeType = 'image/jpeg';
        }
        
        results.push({
            blob: new Blob([outputBuffer], { type: mimeType }),
            name: file.name,
        });
    }

    self.postMessage({ type: 'result-multi', results });
}


/* ================================
   Image → PDF
================================ */

async function handleImageToPdf(files: File[]) {
  const pdfDoc = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    postProgress(((i + 1) / files.length) * 90, `Processing ${i + 1}/${files.length}`);

    const buf = await files[i].arrayBuffer();
    let img;

    try {
      if (files[i].type === 'image/jpeg') img = await pdfDoc.embedJpg(buf);
      else if (files[i].type === 'image/png') img = await pdfDoc.embedPng(buf);
      else continue;
    } catch (e) {
      console.error(`Skipping unsupported image ${files[i].name}: ${e}`);
      continue;
    }


    const page = pdfDoc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  const bytes = await pdfDoc.save();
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
