
import type { Tool, ToolCategory } from './types';
import { FileType, Ruler, Scissors, Wand2, Code, Smile } from 'lucide-react';
import React, { lazy } from 'react';
import ImageResizer from '@/components/tools/image-resizer';

// --- Data Definitions ---

const categoriesData: Omit<ToolCategory, 'description'>[] = [
  { name: 'Converters', slug: 'converters', icon: FileType },
  { name: 'Resizers & Compressors', slug: 'resizers-compressors', icon: Ruler },
  { name: 'Editors & Manipulators', slug: 'editors-manipulators', icon: Scissors },
  { name: 'AI Tools', slug: 'ai-tools', icon: Wand2 },
  { name: 'Developer & Data Tools', slug: 'developer-data', icon: Code },
  { name: 'Fun & Social', slug: 'fun-social', icon: Smile },
];

const toolsData: Omit<Tool, 'component'>[] = [
  // Converters
  { 
    slug: 'jpg-to-png', 
    name: 'JPG to PNG Converter', 
    description: 'High-quality client-side conversion of JPG images to PNG format.', 
    category: 'converters', 
    keywords: ['jpg to png', 'image converter', 'convert jpg'],
  },
  { 
    slug: 'png-to-jpg', 
    name: 'PNG to JPG', 
    description: 'Convert PNG images to JPG format.', 
    category: 'converters', 
    keywords: ['png to jpg', 'convert png', 'image converter'],
  },
  { 
    slug: 'webp-to-jpg', 
    name: 'WebP to JPG', 
    description: 'Convert WebP images to JPG format.', 
    category: 'converters', 
    keywords: ['webp to jpg', 'convert webp', 'image format'],
  },
  { 
    slug: 'heic-to-jpg', 
    name: 'HEIC to JPG', 
    description: 'Convert HEIC images to JPG format.', 
    category: 'converters', 
    keywords: ['heic to jpg', 'heif to jpg', 'apple image converter'],
  },
  { 
    slug: 'svg-to-png', 
    name: 'SVG to PNG', 
    description: 'Convert SVG vectors to PNG images.', 
    category: 'converters', 
    keywords: ['svg to png', 'vector to raster', 'svg converter'],
  },
  { 
    slug: 'image-to-pdf', 
    name: 'Image to PDF', 
    description: 'Combine multiple images into a single PDF.', 
    category: 'converters', 
    keywords: ['image to pdf', 'jpg to pdf', 'png to pdf'],
  },
  { 
    slug: 'pdf-to-image', 
    name: 'PDF to Image', 
    description: 'Extract pages from a PDF as images.', 
    category: 'converters', 
    keywords: ['pdf to image', 'pdf to jpg', 'extract from pdf'],
  },
  { 
    slug: 'ico-converter', 
    name: 'ICO Converter', 
    description: 'Create a .ico favicon from an image.', 
    category: 'developer-data', 
    keywords: ['ico converter', 'favicon generator', 'image to ico'],
  },
  { 
    slug: 'jpg-to-webp', 
    name: 'JPG to WebP', 
    description: 'Convert JPG/JPEG images to WebP format.', 
    category: 'converters', 
    keywords: ['jpg to webp', 'image optimization', 'next-gen formats'],
  },
  { 
    slug: 'png-to-webp', 
    name: 'PNG to WebP', 
    description: 'Convert PNG images to WebP format.', 
    category: 'converters', 
    keywords: ['png to webp', 'image optimization', 'webp converter'],
  },

  // Resizers & Compressors
  { 
    slug: 'image-compressor', 
    name: 'Image Compressor', 
    description: 'Reduce image file size without losing quality.', 
    category: 'resizers-compressors', 
    keywords: ['compress image', 'reduce file size', 'image optimizer'],
  },
  {
    slug: 'passport-photo-maker-india',
    name: 'Passport Photo Maker (India)',
    description: 'Crop, resize, and compress photos for Indian passport specs.',
    category: 'resizers-compressors',
    keywords: ['passport photo', 'india passport', 'photo resizer'],
  },
  { 
    slug: 'passport-photo-maker-us', 
    name: 'Passport Photo Maker (US)', 
    description: 'Create 2x2 inch photos for US passport applications.', 
    category: 'resizers-compressors', 
    keywords: ['us passport photo', '2x2 photo', 'id photo'],
  },
  { 
    slug: 'resize-for-instagram', 
    name: 'Resize for Instagram', 
    description: 'Quickly resize images for Instagram posts, stories, and reels.', 
    category: 'resizers-compressors', 
    keywords: ['instagram resizer', 'social media image', 'post size'],
  },
  { 
    slug: 'resize-for-youtube', 
    name: 'Resize for YouTube', 
    description: 'Create thumbnails and channel art for YouTube.', 
    category: 'resizers-compressors',
    keywords: ['youtube thumbnail', 'channel art', 'video image'],
  },
  { 
    slug: 'bulk-image-resizer', 
    name: 'Bulk Image Resizer', 
    description: 'Resize multiple images at once by percentage or dimensions.', 
    category: 'resizers-compressors', 
    keywords: ['bulk resize', 'batch resize', 'multiple images'],
  },

  // Editors & Manipulators
  { 
    slug: 'image-cropper', 
    name: 'Image Cropper', 
    description: 'Crop images to a specific aspect ratio or size.', 
    category: 'editors-manipulators', 
    keywords: ['crop image', 'photo cutter', 'aspect ratio'],
  },
  { 
    slug: 'image-flip-rotate', 
    name: 'Flip & Rotate Image', 
    description: 'Flip or rotate images horizontally or vertically.', 
    category: 'editors-manipulators', 
    keywords: ['flip image', 'rotate image', 'mirror photo'],
  },
  { 
    slug: 'rounded-corners', 
    name: 'Rounded Corners', 
    description: 'Add rounded corners to your images.', 
    category: 'editors-manipulators', 
    keywords: ['rounded image', 'corner radius', 'photo shape'],
  },
  { 
    slug: 'grayscale-filter', 
    name: 'Grayscale Filter', 
    description: 'Convert a color image to black and white.', 
    category: 'editors-manipulators', 
    keywords: ['grayscale image', 'black and white photo', 'desaturate'],
  },
  { 
    slug: 'brightness-contrast-sharpen', 
    name: 'Image Adjustments', 
    description: 'Adjust brightness, contrast, and sharpness.', 
    category: 'editors-manipulators', 
    keywords: ['photo editor', 'adjust brightness', 'sharpen image'],
  },
  { 
    slug: 'image-blur', 
    name: 'Image Blur', 
    description: 'Apply a blur effect to your images.', 
    category: 'editors-manipulators', 
    keywords: ['blur image', 'background blur', 'focus effect'],
  },
  { 
    slug: 'watermark-adder', 
    name: 'Watermark Adder', 
    description: 'Add a text or image watermark to your photos.', 
    category: 'editors-manipulators', 
    keywords: ['add watermark', 'protect image', 'photo signature'],
  },

  // AI Tools
  { 
    slug: 'remove-background', 
    name: 'Remove Background (AI)', 
    description: 'Automatically remove the background from an image using AI.', 
    category: 'ai-tools', 
    keywords: ['background remover', 'transparent background', 'cutout'],
  },

  // Developer & Data Tools
  { 
    slug: 'image-to-base64', 
    name: 'Image to Base64', 
    description: 'Encode an image file into a Base64 string.', 
    category: 'developer-data', 
    keywords: ['image to base64', 'base64 encode', 'data uri'],
  },
  { 
    slug: 'base64-to-image', 
    name: 'Base64 to Image', 
    description: 'Decode a Base64 string into an image file.', 
    category: 'developer-data', 
    keywords: ['base64 to image', 'base64 decode', 'image from string'],
  },
  { 
    slug: 'color-picker-from-image', 
    name: 'Color Picker from Image', 
    description: 'Pick colors from an uploaded image.', 
    category: 'developer-data', 
    keywords: ['color picker', 'hex code finder', 'image color'],
  },
  { 
    slug: 'qr-code-generator', 
    name: 'QR Code Generator', 
    description: 'Generate a QR code from text or a URL.', 
    category: 'developer-data', 
    keywords: ['qr code generator', 'create qr code', 'free qr'],
  },
  { 
    slug: 'qr-code-scanner', 
    name: 'QR Code Scanner', 
    description: 'Scan a QR code using your camera or an image.', 
    category: 'developer-data', 
    keywords: ['qr code scanner', 'read qr code', 'online scanner'],
  },
  { 
    slug: 'json-formatter', 
    name: 'JSON Formatter', 
    description: 'Format, validate, and minify JSON data.', 
    category: 'developer-data', 
    keywords: ['json formatter', 'json beautifier', 'json validator', 'json minify'],
  },
  { 
    slug: 'svg-optimizer', 
    name: 'SVG Optimizer', 
    description: 'Optimize SVG files for web use by removing redundant data.', 
    category: 'developer-data', 
    keywords: ['svg optimizer', 'svgo', 'compress svg'],
  },

  // Fun & Social
  { 
    slug: 'meme-generator', 
    name: 'Meme Generator', 
    description: 'Create classic memes with top and bottom text.', 
    category: 'fun-social', 
    keywords: ['meme generator', 'create meme', 'free meme maker'],
  },
  { 
    slug: 'emoji-to-image', 
    name: 'Emoji to Image', 
    description: 'Convert an emoji into a high-resolution image.', 
    category: 'fun-social', 
    keywords: ['emoji to png', 'download emoji', 'big emoji'],
  },
];


// --- Component Mapping ---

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

const toolComponentMapping: Record<string, Pick<Tool, 'component'>> = {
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

// --- Final Exported Variables ---

export const tools: Tool[] = toolsData.map(tool => ({
  ...tool,
  ...(toolComponentMapping[tool.slug] || {}),
}));

export const categories: Omit<ToolCategory, "description">[] = categoriesData;


// --- Helper Functions ---

export function getToolsByCategory(categorySlug: string): Tool[] {
  return tools.filter((tool) => tool.category === categorySlug);
}

export function getCategoryBySlug(slug: string): Omit<ToolCategory, "description"> | undefined {
  const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
    converters: { description: 'Convert files from one format to another with ease.' },
    'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
    'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
    'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
    'developer-data': { description: 'Handy tools for developers and data wrangling.' },
    'fun-social': { description: 'Create memes and other fun social media assets.' },
  };
  
  const found = categoriesData.find((category) => category.slug === slug);
  if (found) {
    return { ...found, ...categoryDetails[slug] }
  }
  return undefined;
}

export function getToolBySlug(slug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === slug);
}
