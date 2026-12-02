/**
 * Reads the EXIF Orientation tag (0x0112) from a JPEG ArrayBuffer.
 * Returns values 1..8 per the EXIF specification, or 1 if absent/not a JPEG.
 *
 * Orientation 1 = upright (no transform needed).
 * Orientations 2..8 = rotated/mirrored (must be normalized before PDF embedding).
 */
export function readJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 4 || view.getUint16(0, false) !== 0xffd8) {
    return 1; // Not a JPEG
  }

  let offset = 2;
  const length = view.byteLength;

  while (offset + 4 <= length) {
    const marker = view.getUint16(offset, false);
    offset += 2;

    // Start of Scan or End of Image -> stop scanning metadata
    if (marker === 0xffda || marker === 0xffd9) {
      break;
    }

    // Standalone markers without length field (RST0-RST7, TEM)
    if ((marker & 0xff00) !== 0xff00) {
      break;
    }
    if (marker >= 0xffd0 && marker <= 0xffd7) {
      continue;
    }

    const segmentLength = view.getUint16(offset, false);
    if (segmentLength < 2 || offset + segmentLength > length) {
      break;
    }

    // APP1 marker (EXIF)
    if (marker === 0xffe1 && segmentLength >= 14) {
      // Check "Exif\0\0" ASCII header at offset + 2
      if (
        view.getUint32(offset + 2, false) === 0x45786966 &&
        view.getUint16(offset + 6, false) === 0x0000
      ) {
        const tiffStart = offset + 8;
        if (tiffStart + 8 > length) return 1;

        const byteOrder = view.getUint16(tiffStart, false);
        const littleEndian = byteOrder === 0x4949; // 'II' vs 'MM' (0x4D4D)
        if (!littleEndian && byteOrder !== 0x4d4d) {
          return 1;
        }

        if (view.getUint16(tiffStart + 2, littleEndian) !== 0x002a) {
          return 1;
        }

        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const ifdStart = tiffStart + firstIfdOffset;
        if (ifdStart + 2 > length) return 1;

        const entries = view.getUint16(ifdStart, littleEndian);
        for (let i = 0; i < entries; i++) {
          const entryOffset = ifdStart + 2 + i * 12;
          if (entryOffset + 12 > length) break;
          const tag = view.getUint16(entryOffset, littleEndian);
          if (tag === 0x0112) {
            const orientation = view.getUint16(entryOffset + 8, littleEndian);
            return orientation >= 1 && orientation <= 8 ? orientation : 1;
          }
        }
        return 1;
      }
    }

    offset += segmentLength;
  }

  return 1;
}
