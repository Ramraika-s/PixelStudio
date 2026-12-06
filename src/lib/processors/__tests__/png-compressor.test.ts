import { describe, expect, it } from 'vitest';
import {
  compressPngByQuality,
  compressPngToTargetSize,
  qualityToColorCount,
} from '@/lib/processors/png-compressor';

const PNG_MAGIC = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function createNoisyRgba(width: number, height: number): Uint8ClampedArray {
  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 0x12345678;
  const nextByte = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 24) & 255;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data[i] = nextByte();
      data[i + 1] = nextByte();
      data[i + 2] = nextByte();
      data[i + 3] = x % 4 === 0 ? 180 : 255; // includes alpha transparency
    }
  }
  return data;
}

describe('png-compressor (upng-js)', () => {
  it('maps quality slider to lossless (0) at >= 0.99 and bounded palette colors below', () => {
    expect(qualityToColorCount(1)).toBe(0);
    expect(qualityToColorCount(0.99)).toBe(0);
    expect(qualityToColorCount(0.1)).toBe(16);
    expect(qualityToColorCount(0.5)).toBeGreaterThan(16);
    expect(qualityToColorCount(0.95)).toBeLessThanOrEqual(256);
  });

  it('produces valid PNG output and reduces file size with palette quantization', () => {
    const width = 96;
    const height = 96;
    const rgba = createNoisyRgba(width, height);

    const lossless = compressPngByQuality(rgba, width, height, 1.0);
    const quantized = compressPngByQuality(rgba, width, height, 0.5);

    expect(lossless.slice(0, 8)).toEqual(PNG_MAGIC);
    expect(quantized.slice(0, 8)).toEqual(PNG_MAGIC);
    expect(quantized.byteLength).toBeLessThan(lossless.byteLength);
  });

  it('binary-searches palette colors to stay within target KB when achievable', () => {
    const width = 96;
    const height = 96;
    const rgba = createNoisyRgba(width, height);
    const lossless = compressPngByQuality(rgba, width, height, 1.0);
    const targetKB = Math.max(2, (lossless.byteLength * 0.5) / 1024);

    const compressed = compressPngToTargetSize(rgba, width, height, targetKB);
    expect(compressed.slice(0, 8)).toEqual(PNG_MAGIC);
    expect(compressed.byteLength).toBeLessThanOrEqual(Math.round(targetKB * 1024));
  });
});
