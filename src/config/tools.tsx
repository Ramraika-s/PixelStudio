import React, { lazy } from 'react';
import type { Tool, ToolComponent } from '@/lib/types';
import { categories, toolsMeta } from '@/config/tools-meta';

// --- 1. Lazy Load All Tool Components (including ImageResizer) ---
const JpgToPng = lazy(() => import('@/components/tools/jpg-to-png'));
const PngToJpg = lazy(() => import('@/components/tools/png-to-jpg'));
const WebpToJpg = lazy(() => import('@/components/tools/webp-to-jpg'));
const HeicToJpg = lazy(() => import('@/components/tools/heic-to-jpg'));
const SvgToPng = lazy(() => import('@/components/tools/svg-to-png'));
const ImageToPdf = lazy(() => import('@/components/tools/image-to-pdf'));
const PdfToImage = lazy(() => import('@/components/tools/pdf-to-image'));
const IcoConverter = lazy(() => import('@/components/tools/ico-converter'));
const PassportPhotoMaker = lazy(() => import('@/components/tools/passport-photo-maker'));
const JpgToWebp = lazy(() => import('@/components/tools/jpg-to-webp'));
const PngToWebp = lazy(() => import('@/components/tools/png-to-webp'));
const ImageCompressor = lazy(() => import('@/components/tools/image-compressor'));
const PassportPhotoMakerUS = lazy(() => import('@/components/tools/passport-photo-maker-us'));
const ImageResizer = lazy(() => import('@/components/tools/image-resizer'));
const BulkImageResizer = lazy(() => import('@/components/tools/bulk-image-resizer'));
const ImageCropper = lazy(() => import('@/components/tools/image-cropper'));
const ImageFlipRotate = lazy(() => import('@/components/tools/image-flip-rotate'));
const RoundedCorners = lazy(() => import('@/components/tools/rounded-corners'));
const GrayscaleFilter = lazy(() => import('@/components/tools/grayscale-filter'));
const BrightnessContrast = lazy(() => import('@/components/tools/brightness-contrast'));
const ImageBlur = lazy(() => import('@/components/tools/image-blur'));
const WatermarkAdder = lazy(() => import('@/components/tools/watermark-adder'));
const RemoveBackground = lazy(() => import('@/components/tools/remove-background'));
const ImageToBase64 = lazy(() => import('@/components/tools/image-to-base64'));
const Base64ToImage = lazy(() => import('@/components/tools/base64-to-image'));
const ColorPickerFromImage = lazy(() => import('@/components/tools/color-picker-from-image'));
const QrCodeGenerator = lazy(() => import('@/components/tools/qr-code-generator'));
const QrCodeScanner = lazy(() => import('@/components/tools/qr-code-scanner'));
const JsonFormatter = lazy(() => import('@/components/tools/json-formatter'));
const SvgOptimizer = lazy(() => import('@/components/tools/svg-optimizer'));
const MemeGenerator = lazy(() => import('@/components/tools/meme-generator'));
const EmojiToImage = lazy(() => import('@/components/tools/emoji-to-image'));

// --- 2. Presets for Lazy Resizer Wrappers ---
const instagramPresets = [
  { name: 'Square Post (1:1)', width: 1080, height: 1080 },
  { name: 'Portrait Post (4:5)', width: 1080, height: 1350 },
  { name: 'Landscape Post (1.91:1)', width: 1080, height: 566 },
  { name: 'Story / Reel (9:16)', width: 1080, height: 1920 },
];

const youtubePresets = [
  { name: 'Video Thumbnail (16:9)', width: 1280, height: 720 },
  { name: 'Channel Art (Banner)', width: 2560, height: 1440 },
  { name: 'Channel Icon', width: 800, height: 800 },
];

function ResizeForInstagram() {
  return <ImageResizer presets={instagramPresets} defaultPreset="Square Post (1:1)" />;
}

function ResizeForYoutube() {
  return <ImageResizer presets={youtubePresets} defaultPreset="Video Thumbnail (16:9)" />;
}

// --- 3. Component Registry ---
const toolComponentMapping: Record<string, ToolComponent> = {
  'jpg-to-png': JpgToPng,
  'png-to-jpg': PngToJpg,
  'webp-to-jpg': WebpToJpg,
  'heic-to-jpg': HeicToJpg,
  'svg-to-png': SvgToPng,
  'image-to-pdf': ImageToPdf,
  'pdf-to-image': PdfToImage,
  'ico-converter': IcoConverter,
  'jpg-to-webp': JpgToWebp,
  'png-to-webp': PngToWebp,
  'image-compressor': ImageCompressor,
  'passport-photo-maker-india': PassportPhotoMaker,
  'passport-photo-maker-us': PassportPhotoMakerUS,
  'resize-for-instagram': ResizeForInstagram,
  'resize-for-youtube': ResizeForYoutube,
  'bulk-image-resizer': BulkImageResizer,
  'image-cropper': ImageCropper,
  'image-flip-rotate': ImageFlipRotate,
  'rounded-corners': RoundedCorners,
  'grayscale-filter': GrayscaleFilter,
  'brightness-contrast-sharpen': BrightnessContrast,
  'image-blur': ImageBlur,
  'watermark-adder': WatermarkAdder,
  'remove-background': RemoveBackground,
  'image-to-base64': ImageToBase64,
  'base64-to-image': Base64ToImage,
  'color-picker-from-image': ColorPickerFromImage,
  'qr-code-generator': QrCodeGenerator,
  'qr-code-scanner': QrCodeScanner,
  'json-formatter': JsonFormatter,
  'svg-optimizer': SvgOptimizer,
  'meme-generator': MemeGenerator,
  'emoji-to-image': EmojiToImage,
};

export function getToolComponentBySlug(slug: string): ToolComponent | undefined {
  return toolComponentMapping[slug];
}

export function renderToolBySlug(slug: string): React.ReactNode | null {
  const Component = toolComponentMapping[slug];
  return Component ? React.createElement(Component) : null;
}

export { categories, toolsMeta };

export const tools: Tool[] = toolsMeta.map((meta) => ({
  ...meta,
  component: toolComponentMapping[meta.slug],
}));
