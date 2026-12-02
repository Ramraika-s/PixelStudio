"use client";

import { SingleImageConverter } from './single-image-converter';

const ACCEPT = { 'image/webp': ['.webp'] };

export default function WebpToJpg() {
  return (
    <SingleImageConverter
      tool="webp-to-jpg"
      accept={ACCEPT}
      buttonLabel="Convert to JPG"
      outputAlt="Converted JPG image"
    />
  );
}
