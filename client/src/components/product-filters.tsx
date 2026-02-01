import { useState, useMemo } from "react";
import { ChevronDown, ChevronUp, Filter, Star, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/hooks/use-language";

export type SortOption = "default" | "price-low" | "price-high" | "rating" | "newest";

export interface ProductFilters {
  priceRange: [number, number];
  minRating: number;
  inStockOnly: boolean;
  sortBy: SortOption;
}

interface ProductFiltersProps {
  filters: ProductFilters;
  onFiltersChange: (filters: ProductFilters) => void;
  minPrice?: number;
  maxPrice?: number;
  className?: string;
}

const DEFAULT_MIN_PRICE = 0;
const DEFAULT_MAX_PRICE = 100;

export function ProductFiltersPanel({
  filters,
  onFiltersChange,
  minPrice = DEFAULT_MIN_PRICE,
  maxPrice = DEFAULT_MAX_PRICE,
  className,
}: ProductFiltersProps) {
  const { t } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.priceRange[0] > minPrice || filters.priceRange[1] < maxPrice) count++;
    if (filters.minRating > 0) count++;
    if (filters.inStockOnly) count++;
    if (filters.sortBy !== "default") count++;
    return count;
  }, [filters, minPrice, maxPrice]);

  const handlePriceRangeChange = (values: number[]) => {
    onFiltersChange({
      ...filters,
      priceRange: [values[0], values[1]],
    });
  };

  const handleRatingChange = (rating: number) => {
    onFiltersChange({
      ...filters,
      minRating: filters.minRating === rating ? 0 : rating,
    });
  };

  const handleInStockChange = (checked: boolean) => {
    onFiltersChange({
      ...filters,
      inStockOnly: checked,
    });
  };

  const handleSortChange = (value: SortOption) => {
    onFiltersChange({
      ...filters,
      sortBy: value,
    });
  };

  const clearAllFilters = () => {
    onFiltersChange({
      priceRange: [minPrice, maxPrice],
      minRating: 0,
      inStockOnly: false,
      sortBy: "default",
    });
  };

  return (
    <div className={cn("mb-4", className)}>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <div className="flex items-center justify-between gap-2">
          <CollapsibleTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <Filter className="h-4 w-4" />
              <span>{t('filters.title', 'Filters')}</span>
              {activeFilterCount > 0 && (
                <Badge 
                  variant="default" 
                  className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs"
                >
                  {activeFilterCount}
                </Badge>
              )}
              {isOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4 mr-1" />
              {t('filters.clearAll', 'Clear All')}
            </Button>
          )}
        </div>

        <CollapsibleContent className="mt-4">
          <div className="bg-card border border-border rounded-lg p-4 space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-medium">
                {t('filters.priceRange', 'Price Range')}: ${filters.priceRange[0]} - ${filters.priceRange[1]}
              </Label>
              <Slider
                value={filters.priceRange}
                onValueChange={handlePriceRangeChange}
                min={minPrice}
                max={maxPrice}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>${minPrice}</span>
                <span>${maxPrice}</span>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">
                {t('filters.minRating', 'Minimum Rating')}
              </Label>
              <div className="flex flex-wrap gap-2">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <Button
                    key={rating}
                    variant={filters.minRating === rating ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleRatingChange(rating)}
                    className="flex items-center gap-1"
                  >
                    <Star
                      className={cn(
                        "h-4 w-4",
                        filters.minRating === rating
                          ? "fill-white text-white"
                          : "fill-yellow-400 text-yellow-400"
                      )}
                    />
                    <span>{rating}+</span>
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="in-stock-toggle" className="text-sm font-medium cursor-pointer">
                {t('filters.inStockOnly', 'In Stock Only')}
              </Label>
              <Switch
                id="in-stock-toggle"
                checked={filters.inStockOnly}
                onCheckedChange={handleInStockChange}
              />
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">
                {t('filters.sortBy', 'Sort By')}
              </Label>
              <Select value={filters.sortBy} onValueChange={handleSortChange}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t('filters.sortDefault', 'Default')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="default">{t('filters.sortDefault', 'Default')}</SelectItem>
                  <SelectItem value="price-low">{t('filters.sortPriceLow', 'Price: Low to High')}</SelectItem>
                  <SelectItem value="price-high">{t('filters.sortPriceHigh', 'Price: High to Low')}</SelectItem>
                  <SelectItem value="rating">{t('filters.sortRating', 'Highest Rated')}</SelectItem>
                  <SelectItem value="newest">{t('filters.sortNewest', 'Newest First')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}

export function getDefaultFilters(minPrice = DEFAULT_MIN_PRICE, maxPrice = DEFAULT_MAX_PRICE): ProductFilters {
  return {
    priceRange: [minPrice, maxPrice],
    minRating: 0,
    inStockOnly: false,
    sortBy: "default",
  };
}
