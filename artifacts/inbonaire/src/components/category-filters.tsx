import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

interface CategoryFilterProps {
  categories: Array<{
    id: string;
    label: string;
  }>;
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  className?: string;
}

export function CategoryFilters({ 
  categories, 
  selectedCategory, 
  onSelectCategory,
  className
}: CategoryFilterProps) {
  return (
    <div className={cn("flex flex-wrap gap-2 pb-2", className)}>
      {categories.map(category => (
        <Button
          key={category.id}
          variant="outline"
          size="sm"
          className={cn(
          "px-4 py-2 rounded-full text-sm font-medium transition-colors whitespace-nowrap border",
          selectedCategory === category.id
            ? "bg-primary text-primary-foreground border-primary"
            : "bg-background text-foreground border-border hover:bg-accent hover:text-accent-foreground"
        )}
          onClick={() => onSelectCategory(category.id)}
        >
          {category.label}
        </Button>
      ))}
    </div>
  );
}