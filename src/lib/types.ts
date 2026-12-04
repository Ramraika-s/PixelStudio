import type { LucideIcon } from 'lucide-react';
import type { ComponentType, LazyExoticComponent } from 'react';

export type ToolMetadata = {
  slug: string;
  name: string;
  description: string;
  category: string;
  keywords?: string[];
};

export type ToolComponent = ComponentType | LazyExoticComponent<ComponentType>;

export type Tool = ToolMetadata & {
  component: ToolComponent;
};

export type ToolCategory = {
  name: string;
  slug: string;
  icon: LucideIcon;
  description: string;
};
