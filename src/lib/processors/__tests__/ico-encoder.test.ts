import { describe, expect, it } from 'vitest';
import { encodePngAsIco, ICO_HEADER_BYTES, MAX_ICO_DIMENSION } from '@/lib/processors/ico-encoder';

describe('encodePngAsIco', () => {
  const samplePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);

  it('writes valid ICONDIR and ICONDIRENTRY headers wrapping the PNG payload', () => {
    const ico = encodePngAsIco(samplePng, 32, 32);
    expect(ico.byteLength).toBe(ICO_HEADER_BYTES + samplePng.byteLength);

    const view = new DataView(ico.buffer);
    // ICONDIR
    expect(view.getUint16(0, true)).toBe(0); // reserved
    expect(view.getUint16(2, true)).toBe(1); // type = ICO
    expect(view.getUint16(4, true)).toBe(1); // image count

    // ICONDIRENTRY
    expect(view.getUint8(6)).toBe(32); // width
    expect(view.getUint8(7)).toBe(32); // height
    expect(view.getUint16(10, true)).toBe(1); // color planes
    expect(view.getUint16(12, true)).toBe(32); // bpp
    expect(view.getUint32(14, true)).toBe(samplePng.byteLength); // size
    expect(view.getUint32(18, true)).toBe(ICO_HEADER_BYTES); // offset

    // PNG payload preserved verbatim at byte 22
    expect(ico.slice(ICO_HEADER_BYTES)).toEqual(samplePng);
  });

  it('encodes 256px dimensions as byte value 0 per the ICO spec', () => {
    const ico = encodePngAsIco(samplePng, MAX_ICO_DIMENSION, MAX_ICO_DIMENSION);
    const view = new DataView(ico.buffer);
    expect(view.getUint8(6)).toBe(0);
    expect(view.getUint8(7)).toBe(0);
  });

  it('rejects dimensions outside 1..256 or non-integers', () => {
    expect(() => encodePngAsIco(samplePng, 0, 32)).toThrow();
    expect(() => encodePngAsIco(samplePng, 512, 512)).toThrow();
    expect(() => encodePngAsIco(samplePng, 32.5, 32)).toThrow();
  });

  it('rejects empty PNG payloads', () => {
    expect(() => encodePngAsIco(new Uint8Array(0), 32, 32)).toThrow();
  });
});
