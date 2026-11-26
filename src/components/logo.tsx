import * as React from 'react';
import { cn } from '@/lib/utils';

export function Logo({ className, ...props }: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn(className)}
      {...props}
    >
      <rect width="32" height="32" rx="8" fill="hsl(var(--primary))" />
      <path
        d="M12 10H15.5C17.9853 10 20 12.0147 20 14.5C20 16.9853 17.9853 19 15.5 19H12V22H10V10H12ZM12 17H15.5C16.8807 17 18 15.8807 18 14.5C18 13.1193 16.8807 12 15.5 12H12V17Z"
        fill="hsl(var(--primary-foreground))"
      />
    </svg>
  );
}
