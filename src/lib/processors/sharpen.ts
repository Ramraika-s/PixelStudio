/**
 * Applies a 3x3 sharpening convolution kernel:
 *   [ 0, -1,  0]
 *   [-1,  5, -1]
 *   [ 0, -1,  0]
 * blended with the original pixel by `intensity` in [0, 1].
 *
 * Preserves 1px border pixels cleanly by copying `src` up front, avoiding
 * any post-pass that could corrupt interior pixels clamped to 0.
 */
export function applySharpenConvolution(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  intensity: number,
  checkAborted?: () => void
): Uint8ClampedArray {
  const clampedIntensity = Math.max(0, Math.min(1, intensity));
  const dst = new Uint8ClampedArray(src);

  if (clampedIntensity <= 0 || width < 3 || height < 3) {
    return dst;
  }

  const rowStride = width * 4;
  checkAborted?.();

  for (let y = 1; y < height - 1; y++) {
    if ((y & 63) === 0) {
      checkAborted?.();
    }

    const rowOffset = y * rowStride;
    const prevRowOffset = rowOffset - rowStride;
    const nextRowOffset = rowOffset + rowStride;

    for (let x = 1; x < width - 1; x++) {
      const col = x * 4;
      const i = rowOffset + col;
      const top = prevRowOffset + col;
      const bottom = nextRowOffset + col;
      const left = i - 4;
      const right = i + 4;

      const r = 5 * src[i] - src[top] - src[bottom] - src[left] - src[right];
      const g =
        5 * src[i + 1] -
        src[top + 1] -
        src[bottom + 1] -
        src[left + 1] -
        src[right + 1];
      const b =
        5 * src[i + 2] -
        src[top + 2] -
        src[bottom + 2] -
        src[left + 2] -
        src[right + 2];

      dst[i] = src[i] + (r - src[i]) * clampedIntensity;
      dst[i + 1] = src[i + 1] + (g - src[i + 1]) * clampedIntensity;
      dst[i + 2] = src[i + 2] + (b - src[i + 2]) * clampedIntensity;
      dst[i + 3] = src[i + 3];
    }
  }

  return dst;
}
