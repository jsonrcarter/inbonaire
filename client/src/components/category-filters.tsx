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
            "text-xs rounded-full px-3 py-1.5",
            selectedCategory === category.id
              ? "bg-primary text-white hover:bg-primary/90 hover:text-white border-primary"
              : "bg-gray-100 text-gray-700 hover:bg-gray-200 border-gray-200"
          )}
          onClick={() => onSelectCategory(category.id)}
        >
          {category.label}
        </Button>
      ))}
    </div>
  );
}
