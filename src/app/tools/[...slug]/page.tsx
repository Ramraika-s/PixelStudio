import { notFound } from 'next/navigation';
import { tools, getToolBySlug } from '@/config/tools';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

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
  const awaitedParams = await params;
  const slug = awaitedParams.slug.join('/');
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

export default async function ToolPage({ params }: ToolPageProps) {
  const awaitedParams = await params;
  const slug = awaitedParams.slug.join('/');
  const tool = getToolBySlug(slug);

  if (!tool) {
    notFound();
  }

  const ToolComponent = tool.component;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: tool.description,
    applicationCategory: 'MultimediaApplication',
    operatingSystem: 'Any',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="space-y-6">
        <div className="text-center">
            <h1 className="text-4xl font-bold tracking-tight font-headline">{tool.name}</h1>
            <p className="mt-2 text-lg text-muted-foreground">{tool.description}</p>
        </div>
        <Suspense fallback={<Skeleton className="w-full h-64" />}>
          <ToolComponent />
        </Suspense>
      </div>
    </>
  );
}
