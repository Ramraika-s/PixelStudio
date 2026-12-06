import { describe, expect, it } from 'vitest';
import { formatBytes } from '@/lib/utils';

describe('formatBytes', () => {
  it('handles zero, negative, and non-finite numbers safely', () => {
    expect(formatBytes(0)).toBe('0 Bytes');
    expect(formatBytes(-512)).toBe('0 Bytes');
    expect(formatBytes(Number.NaN)).toBe('0 Bytes');
    expect(formatBytes(Number.POSITIVE_INFINITY)).toBe('0 Bytes');
    expect(formatBytes(Number.NEGATIVE_INFINITY)).toBe('0 Bytes');
  });

  it('clamps sub-byte values without producing undefined units', () => {
    expect(formatBytes(0.5)).toBe('0.5 Bytes');
  });

  it('formats standard byte units accurately', () => {
    expect(formatBytes(512)).toBe('512 Bytes');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536, 1)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024)).toBe('1 MB');
    expect(formatBytes(2.5 * 1024 * 1024 * 1024)).toBe('2.5 GB');
  });

  it('clamps oversized byte counts to PB without overflowing unit table', () => {
    const huge = Math.pow(1024, 7);
    expect(formatBytes(huge)).toContain('PB');
    expect(formatBytes(huge)).not.toContain('undefined');
  });
});
