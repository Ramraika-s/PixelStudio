/// <reference lib="webworker" />

import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import imageCompression from 'browser-image-compression';
import { Image, Font } from 'image-js';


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

async function getOutputBlob(image: Image, originalFileType: string): Promise<{ blob: Blob, name: string }> {
    const ext = originalFileType.split('/')[1] || 'jpeg';
    let mimeType: string;
    let newName: string;
    let buffer: ArrayBuffer;

    if (ext === 'png') {
        mimeType = 'image/png';
        newName = 'image.png';
        buffer = await image.toBuffer('png');
    } else {
        mimeType = 'image/jpeg';
        newName = 'image.jpg';
        buffer = await image.toBuffer('jpeg');
    }

    return {
        blob: new Blob([buffer], { type: mimeType }),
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
   Editors & Manipulators
================================ */

async function handleImageCrop(file: File, crop: { x: number; y: number; width: number; height: number; }) {
    postProgress(10, 'Loading image for cropping...');
    const buffer = await file.arrayBuffer();
    const image = await Image.load(buffer);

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
    let image = await Image.load(buffer);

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
    let image = await Image.load(buffer);
    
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
    const outputBuffer = await image.toBuffer('png');
    const blob = new Blob([outputBuffer], { type: 'image/png' });
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_rounded.png'));
}

async function handleGrayscale(file: File) {
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    let image = await Image.load(buffer);

    postProgress(50, `Applying grayscale filter...`);
    image = image.grey();
    
    postProgress(90, 'Encoding grayscale image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_grayscale$1'));
}

async function handleBrightnessContrastSharpen(file: File, brightness: number, contrast: number, sharpen: number) {
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    let image = await Image.load(buffer);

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
        // FIX: Changed .convolve() to .convolution()
        image = image.convolution(kernel);
    }
    
    postProgress(90, 'Encoding adjusted image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_adjusted$1'));
}

async function handleImageBlur(payload: { file: File, mode: 'global' | 'vignette' | 'focus', radius: number, vignette: number, focus: {x:number, y:number} }) {
    const { file, mode, radius, vignette, focus } = payload;
    postProgress(10, 'Loading image...');
    const buffer = await file.arrayBuffer();
    let image = await Image.load(buffer);

    postProgress(50, `Applying ${mode} blur...`);
    
    // CSS blur(radius) uses a sigma approx radius / 2
    const sigma = radius / 2;

    if (mode === 'global') {
        image = image.gaussianFilter({ sigma });
    } else {
        // Create a blurred clone
        const blurred = image.clone().gaussianFilter({ sigma });
        
        const width = image.width;
        const height = image.height;
        const minDim = Math.min(width, height);
        
        // --- Calculate geometry constants outside the loop ---
        
        // Focus Mode:
        // Use 'vignette' (0-1) to determine the size of the clear center.
        // Lower vignette = larger clear area.
        const focusClearRadius = minDim * (0.1 + (0.3 * (1 - vignette))); 
        const focusFadeRadius = minDim * 0.2;

        // Vignette Mode:
        // Calculate max distance to corner for normalization
        const vignetteOuter = Math.sqrt((width/2)**2 + (height/2)**2); 
        // Adjust the start point of the blur based on intensity
        const vignetteInner = vignetteOuter * (1 - (vignette * 0.8)); 

        for (let x = 0; x < width; x++) {
            for (let y = 0; y < height; y++) {
                let mixFactor = 0; // 0 = original (clear), 1 = blurred

                if (mode === 'vignette') {
                    const dx = x - width / 2;
                    const dy = y - height / 2;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    
                    if (dist < vignetteInner) mixFactor = 0;
                    else mixFactor = (dist - vignetteInner) / (vignetteOuter - vignetteInner);

                } else if (mode === 'focus') {
                    const focusX = width * focus.x;
                    const focusY = height * focus.y;
                    const dx = x - focusX;
                    const dy = y - focusY;
                    const dist = Math.sqrt(dx * dx + dy * dy);
                    
                    if (dist < focusClearRadius) {
                        mixFactor = 0;
                    } else if (dist > focusClearRadius + focusFadeRadius) {
                        mixFactor = 1;
                    } else {
                        mixFactor = (dist - focusClearRadius) / focusFadeRadius;
                    }
                }

                // Clamp mixFactor to 0-1
                mixFactor = Math.max(0, Math.min(1, mixFactor));

                // Only write pixels that need modification
                if (mixFactor > 0) {
                    const originalPixel = image.getPixelXY(x, y);
                    const blurredPixel = blurred.getPixelXY(x, y);
                    
                    // Linear Interpolation: original + (blurred - original) * mix
                    const r = originalPixel[0] + (blurredPixel[0] - originalPixel[0]) * mixFactor;
                    const g = originalPixel[1] + (blurredPixel[1] - originalPixel[1]) * mixFactor;
                    const b = originalPixel[2] + (blurredPixel[2] - originalPixel[2]) * mixFactor;
                    
                    // Handle Alpha Channel if present (components = 4)
                    if (image.components === 4) {
                         const a = originalPixel[3] + (blurredPixel[3] - originalPixel[3]) * mixFactor;
                         image.setPixelXY(x, y, [r, g, b, a]);
                    } else {
                         image.setPixelXY(x, y, [r, g, b]);
                    }
                }
            }
        }
    }
    
    postProgress(90, 'Encoding blurred image...');
    const { blob } = await getOutputBlob(image, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_blurred$1'));
}


async function handleWatermark(payload: { file: File, watermarkType: 'text' | 'image', text?: string, watermarkImage?: File, options: any }) {
    const { file, watermarkType, text, watermarkImage, options } = payload;
    
    postProgress(10, 'Loading main image...');
    const mainImageBuffer = await file.arrayBuffer();
    const mainImage = await Image.load(mainImageBuffer);
    
    let watermark;
    
    if (watermarkType === 'image' && watermarkImage) {
        postProgress(20, 'Loading watermark image...');
        const watermarkBuffer = await watermarkImage.arrayBuffer();
        watermark = await Image.load(watermarkBuffer);
    } else if (watermarkType === 'text' && text) {
        postProgress(20, 'Creating text watermark...');
        const fontSize = Math.round(mainImage.width * (options.size / 200));
        const canvas = new OffscreenCanvas(fontSize * text.length, fontSize * 1.5);
        const ctx = canvas.getContext('2d')!;
        ctx.font = `${fontSize}px sans-serif`;
        ctx.fillStyle = `rgba(255, 255, 255, ${options.opacity})`;
        ctx.fillText(text, 0, fontSize);
        
        const textBlob = await canvas.convertToBlob({ type: 'image/png' });
        const textBuffer = await textBlob.arrayBuffer();
        watermark = await Image.load(textBuffer);
    } else {
        throw new Error('Invalid watermark configuration.');
    }
    
    assertNotAborted();

    postProgress(40, 'Resizing watermark...');
    const watermarkSize = mainImage.width * (options.size / 100);
    watermark = watermark.resize({ width: watermarkSize });

    watermark.opacity(options.opacity);

    postProgress(60, 'Positioning watermark...');
    const position = getWatermarkPosition(mainImage, watermark, options.position);

    postProgress(70, 'Applying watermark...');
    // @ts-ignore
    const watermarkedImage = mainImage.draw(watermark, { x: position.x, y: position.y, blend: 'add' });


    postProgress(90, 'Encoding final image...');
    const { blob } = await getOutputBlob(watermarkedImage, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_watermarked$1'));
}

function getWatermarkPosition(main: Image, watermark: Image, position: string): { x: number, y: number } {
    let x, y;
    const margin = Math.min(main.width, main.height) * 0.02; // 2% margin

    // X position
    if (position.includes('Right')) {
        x = main.width - watermark.width - margin;
    } else if (position.includes('Left')) {
        x = margin;
    } else { // center
        x = (main.width - watermark.width) / 2;
    }

    // Y position
    if (position.includes('bottom')) {
        y = main.height - watermark.height - margin;
    } else if (position.includes('top')) {
        y = margin;
    } else { // center
        y = (main.height - watermark.height) / 2;
    }

    return { x, y };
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
