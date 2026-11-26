// lib/picaUtils.ts

// Helper to inject the Pica script safely
export const loadPicaScript = (src: string = '/pica.min.js') => {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Failed to load script ${src}`));
    document.body.appendChild(script);
  });
};

// The Processor function
export const processImageWithPica = async (
  sourceCanvas: HTMLCanvasElement, 
  quality: number = 0.95
): Promise<string> => {
  if (!window.pica) {
    throw new Error("Pica is not loaded");
  }

  const pica = window.pica();
  
  // Create a target canvas (Pica requires resizing from one canvas to another)
  const targetCanvas = document.createElement('canvas');
  targetCanvas.width = sourceCanvas.width;
  targetCanvas.height = sourceCanvas.height;

  // 1. Resize/Process using Lanczos3 (High Quality)
  await pica.resize(sourceCanvas, targetCanvas, {
    unsharpAmount: 80,
    unsharpRadius: 0.6,
    unsharpThreshold: 2
  });

  // 2. Export to Blob
  const blob = await pica.toBlob(targetCanvas, 'image/jpeg', quality);
  return URL.createObjectURL(blob);
};

// TypeScript definition
declare global {
  interface Window {
    pica: any;
  }
}
