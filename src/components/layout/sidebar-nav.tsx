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
import Link from 'next/link';
import { categories, getToolsByCategory } from '@/config/tools-meta';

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
                <SidebarMenuItem key={tool.slug}>
                  <SidebarMenuButton
                    asChild
                    isActive={pathname === `/tools/${tool.slug}`}
                    tooltip={tool.name}
                  >
                    <Link href={`/tools/${tool.slug}`} onClick={handleLinkClick}>
                      <span>{tool.name}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroup>
        );
      })}
    </div>
  );
}
