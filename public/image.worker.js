/* ================================
   Global Imports (CSP-Safe)
================================ */

self.importScripts(
  'https://unpkg.com/heic2any@0.0.4/dist/heic2any.min.js',
  'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
  'https://unpkg.com/pdfjs-dist@4.4.168/build/pdf.min.js',
  'https://cdn.jsdelivr.net/npm/browser-image-compression@2.0.2/dist/browser-image-compression.js'
);

self.pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://unpkg.com/pdfjs-dist@4.4.168/build/pdf.worker.min.js';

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
        await handlePdfToImage(payload.file, payload.options);
        break;

      default:
        throw new Error('Unknown tool');
    }
  } catch (err) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

/* ================================
   Utilities
================================ */

function assertNotAborted() {
  if (aborted) throw new Error('Operation cancelled');
}

function postProgress(progress, message) {
  self.postMessage({ type: 'progress', progress, message });
}

/* ================================
   Image Conversion
================================ */

async function handleImageConversion(tool, file) {
  postProgress(10, 'Loading image...');
  assertNotAborted();

  let bitmap;

  if (tool === 'svg-to-png') {
    const svgText = await file.text();
    const sanitized = svgText.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '');

    const svgBlob = new Blob([sanitized], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(svgBlob);

    const img = new Image();
    await new Promise((res) => {
      img.onload = res;
      img.src = url;
    });

    const canvas = new OffscreenCanvas(img.width, img.height);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);

    URL.revokeObjectURL(url);

    const blob = await canvas.convertToBlob({ type: 'image/png' });
    sendResult(blob, file.name.replace(/\.svg$/i, '.png'));
    return;
  }

  bitmap = await createImageBitmap(file);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');

  let type, name;

  if (tool === 'jpg-to-png') {
    type = 'image/png';
    name = file.name.replace(/\.(jpg|jpeg)$/i, '.png');
    ctx.drawImage(bitmap, 0, 0);
  } else {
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

/* ================================
   ICO Conversion
================================ */
async function handleIcoConversion(file) {
    postProgress(10, 'Loading image...');
    assertNotAborted();

    const options = {
        maxSizeMB: 1,
        maxWidthOrHeight: 32,
        useWebWorker: false, 
    };

    const compressedFile = await imageCompression(file, options);
    const canvas = new OffscreenCanvas(32, 32);
    const ctx = canvas.getContext('2d');
    const bitmap = await createImageBitmap(compressedFile);

    ctx.drawImage(bitmap, 0, 0, 32, 32);

    postProgress(70, 'Converting to ICO...');
    
    // Manual ICO creation
    const buf = new ArrayBuffer(22 + 32 * 32 * 4);
    const view = new DataView(buf);

    // ICONDIR
    view.setUint16(0, 0, true); // reserved
    view.setUint16(2, 1, true); // 1 for icon
    view.setUint16(4, 1, true); // 1 image in file

    // ICONDIRENTRY
    view.setUint8(6, 32); // width
    view.setUint8(7, 32); // height
    view.setUint8(8, 0); // color palette
    view.setUint8(9, 0); // reserved
    view.setUint16(10, 1, true); // color planes
    view.setUint16(12, 32, true); // bits per pixel
    view.setUint32(14, 32 * 32 * 4 + 40, true); // size of bitmap data
    view.setUint32(18, 22, true); // offset of bitmap data

    // BITMAPINFOHEADER
    const bmpOffset = 22;
    view.setUint32(bmpOffset, 40, true); // header size
    view.setUint32(bmpOffset + 4, 32, true); // width
    view.setUint32(bmpOffset + 8, 64, true); // height (double for XOR mask)
    view.setUint16(bmpOffset + 12, 1, true); // planes
    view.setUint16(bmpOffset + 14, 32, true); // bpp
    view.setUint32(bmpOffset + 16, 0, true); // compression
    view.setUint32(bmpOffset + 20, 32 * 32 * 4, true); // image size
    view.setUint32(bmpOffset + 24, 0, true); // x-pixels-per-meter
    view.setUint32(bmpOffset + 28, 0, true); // y-pixels-per-meter
    view.setUint32(bmpOffset + 32, 0, true); // colors used
    view.setUint32(bmpOffset + 36, 0, true); // important colors

    // Pixel data (bottom-up BGRa)
    const imgData = ctx.getImageData(0, 0, 32, 32).data;
    let pixelOffset = bmpOffset + 40;
    for (let y = 31; y >= 0; y--) {
        for (let x = 0; x < 32; x++) {
            const i = (y * 32 + x) * 4;
            view.setUint8(pixelOffset++, imgData[i + 2]); // B
            view.setUint8(pixelOffset++, imgData[i + 1]); // G
            view.setUint8(pixelOffset++, imgData[i]); // R
            view.setUint8(pixelOffset++, imgData[i + 3]); // A
        }
    }
    
    const blob = new Blob([buf], { type: 'image/x-icon' });
    sendResult(blob, file.name.replace(/\..+$/, '.ico'));
}


/* ================================
   Passport Photo Maker (India)
================================ */

async function handlePassportPhoto(file) {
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
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, TARGET_W, TARGET_H);
  ctx.filter = 'contrast(1.05) brightness(1.02)';

  postProgress(60, 'Compressing...');
  let quality = 0.9;
  let blob;

  while (quality >= 0.6) {
    blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    if (blob.size < 20 * 1024) break;
    quality -= 0.05;
  }

  if (!blob || blob.size >= 20 * 1024) {
    throw new Error('Cannot reach <20KB without quality loss.');
  }

  sendResult(blob, file.name.replace(/\..+$/, '_passport.jpg'));
}

/* ================================
   HEIC → JPG
================================ */

async function handleHeicToJpg(file) {
  postProgress(30, 'Converting HEIC...');
  assertNotAborted();

  const result = await heic2any({
    blob: file,
    toType: 'image/jpeg',
    quality: 0.9,
  });

  const blob = Array.isArray(result) ? result[0] : result;
  sendResult(blob, file.name.replace(/\.(heic|heif)$/i, '.jpg'));
}

/* ================================
   Image → PDF
================================ */

async function handleImageToPdf(files) {
  const { PDFDocument } = self.PDFLib;
  const pdf = await PDFDocument.create();

  for (let i = 0; i < files.length; i++) {
    assertNotAborted();
    postProgress(((i + 1) / files.length) * 90, `Processing ${i + 1}/${files.length}`);

    const buf = await files[i].arrayBuffer();
    let img;

    if (files[i].type === 'image/jpeg') img = await pdf.embedJpg(buf);
    else if (files[i].type === 'image/png') img = await pdf.embedPng(buf);
    else continue;

    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  const bytes = await pdf.save();
  sendResult(new Blob([bytes], { type: 'application/pdf' }), 'converted.pdf');
}

/* ================================
   PDF → Image (pdf.js)
================================ */

async function handlePdfToImage(file, options = {}) {
  const scale = options.scale ?? 2;
  const quality = options.quality ?? 0.85;

  const buf = await file.arrayBuffer();
  const pdf = await self.pdfjsLib.getDocument(buf).promise;

  const results = [];

  for (let i = 0; i < pdf.numPages; i++) {
    assertNotAborted();
    postProgress(((i + 1) / pdf.numPages) * 90, `Rendering page ${i + 1}`);

    const page = await pdf.getPage(i + 1);
    const viewport = page.getViewport({ scale });

    const canvas = new OffscreenCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d');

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

function sendResult(blob, name) {
  const url = URL.createObjectURL(blob);
  self.postMessage({
    type: 'result',
    fileName: name,
    resultUrl: url,
    revokeAfterDownload: true,
  });
}
