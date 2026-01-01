import { notFound } from 'next/navigation';
import { tools, getToolBySlug } from '@/config/tools.tsx';
import type { Metadata } from 'next';
import ToolClientPage from './tool-client-page';

type ToolPageProps = {
  params: {
    slug: string[];
  };
};

export async function generateStaticParams() {
  return tools.map((tool) => ({
    slug: tool.slug.split('/'),
  }));
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const slug = params.slug.join('/');
  const tool = getToolBySlug(slug);

  if (!tool) {
    return {};
  }

  return {
    title: `${tool.name} | PixelStudio`,
    description: tool.description,
    keywords: tool.keywords,
    alternates: {
      canonical: `/tools/${tool.slug}`,
    },
  };
}

export default function ToolPage({ params }: ToolPageProps) {
  const slug = params.slug.join('/');
  const tool = getToolBySlug(slug);

  if (!tool) {
    notFound();
  }
  
  return <ToolClientPage tool={tool} />;
}
