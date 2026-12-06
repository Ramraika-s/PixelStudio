import { describe, expect, it } from 'vitest';
import { unzipSync } from 'fflate';
import { createZipBlob } from '@/lib/zip-utils';

describe('createZipBlob (fflate)', () => {
  it('bundles entries into a valid ZIP archive with intact payloads', async () => {
    const payloadA = new Uint8Array([1, 2, 3, 4, 5]);
    const payloadB = new Uint8Array([10, 20, 30]);

    const zipBlob = await createZipBlob([
      { name: 'page_1.jpg', blob: new Blob([payloadA], { type: 'image/jpeg' }) },
      { name: 'page_2.jpg', blob: new Blob([payloadB], { type: 'image/jpeg' }) },
    ]);

    const bytes = new Uint8Array(await zipBlob.arrayBuffer());
    // ZIP local file header signature: PK\x03\x04
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);
    expect(bytes[2]).toBe(0x03);
    expect(bytes[3]).toBe(0x04);

    const extracted = unzipSync(bytes);
    expect(Object.keys(extracted).sort()).toEqual(['page_1.jpg', 'page_2.jpg']);
    expect(extracted['page_1.jpg']).toEqual(payloadA);
    expect(extracted['page_2.jpg']).toEqual(payloadB);
  });

  it('deduplicates colliding entry filenames cleanly', async () => {
    const zipBlob = await createZipBlob([
      { name: 'photo.jpg', blob: new Blob(['a']) },
      { name: 'photo.jpg', blob: new Blob(['b']) },
      { name: 'PHOTO.JPG', blob: new Blob(['c']) },
    ]);

    const extracted = unzipSync(new Uint8Array(await zipBlob.arrayBuffer()));
    const names = Object.keys(extracted);
    expect(names).toHaveLength(3);
    expect(names).toContain('photo.jpg');
    expect(names).toContain('photo (2).jpg');
    expect(names).toContain('PHOTO (3).JPG');
  });
});
