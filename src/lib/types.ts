import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

export type Tool = {
  slug: string;
  name: string;
  description: string;
  component: ComponentType<any>;
  category: string;
  keywords?: string[];
};

export type ToolCategory = {
  name: string;
  slug: string;
  icon: LucideIcon;
  description: string;
};
