"use client";

import { SingleImageConverter } from './single-image-converter';

const ACCEPT = { 'image/jpeg': ['.jpg', '.jpeg'] };

export default function JpgToWebp() {
  return (
    <SingleImageConverter
      tool="jpg-to-webp"
      accept={ACCEPT}
      buttonLabel="Convert to WebP"
      outputAlt="Converted WebP image"
    />
  );
}
