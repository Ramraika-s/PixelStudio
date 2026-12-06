import { describe, expect, it } from 'vitest';
import { readJpegExifOrientation } from '@/lib/processors/exif-orientation';

function buildMinimalExifJpeg(orientation: number, littleEndian: boolean): ArrayBuffer {
  // SOI (2) + APP1 marker (2) + APP1 len (2) + "Exif\0\0" (6) + TIFF header (8) + IFD count (2) + 1 entry (12) + EOI (2) = 36 bytes
  const buf = new ArrayBuffer(36);
  const view = new DataView(buf);

  view.setUint16(0, 0xffd8, false); // SOI
  view.setUint16(2, 0xffe1, false); // APP1
  view.setUint16(4, 30, false); // APP1 length (bytes 4..33)
  view.setUint32(6, 0x45786966, false); // "Exif"
  view.setUint16(10, 0x0000, false); // "\0\0"

  const tiff = 12;
  view.setUint16(tiff, littleEndian ? 0x4949 : 0x4d4d, false); // II or MM
  view.setUint16(tiff + 2, 0x002a, littleEndian); // TIFF magic 42
  view.setUint32(tiff + 4, 8, littleEndian); // Offset to IFD0

  const ifd = tiff + 8;
  view.setUint16(ifd, 1, littleEndian); // 1 IFD entry
  view.setUint16(ifd + 2, 0x0112, littleEndian); // Orientation tag
  view.setUint16(ifd + 4, 3, littleEndian); // SHORT
  view.setUint32(ifd + 6, 1, littleEndian); // Count
  view.setUint16(ifd + 10, orientation, littleEndian); // Value

  view.setUint16(34, 0xffd9, false); // EOI
  return buf;
}

describe('readJpegExifOrientation', () => {
  it('returns 1 for non-JPEG or empty buffers', () => {
    expect(readJpegExifOrientation(new ArrayBuffer(0))).toBe(1);
    const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).buffer;
    expect(readJpegExifOrientation(pngHeader)).toBe(1);
  });

  it('returns 1 for JPEGs without EXIF orientation tags', () => {
    const plainJpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]).buffer;
    expect(readJpegExifOrientation(plainJpeg)).toBe(1);
  });

  it('parses EXIF orientations 1..8 for both little-endian and big-endian TIFF headers', () => {
    for (let orientation = 1; orientation <= 8; orientation++) {
      expect(readJpegExifOrientation(buildMinimalExifJpeg(orientation, true))).toBe(orientation);
      expect(readJpegExifOrientation(buildMinimalExifJpeg(orientation, false))).toBe(orientation);
    }
  });
});
