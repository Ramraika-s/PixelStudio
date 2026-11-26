'use client';

import type { Tool } from '@/lib/types';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';

// Update props: Accept 'children' and remove 'component' from the tool type
interface ToolClientPageProps {
  tool: Omit<Tool, 'component'>;
  children: React.ReactNode;
}

export default function ToolClientPage({ tool, children }: ToolClientPageProps) {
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
          {/* Render the component passed as a child */}
          {children}
        </Suspense>
      </div>
    </>
  );
}