import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ToolClientPage from './tool-client-page';
import { getToolBySlug } from '@/lib/tool-utils';

export async function generateStaticParams() {
  const { tools } = await import('@/lib/tool-utils');
  return tools.map((tool) => ({
    slug: tool.slug.split('/'),
  }));
}

export async function generateMetadata({ params: promiseParams }: { params: Promise<{ slug: string[] }> }): Promise<Metadata> {
  const params = await promiseParams;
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

export default async function Page({ params: promiseParams }: { params: Promise<{ slug: string[] }> }) {
  const params = await promiseParams;
  const slug = params.slug.join('/');
  const tool = getToolBySlug(slug);

  if (!tool) {
    notFound();
  }
  
  return <ToolClientPage tool={tool} />;
}
