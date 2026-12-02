"use client";

import { SingleImageConverter } from './single-image-converter';

const ACCEPT = { 'image/png': ['.png'] };

export default function PngToWebp() {
  return (
    <SingleImageConverter
      tool="png-to-webp"
      accept={ACCEPT}
      buttonLabel="Convert to WebP"
      outputAlt="Converted WebP image"
    />
  );
}
