"use client";

import { usePathname } from 'next/navigation';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from '@/components/ui/sidebar';
import { categories as categoryData, tools as toolData } from '@/config/tools';
import type { Tool, ToolCategory } from '@/lib/types';
import Link from 'next/link';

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
  ...categoryDetails[category.slug],
}));

function getToolsByCategory(categorySlug: string): Tool[] {
  return toolData.filter((tool) => tool.category === categorySlug);
}

export default function SidebarNav() {
  const pathname = usePathname();

  return (
    <div className="w-full">
      {categories.map((category) => {
        const toolsInCategory = getToolsByCategory(category.slug);
        if (toolsInCategory.length === 0) return null;

        return (
          <SidebarGroup key={category.slug}>
            <SidebarGroupLabel className="flex items-center gap-2">
              <category.icon />
              {category.name}
            </SidebarGroupLabel>
            <SidebarMenu>
              {toolsInCategory.map((tool) => (
                <SidebarMenuItem key={tool.slug}>
                  <Link href={`/tools/${tool.slug}`} className="w-full" passHref>
                    <SidebarMenuButton
                      asChild
                      isActive={pathname === `/tools/${tool.slug}`}
                      tooltip={tool.name}
                    >
                      <span>{tool.name}</span>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        );
      })}
    </div>
  );
}

    