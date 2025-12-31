self.onmessage = async (event) => {
  const { tool, file } = event.data;

  try {
    if (tool === 'jpg-to-png') {
      await handleJpgToPng(file);
    } else if (tool === 'passport-photo-maker') {
      await handlePassportPhoto(file);
    } else {
      throw new Error('Unknown tool');
    }
  } catch (err) {
    self.postMessage({ type: 'error', error: err.message });
  }
};

async function handleJpgToPng(file) {
  self.postMessage({ type: 'progress', progress: 10, message: 'Reading file...' });
  const bitmap = await createImageBitmap(file);

  self.postMessage({ type: 'progress', progress: 30, message: 'Creating canvas...' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0);

  self.postMessage({ type: 'progress', progress: 70, message: 'Converting to PNG...' });
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const resultUrl = URL.createObjectURL(blob);
  const fileName = file.name.replace(/\.(jpg|jpeg)$/i, '.png');

  self.postMessage({ type: 'progress', progress: 100, message: 'Done!' });
  self.postMessage({ type: 'result', resultUrl, fileName });
}

async function handlePassportPhoto(file) {
    const DPI = 300;
    const widthInCm = 3.5;
    const heightInCm = 4.5;
    const widthInPixels = Math.round((widthInCm / 2.54) * DPI);
    const heightInPixels = Math.round((heightInCm / 2.54) * DPI);
    const targetAspectRatio = widthInCm / heightInCm;
    const maxFileSizeKb = 20;

    self.postMessage({ type: 'progress', progress: 10, message: 'Reading image...' });
    const bitmap = await createImageBitmap(file);
    const { width: originalWidth, height: originalHeight } = bitmap;
    const originalAspectRatio = originalWidth / originalHeight;

    self.postMessage({ type: 'progress', progress: 20, message: 'Calculating crop...' });
    let cropWidth, cropHeight, cropX, cropY;
    if (originalAspectRatio > targetAspectRatio) {
        cropHeight = originalHeight;
        cropWidth = cropHeight * targetAspectRatio;
        cropX = (originalWidth - cropWidth) / 2;
        cropY = 0;
    } else {
        cropWidth = originalWidth;
        cropHeight = cropWidth / targetAspectRatio;
        cropY = (originalHeight - cropHeight) / 2;
        cropX = 0;
    }
    
    self.postMessage({ type: 'progress', progress: 40, message: 'Cropping and resizing...' });
    const canvas = new OffscreenCanvas(widthInPixels, heightInPixels);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, cropX, cropY, cropWidth, cropHeight, 0, 0, widthInPixels, heightInPixels);

    self.postMessage({ type: 'progress', progress: 70, message: 'Compressing image...' });

    let quality = 0.9;
    let blob;
    
    // Iteratively compress to meet file size requirement
    for (let i = 0; i < 10; i++) {
        blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
        if (blob.size / 1024 <= maxFileSizeKb) {
            break;
        }
        quality -= 0.1;
        if (quality < 0.1) {
            quality = 0.1;
            blob = await canvas.convertToBlob({ type: 'image/jpeg', quality });
            break;
        }
    }

    if (blob.size / 1024 > maxFileSizeKb) {
        self.postMessage({ type: 'error', error: `Could not compress the image to be under ${maxFileSizeKb}KB. Final size: ${(blob.size / 1024).toFixed(1)}KB.` });
        return;
    }
    
    const resultUrl = URL.createObjectURL(blob);
    const fileName = `passport_photo_${Date.now()}.jpg`;

    self.postMessage({ type: 'progress', progress: 100, message: 'Done!' });
    self.postMessage({ type: 'result', resultUrl, fileName });
}
