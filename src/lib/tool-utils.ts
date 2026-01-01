
import type { Tool } from './types';
import { tools } from '@/config/tools';
import { categories } from '@/config/tools';
import type { ToolCategory } from './types';


// --- Helper Functions ---

export function getToolsByCategory(categorySlug: string): Tool[] {
  return tools.filter((tool) => tool.category === categorySlug);
}

export function getCategoryBySlug(slug: string): ToolCategory | undefined {
  const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
    converters: { description: 'Convert files from one format to another with ease.' },
    'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
    'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
    'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
    'developer-data': { description: 'Handy tools for developers and data wrangling.' },
    'fun-social': { description: 'Create memes and other fun social media assets.' },
  };
  
  const found = categories.find((category) => category.slug === slug);
  if (found) {
    return { ...found, ...categoryDetails[slug] }
  }
  return undefined;
}

export function getToolBySlug(slug: string): Tool | undefined {
  return tools.find((tool) => tool.slug === slug);
}
