// src/lib/picaUtils.ts

export interface PicaResizeOptions {
  unsharpAmount?: number;
  unsharpRadius?: number;
  unsharpThreshold?: number;
}

export interface PicaInstance {
  resize: (
    from: HTMLCanvasElement,
    to: HTMLCanvasElement,
    options?: PicaResizeOptions
  ) => Promise<HTMLCanvasElement>;
  toBlob: (
    canvas: HTMLCanvasElement,
    mimeType: string,
    quality?: number
  ) => Promise<Blob>;
}

type PicaFactory = () => PicaInstance;

declare global {
  interface Window {
    pica?: PicaFactory;
  }
}

let picaLoadPromise: Promise<void> | null = null;
let picaSingleton: PicaInstance | null = null;

/**
 * Safely injects `/pica.min.js` once, deduplicating concurrent callers and clearing
 * cached state on failure so retries work reliably.
 */
export function loadPicaScript(src = '/pica.min.js'): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Pica can only be loaded in a browser environment.'));
  }

  if (window.pica) {
    return Promise.resolve();
  }

  if (picaLoadPromise) {
    return picaLoadPromise;
  }

  picaLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (window.pica) {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener(
        'error',
        () => {
          existing.remove();
          picaLoadPromise = null;
          reject(new Error(`Failed to load script ${src}`));
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.onload = () => {
      if (window.pica) {
        resolve();
      } else {
        script.remove();
        picaLoadPromise = null;
        reject(new Error('Pica script loaded but window.pica was not initialized.'));
      }
    };
    script.onerror = () => {
      script.remove();
      picaLoadPromise = null;
      reject(new Error(`Failed to load script ${src}`));
    };
    document.body.appendChild(script);
  });

  return picaLoadPromise;
}

function getPicaInstance(): PicaInstance {
  if (!window.pica) {
    throw new Error('Pica is not loaded.');
  }
  if (!picaSingleton) {
    picaSingleton = window.pica();
  }
  return picaSingleton;
}

/**
 * Processes a canvas with Pica Lanczos3 + unsharp mask and returns a JPEG Blob.
 * Returning a Blob lets callers manage object URL creation and revocation cleanly.
 */
export async function processImageWithPica(
  sourceCanvas: HTMLCanvasElement,
  quality = 0.95
): Promise<Blob> {
  const pica = getPicaInstance();

  const targetCanvas = document.createElement('canvas');
  targetCanvas.width = sourceCanvas.width;
  targetCanvas.height = sourceCanvas.height;

  try {
    await pica.resize(sourceCanvas, targetCanvas, {
      unsharpAmount: 80,
      unsharpRadius: 0.6,
      unsharpThreshold: 2,
    });

    return await pica.toBlob(targetCanvas, 'image/jpeg', quality);
  } finally {
    targetCanvas.width = 0;
    targetCanvas.height = 0;
  }
}
