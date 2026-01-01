import Link from 'next/link';
import { categories as categoryData } from '@/lib/tool-utils';
import type { ToolCategory } from '@/lib/types';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowRight } from 'lucide-react';

const categoryDetails: Record<string, Pick<ToolCategory, 'description'>> = {
  converters: { description: 'Convert files from one format to another with ease.' },
  'resizers-compressors': { description: 'Adjust image dimensions and file sizes for any need.' },
  'editors-manipulators': { description: 'Edit and modify your images for various purposes.' },
  'ai-tools': { description: 'Leverage AI for powerful image modifications.' },
  'developer-data': { description: 'Handy tools for developers and data wrangling.' },
  'fun-social': { description: 'Create memes and other fun social media assets.' },
};

const categories: ToolCategory[] = categoryData.map(category => ({
  ...category,
  ...(categoryDetails[category.slug] || {})
}));


export function ToolCategories() {
  return (
    <section className="container mx-auto px-4">
      <h2 className="text-3xl font-bold text-center mb-10 font-headline">
        Explore Our Tools
      </h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((category) => (
          <Link href={`/category/${category.slug}`} key={category.slug} className="group">
            <Card className="h-full transition-all duration-300 ease-in-out group-hover:border-primary group-hover:shadow-lg group-hover:-translate-y-1">
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <category.icon className="h-8 w-8 text-primary" />
                      <CardTitle className="font-headline">{category.name}</CardTitle>
                    </div>
                    <CardDescription>{category.description}</CardDescription>
                  </div>
                  <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary" />
                </div>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}

    
