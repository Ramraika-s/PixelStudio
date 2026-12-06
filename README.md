# PixelStudio

PixelStudio is a privacy-first, client-side image and file utility suite built with Next.js, TypeScript, Web Workers, and WebAssembly. Every conversion, compression, crop, PDF operation, and AI background removal runs locally in the browser—user files are never uploaded to a server.

## Tool Categories

- **Converters:** JPG to PNG, PNG to JPG, WebP to JPG, JPG to WebP, PNG to WebP, HEIC to JPG, SVG to PNG, Image to PDF (with automatic JPEG EXIF orientation normalization), and PDF to Image.
- **Resizers & Compressors:** Image Compressor (lossy JPEG/WebP + palette-quantized PNG compression via `upng-js`), Bulk Image Resizer, Resize for Instagram, Resize for YouTube, and Passport Photo Makers (India 3.5×4.5 cm / 20 KB target and US 2×2 in).
- **Editors & Manipulators:** Image Cropper (with optional Lanczos3 HD resampling via Pica), Flip & Rotate, Rounded Corners, Grayscale Filter, Brightness/Contrast/Sharpness Adjustments, Image Blur (Global, Vignette, and Focus), and Text/Image Watermark Adder.
- **AI Tools:** Client-side Background Removal powered by ONNX Runtime / WebAssembly (`@imgly/background-removal`).
- **Developer & Data Tools:** ICO Favicon Converter (spec-compliant `ICONDIR` container up to 256×256), Image to Base64, Base64 to Image, Color Picker from Image, QR Code Generator, QR Code Scanner (camera and file), JSON Formatter, and SVG Optimizer.
- **Fun & Social:** Meme Generator and Emoji to Image (full Unicode grapheme support via `Intl.Segmenter`).

## Architecture Highlights

- **Zero-Upload Processing:** Heavy pixel and binary operations execute inside dedicated module Web Workers (`image.worker.ts`, `pdf.worker.ts`, `svg.worker.ts`, `ai.worker.ts`) using `OffscreenCanvas` and `createImageBitmap`, keeping the main thread responsive.
- **Lossy PNG Quantization:** PNG compression runs palette quantization via `upng-js` in both quality-slider and binary-search target-size modes while preserving transparency, alongside an optional WebP conversion toggle.
- **Client-Side ZIP Bundling:** Multi-file outputs (PDF page extraction and bulk resizing) are packaged into a single `.zip` using `fflate` Store mode (`level: 0`) to avoid browser download throttling and redundant CPU compression.
- **Cross-Origin Isolation (`COOP`/`COEP`):** `next.config.ts` serves `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` so `SharedArrayBuffer` enables multi-threaded WASM inference for `@imgly/background-removal` even across App Router client navigations.
- **Code-Split Metadata vs. Tool Bundles:** Serializable route and sidebar metadata lives in `src/config/tools-meta.ts`, while tool implementations are lazily loaded on demand from `src/config/tools.tsx`.
- **Deterministic Resource Cleanup:** Shared hooks (`useWorker`, `useObjectUrl`, `useManagedObjectUrl`, `useCopyToClipboard`) manage worker teardown, error handling, and `URL.revokeObjectURL` lifecycles, while pure processing kernels live in `src/lib/processors/` for direct unit testing.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, Static/SSG generation), React 19, TypeScript 5
- **Styling & UI:** Tailwind CSS, Radix UI primitives, `lucide-react`, `next-themes`
- **Processing Libraries:** `upng-js`, `fflate`, `pdf-lib`, `pdfjs-dist`, `heic2any`, `pica`, `cropperjs`, `svgson`, `qrcode`, `qr-scanner`, `@imgly/background-removal`
- **Quality & Testing:** ESLint 9 (`eslint-config-next`), Vitest

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
   `postinstall` automatically runs `scripts/copy-assets.mjs` to copy `pdf.worker.min.mjs` and `pica.min.js` into `public/`.

2. **Configure environment variables:**
   Copy `.env.example` to `.env` and set `SITE_URL` if deploying to a custom domain (defaults to `http://localhost:3000`):
   ```bash
   cp .env.example .env
   ```

3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Next.js development server on port `3000`. |
| `npm run build` | Copies runtime assets, runs strict production `next build`, and generates `public/robots.txt` + sitemaps via `next-sitemap`. |
| `npm run start` | Serves the production build. |
| `npm run typecheck` | Runs TypeScript (`tsc --noEmit`). |
| `npm run lint` | Runs ESLint across the repository. |
| `npm test` | Runs the Vitest unit test suite (`vitest run`). |
| `npm run test:watch` | Runs Vitest in interactive watch mode. |

## License

Apache-2.0 — see [LICENSE](LICENSE).
