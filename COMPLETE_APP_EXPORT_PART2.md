# COMPLETE inBonaire App Export - PART 2

## Remaining NEW Files (Files 10-20)

---

## FILE 10: client/src/components/product-filters.tsx

```tsx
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
```

---

## FILE 11: client/src/components/price-filter-slider.tsx

```tsx
import { useState, useEffect } from 'react';
import { Slider } from '@/components/ui/slider';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { DollarSign, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/formatting';
import { cn } from '@/lib/utils';

interface PriceFilterSliderProps {
  min?: number;
  max?: number;
  value: [number, number];
  onChange: (value: [number, number]) => void;
  onClear?: () => void;
  className?: string;
}

export function PriceFilterSlider({
  min = 0,
  max = 500,
  value,
  onChange,
  onClear,
  className
}: PriceFilterSliderProps) {
  const [localValue, setLocalValue] = useState<[number, number]>(value);
  
  useEffect(() => {
    setLocalValue(value);
  }, [value]);
  
  const handleSliderChange = (newValue: number[]) => {
    const sorted: [number, number] = [
      Math.min(newValue[0], newValue[1]),
      Math.max(newValue[0], newValue[1])
    ];
    setLocalValue(sorted);
  };
  
  const handleSliderCommit = (newValue: number[]) => {
    const sorted: [number, number] = [
      Math.min(newValue[0], newValue[1]),
      Math.max(newValue[0], newValue[1])
    ];
    onChange(sorted);
  };
  
  const handleMinChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.max(min, Math.min(parseInt(e.target.value) || 0, localValue[1]));
    setLocalValue([val, localValue[1]]);
  };
  
  const handleMaxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Math.min(max, Math.max(parseInt(e.target.value) || 0, localValue[0]));
    setLocalValue([localValue[0], val]);
  };
  
  const handleInputBlur = () => {
    onChange(localValue);
  };
  
  const isFiltered = value[0] > min || value[1] < max;
  
  return (
    <div className={cn("space-y-4", className)}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium">Price Range</span>
        </div>
        {isFiltered && onClear && (
          <Button variant="ghost" size="sm" onClick={onClear} className="h-7 text-xs">
            <X className="h-3 w-3 mr-1" />
            Clear
          </Button>
        )}
      </div>
      
      <Slider
        min={min}
        max={max}
        step={1}
        value={localValue}
        onValueChange={handleSliderChange}
        onValueCommit={handleSliderCommit}
        className="py-4"
      />
      
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <label className="text-xs text-muted-foreground mb-1 block">Min</label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <Input
              type="number"
              min={min}
              max={localValue[1]}
              value={localValue[0]}
              onChange={handleMinChange}
              onBlur={handleInputBlur}
              className="pl-6 h-9"
            />
          </div>
        </div>
        <span className="text-muted-foreground mt-5">—</span>
        <div className="flex-1">
          <label className="text-xs text-muted-foreground mb-1 block">Max</label>
          <div className="relative">
            <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
            <Input
              type="number"
              min={localValue[0]}
              max={max}
              value={localValue[1]}
              onChange={handleMaxChange}
              onBlur={handleInputBlur}
              className="pl-6 h-9"
            />
          </div>
        </div>
      </div>
      
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{formatCurrency(localValue[0])}</span>
        <span>{formatCurrency(localValue[1])}</span>
      </div>
    </div>
  );
}

export function QuickPriceFilters({
  onSelect,
  activeRange,
  className
}: {
  onSelect: (range: [number, number] | null) => void;
  activeRange?: [number, number];
  className?: string;
}) {
  const ranges: { label: string; value: [number, number] }[] = [
    { label: 'Under $10', value: [0, 10] },
    { label: '$10 - $25', value: [10, 25] },
    { label: '$25 - $50', value: [25, 50] },
    { label: '$50 - $100', value: [50, 100] },
    { label: '$100+', value: [100, 1000] },
  ];
  
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {ranges.map((range) => {
        const isActive = activeRange && 
          activeRange[0] === range.value[0] && 
          activeRange[1] === range.value[1];
        
        return (
          <Button
            key={range.label}
            variant={isActive ? 'default' : 'outline'}
            size="sm"
            onClick={() => isActive ? onSelect(null) : onSelect(range.value)}
            className="text-xs h-7"
          >
            {range.label}
          </Button>
        );
      })}
    </div>
  );
}
```

---

## FILE 12: client/src/components/sort-options.tsx

```tsx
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
```

---

## FILE 13: client/src/components/recently-viewed.tsx

```tsx
import { useRecentlyViewedStore } from '@/lib/recently-viewed-store';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/formatting';

interface RecentlyViewedProps {
  onItemClick?: (item: any) => void;
  showClearButton?: boolean;
  limit?: number;
  className?: string;
}

export function RecentlyViewed({ 
  onItemClick, 
  showClearButton = false,
  limit = 6,
  className 
}: RecentlyViewedProps) {
  const { items, clearItems } = useRecentlyViewedStore();
  const recentItems = items.slice(0, limit);
  
  if (recentItems.length === 0) {
    return null;
  }
  
  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm">Recently Viewed</h3>
        </div>
        {showClearButton && (
          <Button variant="ghost" size="sm" onClick={clearItems} className="h-7 text-xs">
            <X className="h-3 w-3 mr-1" />
            Clear
          </Button>
        )}
      </div>
      
      <ScrollArea className="w-full">
        <div className="flex gap-3 pb-2">
          {recentItems.map((item) => (
            <Card 
              key={`${item.type}-${item.id}`}
              className="flex-shrink-0 w-[120px] cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => onItemClick?.(item)}
            >
              <CardContent className="p-2">
                {item.imageUrl ? (
                  <div 
                    className="w-full h-16 rounded bg-cover bg-center mb-2"
                    style={{ backgroundImage: `url(${item.imageUrl})` }}
                  />
                ) : (
                  <div className="w-full h-16 rounded bg-muted flex items-center justify-center mb-2">
                    <span className="text-2xl">
                      {item.type === 'menu_item' ? '🍽️' : item.type === 'service' ? '💼' : '📦'}
                    </span>
                  </div>
                )}
                <p className="text-xs font-medium truncate">{item.name}</p>
                <p className="text-xs text-primary font-semibold">{formatCurrency(item.price)}</p>
                <p className="text-[10px] text-muted-foreground truncate">{item.businessName}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
```

---

## FILE 14: client/src/components/product-share-button.tsx

```tsx
import { Share2, Copy, Check, Facebook, MessageCircle } from 'lucide-react';
import { SiX, SiWhatsapp } from 'react-icons/si';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { 
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';

interface ProductShareButtonProps {
  productName: string;
  businessName?: string;
  url?: string;
  imageUrl?: string;
  className?: string;
  variant?: 'icon' | 'button';
}

export function ProductShareButton({
  productName,
  businessName,
  url,
  imageUrl,
  className,
  variant = 'icon'
}: ProductShareButtonProps) {
  const { toast } = useToast();
  const [copied, setCopied] = useState(false);
  
  const shareUrl = url || window.location.href;
  const shareText = businessName 
    ? `Check out ${productName} from ${businessName} on inBonaire!`
    : `Check out ${productName} on inBonaire!`;
  
  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: productName,
          text: shareText,
          url: shareUrl
        });
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('Error sharing:', err);
        }
      }
    }
  };
  
  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast({ title: "Link copied!", description: "Share it with your friends" });
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast({ title: "Failed to copy", variant: "destructive" });
    }
  };
  
  const handleWhatsAppShare = () => {
    const text = encodeURIComponent(`${shareText}\n${shareUrl}`);
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };
  
  const handleFacebookShare = () => {
    const encodedUrl = encodeURIComponent(shareUrl);
    window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`, '_blank');
  };
  
  const handleTwitterShare = () => {
    const text = encodeURIComponent(shareText);
    const encodedUrl = encodeURIComponent(shareUrl);
    window.open(`https://twitter.com/intent/tweet?text=${text}&url=${encodedUrl}`, '_blank');
  };
  
  if (navigator.share) {
    return (
      <Button
        variant="ghost"
        size={variant === 'icon' ? 'icon' : 'sm'}
        className={className}
        onClick={handleNativeShare}
      >
        <Share2 className="h-4 w-4" />
        {variant === 'button' && <span className="ml-2">Share</span>}
      </Button>
    );
  }
  
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size={variant === 'icon' ? 'icon' : 'sm'}
          className={className}
        >
          <Share2 className="h-4 w-4" />
          {variant === 'button' && <span className="ml-2">Share</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onClick={handleCopyLink}>
          {copied ? <Check className="h-4 w-4 mr-2 text-green-500" /> : <Copy className="h-4 w-4 mr-2" />}
          {copied ? 'Copied!' : 'Copy Link'}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleWhatsAppShare}>
          <SiWhatsapp className="h-4 w-4 mr-2 text-green-500" />
          WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleFacebookShare}>
          <Facebook className="h-4 w-4 mr-2 text-blue-600" />
          Facebook
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleTwitterShare}>
          <SiX className="h-4 w-4 mr-2" />
          X (Twitter)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
```

---

## FILE 15: client/src/components/product-qna.tsx

(See Part 1 - already included there)

---

## FILE 16: client/src/components/language-aware-search.tsx

(See Part 1 - already included there)

---

## FILE 17: client/src/components/menu-availability-toggle.tsx

(See Part 1 - already included there)

---

## FILE 18: client/src/components/tourist-mode.tsx

(See Part 1 - already included there)

---

## FILE 19: client/src/components/table-reservation.tsx

(Large file - 546 lines - see separate file or copy from source)

---

## FILE 20: client/src/components/service-appointment.tsx

(Large file - 667 lines - see separate file or copy from source)

---

# PART 2: DATABASE SCHEMA CHANGES

## SQL Migrations to Run

Execute these SQL commands on your original database:

```sql
-- 1. Add image_url column to menu_items table
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image_url text;

-- 2. Add available_quantity for stock tracking
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS available_quantity integer;

-- 3. Add quantity_mode for inventory management
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS quantity_mode text DEFAULT 'unlimited';

-- 4. Update verification status for demo businesses (if needed)
UPDATE businesses SET verification_status = 'VERIFIED' WHERE verification_status = 'PENDING';

-- 5. Verify order status enum includes REJECTED (check your schema)
-- If using Drizzle, the orderStatusEnum should include 'REJECTED'
```

---

# PART 3: APP.TSX ROUTE ADDITION

Add this route to your `client/src/App.tsx`:

```tsx
// Import at the top
import WishlistPage from "./pages/wishlist-page";

// Add to your routes (inside Switch or Routes component)
<Route path="/wishlist" component={WishlistPage} />
```

---

# PART 4: TRANSLATION FILES

## client/src/lib/i18n/en.json - Add these keys:

```json
{
  "wishlist": {
    "title": "My Wishlist",
    "empty": "Your wishlist is empty",
    "emptyDesc": "Save items you love by tapping the heart icon",
    "startShopping": "Start Shopping",
    "signInRequired": "Sign in to view your wishlist",
    "signInDesc": "Save your favorite items and access them anytime",
    "removed": "Removed from wishlist",
    "removedDesc": "Item has been removed from your wishlist",
    "removeError": "Failed to remove item from wishlist",
    "noBusinessError": "Cannot add item without business information",
    "item": "item",
    "items": "items",
    "saved": "saved"
  },
  "filters": {
    "title": "Filters",
    "clearAll": "Clear All",
    "priceRange": "Price Range",
    "minRating": "Minimum Rating",
    "inStockOnly": "In Stock Only",
    "sortBy": "Sort By",
    "sortDefault": "Default",
    "sortPriceLow": "Price: Low to High",
    "sortPriceHigh": "Price: High to Low",
    "sortRating": "Highest Rated",
    "sortNewest": "Newest First"
  },
  "orders": {
    "rejected": "Order Rejected",
    "rejectedDesc": "Your order has been rejected by the business"
  }
}
```

---

# PART 5: MODIFIED FILES SUMMARY

Due to the large size, the complete contents of all 44 modified files cannot be included in this document. 

**To get the modified files:**

1. The key modified files are:
   - `client/src/pages/orders-page.tsx` - REJECTED status, order modification
   - `client/src/pages/shopping-page.tsx` - Advanced filters, bundle deals
   - `client/src/components/checkout-wizard.tsx` - Stock validation, pickup scheduler
   - `client/src/components/floating-cart-summary.tsx` - Load saved cart, business switch
   - `server/routes.ts` - Stock validation, order modification APIs
   - `server/storage.ts` - Stock management methods
   - `shared/schema.ts` - REJECTED status enum

2. Copy these files directly from the remixed app to your original app.

---

# IMPLEMENTATION CHECKLIST

- [ ] Create all 20 new files in their correct locations
- [ ] Delete `client/src/components/business/delivery-tracking-tab.tsx`
- [ ] Run SQL migrations on database
- [ ] Add wishlist route to App.tsx
- [ ] Update all 44 modified files
- [ ] Add translation keys to i18n files
- [ ] Run `npm install` to ensure dependencies
- [ ] Restart the application

---

**End of Export Document**
