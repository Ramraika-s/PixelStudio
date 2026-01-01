import type { ToolCategory, Tool } from '@/lib/types';
import {
  FileType,
  Ruler,
  Scissors,
  Wand2,
  Code,
  Smile,
} from 'lucide-react';

export const categories: Omit<ToolCategory, 'description'>[] = [
  {
    name: 'Converters',
    slug: 'converters',
    icon: FileType,
  },
  {
    name: 'Resizers & Compressors',
    slug: 'resizers-compressors',
    icon: Ruler,
  },
  {
    name: 'Editors & Manipulators',
    slug: 'editors-manipulators',
    icon: Scissors,
  },
  {
    name: 'AI Tools',
    slug: 'ai-tools',
    icon: Wand2,
  },
  {
    name: 'Developer & Data Tools',
    slug: 'developer-data',
    icon: Code,
  },
  {
    name: 'Fun & Social',
    slug: 'fun-social',
    icon: Smile,
  },
];

export const tools: Omit<Tool, 'component' | 'description' | 'keywords'>[] = [
  // Converters
  { slug: 'jpg-to-png', name: 'JPG to PNG Converter', category: 'converters' },
  { slug: 'png-to-jpg', name: 'PNG to JPG', category: 'converters' },
  { slug: 'webp-to-jpg', name: 'WebP to JPG', category: 'converters' },
  { slug: 'heic-to-jpg', name: 'HEIC to JPG', category: 'converters' },
  { slug: 'svg-to-png', name: 'SVG to PNG', category: 'converters' },
  { slug: 'image-to-pdf', name: 'Image to PDF', category: 'converters' },
  { slug: 'pdf-to-image', name: 'PDF to Image', category: 'converters' },
  { slug: 'ico-converter', name: 'ICO Converter', category: 'converters' },
  { slug: 'jpg-to-webp', name: 'JPG to WebP', category: 'converters' },
  { slug: 'png-to-webp', name: 'PNG to WebP', category: 'converters' },

  // Resizers & Compressors
  { slug: 'image-compressor', name: 'Image Compressor', category: 'resizers-compressors' },
  { slug: 'passport-photo-maker-india', name: 'Passport Photo Maker (India)', category: 'resizers-compressors' },
  { slug: 'passport-photo-maker-us', name: 'Passport Photo Maker (US)', category: 'resizers-compressors' },
  { slug: 'resize-for-instagram', name: 'Resize for Instagram', category: 'resizers-compressors' },
  { slug: 'resize-for-youtube', name: 'Resize for YouTube', category: 'resizers-compressors' },
  { slug: 'bulk-image-resizer', name: 'Bulk Image Resizer', category: 'resizers-compressors' },

  // Editors & Manipulators
  { slug: 'image-cropper', name: 'Image Cropper', category: 'editors-manipulators' },
  { slug: 'image-flip-rotate', name: 'Flip & Rotate Image', category: 'editors-manipulators' },
  { slug: 'rounded-corners', name: 'Rounded Corners', category: 'editors-manipulators' },
  { slug: 'grayscale-filter', name: 'Grayscale Filter', category: 'editors-manipulators' },
  { slug: 'brightness-contrast-sharpen', name: 'Image Adjustments', category: 'editors-manipulators' },
  { slug: 'image-blur', name: 'Image Blur', category: 'editors-manipulators' },
  { slug: 'watermark-adder', name: 'Watermark Adder', category: 'editors-manipulators' },

  // AI Tools
  { slug: 'remove-background', name: 'Remove Background (AI)', category: 'ai-tools' },

  // Developer & Data Tools
  { slug: 'image-to-base64', name: 'Image to Base64', category: 'developer-data' },
  { slug: 'base64-to-image', name: 'Base64 to Image', category: 'developer-data' },
  { slug: 'color-picker-from-image', name: 'Color Picker from Image', category: 'developer-data' },
  { slug: 'qr-code-generator', name: 'QR Code Generator', category: 'developer-data' },
  { slug: 'qr-code-scanner', name: 'QR Code Scanner', category: 'developer-data' },
  { slug: 'json-formatter', name: 'JSON Formatter', category: 'developer-data' },
  { slug: 'svg-optimizer', name: 'SVG Optimizer', category: 'developer-data' },

  // Fun & Social
  { slug: 'meme-generator', name: 'Meme Generator', category: 'fun-social' },
  { slug: 'emoji-to-image', name: 'Emoji to Image', category: 'fun-social' },
];
