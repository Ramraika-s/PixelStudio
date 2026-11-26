
"use client";

import { usePathname } from 'next/navigation';
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  useSidebar,
} from '@/components/ui/sidebar';
import type { Tool, ToolCategory } from '@/lib/types';
import Link from 'next/link';
import { getToolsByCategory } from '@/lib/tool-utils';
import { categories as categoryData } from '@/config/tools';

const categories: Omit<ToolCategory, "description">[] = categoryData;

export default function SidebarNav() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();

  const handleLinkClick = () => {
    setOpenMobile(false);
  };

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
                <SidebarMenuItem key={tool.slug} onClick={handleLinkClick}>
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
