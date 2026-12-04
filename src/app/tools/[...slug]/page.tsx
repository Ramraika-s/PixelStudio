import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import ToolClientPage from './tool-client-page';
import { getToolMetaBySlug, toolsMeta } from '@/config/tools-meta';
import { renderToolBySlug } from '@/config/tools';

export async function generateStaticParams() {
  return toolsMeta.map((tool) => ({
    slug: tool.slug.split('/'),
  }));
}

export async function generateMetadata({
  params: promiseParams,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const params = await promiseParams;
  const slug = params.slug.join('/');
  const tool = getToolMetaBySlug(slug);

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

export default async function Page({
  params: promiseParams,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const params = await promiseParams;
  const slug = params.slug.join('/');
  const toolMeta = getToolMetaBySlug(slug);
  const toolElement = renderToolBySlug(slug);

  if (!toolMeta || !toolElement) {
    notFound();
  }

  return <ToolClientPage tool={toolMeta}>{toolElement}</ToolClientPage>;
}
