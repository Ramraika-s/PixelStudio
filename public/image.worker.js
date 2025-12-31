// A simple image processing web worker

// In a real-world scenario, you'd use a library like comlink to make this cleaner.
// For simplicity, we'll use the standard postMessage API.

// A mock image processing function.
const processImage = (file, tool, onProgress) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const originalUrl = e.target.result;

      // Simulate some processing time
      onProgress(0, 'Starting processing...');
      setTimeout(() => {
        onProgress(25, 'Reading image data...');
      }, 200);
      setTimeout(() => {
        onProgress(50, 'Applying conversion...');
      }, 500);

      const canvas = new OffscreenCanvas(1, 1);
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;

        if (tool === 'passport-photo-maker') {
            // Target dimensions in pixels (3.5cm x 4.5cm at 300 DPI)
            const targetWidth = 413;
            const targetHeight = 531;
            canvas.width = targetWidth;
            canvas.height = targetHeight;
            
            // White background for passport photos
            ctx.fillStyle = 'white';
            ctx.fillRect(0, 0, targetWidth, targetHeight);

            // Center-crop the image
            const imgAspectRatio = img.width / img.height;
            const targetAspectRatio = targetWidth / targetHeight;
            let sx, sy, sWidth, sHeight;

            if (imgAspectRatio > targetAspectRatio) {
                sHeight = img.height;
                sWidth = sHeight * targetAspectRatio;
                sx = (img.width - sWidth) / 2;
                sy = 0;
            } else {
                sWidth = img.width;
                sHeight = sWidth / targetAspectRatio;
                sx = 0;
                sy = (img.height - sHeight) / 2;
            }
            
            ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);

        } else {
            ctx.drawImage(img, 0, 0);
        }

        onProgress(75, 'Encoding new format...');
        
        // For passport photo, convert to JPEG and compress. For others, PNG.
        const outputMimeType = tool === 'passport-photo-maker' ? 'image/jpeg' : 'image/png';
        const quality = tool === 'passport-photo-maker' ? 0.8 : undefined; // Adjust quality for size

        canvas.convertToBlob({ type: outputMimeType, quality }).then(blob => {
           // For passport photos, we need to check the size and re-compress if needed.
           if (tool === 'passport-photo-maker' && blob.size > 20 * 1024) {
               // Simple re-compression loop. A real app might use a more sophisticated algorithm.
               let currentQuality = 0.7;
               const recompress = () => {
                   canvas.convertToBlob({ type: 'image/jpeg', quality: currentQuality }).then(newBlob => {
                       if (newBlob.size > 20 * 1024 && currentQuality > 0.1) {
                           currentQuality -= 0.1;
                           recompress();
                       } else if (newBlob.size > 20 * 1024) {
                           reject(new Error('Could not compress image under 20KB. Try a smaller or less complex image.'));
                       } else {
                           onProgress(100, 'Finalizing...');
                           const resultUrl = URL.createObjectURL(newBlob);
                           resolve(resultUrl);
                       }
                   });
               };
               recompress();
           } else {
                onProgress(100, 'Finalizing...');
                const resultUrl = URL.createObjectURL(blob);
                resolve(resultUrl);
           }
        }).catch(err => reject(err));
      };
      
      img.onerror = () => reject(new Error('Failed to load image for processing.'));
      img.src = originalUrl;
    };
    reader.onerror = () => reject(new Error('Failed to read the file.'));
    reader.readAsDataURL(file);
  });
};


self.onmessage = async (event) => {
  const { tool, file } = event.data;

  const onProgress = (progress, message) => {
    self.postMessage({ type: 'progress', progress, message });
  };

  try {
    const resultUrl = await processImage(file, tool, onProgress);
    const originalFileName = file.name.split('.').slice(0, -1).join('.');
    const newExtension = tool === 'passport-photo-maker' ? 'jpg' : 'png';
    const newFileName = `${originalFileName}_processed.${newExtension}`;

    self.postMessage({ type: 'result', resultUrl, fileName: newFileName });
  } catch (error) {
    self.postMessage({ type: 'error', error: error.message });
  }
};
