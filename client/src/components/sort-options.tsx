import { ArrowUpDown, ArrowUp, ArrowDown, TrendingUp, Clock, Star, DollarSign } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

export type SortOption = 
  | 'relevance'
  | 'price_asc'
  | 'price_desc'
  | 'newest'
  | 'popular'
  | 'rating'
  | 'name_asc'
  | 'name_desc';

interface SortOptionsProps {
  value: SortOption;
  onChange: (value: SortOption) => void;
  className?: string;
  showLabels?: boolean;
}

const sortOptions: { value: SortOption; label: string; icon: React.ElementType }[] = [
  { value: 'relevance', label: 'Relevance', icon: TrendingUp },
  { value: 'popular', label: 'Most Popular', icon: TrendingUp },
  { value: 'rating', label: 'Highest Rated', icon: Star },
  { value: 'newest', label: 'Newest First', icon: Clock },
  { value: 'price_asc', label: 'Price: Low to High', icon: ArrowUp },
  { value: 'price_desc', label: 'Price: High to Low', icon: ArrowDown },
  { value: 'name_asc', label: 'Name: A to Z', icon: ArrowUp },
  { value: 'name_desc', label: 'Name: Z to A', icon: ArrowDown },
];

export function SortOptionsDropdown({ value, onChange, className }: SortOptionsProps) {
  const currentOption = sortOptions.find(opt => opt.value === value) || sortOptions[0];
  const CurrentIcon = currentOption.icon;
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className={cn("gap-2", className)}>
          <ArrowUpDown className="h-4 w-4" />
          <span className="hidden sm:inline">{currentOption.label}</span>
          <span className="sm:hidden">Sort</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Sort by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {sortOptions.map((option) => {
          const Icon = option.icon;
          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => onChange(option.value)}
              className={cn(
                "cursor-pointer",
                value === option.value && "bg-primary/10 text-primary"
              )}
            >
              <Icon className="h-4 w-4 mr-2" />
              {option.label}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function SortOptionsTabs({ value, onChange, className, showLabels = true }: SortOptionsProps) {
  const quickOptions: SortOption[] = ['relevance', 'popular', 'price_asc', 'price_desc', 'newest'];
  
  return (
    <div className={cn("flex gap-1 overflow-x-auto pb-1", className)}>
      {quickOptions.map((opt) => {
        const option = sortOptions.find(o => o.value === opt)!;
        const Icon = option.icon;
        const isActive = value === opt;
        
        return (
          <Button
            key={opt}
            variant={isActive ? 'default' : 'ghost'}
            size="sm"
            onClick={() => onChange(opt)}
            className={cn(
              "flex-shrink-0 gap-1",
              !isActive && "text-muted-foreground"
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {showLabels && <span className="text-xs">{option.label}</span>}
          </Button>
        );
      })}
    </div>
  );
}

export function applySorting<T extends { price?: number; createdAt?: string | Date; rating?: number; name?: string; salesCount?: number }>(
  items: T[],
  sortBy: SortOption
): T[] {
  const sorted = [...items];
  
  switch (sortBy) {
    case 'price_asc':
      return sorted.sort((a, b) => (a.price || 0) - (b.price || 0));
    case 'price_desc':
      return sorted.sort((a, b) => (b.price || 0) - (a.price || 0));
    case 'newest':
      return sorted.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      });
    case 'rating':
      return sorted.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    case 'popular':
      return sorted.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0));
    case 'name_asc':
      return sorted.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    case 'name_desc':
      return sorted.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    case 'relevance':
    default:
      return sorted;
  }
}
