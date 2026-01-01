import Link from 'next/link';
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { ArrowRight } from 'lucide-react';
import type { Tool } from '@/lib/types';

interface ToolCardProps {
  tool: Omit<Tool, 'component'>;
}

export function ToolCard({ tool }: ToolCardProps) {
  return (
    <Link href={`/tools/${tool.slug}`} className="group">
      <Card className="h-full transition-all duration-300 ease-in-out group-hover:border-primary group-hover:shadow-lg group-hover:-translate-y-1">
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle className="mb-2 font-headline">{tool.name}</CardTitle>
              <CardDescription>{tool.description}</CardDescription>
            </div>
            <ArrowRight className="h-5 w-5 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary shrink-0 ml-4" />
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
