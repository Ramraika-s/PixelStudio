import * as UPNGNamespace from 'upng-js';

type UpngModule = typeof UPNGNamespace & {
  default?: typeof UPNGNamespace;
};

function getUpngEncode(): typeof UPNGNamespace.encode {
  const mod = UPNGNamespace as UpngModule;
  const encodeFn = mod.encode ?? mod.default?.encode;
  if (typeof encodeFn !== 'function') {
    throw new Error('Failed to load UPNG encoder.');
  }
  return encodeFn;
}

/**
 * Extracts a tightly sized ArrayBuffer view over RGBA pixel bytes suitable for UPNG.encode.
 */
export function toRgbaArrayBuffer(rgba: Uint8ClampedArray): ArrayBuffer {
  if (
    rgba.buffer instanceof ArrayBuffer &&
    rgba.byteOffset === 0 &&
    rgba.byteLength === rgba.buffer.byteLength
  ) {
    return rgba.buffer;
  }
  const copy = new Uint8Array(rgba.byteLength);
  copy.set(rgba);
  return copy.buffer;
}

/**
 * Maps a 0.1–1.0 quality slider to a UPNG palette color count `cnum`.
 * `0` instructs UPNG to encode lossless RGBA; 2..256 enables lossy palette quantization
 * while preserving full alpha transparency.
 */
export function qualityToColorCount(quality: number): number {
  const q = Math.max(0.1, Math.min(1, quality));
  if (q >= 0.99) {
    return 0; // Lossless PNG
  }
  const normalized = (q - 0.1) / 0.88;
  return Math.max(8, Math.min(256, Math.round(16 + normalized * 240)));
}

export function compressPngByQuality(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  quality: number
): Uint8Array<ArrayBuffer> {
  const encode = getUpngEncode();
  const cnum = qualityToColorCount(quality);
  const encoded = encode([toRgbaArrayBuffer(rgba)], width, height, cnum);
  return new Uint8Array(encoded);
}

/**
 * Binary-searches UPNG palette color count in [2, 256] (and tries lossless 0 if 256 fits)
 * to find the highest-quality PNG at or below `targetSizeKB` kilobytes.
 */
export function compressPngToTargetSize(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  targetSizeKB: number,
  checkAborted?: () => void
): Uint8Array<ArrayBuffer> {
  const encode = getUpngEncode();
  const targetBytes = Math.max(1024, Math.round(targetSizeKB * 1024));
  const rgbaBuf = toRgbaArrayBuffer(rgba);

  checkAborted?.();
  // Try maximum palette quality (256 colors) first; if it fits, also check lossless.
  const at256 = new Uint8Array(encode([rgbaBuf], width, height, 256));
  if (at256.byteLength <= targetBytes) {
    checkAborted?.();
    const lossless = new Uint8Array(encode([rgbaBuf], width, height, 0));
    return lossless.byteLength <= targetBytes ? lossless : at256;
  }

  let low = 2;
  let high = 255;
  let bestFit: Uint8Array<ArrayBuffer> | null = null;
  let smallest: Uint8Array<ArrayBuffer> = at256;

  for (let iter = 0; iter < 8 && low <= high; iter++) {
    checkAborted?.();
    const mid = Math.floor((low + high) / 2);
    const candidate = new Uint8Array(encode([rgbaBuf], width, height, mid));

    if (candidate.byteLength < smallest.byteLength) {
      smallest = candidate;
    }

    if (candidate.byteLength <= targetBytes) {
      bestFit = candidate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return bestFit ?? smallest;
}
