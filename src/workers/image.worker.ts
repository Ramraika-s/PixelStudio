/// <reference lib="webworker" />

import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import imageCompression from 'browser-image-compression';
import { Image } from 'image-js';
import { removeBackground, preload } from '@imgly/background-removal';

// @ts-ignore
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
      
      case 'image-cropper':
        await handleImageCrop(payload.file, payload.crop);
        break;
      
      case 'image-flip-rotate':
        await handleImageFlipRotate(payload.file, payload.rotation, payload.flipH, payload.flipV);
        break;
      
      case 'rounded-corners':
        await handleRoundedCorners(payload.file, payload.radius);
        break;
      
      case 'grayscale-filter':
        await handleGrayscale(payload.file);
        break;
      
      case 'brightness-contrast-sharpen':
        await handleBrightnessContrastSharpen(payload.file, payload.brightness, payload.contrast, payload.sharpen);
        break;
      
      case 'image-blur':
        await handleImageBlur(payload);
        break;

      case 'watermark-adder':
        await handleWatermark(payload);
        break;

      case 'svg-optimizer':
        await handleSvgOptimization(payload.file);
        break;

      case 'meme-generator':
        await handleMemeGenerator(payload);
        break;

      case 'preload-model':
        await handlePreload();
        break;

      case 'bg-remover':
        await handleBackgroundRemoval(payload.file);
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

// Fix 1: Cast image to 'any' to access toBuffer method which TS misses in definitions
async function getOutputBlob(image: Image, originalFileType: string): Promise<{ blob: Blob, name: string }> {
    const ext = originalFileType.split('/')[1] || 'jpeg';
    let mimeType: 'image/png' | 'image/jpeg';
    let newName: string;
    let buffer: Uint8Array;

    if (ext === 'png') {
        mimeType = 'image/png';
        newName = 'image.png';
        buffer = await (image as any).toBuffer({ format: 'png' });
    } else {
        mimeType = 'image/jpeg';
        newName = 'image.jpg';
        buffer = await (image as any).toBuffer({ format: 'jpeg' });
    }

    // Fix 2: Cast buffer to 'any' for Blob constructor
    return {
        blob: new Blob([buffer as any], { type: mimeType }),
        name: newName,
    };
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
  // Fix 3: Cast Image to 'any' for static load method
  const image = await (Image as any).load(buffer);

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
  const jpegBuffer = await cropped.toBuffer({ format: 'jpeg' });
  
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
    // Fix 4: Cast Image to 'any' for static load method
    const image = await (Image as any).load(buffer);
  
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
    const jpegBuffer = await cropped.toBuffer({ format: 'jpeg' });
  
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
    // Fix 5: Cast Image to 'any'
    const image = await (Image as any).load(buffer);

    postProgress(50, `Resizing image to ${width}x${height}...`);
    const resized = image.resize({ width, height });

    postProgress(80, `Encoding image...`);
    const ext = file.name.split('.').pop()?.toLowerCase();
    let outputBuffer: Uint8Array;
    let mimeType: string;

    if (ext === 'png') {
      outputBuffer = await resized.toBuffer({ format: 'png' });
      mimeType = 'image/png';
    } else {
      outputBuffer = await resized.toBuffer({ format: 'jpeg' });
      mimeType = 'image/jpeg';
    }

    // Fix 6: Cast outputBuffer to any for Blob
    const blob = new Blob([outputBuffer as any], { type: mimeType });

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
        // Fix 7: Cast Image to 'any'
        const image = await (Image as any).load(buffer);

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
        let outputBuffer: Uint8Array;
        let mimeType: string;

        if (ext === 'png') {
            outputBuffer = await resized.toBuffer({ format: 'png' });
            mimeType = 'image/png';
        } else {
            outputBuffer = await resized.toBuffer({ format: 'jpeg' });
            mimeType = 'image/jpeg';
        }
        
        results.push({
            // Fix 8: Cast outputBuffer to any for Blob
            blob: new Blob([outputBuffer as any], { type: mimeType }),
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
  // Fix 9: Cast bytes to any for Blob
  sendResult(new Blob([bytes as any], { type: 'application/pdf' }), 'converted.pdf');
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
    
    // Fix 10: Cast render params to any to avoid pdfjs type strictness
    await page.render({ canvasContext: ctx as any, viewport } as any).promise;

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    results.push({
      blob,
      name: `${file.name.replace(/\.pdf$/i, '')}_page_${i + 1}.jpg`,
    });
  }

  self.postMessage({ type: 'result-multi', results });
}


/* ================================
   Editors & Manipulators
================================ */

async function handleImageCrop(file: File, crop: { x: number; y: number; width: number; height: number; }) {
    postProgress(10, 'Loading image for cropping...');
    const buffer = await file.arrayBuffer();
    // Fix 11: Cast Image to 'any'
    const image = await (Image as any).load(buffer);

    postProgress(50, 'Cropping image...');
    const cropX = Math.round(image.width * (crop.x / 100));
    const cropY = Math.round(image.height * (crop.y / 100));
    const cropWidth = Math.round(image.width * (crop.width / 100));
    const cropHeight = Math.round(image.height * (crop.height / 100));

    const cropped = image.crop({ x: cropX, y: cropY, width: cropWidth, height: cropHeight });
    
    postProgress(90, 'Encoding cropped image...');
    const { blob, name } = await getOutputBlob(cropped, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_cropped$1'));
}

async function handleImageFlipRotate(file: File, rotation: number, flipH: boolean, flipV: boolean) {
    postProgress(25, 'Loading image...');
    const buffer = await file.arrayBuffer();
    // Fix 12: Cast Image to 'any'
    let image = await (Image as any).load(buffer);

    postProgress(50, `Applying transformations...`);

    if (flipH) {
        image = image.flipX();
    }
    if (flipV) {
        image = image.flipY();
    }
    if (rotation !== 0) {
        image = image.rotate(rotation);
    }
    
    postProgress(90, 'Encoding modified image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_edited$1'));
}

async function handleRoundedCorners(file: File, radiusPercent: number) {
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    // Fix 13: Cast Image to 'any'
    let image = await (Image as any).load(buffer);
    
    // 1. Ensure the image is RGBA (4 channels) so we can use transparency
    if (image.components !== 4) {
        image = image.rgba8();
    }

    postProgress(50, `Applying rounded corners...`);
    const width = image.width;
    const height = image.height;
    
    // Calculate radius in pixels based on the smallest dimension
    const radius = Math.min(width, height) * (radiusPercent / 100);
    const radiusSq = radius * radius;

    // 2. Iterate over pixels to "cut" the corners
    for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
            let isTransparent = false;

            // Top-Left Corner
            if (x < radius && y < radius) {
                if ((x - radius) ** 2 + (y - radius) ** 2 > radiusSq) isTransparent = true;
            }
            // Top-Right Corner
            else if (x >= width - radius && y < radius) {
                if ((x - (width - radius)) ** 2 + (y - radius) ** 2 > radiusSq) isTransparent = true;
            }
            // Bottom-Left Corner
            else if (x < radius && y >= height - radius) {
                if ((x - radius) ** 2 + (y - (height - radius)) ** 2 > radiusSq) isTransparent = true;
            }
            // Bottom-Right Corner
            else if (x >= width - radius && y >= height - radius) {
                if ((x - (width - radius)) ** 2 + (y - (height - radius)) ** 2 > radiusSq) isTransparent = true;
            }

            // 3. Set Alpha channel (index 3) to 0 if the pixel is outside the radius
            if (isTransparent) {
                image.setValueXY(x, y, 3, 0);
            }
        }
    }

    postProgress(90, 'Encoding image...');
    // Must use PNG to preserve transparency
    const outputBuffer = await image.toBuffer({ format: 'png' });
    const blob = new Blob([outputBuffer], { type: 'image/png' });
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_rounded.png'));
}


async function handleGrayscale(file: File) {
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    // Fix 14: Cast Image to 'any'
    let image = await (Image as any).load(buffer);

    postProgress(50, `Applying grayscale filter...`);
    image = image.grey();
    
    postProgress(90, 'Encoding grayscale image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_grayscale$1'));
}

async function handleBrightnessContrastSharpen(file: File, brightness: number, contrast: number, sharpen: number) {
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    // Fix 15: Cast Image to 'any'
    let image = await (Image as any).load(buffer);

    postProgress(50, `Applying adjustments...`);

    // Brightness/Contrast values from UI are 0-2, where 1 is no change.
    const brightnessValue = (brightness - 1) * 255;
    const contrastValue = contrast; // contrast is 0-2

    const contrastFactor = (259 * (contrastValue * 255 - 128 + 255)) / (255 * (259 - (contrastValue * 255 - 128)));

    for (let x = 0; x < image.width; x++) {
        for (let y = 0; y < image.height; y++) {
            const pixel = image.getPixelXY(x, y);

            // Brightness
            pixel[0] = Math.max(0, Math.min(255, pixel[0] + brightnessValue));
            pixel[1] = Math.max(0, Math.min(255, pixel[1] + brightnessValue));
            pixel[2] = Math.max(0, Math.min(255, pixel[2] + brightnessValue));

            // Contrast
            pixel[0] = Math.max(0, Math.min(255, contrastFactor * (pixel[0] - 128) + 128));
            pixel[1] = Math.max(0, Math.min(255, contrastFactor * (pixel[1] - 128) + 128));
            pixel[2] = Math.max(0, Math.min(255, contrastFactor * (pixel[2] - 128) + 128));
            
            image.setPixelXY(x, y, pixel);
        }
    }

    if (sharpen > 0) {
        const sharpenFactor = sharpen / 2; // scale it down
        const kernel = [
          [0, -sharpenFactor, 0],
          [-sharpenFactor, 1 + 4 * sharpenFactor, -sharpenFactor],
          [0, -sharpenFactor, 0]
        ];
        image = image.convolution(kernel);
    }
    
    postProgress(90, 'Encoding adjusted image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_adjusted$1'));
}

async function handleImageBlur(payload: { file: File, mode: 'global' | 'vignette' | 'focus', radius: number, vignette: number, focus: {x:number, y:number} }) {
    const { file, mode, radius, vignette, focus } = payload;
    postProgress(10, 'Loading image...');
    
    // 1. createImageBitmap supports standard formats (JPEG, PNG, WebP, GIF, BMP, SVG)
    const bitmap = await createImageBitmap(file);
    const width = bitmap.width;
    const height = bitmap.height;
    
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    postProgress(40, 'Processing blur...');

    // A. GLOBAL BLUR
    if (mode === 'global') {
        ctx.filter = `blur(${radius}px)`;
        ctx.drawImage(bitmap, 0, 0);
    } 
    // B. FOCUS / VIGNETTE (Masking)
    else {
        // Draw sharp base
        ctx.filter = 'none';
        ctx.drawImage(bitmap, 0, 0);

        // Draw blurred top layer
        ctx.save();
        ctx.filter = `blur(${radius}px)`;
        ctx.drawImage(bitmap, 0, 0);
        ctx.restore();

        // Cut out the clear area
        ctx.globalCompositeOperation = 'destination-out';

        const maxDim = Math.max(width, height);
        let gradient;
        
        if (mode === 'vignette') {
            const centerX = width / 2;
            const centerY = height / 2;
            const outerRadius = Math.sqrt((width/2)**2 + (height/2)**2);
            const clearRadius = outerRadius * (1 - Math.min(0.9, vignette)); 

            gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, outerRadius);
            gradient.addColorStop(0, 'rgba(0,0,0,1)'); 
            const stopPos = Math.max(0, Math.min(1, clearRadius / outerRadius));
            gradient.addColorStop(stopPos, 'rgba(0,0,0,1)'); 
            gradient.addColorStop(1, 'rgba(0,0,0,0)'); 

        } else if (mode === 'focus') {
            const centerX = width * focus.x;
            const centerY = height * focus.y;
            const focusSize = maxDim * (0.15 + (0.2 * (1 - vignette)));
            const feather = focusSize * 0.5; 

            gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, focusSize + feather);
            gradient.addColorStop(0, 'rgba(0,0,0,1)'); 
            gradient.addColorStop(focusSize / (focusSize + feather), 'rgba(0,0,0,1)'); 
            gradient.addColorStop(1, 'rgba(0,0,0,0)'); 
        }

        ctx.fillStyle = gradient!;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = 'source-over';
    }

    postProgress(90, 'Encoding output...');
    
    // 2. Determine Output Format
    // We check if the input type is one the browser can write (png, jpeg, webp).
    // If it's something obscure (like bmp or gif), we default to jpeg.
    const supportedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    let mimeType = supportedTypes.includes(file.type) ? file.type : 'image/jpeg';

    // 3. Save
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.95 });

    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_blurred$1'));
}

async function handleWatermark(payload: { file: File, watermarkType: 'text' | 'image', text?: string, watermarkImage?: File, options: any }) {
    const { file, watermarkType, text, watermarkImage, options } = payload;
    
    postProgress(10, 'Loading main image...');
    
    // 1. Load Main Image (Fast Native Bitmap)
    const mainBitmap = await createImageBitmap(file);
    const width = mainBitmap.width;
    const height = mainBitmap.height;

    // 2. Setup Canvas
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    // Draw Main Image
    ctx.drawImage(mainBitmap, 0, 0);

    // 3. Prepare Watermark
    postProgress(40, 'Processing watermark...');
    
    ctx.globalAlpha = Math.max(0, Math.min(1, options.opacity));

    let wmWidth = 0;
    let wmHeight = 0;

    const margin = Math.min(width, height) * 0.02;

    if (watermarkType === 'text') {
        if (!text || text.trim() === '') {
             throw new Error("Watermark text cannot be empty");
        }

        const baseSize = (options.size / 100) * width;
        const fontSize = Math.max(10, Math.round(baseSize)); 
        
        ctx.font = `${fontSize}px sans-serif`;
        ctx.fillStyle = options.color || '#FFFFFF';
        ctx.textBaseline = 'top';

        const metrics = ctx.measureText(text);
        wmWidth = metrics.width;
        wmHeight = fontSize * 1.2;

        const pos = calculatePosition(options.position, width, height, wmWidth, wmHeight, margin);
        
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;
        ctx.fillText(text, pos.x, pos.y);

    } else if (watermarkType === 'image' && watermarkImage) {
        postProgress(50, 'Loading watermark image...');
        const wmBitmap = await createImageBitmap(watermarkImage);
        
        wmWidth = Math.max(1, width * (options.size / 100));
        
        const ratio = wmBitmap.height / wmBitmap.width;
        wmHeight = wmWidth * ratio;

        const pos = calculatePosition(options.position, width, height, wmWidth, wmHeight, margin);

        ctx.drawImage(wmBitmap, pos.x, pos.y, wmWidth, wmHeight);
    }

    ctx.globalAlpha = 1.0;

    postProgress(90, 'Encoding output...');
    
    const supportedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    let mimeType = supportedTypes.includes(file.type) ? file.type : 'image/jpeg';
    
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.95 });
    
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_watermarked$1'));
}

function calculatePosition(position: string, imgW: number, imgH: number, wmW: number, wmH: number, margin: number) {
    let x = 0;
    let y = 0;

    // Horizontal
    if (position.toLowerCase().includes('left')) {
        x = margin;
    } else if (position.toLowerCase().includes('right')) {
        x = imgW - wmW - margin;
    } else { // Center
        x = (imgW - wmW) / 2;
    }

    // Vertical
    if (position.toLowerCase().includes('top')) {
        y = margin;
    } else if (position.toLowerCase().includes('bottom')) {
        y = imgH - wmH - margin;
    } else { // Center
        y = (imgH - wmH) / 2;
    }

    return { x, y };
}


/* ================================
   Developer Tools
================================ */

async function handleSvgOptimization(file: File) {
    postProgress(10, 'Reading SVG file...');
    const svgText = await file.text();
    assertNotAborted();

    postProgress(30, 'Dynamically importing optimizer...');
    
    // SVGO is large, so we import it dynamically.
    // @ts-ignore
    const { optimize } = await import('svgo');

    postProgress(60, 'Optimizing SVG...');
    assertNotAborted();
    
    // Default SVGO plugins provide a good balance of optimization.
    // Fix 16: Cast result to any to access .error safely
    const result = optimize(svgText, {
        multipass: true,
        plugins: [
            { name: 'preset-default' }
        ]
    }) as any;

    if (result.error) {
        throw new Error(`SVG Optimization Error: ${result.error}`);
    }

    const optimizedSvg = result.data;
    const blob = new Blob([optimizedSvg], { type: 'image/svg+xml' });
    
    self.postMessage({
        type: 'result',
        fileName: file.name.replace('.svg', '_optimized.svg'),
        resultUrl: URL.createObjectURL(blob),
        originalSize: file.size,
        optimizedSize: blob.size,
    });
}

/* ================================
   Fun & Social Tools
================================ */

async function handleMemeGenerator(payload: { file: File, topText: string, bottomText: string, textSize: number }) {
    const { file, topText, bottomText, textSize } = payload;
    postProgress(10, 'Loading image...');
    
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    
    // Draw background
    ctx.drawImage(bitmap, 0, 0);
    
    postProgress(50, 'Rendering text...');
    
    // --- KEY FIX: PERCENTAGE BASED SCALING ---
    // textSize should be a number between 1 and 20 (roughly).
    // If the user sends '10', the font will be 10% of the image width.
    
    // Guard against 0 or missing values. Default to 10% of width.
    const percentage = (textSize && textSize > 0) ? textSize : 10;
    
    const fontSize = Math.floor(width * (percentage / 100));
    const lineHeight = fontSize * 1.2;
    // Padding is relative to the font size, not image height, for better consistency
    const padding = fontSize; 
    
    // Define max width for text wrapping (image width minus padding)
    const maxWidth = width - (padding * 2);

    // --- FONT STYLING ---
    ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Helvetica Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#000000';
    ctx.lineJoin = 'round'; 
    ctx.miterLimit = 2;
    ctx.lineWidth = fontSize / 8; // Stroke scales with font

    // --- TEXT WRAPPING HELPER ---
    const getLines = (text: string): string[] => {
        if (!text) return [];
        const words = text.toUpperCase().trim().split(/\s+/);
        const lines: string[] = [];
        let currentLine = words[0];

        for (let i = 1; i < words.length; i++) {
            const word = words[i];
            const testLine = currentLine + " " + word;
            const metrics = ctx.measureText(testLine);
            if (metrics.width < maxWidth) {
                currentLine = testLine;
            } else {
                lines.push(currentLine);
                currentLine = word;
            }
        }
        lines.push(currentLine);
        return lines;
    };

    // --- DRAWING HELPER ---
    const drawTextLines = (lines: string[], startY: number, alignBottom: boolean) => {
        lines.forEach((line, index) => {
            let y;
            if (alignBottom) {
                 const totalBlockHeight = lines.length * lineHeight;
                 // Start from bottom anchor, move up by block height, then down by current line
                 y = (startY - totalBlockHeight) + (index * lineHeight);
                 y += lineHeight * 0.8; // Baseline correction
            } else {
                 y = startY + (index * lineHeight);
            }
            const x = width / 2;
            ctx.strokeText(line, x, y);
            ctx.fillText(line, x, y);
        });
    };

    ctx.textBaseline = 'alphabetic'; 

    if (topText) {
        const lines = getLines(topText);
        // Position: Top of image + padding
        drawTextLines(lines, padding, false);
    }

    if (bottomText) {
        const lines = getLines(bottomText);
        // Position: Bottom of image - padding
        drawTextLines(lines, height - padding, true);
    }

    postProgress(90, 'Encoding meme...');
    const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const blob = await canvas.convertToBlob({ type: mimeType, quality: 0.95 });

    sendResult(blob, `meme_${file.name.replace(/\.[^/.]+$/, "")}.jpg`);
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

/* ================================
   Background Remover (AI / WASM)
================================ */

let isModelPreloaded = false;

async function handlePreload() {
    if (isModelPreloaded) return; // Don't download twice

    try {
        // This downloads the ~20MB assets to the browser cache
        await preload();
        isModelPreloaded = true;
        console.log("AI Model preloaded and ready.");
    } catch (err) {
        console.error("Preload failed (non-critical):", err);
    }
}

async function handleBackgroundRemoval(file: File) {
    postProgress(5, 'Initializing AI Model...');
    assertNotAborted();

    try {
        // Configuration for the AI
        const config: any = {
            // This enables progress tracking updates
            progress: (key: string, current: number, total: number) => {
                // key is usually 'fetch' (downloading model) or 'compute' (processing image)
                
                // Calculate percentage
                // If total is 0 or undefined, we just guess a generic increment
                const fraction = total ? (current / total) : 0;
                let percent = Math.round(fraction * 100);

                // Map the library's internal progress (0-100) to our UI progress (10-90)
                // We keep it between 10 and 90 to leave room for loading/saving
                const uiProgress = 10 + (percent * 0.8);
                
                let message = 'Processing...';
                if (key.includes('fetch')) {
                    message = `Downloading AI Model (${percent}%)...`;
                } else if (key.includes('compute')) {
                    message = `Removing Background (${percent}%)...`;
                }

                postProgress(uiProgress, message);
            },
            // Force output to PNG so transparency works
            output: {
                format: 'image/png',
                quality: 0.8
            }
        };

        // Run the AI
        // note: 'blob' is returned directly by the library
        const blob = await removeBackground(file, config);

        postProgress(95, 'Finalizing...');
        
        // Send result back to main thread
        sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_nobg.png'));

    } catch (error: any) {
        // Common error: Missing COOP/COEP headers (SharedArrayBuffer issues)
        // or Network error downloading the model
        console.error("BG Removal Error:", error);
        throw new Error(`Background removal failed: ${error.message || error}`);
    }
}