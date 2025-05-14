import React from 'react';
import { ChevronRight, Home } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Link, useLocation } from 'wouter';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface CustomBreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

// Regular Link component from wouter wraps the content in an <a> tag which can cause nesting issues
// The LinkComponent solves this by conditionally rendering the Link component or just its children
const LinkComponent = ({ href, children, className }: { href: string, children: React.ReactNode, className?: string }) => {
  const [location] = useLocation();
  
  if (location === href) {
    // If we're already at this location, don't render a link
    return <span className={className}>{children}</span>;
  }
  
  return (
    <Link href={href}>
      <a className={className}>{children}</a>
    </Link>
  );
};

export function CustomBreadcrumbs({ items, className }: CustomBreadcrumbsProps) {
  return (
    <nav aria-label="Breadcrumb" className={cn("flex items-center text-sm text-muted-foreground", className)}>
      <ol className="flex items-center space-x-1">
        <li>
          <LinkComponent href="/" className="flex items-center hover:text-primary">
            <Home className="h-3.5 w-3.5" />
            <span className="sr-only">Home</span>
          </LinkComponent>
        </li>
        
        {items.map((item, index) => (
          <li key={index} className="flex items-center">
            <ChevronRight className="h-3.5 w-3.5 mx-1" />
            {item.href ? (
              <LinkComponent href={item.href} className="hover:text-primary">
                {item.label}
              </LinkComponent>
            ) : (
              <span className="font-medium text-foreground">{item.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}