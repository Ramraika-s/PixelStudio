import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/tool-card';
import type { Tool, ToolCategory } from '@/lib/types';
import { getCategoryBySlug, getToolsByCategory } from '@/lib/tool-utils';
import { categories } from '@/config/tools';

export async function generateStaticParams() {
  return categories.map((category) => ({
    category: category.slug,
  }));
}

export async function generateMetadata({ 
  params 
}: { 
  params: Promise<{ category: string }> 
}): Promise<Metadata> {
  const { category: categorySlug } = await params;
  const category = getCategoryBySlug(categorySlug);

  if (!category) {
    return Promise.resolve({});
  }

  const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
    converters: { description: 'Convert files from one format to another with ease.' },
    'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
    'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
    'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
    'developer-data': { description: 'Handy tools for developers and data wrangling.' },
    'fun-social': { description: 'Create memes and other fun social media assets.' },
  };

  return Promise.resolve({
    title: `${category.name} | PixelStudio`,
    description: categoryDetails[category.slug]?.description || '',
  });
}

export default async function Page({ 
  params 
}: { 
  params: Promise<{ category: string }> 
}) {
  const { category: categorySlug } = await params;
  const category = getCategoryBySlug(categorySlug);
  const toolsInCategory = getToolsByCategory(categorySlug);

  if (!category) {
    notFound();
  }
  
  const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
    converters: { description: 'Convert files from one format to another with ease.' },
    'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
    'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
    'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
    'developer-data': { description: 'Handy tools for developers and data wrangling.' },
    'fun-social': { description: 'Create memes and other fun social media assets.' },
  };

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight font-headline">{category.name}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{categoryDetails[category.slug]?.description || ''}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {toolsInCategory.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </div>
  );
}