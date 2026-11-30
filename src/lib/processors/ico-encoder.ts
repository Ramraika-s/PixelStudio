export const MAX_ICO_DIMENSION = 256;
export const ICO_HEADER_BYTES = 22;

/**
 * Wraps PNG image bytes in a spec-compliant Windows ICO binary container
 * (6-byte ICONDIR + 16-byte ICONDIRENTRY + PNG payload).
 *
 * Per the ICO specification, dimensions must be between 1 and 256 pixels
 * (256 is encoded as byte value 0).
 */
export function encodePngAsIco(
  pngBytes: Uint8Array,
  width: number,
  height: number
): Uint8Array<ArrayBuffer> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width > MAX_ICO_DIMENSION ||
    height > MAX_ICO_DIMENSION
  ) {
    throw new Error(
      `ICO dimensions must be integers between 1 and ${MAX_ICO_DIMENSION} pixels (received ${width}x${height}).`
    );
  }

  if (pngBytes.byteLength === 0) {
    throw new Error('Cannot encode an empty PNG payload into ICO.');
  }

  const buffer = new ArrayBuffer(ICO_HEADER_BYTES + pngBytes.byteLength);
  const view = new DataView(buffer);

  // ICONDIR (6 bytes)
  view.setUint16(0, 0, true); // Reserved (must be 0)
  view.setUint16(2, 1, true); // Image type: 1 = ICO
  view.setUint16(4, 1, true); // Number of images: 1

  // ICONDIRENTRY (16 bytes)
  view.setUint8(6, width === MAX_ICO_DIMENSION ? 0 : width);
  view.setUint8(7, height === MAX_ICO_DIMENSION ? 0 : height);
  view.setUint8(8, 0); // Color palette count (0 = no palette)
  view.setUint8(9, 0); // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel (RGBA)
  view.setUint32(14, pngBytes.byteLength, true); // Payload byte size
  view.setUint32(18, ICO_HEADER_BYTES, true); // Payload byte offset

  const out = new Uint8Array(buffer);
  out.set(pngBytes, ICO_HEADER_BYTES);
  return out;
}
