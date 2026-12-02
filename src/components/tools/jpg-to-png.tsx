"use client";

import { SingleImageConverter } from './single-image-converter';

const ACCEPT = { 'image/jpeg': ['.jpg', '.jpeg'] };

export default function JpgToPng() {
  return (
    <SingleImageConverter
      tool="jpg-to-png"
      accept={ACCEPT}
      buttonLabel="Convert to PNG"
      outputAlt="Converted PNG image"
    />
  );
}
