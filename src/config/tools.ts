import type { Tool, ToolCategory } from '@/lib/types';
import { Image as ImageIcon, Scissors, FileType } from 'lucide-react';
import JpgToPng from '@/components/tools/jpg-to-png';
import PassportPhotoMaker from '@/components/tools/passport-photo-maker';

export const categories: ToolCategory[] = [
  {
    name: 'Image Converters',
    slug: 'image-converters',
    icon: ImageIcon,
    description: 'Convert images from one format to another with ease.',
  },
  {
    name: 'Image Editors',
    slug: 'image-editors',
    icon: Scissors,
    description: 'Edit and modify your images for various purposes.',
  },
  {
    name: 'Document Tools',
    slug: 'document-tools',
    icon: FileType,
    description: 'Tools for working with documents like PDF and others.',
  },
];

export const tools: Tool[] = [
  {
    slug: 'jpg-to-png',
    name: 'JPG to PNG Converter',
    description: 'High-quality client-side conversion of JPG images to PNG format.',
    category: 'image-converters',
    component: JpgToPng,
    keywords: ['jpg to png', 'image converter', 'convert jpg'],
  },
  {
    slug: 'passport-photo-maker',
    name: 'Passport Photo Maker (India)',
    description: 'Crop, resize, and compress images to Indian passport photo specifications.',
    category: 'image-editors',
    component: PassportPhotoMaker,
    keywords: ['passport photo', 'india passport', 'photo resizer'],
  },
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
