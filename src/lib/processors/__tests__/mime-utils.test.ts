import { describe, expect, it } from 'vitest';
import {
  buildOutputFileName,
  mimeToExtension,
  requiresOpaqueBackground,
  resolveOutputMime,
} from '@/lib/processors/mime-utils';

describe('mime-utils', () => {
  it('preserves PNG, WebP, and JPEG MIME types and falls back safely', () => {
    expect(resolveOutputMime('image/png')).toBe('image/png');
    expect(resolveOutputMime('image/webp')).toBe('image/webp');
    expect(resolveOutputMime('image/jpeg')).toBe('image/jpeg');
    expect(resolveOutputMime('IMAGE/JPG')).toBe('image/jpeg');
    expect(resolveOutputMime('image/gif')).toBe('image/jpeg');
    expect(resolveOutputMime('', { preferPng: true })).toBe('image/png');
    expect(resolveOutputMime('image/png', { forceMime: 'image/webp' })).toBe('image/webp');
  });

  it('maps MIME types to canonical extensions and opaque background rules', () => {
    expect(mimeToExtension('image/png')).toBe('.png');
    expect(mimeToExtension('image/webp')).toBe('.webp');
    expect(mimeToExtension('image/jpeg')).toBe('.jpg');

    expect(requiresOpaqueBackground('image/jpeg')).toBe(true);
    expect(requiresOpaqueBackground('image/png')).toBe(false);
    expect(requiresOpaqueBackground('image/webp')).toBe(false);
  });

  it('builds safe output filenames with suffixes and handles edge cases', () => {
    expect(buildOutputFileName('photo.PNG', '.jpg')).toBe('photo.jpg');
    expect(buildOutputFileName('archive.v1.webp', '.png', '_edited')).toBe('archive.v1_edited.png');
    expect(buildOutputFileName('extensionless', '.jpg', '_resized')).toBe('extensionless_resized.jpg');
    expect(buildOutputFileName('.hidden', '.png')).toBe('.hidden.png');
    expect(buildOutputFileName('   ', '.webp')).toBe('image.webp');
  });
});
