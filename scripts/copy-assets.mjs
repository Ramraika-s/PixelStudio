import { cpSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = resolve(rootDir, 'public');

const ASSETS_TO_COPY = [
  {
    from: resolve(rootDir, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'),
    to: resolve(publicDir, 'pdf.worker.min.mjs'),
  },
  {
    from: resolve(rootDir, 'node_modules/pica/dist/pica.min.js'),
    to: resolve(publicDir, 'pica.min.js'),
  },
];

mkdirSync(publicDir, { recursive: true });

for (const asset of ASSETS_TO_COPY) {
  cpSync(asset.from, asset.to, { force: true });
}
