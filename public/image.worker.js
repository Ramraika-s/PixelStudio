
self.onmessage = async (event) => {
  const { tool, file } = event.data;

  try {
    if (tool === 'jpg-to-png') {
      await handleJpgToPng(file);
    } else if (tool === 'passport-photo-maker') {
      await handlePassportPhoto(file);
    }
  } catch (error) {
    self.postMessage({ type: 'error', error: error.message });
  }
};

async function handleJpgToPng(file) {
  self.postMessage({ type: 'progress', progress: 10, message: 'Reading file...' });
  
  const imageBitmap = await createImageBitmap(file);
  const { width, height } = imageBitmap;

  self.postMessage({ type: 'progress', progress: 50, message: 'Converting to PNG...' });

  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(imageBitmap, 0, 0);

  const blob = await canvas.convertToBlob({ type: 'image/png' });
  const resultUrl = URL.createObjectURL(blob);
  const fileName = file.name.replace(/\.(jpg|jpeg)$/i, '.png');

  self.postMessage({ type: 'progress', progress: 100, message: 'Done!' });
  self.postMessage({ type: 'result', resultUrl, fileName });
}


async function handlePassportPhoto(file) {
    self.postMessage({ type: 'progress', progress: 10, message: 'Reading photo...' });

    const imageBitmap = await createImageBitmap(file);

    // Standard passport photo aspect ratio: 3.5cm x 4.5cm -> 3.5 / 4.5 = 0.777...
    const targetAspectRatio = 3.5 / 4.5;
    const targetWidth = 413; // 3.5cm at 300 DPI
    const targetHeight = 531; // 4.5cm at 300 DPI

    let srcX = 0, srcY = 0, srcWidth = imageBitmap.width, srcHeight = imageBitmap.height;
    const currentAspectRatio = imageBitmap.width / imageBitmap.height;

    self.postMessage({ type: 'progress', progress: 30, message: 'Cropping to aspect ratio...' });
    if (currentAspectRatio > targetAspectRatio) {
        // Image is wider than target
        srcWidth = imageBitmap.height * targetAspectRatio;
        srcX = (imageBitmap.width - srcWidth) / 2;
    } else {
        // Image is taller than target
        srcHeight = imageBitmap.width / targetAspectRatio;
        srcY = (imageBitmap.height - srcHeight) / 2;
    }

    const canvas = new OffscreenCanvas(targetWidth, targetHeight);
    const ctx = canvas.getContext('2d');

    ctx.drawImage(imageBitmap, srcX, srcY, srcWidth, srcHeight, 0, 0, targetWidth, targetHeight);

    self.postMessage({ type: 'progress', progress: 70, message: 'Compressing image...' });

    // Aggressive compression to get under 20KB
    let quality = 0.8;
    let blob;

    for (let i = 0; i < 10; i++) {
        blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: quality });
        if (blob.size < 20 * 1024) {
            break;
        }
        quality -= 0.08;
    }

    if (blob.size >= 20 * 1024) {
        throw new Error(`Could not compress the image under 20KB. Final size: ${(blob.size / 1024).toFixed(1)}KB.`);
    }

    const resultUrl = URL.createObjectURL(blob);
    const fileName = `passport_photo_${file.name.split('.')[0]}.jpg`;

    self.postMessage({ type: 'progress', progress: 100, message: 'Done!' });
    self.postMessage({ type: 'result', resultUrl, fileName });
}
