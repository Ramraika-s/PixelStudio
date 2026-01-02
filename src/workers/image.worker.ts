/// <reference lib="webworker" />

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
        await handleImageCompression(payload);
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

async function getOutputBlob(canvas: OffscreenCanvas, fileType: string): Promise<Blob> {
    const supportedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    let mimeType = supportedTypes.includes(fileType) ? fileType : 'image/jpeg';
    return await canvas.convertToBlob({ type: mimeType, quality: 0.95 });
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
    
    const bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(dimension, dimension);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, dimension, dimension);
    
    postProgress(50, `Converting to ${dimension}x${dimension} ICO...`);
    const blob = await canvas.convertToBlob({ type: 'image/x-icon' });
    
    sendResult(blob, file.name.replace(/\.[^.]+$/, '.ico'));
}

async function binarySearchCompression(canvas: OffscreenCanvas, targetSizeKB: number, initialQuality = 0.9, mimeType = 'image/jpeg') {
  let low = 0;
  let high = 1;
  let quality = initialQuality;
  let bestBlob: Blob | null = null;
  
  // Try to get a blob at the initial quality first
  bestBlob = await canvas.convertToBlob({ type: mimeType, quality });
  if (bestBlob.size / 1024 <= targetSizeKB) {
      // If we are already under the target, no need to search
      return bestBlob;
  }

  for (let i = 0; i < 10; i++) { // Limit iterations to prevent infinite loops
    assertNotAborted();
    quality = (low + high) / 2;
    const blob = await canvas.convertToBlob({ type: mimeType, quality });

    if (blob.size / 1024 <= targetSizeKB) {
      bestBlob = blob;
      low = quality; // Try for better quality
    } else {
      high = quality; // Need more compression
    }
  }

  if (!bestBlob) {
    // If no blob was ever under the target size, return the most compressed one we found
    return canvas.convertToBlob({ type: mimeType, quality: low });
  }

  return bestBlob;
}


/* ================================
   Passport Photo Maker (India)
================================ */

async function handlePassportPhoto(file: File) {
  postProgress(10, 'Preparing photo...');
  assertNotAborted();

  const bitmap = await createImageBitmap(file);

  const TARGET_W_CM = 3.5;
  const TARGET_H_CM = 4.5;
  const DPI = 300;
  const TARGET_W_PX = Math.round(TARGET_W_CM / 2.54 * DPI);
  const TARGET_H_PX = Math.round(TARGET_H_CM / 2.54 * DPI);
  const TARGET_ASPECT = TARGET_W_PX / TARGET_H_PX;

  let sx=0, sy=0, sWidth=bitmap.width, sHeight=bitmap.height;
  const currentAspect = bitmap.width / bitmap.height;

  if (currentAspect > TARGET_ASPECT) { // Image is wider than target
      sWidth = bitmap.height * TARGET_ASPECT;
      sx = (bitmap.width - sWidth) / 2;
  } else { // Image is taller than target
      sHeight = bitmap.width / TARGET_ASPECT;
      sy = (bitmap.height - sHeight) / 2;
  }

  const canvas = new OffscreenCanvas(TARGET_W_PX, TARGET_H_PX);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, sx, sy, sWidth, sHeight, 0, 0, TARGET_W_PX, TARGET_H_PX);


  postProgress(60, 'Compressing...');
  const compressedBlob = await binarySearchCompression(canvas, 20); // 20KB target

  sendResult(compressedBlob, file.name.replace(/\..+$/, '_passport.jpg'));
}


/* ================================
   Passport Photo Maker (US)
================================ */
async function handlePassportPhotoUS(file: File) {
    postProgress(10, 'Preparing US photo...');
    assertNotAborted();
  
    const bitmap = await createImageBitmap(file);
  
    const TARGET_SIZE_INCHES = 2;
    const DPI = 300;
    const TARGET_PX = TARGET_SIZE_INCHES * DPI; // 600px
  
    postProgress(30, 'Cropping to square...');
    
    let sx=0, sy=0, sWidth=bitmap.width, sHeight=bitmap.height;
    if (bitmap.width > bitmap.height) { // landscape
        sWidth = bitmap.height;
        sx = (bitmap.width - sWidth) / 2;
    } else { // portrait
        sHeight = bitmap.width;
        sy = (bitmap.height - sHeight) / 2;
    }
  
    const canvas = new OffscreenCanvas(TARGET_PX, TARGET_PX);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, sx, sy, sWidth, sHeight, 0, 0, TARGET_PX, TARGET_PX);
  
    postProgress(70, 'Converting to JPEG...');
    const jpegBlob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  
    sendResult(jpegBlob, file.name.replace(/\..+$/, '_passport_us.jpg'));
}

/* ================================
   Image Compressor
================================ */
async function handleImageCompression(payload: { file: File, mode: 'quality' | 'size', quality: number, targetSizeKB: number }) {
    const { file, mode, quality, targetSizeKB } = payload;
    
    postProgress(10, 'Preparing for compression...');
    assertNotAborted();
    
    const bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);

    let compressedBlob: Blob;

    if (mode === 'size') {
        postProgress(30, 'Compressing to target size...');
        compressedBlob = await binarySearchCompression(canvas, targetSizeKB, 0.9, file.type);
    } else {
        postProgress(30, 'Compressing with quality setting...');
        compressedBlob = await canvas.convertToBlob({ type: file.type, quality: quality });
    }
    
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
    
    const bitmap = await createImageBitmap(file);

    postProgress(50, `Resizing image to ${width}x${height}...`);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, width, height);

    postProgress(80, `Encoding image...`);
    const blob = await getOutputBlob(canvas, file.type);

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
        
        const bitmap = await createImageBitmap(file);

        let newWidth, newHeight;
        if (resizeMode === 'dimensions') {
            if (keepAspectRatio) {
                const ratio = bitmap.height / bitmap.width;
                newWidth = width;
                newHeight = Math.round(width * ratio);
            } else {
                newWidth = width;
                newHeight = height;
            }
        } else { // percentage
            const factor = percentage / 100;
            newWidth = Math.round(bitmap.width * factor);
            newHeight = Math.round(bitmap.height * factor);
        }

        const canvas = new OffscreenCanvas(newWidth, newHeight);
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(bitmap, 0, 0, newWidth, newHeight);
        
        const blob = await getOutputBlob(canvas, file.type);
        
        results.push({
            blob: blob,
            name: file.name,
        });
    }

    self.postMessage({ type: 'result-multi', results });
}


/* ================================
   Image → PDF
================================ */

async function handleImageToPdf(files: File[]) {
  const { PDFDocument } = await import('pdf-lib');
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
  postProgress(5, 'Loading PDF library...');
  const pdfjsLib = await import('pdfjs-dist/build/pdf.worker.min.mjs');
  // @ts-ignore
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.mjs`;

  const scale = 2;
  const quality = 0.85;

  postProgress(15, 'Reading PDF file...');
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument(buf).promise;

  const results: { blob: Blob; name: string }[] = [];
  const numPages = pdf.numPages;

  for (let i = 0; i < numPages; i++) {
    assertNotAborted();
    const progress = 20 + Math.round(((i + 1) / numPages) * 70);
    postProgress(progress, `Rendering page ${i + 1} of ${numPages}`);

    const page = await pdf.getPage(i + 1);
    const viewport = page.getViewport({ scale });

    const canvas = new OffscreenCanvas(viewport.width, viewport.height);
    const ctx = canvas.getContext('2d')!;
    
    await page.render({ canvasContext: ctx as any, viewport } as any).promise;

    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
    results.push({
      blob,
      name: `${file.name.replace(/\.pdf$/i, '')}_page_${i + 1}.jpg`,
    });
    page.cleanup();
  }

  postProgress(95, 'Finalizing results...');
  self.postMessage({ type: 'result-multi', results });
}


/* ================================
   Editors & Manipulators
================================ */

async function handleImageCrop(file: File, crop: { x: number; y: number; width: number; height: number; }) {
    postProgress(10, 'Loading image for cropping...');
    const bitmap = await createImageBitmap(file);

    postProgress(50, 'Cropping image...');
    const cropX = Math.round(bitmap.width * (crop.x / 100));
    const cropY = Math.round(bitmap.height * (crop.y / 100));
    const cropWidth = Math.round(bitmap.width * (crop.width / 100));
    const cropHeight = Math.round(bitmap.height * (crop.height / 100));

    const canvas = new OffscreenCanvas(cropWidth, cropHeight);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, cropX, cropY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
    
    postProgress(90, 'Encoding cropped image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_cropped$1'));
}

async function handleImageFlipRotate(file: File, rotation: number, flipH: boolean, flipV: boolean) {
    postProgress(25, 'Loading image...');
    const bitmap = await createImageBitmap(file);

    postProgress(50, `Applying transformations...`);

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    
    ctx.translate(canvas.width / 2, canvas.height / 2);
    if(rotation !== 0) ctx.rotate(rotation * Math.PI / 180);
    if(flipH) ctx.scale(-1, 1);
    if(flipV) ctx.scale(1, -1);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    
    postProgress(90, 'Encoding modified image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_edited$1'));
}

async function handleRoundedCorners(file: File, radiusPercent: number) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);
    const { width, height } = bitmap;
    
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    postProgress(50, `Applying rounded corners...`);
    const radius = Math.min(width, height) * (radiusPercent / 100);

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
    // Must use PNG to preserve transparency from corners
    const blob = await canvas.convertToBlob({type: 'image/png'});
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_rounded.png'));
}


async function handleGrayscale(file: File) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    
    postProgress(50, `Applying grayscale filter...`);
    ctx.filter = 'grayscale(100%)';
    ctx.drawImage(bitmap, 0, 0);
    
    postProgress(90, 'Encoding grayscale image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_grayscale$1'));
}

async function handleBrightnessContrastSharpen(file: File, brightness: number, contrast: number, sharpen: number) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;

    postProgress(50, `Applying adjustments...`);
    
    // Note: sharpen is not a standard canvas filter. We will ignore it for now.
    ctx.filter = `brightness(${brightness}) contrast(${contrast})`;
    ctx.drawImage(bitmap, 0, 0);
    
    postProgress(90, 'Encoding adjusted image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_adjusted$1'));
}

async function handleImageBlur(payload: { file: File, mode: 'global' | 'vignette' | 'focus', radius: number, vignette: number, focus: {x:number, y:number} }) {
    const { file, mode, radius, vignette, focus } = payload;
    postProgress(10, 'Loading image...');
    
    const bitmap = await createImageBitmap(file);
    const width = bitmap.width;
    const height = bitmap.height;
    
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    postProgress(40, 'Processing blur...');

    if (mode === 'global') {
        ctx.filter = `blur(${radius}px)`;
        ctx.drawImage(bitmap, 0, 0);
    } 
    else {
        ctx.filter = 'none';
        ctx.drawImage(bitmap, 0, 0);

        ctx.save();
        ctx.filter = `blur(${radius}px)`;
        ctx.drawImage(bitmap, 0, 0);
        ctx.restore();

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
    
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_blurred$1'));
}

async function handleWatermark(payload: { file: File, watermarkType: 'text' | 'image', text?: string, watermarkImage?: File, options: any }) {
    const { file, watermarkType, text, watermarkImage, options } = payload;
    
    postProgress(10, 'Loading main image...');
    
    const mainBitmap = await createImageBitmap(file);
    const width = mainBitmap.width;
    const height = mainBitmap.height;

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    ctx.drawImage(mainBitmap, 0, 0);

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

        const pos = calculatePosition(options.position, width, height, wmW, wmH, margin);
        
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
    
    const blob = await getOutputBlob(canvas, file.type);
    
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_watermarked$1'));
}

function calculatePosition(position: string, imgW: number, imgH: number, wmW: number, wmH: number, margin: number) {
    let x = 0;
    let y = 0;

    if (position.toLowerCase().includes('left')) {
        x = margin;
    } else if (position.toLowerCase().includes('right')) {
        x = imgW - wmW - margin;
    } else { // Center
        x = (imgW - wmW) / 2;
    }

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

  const { parse, stringify } = await import('svgson');

  const trimNumbers = (value: string, precision = 3) =>
    value.replace(/-?\d*\.\d+/g, n =>
      parseFloat(n).toFixed(precision).replace(/\.?0+$/, '')
    );

  const DEFAULT_ATTRS: Record<string, string> = {
    fill: 'none',
    stroke: 'none',
    opacity: '1',
    'stroke-opacity': '1',
    'fill-opacity': '1'
  };

  postProgress(40, 'Parsing SVG...');
  const ast = await parse(svgText);

  const clean = (node: any): any => {
    if (node.name === 'metadata') return null;

    if (node.attributes) {
      delete node.attributes.id;
      delete node.attributes['data-name'];
      delete node.attributes['inkscape:version'];
      delete node.attributes['sodipodi:docname'];

      for (const key of Object.keys(node.attributes)) {
        const val = node.attributes[key];

        if (
          typeof val === 'string' &&
          ['d', 'points', 'transform', 'stroke-dasharray'].includes(key)
        ) {
          node.attributes[key] = trimNumbers(val);
        }

        if (DEFAULT_ATTRS[key] === val) {
          delete node.attributes[key];
        }
      }

      if (node.attributes.style) {
        node.attributes.style = node.attributes.style
          .replace(/\s+/g, ' ')
          .replace(/;\s*/g, ';')
          .replace(/:\s*/g, ':')
          .replace(/;$/, '');
      }
    }

    if (node.children) {
      node.children = node.children.map(clean).filter(Boolean);
    }

    if (node.name === 'g' && node.children?.length === 1 && !node.attributes) {
      return node.children[0];
    }

    return node;
  };

  const optimizedAst = clean(ast);

  postProgress(80, 'Serializing SVG...');
  const optimizedSvg = stringify(optimizedAst);

  const blob = new Blob([optimizedSvg], { type: 'image/svg+xml' });

  self.postMessage({
    type: 'result',
    fileName: file.name.replace(/\.svg$/i, '_optimized.svg'),
    resultUrl: URL.createObjectURL(blob),
    originalSize: file.size,
    optimizedSize: blob.size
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
    
    ctx.drawImage(bitmap, 0, 0);
    
    postProgress(50, 'Rendering text...');
    
    const percentage = (textSize && textSize > 0) ? textSize : 10;
    
    const fontSize = Math.floor(width * (percentage / 100));
    const lineHeight = fontSize * 1.2;
    const padding = fontSize; 
    
    const maxWidth = width - (padding * 2);

    ctx.font = `900 ${fontSize}px "Impact", "Arial Black", "Helvetica Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#000000';
    ctx.lineJoin = 'round'; 
    ctx.miterLimit = 2;
    ctx.lineWidth = fontSize / 8;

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

    const drawTextLines = (lines: string[], startY: number, alignBottom: boolean) => {
        lines.forEach((line, index) => {
            let y;
            if (alignBottom) {
                 const totalBlockHeight = lines.length * lineHeight;
                 y = (startY - totalBlockHeight) + (index * lineHeight);
                 y += lineHeight * 0.8; 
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
        drawTextLines(lines, padding, false);
    }

    if (bottomText) {
        const lines = getLines(bottomText);
        drawTextLines(lines, height - padding, true);
    }

    postProgress(90, 'Encoding meme...');
    const blob = await getOutputBlob(canvas, file.type);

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
    if (isModelPreloaded) return; 

    try {
        const { preload } = await import('@imgly/background-removal');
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
        const { removeBackground } = await import('@imgly/background-removal');
        const config: any = {
            progress: (key: string, current: number, total: number) => {
                const fraction = total ? (current / total) : 0;
                let percent = Math.round(fraction * 100);
                const uiProgress = 10 + (percent * 0.8);
                
                let message = 'Processing...';
                if (key.includes('fetch')) {
                    message = `Downloading AI Model (${percent}%)...`;
                } else if (key.includes('compute')) {
                    message = `Removing Background (${percent}%)...`;
                }

                postProgress(uiProgress, message);
            },
            output: {
                format: 'image/png',
                quality: 0.8
            }
        };

        const blob = await removeBackground(file, config);

        postProgress(95, 'Finalizing...');
        
        sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_nobg.png'));

    } catch (error: any) {
        console.error("BG Removal Error:", error);
        throw new Error(`Background removal failed: ${error.message || error}`);
    }
}
