import { notFound } from 'next/navigation';
import { categories, getCategoryBySlug, getToolsByCategory } from '@/config/tools.tsx';
import type { Metadata } from 'next';
import { ToolCard } from '@/components/tool-card';

type CategoryPageProps = {
  params: {
    category: string;
  };
};

export function generateStaticParams() {
  return categories.map((category) => ({
    category: category.slug,
  }));
}

export function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const category = getCategoryBySlug(params.category);

  if (!category) {
    return Promise.resolve({});
  }

  return Promise.resolve({
    title: `${category.name} | PixelStudio`,
    description: category.description,
  });
}

export default function CategoryPage({ params }: CategoryPageProps) {
  const category = getCategoryBySlug(params.category);
  const tools = getToolsByCategory(params.category);

  if (!category) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-tight font-headline">{category.name}</h1>
        <p className="mt-2 text-lg text-muted-foreground">{category.description}</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {tools.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </div>
  );
}
