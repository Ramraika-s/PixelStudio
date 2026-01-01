
import type { Tool, ToolCategory } from '@/lib/types';
import React, { lazy } from 'react';
import { categories as categoryData, tools as toolData } from './tools';
import ImageResizer from '@/components/tools/image-resizer';

// Lazy load all tool components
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

// --- Component and Description Mapping ---
const toolDetails: Record<string, Pick<Tool, 'component'>> = {
  'jpg-to-png': { component: JpgToPng },
  'png-to-jpg': { component: PngToJpg },
  'webp-to-jpg': { component: WebpToJpg },
  'heic-to-jpg': { component: HeicToJpg },
  'svg-to-png': { component: SvgToPng },
  'image-to-pdf': { component: ImageToPdf },
  'pdf-to-image': { component: PdfToImage },
  'ico-converter': { component: IcoConverter },
  'jpg-to-webp': { component: JpgToWebp },
  'png-to-webp': { component: PngToWebp },
  'image-compressor': { component: ImageCompressor },
  'passport-photo-maker-india': { component: PassportPhotoMaker },
  'passport-photo-maker-us': { component: PassportPhotoMakerUS },
  'resize-for-instagram': { component: (props: any) => <ImageResizer {...props} presets={instagramPresets} defaultPreset='Square Post (1:1)' /> },
  'resize-for-youtube': { component: (props: any) => <ImageResizer {...props} presets={youtubePresets} defaultPreset='Video Thumbnail (16:9)' /> },
  'bulk-image-resizer': { component: BulkImageResizer },
  'image-cropper': { component: ImageCropper },
  'image-flip-rotate': { component: ImageFlipRotate },
  'rounded-corners': { component: RoundedCorners },
  'grayscale-filter': { component: GrayscaleFilter },
  'brightness-contrast-sharpen': { component: BrightnessContrast },
  'image-blur': { component: ImageBlur },
  'watermark-adder': { component: WatermarkAdder },
  'remove-background': { component: RemoveBackground },
  'image-to-base64': { component: ImageToBase64 },
  'base64-to-image': { component: Base64ToImage },
  'color-picker-from-image': { component: ColorPickerFromImage },
  'qr-code-generator': { component: QrCodeGenerator },
  'qr-code-scanner': { component: QrCodeScanner },
  'json-formatter': { component: JsonFormatter },
  'svg-optimizer': { component: SvgOptimizer },
  'meme-generator': { component: MemeGenerator },
  'emoji-to-image': { component: EmojiToImage },
};

const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
  converters: { description: 'Convert files from one format to another with ease.' },
  'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
  'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
  'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
  'developer-data': { description: 'Handy tools for developers and data wrangling.' },
  'fun-social': { description: 'Create memes and other fun social media assets.' },
};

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

// --- Final Exports ---
// Combine the raw data with the component/description mapping
export const tools: Tool[] = toolData.map(tool => ({
  ...tool,
  ...toolDetails[tool.slug],
}));

export const categories: ToolCategory[] = categoryData.map(category => ({
  ...category,
  ...categoryDetails[category.slug],
}));

// --- Helper Functions ---
export function getToolsByCategory(categorySlug: string): Tool[] {
  return tools.filter((tool) => tool.category === categorySlug);
}

export function getCategoryBySlug(categorySlug: string): ToolCategory | undefined {
  return categories.find((category) => category.slug === categorySlug);
}

export function getToolBySlug(toolSlug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === toolSlug);
}

    