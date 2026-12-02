"use client";

import { SingleImageConverter } from './single-image-converter';

const ACCEPT = { 'image/png': ['.png'] };

export default function PngToJpg() {
  return (
    <SingleImageConverter
      tool="png-to-jpg"
      accept={ACCEPT}
      buttonLabel="Convert to JPG"
      outputAlt="Converted JPG image"
    />
  );
}
