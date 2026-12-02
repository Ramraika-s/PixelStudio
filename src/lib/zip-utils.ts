import { zipSync, type Zippable } from 'fflate';
import { saveAs } from 'file-saver';

export interface ZipEntry {
  name: string;
  blob: Blob;
}

function deduplicateEntryName(rawName: string, seen: Map<string, number>): string {
  const cleanName = rawName.trim() || 'file';
  const key = cleanName.toLowerCase();
  const count = seen.get(key) ?? 0;
  seen.set(key, count + 1);
  if (count === 0) {
    return cleanName;
  }

  const lastDot = cleanName.lastIndexOf('.');
  if (lastDot > 0) {
    const base = cleanName.slice(0, lastDot);
    const ext = cleanName.slice(lastDot);
    return `${base} (${count + 1})${ext}`;
  }
  return `${cleanName} (${count + 1})`;
}

/**
 * Bundles multiple Blobs into a single ZIP archive using `fflate` Store mode (`level: 0`).
 * Store mode avoids wasteful CPU re-compression on already-compressed images (JPG/PNG/WebP).
 */
export async function createZipBlob(entries: ZipEntry[]): Promise<Blob> {
  const seen = new Map<string, number>();
  const zipData: Zippable = {};

  for (const entry of entries) {
    const uniqueName = deduplicateEntryName(entry.name, seen);
    const bytes = new Uint8Array(await entry.blob.arrayBuffer());
    zipData[uniqueName] = [bytes, { level: 0 }];
  }

  const zipped = zipSync(zipData, { level: 0 });
  return new Blob([new Uint8Array(zipped)], { type: 'application/zip' });
}

export async function downloadBlobsAsZip(
  entries: ZipEntry[],
  zipFileName: string
): Promise<void> {
  if (entries.length === 0) return;
  const zipBlob = await createZipBlob(entries);
  saveAs(zipBlob, zipFileName.endsWith('.zip') ? zipFileName : `${zipFileName}.zip`);
}
