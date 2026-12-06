import { describe, expect, it } from 'vitest';
import { applySharpenConvolution } from '@/lib/processors/sharpen';

describe('applySharpenConvolution', () => {
  it('keeps dark interior pixels clamped to 0 instead of reverting them to source (BUG-008)', () => {
    // 3x3 image: bright 200 border around a dark center pixel (10, 10, 10)
    // Kernel value at center: 5*10 - 200 - 200 - 200 - 200 = -750 -> clamps to 0
    const width = 3;
    const height = 3;
    const src = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) {
      src[i * 4] = 200;
      src[i * 4 + 1] = 200;
      src[i * 4 + 2] = 200;
      src[i * 4 + 3] = 255;
    }
    const center = (1 * width + 1) * 4;
    src[center] = 10;
    src[center + 1] = 10;
    src[center + 2] = 10;
    src[center + 3] = 255;

    const dst = applySharpenConvolution(src, width, height, 1);

    // Center pixel must remain clamped at 0 (not overwritten back to 10)
    expect(dst[center]).toBe(0);
    expect(dst[center + 1]).toBe(0);
    expect(dst[center + 2]).toBe(0);
    expect(dst[center + 3]).toBe(255);

    // Border pixels must be preserved untouched
    expect(dst[0]).toBe(200);
    expect(dst[(2 * width + 2) * 4]).toBe(200);
  });

  it('returns an unchanged copy when intensity is 0', () => {
    const src = new Uint8ClampedArray(9 * 4).fill(128);
    const dst = applySharpenConvolution(src, 3, 3, 0);
    expect(dst).toEqual(src);
    expect(dst).not.toBe(src);
  });

  it('propagates abort checks during processing', () => {
    const src = new Uint8ClampedArray(10 * 10 * 4).fill(100);
    expect(() =>
      applySharpenConvolution(src, 10, 10, 0.5, () => {
        throw new Error('aborted');
      })
    ).toThrow('aborted');
  });
});
