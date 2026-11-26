import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ToolClientPage from './tool-client-page';
import { getToolBySlug } from '@/lib/tool-utils';
import { tools } from '@/config/tools';

export async function generateStaticParams() {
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
  
  // 1. Separate the component function from the serializable data
  const { component: ToolComponent, ...toolData } = tool;

  return (
    // 2. Pass the data as a prop, but the Component as a child
    <ToolClientPage tool={toolData}>
      <ToolComponent />
    </ToolClientPage>
  );
}