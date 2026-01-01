import {
  FileType,
  Ruler,
  Scissors,
  Wand2,
  Code,
  Smile,
} from 'lucide-react';
import type { Tool, ToolCategory } from '@/lib/types';
import React, { lazy } from 'react';
import ImageResizer from '@/components/tools/image-resizer';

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

export const categories: ToolCategory[] = [
  {
    name: 'Converters',
    slug: 'converters',
    icon: FileType,
    description: 'Convert files from one format to another with ease.',
  },
  {
    name: 'Resizers & Compressors',
    slug: 'resizers-compressors',
    icon: Ruler,
    description: 'Adjust image dimensions and file sizes for any need.',
  },
  {
    name: 'Editors & Manipulators',
    slug: 'editors-manipulators',
    icon: Scissors,
    description: 'Edit and modify your images for various purposes.',
  },
  {
    name: 'AI Tools',
    slug: 'ai-tools',
    icon: Wand2,
    description: 'Leverage AI for powerful image modifications.',
  },
  {
    name: 'Developer & Data Tools',
    slug: 'developer-data',
    icon: Code,
    description: 'Handy tools for developers and data wrangling.',
  },
  {
    name: 'Fun & Social',
    slug: 'fun-social',
    icon: Smile,
    description: 'Create memes and other fun social media assets.',
  },
];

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

export const tools: Tool[] = [
  {
    slug: 'jpg-to-png',
    name: 'JPG to PNG Converter',
    description: 'High-quality client-side conversion of JPG images to PNG format.',
    category: 'converters',
    component: JpgToPng,
    keywords: ['jpg to png', 'jpeg to png', 'image converter', 'convert jpg', 'free converter'],
  },
  { slug: 'png-to-jpg', name: 'PNG to JPG', description: 'Convert PNG images to JPG format with transparency handling.', category: 'converters', component: PngToJpg, keywords: ['png to jpg', 'convert png', 'image converter', 'png transparency'] },
  { slug: 'webp-to-jpg', name: 'WebP to JPG', description: 'Convert modern WebP images back to the universal JPG format.', category: 'converters', component: WebpToJpg, keywords: ['webp to jpg', 'convert webp', 'image format', 'google image'] },
  { slug: 'heic-to-jpg', name: 'HEIC to JPG', description: 'Convert Apple\'s HEIC/HEIF images to the standard JPG format.', category: 'converters', component: HeicToJpg, keywords: ['heic to jpg', 'heif to jpg', 'apple image converter', 'iphone photo'] },
  { slug: 'svg-to-png', name: 'SVG to PNG', description: 'Convert SVG vector graphics to high-resolution PNG images.', category: 'converters', component: SvgToPng, keywords: ['svg to png', 'vector to raster', 'svg converter', 'scalable vector graphics'] },
  { slug: 'image-to-pdf', name: 'Image to PDF', description: 'Combine one or more images into a single, easy-to-share PDF file.', category: 'converters', component: ImageToPdf, keywords: ['image to pdf', 'jpg to pdf', 'png to pdf', 'create pdf from images'] },
  { slug: 'pdf-to-image', name: 'PDF to Image', description: 'Extract every page from a PDF file into high-quality JPG images.', category: 'converters', component: PdfToImage, keywords: ['pdf to image', 'pdf to jpg', 'extract from pdf', 'pdf page extractor'] },
  { slug: 'ico-converter', name: 'ICO Converter', description: 'Create a Windows .ico favicon from any image for your website.', category: 'converters', component: IcoConverter, keywords: ['ico converter', 'favicon generator', 'image to ico', 'website icon'] },
  { slug: 'jpg-to-webp', name: 'JPG to WebP', description: 'Convert standard JPG/JPEG images to the modern, efficient WebP format.', category: 'converters', component: JpgToWebp, keywords: ['jpg to webp', 'image optimization', 'next-gen formats', 'webp converter'] },
  { slug: 'png-to-webp', name: 'PNG to WebP', description: 'Convert PNG images to the modern WebP format for better web performance.', category: 'converters', component: PngToWebp, keywords: ['png to webp', 'image optimization', 'webp converter', 'transparent webp'] },
  { 
    slug: 'image-compressor', 
    name: 'Image Compressor', 
    description: 'Reduce image file sizes with fine-tuned quality or target-size compression.', 
    category: 'resizers-compressors', 
    component: ImageCompressor,
    keywords: ['compress image', 'reduce file size', 'image optimizer', 'jpg compressor', 'png compressor'],
  },
  {
    slug: 'passport-photo-maker-india',
    name: 'Passport Photo Maker (India)',
    description: 'Crop, resize, and compress photos to meet official Indian passport specifications.',
    category: 'resizers-compressors',
    component: PassportPhotoMaker,
    keywords: ['passport photo', 'india passport', 'photo resizer', 'id photo maker', 'visa photo'],
  },
  { 
    slug: 'passport-photo-maker-us', 
    name: 'Passport Photo Maker (US)', 
    description: 'Create compliant 2x2 inch photos for US passport and visa applications.', 
    category: 'resizers-compressors', 
    component: PassportPhotoMakerUS,
    keywords: ['us passport photo', '2x2 photo', 'id photo', 'visa photo generator', 'american passport'],
  },
  { 
    slug: 'resize-for-instagram', 
    name: 'Resize for Instagram', 
    description: 'Quickly resize images for Instagram Posts, Stories, and Reels.', 
    category: 'resizers-compressors', 
    component: (props: any) => <ImageResizer {...props} presets={instagramPresets} defaultPreset='Square Post (1:1)' />,
    keywords: ['instagram resizer', 'social media image', 'post size', 'story resizer', 'image for instagram'],
  },
  { 
    slug: 'resize-for-youtube', 
    name: 'Resize for YouTube', 
    description: 'Create perfectly sized thumbnails and channel art for your YouTube channel.', 
    category: 'resizers-compressors',
    component: (props: any) => <ImageResizer {...props} presets={youtubePresets} defaultPreset='Video Thumbnail (16:9)' />,
    keywords: ['youtube thumbnail maker', 'channel art resizer', 'video image sizer', 'youtube banner'],
  },
  { 
    slug: 'bulk-image-resizer', 
    name: 'Bulk Image Resizer', 
    description: 'Resize dozens of images at once by percentage or exact dimensions.', 
    category: 'resizers-compressors', 
    component: BulkImageResizer,
    keywords: ['bulk resize', 'batch resize', 'multiple images resizer', 'photo batch edit'],
  },
  { 
    slug: 'remove-background', 
    name: 'Remove Background (AI)', 
    description: 'Automatically erase the background from any image using AI.', 
    category: 'ai-tools', 
    component: RemoveBackground, 
    keywords: ['background remover', 'transparent background', 'cutout tool', 'ai photo editor', 'erase background'] 
  },
  { slug: 'image-cropper', name: 'Image Cropper', description: 'Crop images with a simple, interactive box to any aspect ratio or size.', category: 'editors-manipulators', component: ImageCropper, keywords: ['crop image', 'photo cutter', 'aspect ratio cropper', 'manual crop'] },
  { slug: 'image-flip-rotate', name: 'Flip & Rotate Image', description: 'Flip images horizontally or vertically and rotate them by 90-degree increments.', category: 'editors-manipulators', component: ImageFlipRotate, keywords: ['flip image', 'rotate image', 'mirror photo', 'image orientation'] },
  { slug: 'rounded-corners', name: 'Rounded Corners', description: 'Easily add rounded corners to your images with a simple slider.', category: 'editors-manipulators', component: RoundedCorners, keywords: ['rounded image', 'corner radius', 'photo shape editor', 'css border-radius'] },
  { slug: 'grayscale-filter', name: 'Grayscale Filter', description: 'Instantly convert any color image to black and white (grayscale).', category: 'editors-manipulators', component: GrayscaleFilter, keywords: ['grayscale image', 'black and white photo', 'desaturate image', 'color to bw'] },
  { slug: 'brightness-contrast-sharpen', name: 'Image Adjustments', description: 'Fine-tune your image by adjusting brightness, contrast, and sharpness.', category: 'editors-manipulators', component: BrightnessContrast, keywords: ['photo editor', 'adjust brightness', 'sharpen image', 'image enhancement'] },
  { slug: 'image-blur', name: 'Image Blur', description: 'Apply global, vignette, or focal blur effects to your images.', category: 'editors-manipulators', component: ImageBlur, keywords: ['blur image', 'background blur', 'focus effect', 'gaussian blur'] },
  { slug: 'watermark-adder', name: 'Watermark Adder', description: 'Add a custom text or image watermark to protect your photos.', category: 'editors-manipulators', component: WatermarkAdder, keywords: ['add watermark', 'protect image', 'photo signature', 'copyright image'] },
  { slug: 'image-to-base64', name: 'Image to Base64', description: 'Encode an image file into a Base64 string for embedding in code.', category: 'developer-data', component: ImageToBase64, keywords: ['image to base64', 'base64 encode', 'data uri generator', 'css background image'] },
  { slug: 'base64-to-image', name: 'Base64 to Image', description: 'Decode a Base64 string and view or download it as an image file.', category: 'developer-data', component: Base64ToImage, keywords: ['base64 to image', 'base64 decode', 'image from string', 'data uri viewer'] },
  { slug: 'color-picker-from-image', name: 'Color Picker from Image', description: 'Upload an image and use a dropper to pick colors and get their HEX codes.', category: 'developer-data', component: ColorPickerFromImage, keywords: ['color picker', 'hex code finder', 'image color tool', 'eyedropper tool'] },
  { slug: 'qr-code-generator', name: 'QR Code Generator', description: 'Generate a downloadable QR code from any text, URL, or data.', category: 'developer-data', component: QrCodeGenerator, keywords: ['qr code generator', 'create qr code', 'free qr maker', 'link to qr'] },
  { slug: 'qr-code-scanner', name: 'QR Code Scanner', description: 'Scan a QR code instantly using your camera or by uploading an image.', category: 'developer-data', component: QrCodeScanner, keywords: ['qr code scanner', 'read qr code', 'online scanner', 'qr code reader'] },
  { slug: 'json-formatter', name: 'JSON Formatter', description: 'Beautify, minify, and validate your JSON data with ease.', category: 'developer-data', component: JsonFormatter, keywords: ['json formatter', 'json beautifier', 'json validator', 'json minify', 'json lint'] },
  { slug: 'svg-optimizer', name: 'SVG Optimizer', description: 'Clean and reduce the file size of SVG files using SVGO for faster web use.', category: 'developer-data', component: SvgOptimizer, keywords: ['svg optimizer', 'svgo', 'compress svg', 'optimize vector', 'clean svg'] },
  { slug: 'meme-generator', name: 'Meme Generator', description: 'Create classic "Impact" font memes with top and bottom text.', category: 'fun-social', component: MemeGenerator, keywords: ['meme generator', 'create meme', 'free meme maker', 'impact font meme'] },
  { slug: 'emoji-to-image', name: 'Emoji to Image', description: 'Convert any emoji into a high-resolution, downloadable PNG image.', category: 'fun-social', component: EmojiToImage, keywords: ['emoji to png', 'download emoji', 'big emoji', 'high resolution emoji'] },
];

export function getToolsByCategory(categorySlug: string): Tool[] {
  return tools.filter((tool) => tool.category === categorySlug);
}

export function getCategoryBySlug(categorySlug: string): ToolCategory | undefined {
  return categories.find((category) => category.slug === categorySlug);
}

export function getToolBySlug(toolSlug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === toolSlug);
}
