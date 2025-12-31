# **App Name**: PixelStudio

## Core Features:

- JPG to PNG Conversion: Convert JPG images to PNG format using high-quality client-side processing, executed inside a Web Worker to prevent UI blocking.
- Passport Photo Maker (India): Automatically crop, resize, and compress images to meet Indian passport photo specifications (3.5 × 4.5 cm, under 20 KB), running entirely client-side in a Web Worker with strict validation.
- Dynamic Tool Pages: Generate tool pages dynamically based on a central configuration file (`tools-config.ts`), using lazy-loaded components, strict code splitting, and route-specific metadata.
- Configuration-Driven Tool Loading: Load each tool on demand using a single source of truth (`tools-config.ts`), ensuring scalability to 100+ tools with zero architectural changes.
- Programmatic SEO for Category Pages: Automatically generate category pages from configuration, including human-readable introductory content, internal links to all tools, and unique metadata per category.
- JSON-LD Schema Injection: Inject JSON-LD `SoftwareApplication` schema dynamically for each tool using the Next.js Metadata API to improve search engine understanding and rich result eligibility.
- Web Worker + WASM Architecture: Offload all heavy operations (image compression, resizing, SVG optimization, PDF processing, FFmpeg tasks) to Web Workers with lazy-loaded WASM modules and cached initialization to optimize cold-start performance.

## Style Guidelines:

- Color Palette — White and soft gray base with a modern, stylish accent color used sparingly for primary actions, highlights, and active navigation states to maintain a sleek SaaS aesthetic.
- Responsive Layout — Persistent sidebar navigation on desktop and drawer-based navigation on mobile. Navigation is generated dynamically from the central configuration and grouped by tool category.
- Typography System —Body and headline font: Inter (sans-serif), chosen for its modern appearance, excellent readability, and suitability for both UI text and headings across all screen sizes.
- Icon System — Use a consistent set of minimalistic, outline-style icons to represent each tool category and key actions, ensuring visual clarity without distraction.
- Motion & Transitions — Subtle, smooth animations for page transitions, hover states, and loading indicators. Animations are lightweight, purposeful, and never interfere with performance or accessibility.