import type { Tool, ToolCategory } from '@/lib/types';
import React, { lazy } from 'react';
import { categories as categoryData, tools as toolData } from './tools.ts';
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
// This is where you map your component, description, and keywords to each tool slug.
const toolDetails: Record<string, Pick<Tool, 'component' | 'description' | 'keywords'>> = {
  // Converters
  'jpg-to-png': { component: JpgToPng, description: 'High-quality client-side conversion of JPG images to PNG format.', keywords: ['jpg to png', 'image converter', 'convert jpg'] },
  'png-to-jpg': { component: PngToJpg, description: 'Convert PNG images to JPG format.', keywords: ['png to jpg', 'convert png', 'image converter'] },
  'webp-to-jpg': { component: WebpToJpg, description: 'Convert WebP images to JPG format.', keywords: ['webp to jpg', 'convert webp', 'image format'] },
  'heic-to-jpg': { component: HeicToJpg, description: 'Convert HEIC images to JPG format.', keywords: ['heic to jpg', 'heif to jpg', 'apple image converter'] },
  'svg-to-png': { component: SvgToPng, description: 'Convert SVG vectors to PNG images.', keywords: ['svg to png', 'vector to raster', 'svg converter'] },
  'image-to-pdf': { component: ImageToPdf, description: 'Combine multiple images into a single PDF.', keywords: ['image to pdf', 'jpg to pdf', 'png to pdf'] },
  'pdf-to-image': { component: PdfToImage, description: 'Extract pages from a PDF as images.', keywords: ['pdf to image', 'pdf to jpg', 'extract from pdf'] },
  'ico-converter': { component: IcoConverter, description: 'Create a .ico favicon from an image.', keywords: ['ico converter', 'favicon generator', 'image to ico'] },
  'jpg-to-webp': { component: JpgToWebp, description: 'Convert JPG/JPEG images to WebP format.', keywords: ['jpg to webp', 'image optimization', 'next-gen formats'] },
  'png-to-webp': { component: PngToWebp, description: 'Convert PNG images to WebP format.', keywords: ['png to webp', 'image optimization', 'webp converter'] },

  // Resizers & Compressors
  'image-compressor': { component: ImageCompressor, description: 'Reduce image file size without losing quality.', keywords: ['compress image', 'reduce file size', 'image optimizer'] },
  'passport-photo-maker-india': { component: PassportPhotoMaker, description: 'Crop, resize, and compress photos for Indian passport specs.', keywords: ['passport photo', 'india passport', 'photo resizer'] },
  'passport-photo-maker-us': { component: PassportPhotoMakerUS, description: 'Create 2x2 inch photos for US passport applications.', keywords: ['us passport photo', '2x2 photo', 'id photo'] },
  'resize-for-instagram': { component: (props: any) => <ImageResizer {...props} presets={instagramPresets} defaultPreset='Square Post (1:1)' />, description: 'Quickly resize images for Instagram posts, stories, and reels.', keywords: ['instagram resizer', 'social media image', 'post size'] },
  'resize-for-youtube': { component: (props: any) => <ImageResizer {...props} presets={youtubePresets} defaultPreset='Video Thumbnail (16:9)' />, description: 'Create thumbnails and channel art for YouTube.', keywords: ['youtube thumbnail', 'channel art', 'video image'] },
  'bulk-image-resizer': { component: BulkImageResizer, description: 'Resize multiple images at once by percentage or dimensions.', keywords: ['bulk resize', 'batch resize', 'multiple images'] },

  // Editors & Manipulators
  'image-cropper': { component: ImageCropper, description: 'Crop images to a specific aspect ratio or size.', keywords: ['crop image', 'photo cutter', 'aspect ratio'] },
  'image-flip-rotate': { component: ImageFlipRotate, description: 'Flip or rotate images horizontally or vertically.', keywords: ['flip image', 'rotate image', 'mirror photo'] },
  'rounded-corners': { component: RoundedCorners, description: 'Add rounded corners to your images.', keywords: ['rounded image', 'corner radius', 'photo shape'] },
  'grayscale-filter': { component: GrayscaleFilter, description: 'Convert a color image to black and white.', keywords: ['grayscale image', 'black and white photo', 'desaturate'] },
  'brightness-contrast-sharpen': { component: BrightnessContrast, description: 'Adjust brightness, contrast, and sharpness.', keywords: ['photo editor', 'adjust brightness', 'sharpen image'] },
  'image-blur': { component: ImageBlur, description: 'Apply a blur effect to your images.', keywords: ['blur image', 'background blur', 'focus effect'] },
  'watermark-adder': { component: WatermarkAdder, description: 'Add a text or image watermark to your photos.', keywords: ['add watermark', 'protect image', 'photo signature'] },

  // AI Tools
  'remove-background': { component: RemoveBackground, description: 'Automatically remove the background from an image using AI.', keywords: ['background remover', 'transparent background', 'cutout'] },

  // Developer & Data Tools
  'image-to-base64': { component: ImageToBase64, description: 'Encode an image file into a Base64 string.', keywords: ['image to base64', 'base64 encode', 'data uri'] },
  'base64-to-image': { component: Base64ToImage, description: 'Decode a Base64 string into an image file.', keywords: ['base64 to image', 'base64 decode', 'image from string'] },
  'color-picker-from-image': { component: ColorPickerFromImage, description: 'Pick colors from an uploaded image.', keywords: ['color picker', 'hex code finder', 'image color'] },
  'qr-code-generator': { component: QrCodeGenerator, description: 'Generate a QR code from text or a URL.', keywords: ['qr code generator', 'create qr code', 'free qr'] },
  'qr-code-scanner': { component: QrCodeScanner, description: 'Scan a QR code using your camera or an image.', keywords: ['qr code scanner', 'read qr code', 'online scanner'] },
  'json-formatter': { component: JsonFormatter, description: 'Format, validate, and minify JSON data.', keywords: ['json formatter', 'json beautifier', 'json validator', 'json minify'] },
  'svg-optimizer': { component: SvgOptimizer, description: 'Optimize SVG files for web use by removing redundant data.', keywords: ['svg optimizer', 'svgo', 'compress svg'] },

  // Fun & Social
  'meme-generator': { component: MemeGenerator, description: 'Create classic memes with top and bottom text.', keywords: ['meme generator', 'create meme', 'free meme maker'] },
  'emoji-to-image': { component: EmojiToImage, description: 'Convert an emoji into a high-resolution image.', keywords: ['emoji to png', 'download emoji', 'big emoji'] },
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
