/// <reference lib="webworker" />

export {};

/* ================================
   Abort Handling & Utilities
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

    // Route to the correct handler based on the tool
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
        await handlePassportPhoto(payload.file, 'india');
        break;

      case 'passport-photo-maker-us':
        await handlePassportPhoto(payload.file, 'us');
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
      
      case 'meme-generator':
        await handleMemeGenerator(payload);
        break;
      
      case 'image-cropper':
        await handleImageCrop(payload.file, payload.crop);
        break;

      default:
        throw new Error(`Unknown tool in image.worker: ${tool}`);
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err.message });
  }
};


function assertNotAborted() {
  if (aborted) throw new Error('Operation cancelled by user.');
}

function postProgress(progress: number, message: string) {
  self.postMessage({ type: 'progress', progress, message });
}

async function getOutputBlob(canvas: OffscreenCanvas, originalMimeType: string, quality?: number): Promise<Blob> {
    const defaultQuality = originalMimeType === 'image/png' ? undefined : 0.9;
    const finalQuality = quality !== undefined ? quality : defaultQuality;

    const blob = await canvas.convertToBlob({ 
        type: originalMimeType === 'image/png' ? 'image/png' : 'image/jpeg', 
        quality: finalQuality 
    });

    // Cleanup canvas memory
    canvas.width = 0;
    canvas.height = 0;

    return blob;
}

function sendResult(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  self.postMessage({
    type: 'result',
    fileName: name,
    resultUrl: url,
  });
}

/* ================================
   Tool Implementations
================================ */

async function handleImageConversion(tool: string, file: File) {
  postProgress(10, 'Loading image...');
  const bitmap = await createImageBitmap(file);
  assertNotAborted();

  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;

  let type: 'image/png' | 'image/jpeg' | 'image/webp';
  let name: string;

  if (tool === 'jpg-to-png') {
    type = 'image/png';
    name = file.name.replace(/\.(jpg|jpeg)$/i, '.png');
    ctx.drawImage(bitmap, 0, 0);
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
  } else {
    bitmap.close();
    throw new Error('Unsupported conversion type');
  }

  bitmap.close();

  postProgress(70, 'Converting...');
  const blob = await canvas.convertToBlob({ type });
  sendResult(blob, name);
}

async function handleIcoConversion(file: File, dimension: number = 32) {
    postProgress(10, 'Preparing for ICO conversion...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();
    
    const canvas = new OffscreenCanvas(dimension, dimension);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, dimension, dimension);
    bitmap.close();
    
    postProgress(50, `Converting to ${dimension}x${dimension} ICO...`);
    // Note: convertToBlob does not support 'image/x-icon'. This part is tricky.
    // A true ICO converter requires creating a specific file header structure.
    // For now, we will create a PNG and name it .ico, which works in many modern contexts.
    const blob = await canvas.convertToBlob({ type: 'image/png' });
    
    sendResult(blob, file.name.replace(/\.[^.]+$/, '.ico'));
}

async function binarySearchCompression(canvas: OffscreenCanvas, targetSizeKB: number, initialQuality = 0.9, mimeType = 'image/jpeg') {
  let low = 0;
  let high = 1;
  let bestBlob: Blob | null = null;
  
  for (let i = 0; i < 7; i++) { // Limit iterations to 7 (good enough for quality)
    assertNotAborted();
    const quality = (low + high) / 2;
    const tempBlob = await canvas.convertToBlob({ type: mimeType, quality });

    if (tempBlob.size / 1024 <= targetSizeKB) {
      bestBlob = tempBlob;
      low = quality; 
    } else {
      high = quality;
    }
  }

  if (!bestBlob) {
    return canvas.convertToBlob({ type: mimeType, quality: low });
  }

  return bestBlob;
}

async function handlePassportPhoto(file: File, type: 'india' | 'us') {
    postProgress(10, 'Preparing photo...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();

    let TARGET_W_PX, TARGET_H_PX;
    if (type === 'us') {
        const TARGET_SIZE_INCHES = 2;
        const DPI = 300;
        TARGET_W_PX = TARGET_H_PX = TARGET_SIZE_INCHES * DPI;
    } else { // India
        const TARGET_W_CM = 3.5;
        const TARGET_H_CM = 4.5;
        const DPI = 300;
        TARGET_W_PX = Math.round(TARGET_W_CM / 2.54 * DPI);
        TARGET_H_PX = Math.round(TARGET_H_CM / 2.54 * DPI);
    }
    const TARGET_ASPECT = TARGET_W_PX / TARGET_H_PX;

    let sx=0, sy=0, sWidth=bitmap.width, sHeight=bitmap.height;
    const currentAspect = bitmap.width / bitmap.height;

    if (currentAspect > TARGET_ASPECT) {
        sWidth = bitmap.height * TARGET_ASPECT;
        sx = (bitmap.width - sWidth) / 2;
    } else {
        sHeight = bitmap.width / TARGET_ASPECT;
        sy = (bitmap.height - sHeight) / 2;
    }

    const canvas = new OffscreenCanvas(TARGET_W_PX, TARGET_H_PX);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, sx, sy, sWidth, sHeight, 0, 0, TARGET_W_PX, TARGET_H_PX);
    bitmap.close();

    postProgress(60, 'Compressing...');
    const compressedBlob = type === 'india' 
        ? await binarySearchCompression(canvas, 20) // 20KB target for India
        : await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });

    sendResult(compressedBlob, file.name.replace(/\..+$/, `_passport_${type}.jpg`));
}

async function handleImageCompression(payload: { file: File, mode: 'quality' | 'size', quality: number, targetSizeKB: number }) {
    const { file, mode, quality, targetSizeKB } = payload;
    
    postProgress(10, 'Preparing for compression...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();
    
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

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

async function handleImageResize(file: File, width: number, height: number) {
    postProgress(10, 'Preparing for resize...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();

    postProgress(50, `Resizing image to ${width}x${height}...`);
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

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
        const bitmap = await createImageBitmap(file);
        assertNotAborted();
        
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
        bitmap.close();
        
        const blob = await getOutputBlob(canvas, file.type);
        
        results.push({
            blob: blob,
            name: file.name,
        });
    }

    self.postMessage({ type: 'result-multi', results });
}

async function handleImageFlipRotate(file: File, rotation: number, flipH: boolean, flipV: boolean) {
    postProgress(25, 'Loading image...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();

    postProgress(50, `Applying transformations...`);

    const isSwapped = rotation === 90 || rotation === 270;
    const newWidth = isSwapped ? bitmap.height : bitmap.width;
    const newHeight = isSwapped ? bitmap.width : bitmap.height;

    const canvas = new OffscreenCanvas(newWidth, newHeight);
    const ctx = canvas.getContext('2d')!;
    
    ctx.translate(canvas.width / 2, canvas.height / 2);
    if(rotation !== 0) ctx.rotate(rotation * Math.PI / 180);
    if(flipH) ctx.scale(-1, 1);
    if(flipV) ctx.scale(1, -1);
    ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    bitmap.close();
    
    postProgress(90, 'Encoding modified image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_edited$1'));
}

async function handleRoundedCorners(file: File, radiusPercent: number) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();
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
    bitmap.close();

    postProgress(90, 'Encoding image...');
    // Must use PNG to preserve transparency from corners
    const blob = await canvas.convertToBlob({type: 'image/png'});
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_rounded.png'));
}

async function handleGrayscale(file: File) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;
    
    postProgress(50, `Applying grayscale filter...`);
    ctx.filter = 'grayscale(100%)';
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    
    postProgress(90, 'Encoding grayscale image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_grayscale$1'));
}

async function handleBrightnessContrastSharpen(file: File, brightness: number, contrast: number, sharpen: number) {
    postProgress(10, 'Loading image...');
    const bitmap = await createImageBitmap(file);
    assertNotAborted();

    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d')!;

    postProgress(30, `Applying brightness & contrast...`);
    
    ctx.filter = `brightness(${brightness}) contrast(${contrast})`;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    if (sharpen > 0) {
        postProgress(60, `Applying sharpness...`);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const src = imageData.data;
        const dst = new Uint8ClampedArray(src.length);
        const width = canvas.width;
        const height = canvas.height;

        // Sharpening kernel
        const kernel = [
            0, -1, 0,
           -1,  5, -1,
            0, -1, 0
        ];
        
        // This is a simplified convolution. A real one would be more complex.
        for (let y = 1; y < height - 1; y++) {
            for (let x = 1; x < width - 1; x++) {
                const i = (y * width + x) * 4;
                let r = 0, g = 0, b = 0;

                for (let ky = -1; ky <= 1; ky++) {
                    for (let kx = -1; kx <= 1; kx++) {
                        const kernelIndex = (ky + 1) * 3 + (kx + 1);
                        const pixelIndex = ((y + ky) * width + (x + kx)) * 4;
                        
                        r += src[pixelIndex] * kernel[kernelIndex];
                        g += src[pixelIndex + 1] * kernel[kernelIndex];
                        b += src[pixelIndex + 2] * kernel[kernelIndex];
                    }
                }
                
                // Blend original pixel with sharpened pixel based on intensity
                dst[i]     = src[i]     + (r - src[i]) * sharpen;
                dst[i + 1] = src[i + 1] + (g - src[i + 1]) * sharpen;
                dst[i + 2] = src[i + 2] + (b - src[i + 2]) * sharpen;
                dst[i + 3] = src[i + 3]; // Alpha
            }
        }

        for (let i = 0; i < src.length; i++) {
             // Copy edges that weren't processed
             if (dst[i] === 0 && src[i] !== 0) {
                dst[i] = src[i];
             }
        }

        imageData.data.set(dst);
        ctx.putImageData(imageData, 0, 0);
    }
    
    postProgress(90, 'Encoding adjusted image...');
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_adjusted$1'));
}

async function handleImageBlur(payload: { file: File, mode: 'global' | 'vignette' | 'focus', radius: number, vignette: number, focus: {x:number, y:number} }) {
    const { file, mode, radius, vignette, focus } = payload;
    postProgress(10, 'Loading image...');
    
    const bitmap = await createImageBitmap(file);
    assertNotAborted();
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
    bitmap.close();

    postProgress(90, 'Encoding output...');
    
    const blob = await getOutputBlob(canvas, file.type);
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_blurred$1'));
}

async function handleWatermark(payload: { file: File, watermarkType: 'text' | 'image', text?: string, watermarkImage?: File, options: any }) {
    const { file, watermarkType, text, watermarkImage, options } = payload;
    
    postProgress(10, 'Loading main image...');
    
    const mainBitmap = await createImageBitmap(file);
    assertNotAborted();
    const width = mainBitmap.width;
    const height = mainBitmap.height;

    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;

    ctx.drawImage(mainBitmap, 0, 0);
    mainBitmap.close();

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

        const pos = calculateWatermarkPosition(options.position, width, height, wmWidth, wmHeight, margin);
        
        ctx.shadowColor = "rgba(0,0,0,0.5)";
        ctx.shadowBlur = 4;
        ctx.fillText(text, pos.x, pos.y);

    } else if (watermarkType === 'image' && watermarkImage) {
        postProgress(50, 'Loading watermark image...');
        const wmBitmap = await createImageBitmap(watermarkImage);
        assertNotAborted();
        
        wmWidth = Math.max(1, width * (options.size / 100));
        
        const ratio = wmBitmap.height / wmBitmap.width;
        wmHeight = wmWidth * ratio;

        const pos = calculateWatermarkPosition(options.position, width, height, wmWidth, wmHeight, margin);

        ctx.drawImage(wmBitmap, pos.x, pos.y, wmWidth, wmHeight);
        wmBitmap.close();
    }

    ctx.globalAlpha = 1.0;

    postProgress(90, 'Encoding output...');
    
    const blob = await getOutputBlob(canvas, file.type);
    
    sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_watermarked$1'));
}

function calculateWatermarkPosition(position: string, imgW: number, imgH: number, wmW: number, wmH: number, margin: number) {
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

async function handleMemeGenerator(payload: { file: File, topText: string, bottomText: string, textSize: number }) {
    const { file, topText, bottomText, textSize } = payload;
    postProgress(10, 'Loading image...');
    
    const bitmap = await createImageBitmap(file);
    assertNotAborted();
    const { width, height } = bitmap;
    
    const canvas = new OffscreenCanvas(width, height);
    const ctx = canvas.getContext('2d')!;
    
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    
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
        if (words.length === 0) return [];
        
        const lines: string[] = [];
        let currentLine = words[0] || '';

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
    const blob = await getOutputBlob(canvas, file.type, 0.9);

    sendResult(blob, `meme_${file.name.replace(/\.[^/.]+$/, "")}.jpg`);
}

async function handleImageCrop(file: File, crop: { x: number, y: number, width: number, height: number }) {
  postProgress(10, 'Loading image for cropping...');
  const bitmap = await createImageBitmap(file);
  assertNotAborted();

  const { x, y, width, height } = crop;

  if (!width || !height) {
    throw new Error('Invalid crop dimensions. Width and height must be greater than zero.');
  }

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d')!;

  postProgress(50, 'Cropping image...');
  ctx.drawImage(
    bitmap,
    x, y, width, height, // Source rectangle
    0, 0, width, height  // Destination rectangle
  );
  bitmap.close();

  postProgress(90, 'Encoding cropped image...');
  const blob = await getOutputBlob(canvas, file.type);
  sendResult(blob, file.name.replace(/(\.[\w\d_-]+)$/i, '_cropped$1'));
}
