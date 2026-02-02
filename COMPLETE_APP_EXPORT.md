# COMPLETE inBonaire App Export - All Changes

This document contains EVERY change made in this remixed app. Copy each file to your original app to implement all updates.

**Total Changes:**
- 20 NEW files to create
- 44 MODIFIED files to update  
- 1 DELETED file to remove
- 6,866 lines added, 1,631 lines removed

---

# PART 1: NEW FILES TO CREATE (20 files)

---

## FILE 1: client/src/pages/wishlist-page.tsx

```tsx
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { PaginatedGrid } from "@/components/paginated-grid";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, ShoppingCart, Loader2, Store } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useLocation } from "wouter";
import { useCartStore } from "@/lib/cart-store";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatCurrency } from "@/lib/utils/formatting";
import { cn } from "@/lib/utils";

interface WishlistItem {
  id: number;
  userId: number;
  businessId: number | null;
  itemType: string;
  itemId: number;
  itemName: string;
  itemPrice: number | null;
  itemImageUrl: string | null;
  notes: string | null;
  isPublic: boolean;
  createdAt: string;
  business?: {
    id: number;
    name: string;
    imageUrl?: string;
  };
}

export default function WishlistPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { addItem } = useCartStore();

  const { data: wishlistItems = [], isLoading } = useQuery<WishlistItem[]>({
    queryKey: ["/api/wishlists"],
    queryFn: async () => {
      const res = await fetch("/api/wishlists", { credentials: "include" });
      if (!res.ok) {
        if (res.status === 401) return [];
        throw new Error("Failed to fetch wishlist");
      }
      return res.json();
    },
    enabled: !!user,
  });

  const removeFromWishlistMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const res = await apiRequest("DELETE", `/api/wishlists/${itemId}`);
      if (!res.ok) throw new Error("Failed to remove from wishlist");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlists"] });
      toast({
        title: t("wishlist.removed") || "Removed from wishlist",
        description: t("wishlist.removedDesc") || "Item has been removed from your wishlist",
      });
    },
    onError: () => {
      toast({
        title: t("common.error") || "Error",
        description: t("wishlist.removeError") || "Failed to remove item from wishlist",
        variant: "destructive",
      });
    },
  });

  const handleAddToCart = (item: WishlistItem) => {
    if (!item.businessId) {
      toast({
        title: t("common.error") || "Error",
        description: t("wishlist.noBusinessError") || "Cannot add item without business information",
        variant: "destructive",
      });
      return;
    }

    addItem({
      id: item.itemId,
      name: item.itemName,
      price: item.itemPrice || 0,
      quantity: 1,
      businessId: item.businessId,
      imageUrl: item.itemImageUrl || undefined,
    });

    toast({
      title: t("cart.added") || "Added to cart",
      description: `${item.itemName} ${t("cart.addedDesc") || "has been added to your cart"}`,
    });
  };

  const handleRemoveFromWishlist = (itemId: number) => {
    removeFromWishlistMutation.mutate(itemId);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background text-foreground pb-nav-safe">
        <AppHeader />
        <div className="container mx-auto px-4 py-12 text-center">
          <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-bold mb-2">{t("wishlist.signInRequired") || "Sign in to view your wishlist"}</h2>
          <p className="text-muted-foreground mb-6">{t("wishlist.signInDesc") || "Save your favorite items and access them anytime"}</p>
          <Button onClick={() => navigate("/auth")}>
            {t("auth.signIn") || "Sign In"}
          </Button>
        </div>
      </div>
    );
  }

  const renderWishlistItem = (item: WishlistItem) => (
    <Card key={item.id} className="overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative">
        {item.itemImageUrl ? (
          <img
            src={item.itemImageUrl}
            alt={item.itemName}
            className="w-full h-48 object-cover"
          />
        ) : (
          <div className="w-full h-48 bg-muted flex items-center justify-center">
            <Store className="h-12 w-12 text-muted-foreground" />
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "absolute top-2 right-2 bg-white/80 hover:bg-white rounded-full",
            removeFromWishlistMutation.isPending && "opacity-50"
          )}
          onClick={() => handleRemoveFromWishlist(item.id)}
          disabled={removeFromWishlistMutation.isPending}
        >
          <Heart className="h-5 w-5 fill-red-500 text-red-500" />
        </Button>
        {item.itemType && (
          <Badge className="absolute top-2 left-2 text-xs" variant="secondary">
            {item.itemType}
          </Badge>
        )}
      </div>

      <CardContent className="p-4">
        <h3 className="font-semibold text-base truncate mb-1">{item.itemName}</h3>
        
        {item.business?.name && (
          <p className="text-sm text-muted-foreground truncate mb-2">
            {item.business.name}
          </p>
        )}

        <div className="flex items-center justify-between">
          <span className="font-bold text-primary">
            {item.itemPrice ? formatCurrency(item.itemPrice) : t("common.priceUnavailable") || "Price unavailable"}
          </span>
        </div>

        <Button
          className="w-full mt-3"
          size="sm"
          onClick={() => handleAddToCart(item)}
          disabled={!item.businessId}
        >
          <ShoppingCart className="h-4 w-4 mr-2" />
          {t("cart.addToCart") || "Add to Cart"}
        </Button>
      </CardContent>
    </Card>
  );

  const emptyState = (
    <div className="text-center py-12">
      <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium mb-2">{t("wishlist.empty") || "Your wishlist is empty"}</h3>
      <p className="text-muted-foreground mb-6">
        {t("wishlist.emptyDesc") || "Save items you love by tapping the heart icon"}
      </p>
      <Button onClick={() => navigate("/shopping")}>
        {t("wishlist.startShopping") || "Start Shopping"}
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        <div className="mt-4 mb-6">
          <h1 className="text-2xl font-bold">{t("wishlist.title") || "My Wishlist"}</h1>
          <p className="text-muted-foreground">
            {wishlistItems.length} {wishlistItems.length === 1 
              ? (t("wishlist.item") || "item") 
              : (t("wishlist.items") || "items")} {t("wishlist.saved") || "saved"}
          </p>
        </div>

        <PaginatedGrid
          items={wishlistItems}
          renderItem={renderWishlistItem}
          itemsPerPage={12}
          emptyMessage={emptyState}
          isLoading={isLoading}
          loadingSkeleton={
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="w-full h-48 bg-muted animate-pulse" />
                  <CardContent className="p-4">
                    <div className="h-5 bg-muted animate-pulse rounded mb-2" />
                    <div className="h-4 bg-muted animate-pulse rounded w-2/3 mb-3" />
                    <div className="h-8 bg-muted animate-pulse rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        />
      </div>
    </div>
  );
}
```

---

## FILE 2: client/src/components/bundle-deal-card.tsx

```tsx
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Package, ShoppingCart, Gift, ChevronRight } from "lucide-react";
import { FlashSaleTimer } from "./flash-sale-timer";
import { cn } from "@/lib/utils";

interface BundleItem {
  id: number;
  name: string;
  image?: string;
  originalPrice: number;
  quantity: number;
}

interface BundleDeal {
  id: number;
  name: string;
  description?: string;
  items: BundleItem[];
  bundlePrice: number;
  originalTotalPrice: number;
  image?: string;
  validUntil?: string;
  isFlashSale?: boolean;
  flashSaleEndTime?: string;
  maxQuantity?: number;
  soldCount?: number;
}

interface BundleDealCardProps {
  bundle: BundleDeal;
  onAddToCart?: (bundle: BundleDeal) => void;
  onSendGift?: (bundle: BundleDeal) => void;
  variant?: "default" | "compact";
}

export function BundleDealCard({
  bundle,
  onAddToCart,
  onSendGift,
  variant = "default"
}: BundleDealCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  
  const savings = bundle.originalTotalPrice > 0 ? bundle.originalTotalPrice - bundle.bundlePrice : 0;
  const savingsPercentage = bundle.originalTotalPrice > 0 
    ? Math.round((savings / bundle.originalTotalPrice) * 100) 
    : 0;
  
  const isFlashSaleActive = bundle.isFlashSale && bundle.flashSaleEndTime && 
    new Date(bundle.flashSaleEndTime) > new Date();

  if (variant === "compact") {
    return (
      <Card className="overflow-hidden hover:shadow-md transition-shadow cursor-pointer w-[200px] flex-shrink-0">
        <div className="relative h-24">
          <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <Package className="w-10 h-10 text-primary/60" />
          </div>
          {savingsPercentage > 0 && (
            <Badge className="absolute top-2 left-2 bg-red-500 text-white text-xs">
              Save {savingsPercentage}%
            </Badge>
          )}
          {isFlashSaleActive && (
            <div className="absolute bottom-2 left-2">
              <FlashSaleTimer endTime={bundle.flashSaleEndTime!} variant="badge" />
            </div>
          )}
        </div>
        <CardContent className="p-2">
          <h4 className="font-medium text-sm line-clamp-1">{bundle.name}</h4>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-muted-foreground line-through">
              ${bundle.originalTotalPrice.toFixed(2)}
            </span>
            <span className="font-bold text-sm text-green-600">
              ${bundle.bundlePrice.toFixed(2)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {bundle.items.length} items
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow">
      <div className="relative">
        {bundle.image ? (
          <img 
            src={bundle.image} 
            alt={bundle.name}
            className="w-full h-40 object-cover"
          />
        ) : (
          <div className="w-full h-40 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
            <Package className="w-16 h-16 text-primary/40" />
          </div>
        )}
        
        {savingsPercentage > 0 && (
          <Badge className="absolute top-3 left-3 bg-red-500 hover:bg-red-600 text-white">
            Save {savingsPercentage}% · ${savings.toFixed(2)} off
          </Badge>
        )}
        
        {isFlashSaleActive && (
          <div className="absolute top-3 right-3">
            <FlashSaleTimer endTime={bundle.flashSaleEndTime!} variant="badge" />
          </div>
        )}
        
        {bundle.soldCount !== undefined && bundle.maxQuantity && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-3">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/30 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-orange-400 rounded-full"
                  style={{ width: `${(bundle.soldCount / bundle.maxQuantity) * 100}%` }}
                />
              </div>
              <span className="text-white text-xs font-medium">
                {bundle.maxQuantity - bundle.soldCount} left
              </span>
            </div>
          </div>
        )}
      </div>
      
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2 mb-2">
          <div>
            <h3 className="font-semibold text-lg">{bundle.name}</h3>
            {bundle.description && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {bundle.description}
              </p>
            )}
          </div>
        </div>
        
        <div 
          className="cursor-pointer"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center justify-between py-2 border-t border-b border-border">
            <span className="text-sm font-medium">
              Bundle includes {bundle.items.length} items
            </span>
            <ChevronRight className={cn(
              "w-4 h-4 transition-transform",
              isExpanded && "rotate-90"
            )} />
          </div>
          
          {isExpanded && (
            <div className="py-2 space-y-2">
              {bundle.items.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  {item.image ? (
                    <img 
                      src={item.image} 
                      alt={item.name}
                      className="w-8 h-8 rounded object-cover"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded bg-muted flex items-center justify-center">
                      <Package className="w-4 h-4 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate">{item.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Qty: {item.quantity} × ${item.originalPrice.toFixed(2)}
                    </p>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    ${(item.originalPrice * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-sm">Individual total:</span>
                <span className="text-sm line-through text-muted-foreground">
                  ${bundle.originalTotalPrice.toFixed(2)}
                </span>
              </div>
            </div>
          )}
        </div>
        
        <div className="flex items-center justify-between mt-4">
          <div>
            <span className="text-2xl font-bold text-green-600">
              ${bundle.bundlePrice.toFixed(2)}
            </span>
            <span className="text-sm text-muted-foreground ml-2 line-through">
              ${bundle.originalTotalPrice.toFixed(2)}
            </span>
          </div>
        </div>
        
        <div className="flex gap-2 mt-4">
          <Button 
            className="flex-1"
            onClick={() => onAddToCart?.(bundle)}
          >
            <ShoppingCart className="w-4 h-4 mr-2" />
            Add Bundle
          </Button>
          {onSendGift && (
            <Button 
              variant="outline"
              onClick={() => onSendGift(bundle)}
            >
              <Gift className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface BundleDealsSectionProps {
  bundles: BundleDeal[];
  onAddToCart?: (bundle: BundleDeal) => void;
  onSendGift?: (bundle: BundleDeal) => void;
  variant?: "grid" | "carousel";
  title?: string;
}

export function BundleDealsSection({
  bundles,
  onAddToCart,
  onSendGift,
  variant = "carousel",
  title = "Bundle Deals"
}: BundleDealsSectionProps) {
  if (!bundles || bundles.length === 0) {
    return null;
  }
  
  return (
    <div className="py-4">
      <div className="flex items-center gap-2 mb-4">
        <Package className="w-5 h-5 text-primary" />
        <h3 className="font-bold text-lg">{title}</h3>
        <Badge variant="secondary" className="ml-auto">
          {bundles.length} bundle{bundles.length !== 1 ? 's' : ''}
        </Badge>
      </div>
      
      {variant === "carousel" ? (
        <div className="flex gap-4 overflow-x-auto pb-4 -mx-4 px-4 scrollbar-thin">
          {bundles.map((bundle) => (
            <div key={bundle.id} className="w-[300px] flex-shrink-0">
              <BundleDealCard
                bundle={bundle}
                onAddToCart={onAddToCart}
                onSendGift={onSendGift}
              />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {bundles.map((bundle) => (
            <BundleDealCard
              key={bundle.id}
              bundle={bundle}
              onAddToCart={onAddToCart}
              onSendGift={onSendGift}
            />
          ))}
        </div>
      )}
    </div>
  );
}
```

---

## FILE 3: client/src/components/business-switch-warning.tsx

```tsx
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShoppingCart, AlertTriangle } from "lucide-react";

interface BusinessSwitchWarningProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBusinessName: string;
  onClearAndContinue: () => void;
  onCancel: () => void;
}

export function BusinessSwitchWarning({
  open,
  onOpenChange,
  currentBusinessName,
  onClearAndContinue,
  onCancel,
}: BusinessSwitchWarningProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
              <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <AlertDialogTitle>Switch Business?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-base">
            You have items from <span className="font-semibold text-foreground">{currentBusinessName}</span> in your cart. 
            Adding items from a different business will clear your cart.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 p-3 bg-muted rounded-lg my-2">
          <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Your current cart items will be removed</span>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onClearAndContinue}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Clear Cart & Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
```

---

## FILE 4: client/src/components/currency-toggle.tsx

```tsx
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Check } from "lucide-react";
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface Currency {
  code: string;
  symbol: string;
  name: string;
  rate: number;
}

const CURRENCIES: Currency[] = [
  { code: "USD", symbol: "$", name: "US Dollar", rate: 1 },
  { code: "EUR", symbol: "€", name: "Euro", rate: 0.92 },
  { code: "ANG", symbol: "ƒ", name: "Netherlands Antillean Guilder", rate: 1.79 },
];

interface CurrencyStore {
  currency: Currency;
  setCurrency: (currency: Currency) => void;
  convert: (amount: number) => number;
  format: (amount: number) => string;
}

export const useCurrencyStore = create<CurrencyStore>()(
  persist(
    (set, get) => ({
      currency: CURRENCIES[0],
      setCurrency: (currency) => set({ currency }),
      convert: (amount) => {
        const { currency } = get();
        return amount * currency.rate;
      },
      format: (amount) => {
        const { currency, convert } = get();
        const converted = convert(amount);
        return `${currency.symbol}${converted.toFixed(2)}`;
      },
    }),
    {
      name: "inbonaire-currency",
    }
  )
);

interface CurrencyToggleProps {
  variant?: "dropdown" | "inline";
}

export function CurrencyToggle({ variant = "dropdown" }: CurrencyToggleProps) {
  const { currency, setCurrency } = useCurrencyStore();

  if (variant === "inline") {
    return (
      <div className="flex items-center gap-1 p-1 bg-muted rounded-lg">
        {CURRENCIES.map((c) => (
          <Button
            key={c.code}
            variant={currency.code === c.code ? "default" : "ghost"}
            size="sm"
            className="h-7 px-2"
            onClick={() => setCurrency(c)}
          >
            {c.code}
          </Button>
        ))}
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1">
          <DollarSign className="w-4 h-4" />
          {currency.code}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {CURRENCIES.map((c) => (
          <DropdownMenuItem
            key={c.code}
            onClick={() => setCurrency(c)}
            className="flex items-center justify-between"
          >
            <div className="flex items-center gap-2">
              <span className="font-medium">{c.symbol}</span>
              <span>{c.name}</span>
            </div>
            {currency.code === c.code && (
              <Check className="w-4 h-4 text-primary" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface PriceDisplayProps {
  amount: number;
  originalAmount?: number;
  className?: string;
  showCurrency?: boolean;
}

export function PriceDisplay({
  amount,
  originalAmount,
  className,
  showCurrency = false,
}: PriceDisplayProps) {
  const { format, currency } = useCurrencyStore();

  return (
    <span className={className}>
      {format(amount)}
      {showCurrency && (
        <Badge variant="outline" className="ml-1 text-xs">
          {currency.code}
        </Badge>
      )}
      {originalAmount && originalAmount > amount && (
        <span className="ml-2 text-muted-foreground line-through text-sm">
          {format(originalAmount)}
        </span>
      )}
    </span>
  );
}
```

---

## FILE 5: client/src/components/flash-sale-timer.tsx

```tsx
import { useState, useEffect } from 'react';
import { Zap, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface FlashSaleTimerProps {
  endTime: Date | string;
  className?: string;
  variant?: 'badge' | 'full' | 'compact';
  onExpire?: () => void;
}

function getTimeRemaining(endTime: Date) {
  const total = endTime.getTime() - Date.now();
  if (total <= 0) {
    return { total: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  
  const seconds = Math.floor((total / 1000) % 60);
  const minutes = Math.floor((total / 1000 / 60) % 60);
  const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
  const days = Math.floor(total / (1000 * 60 * 60 * 24));
  
  return { total, days, hours, minutes, seconds };
}

export function FlashSaleTimer({ endTime, className, variant = 'full', onExpire }: FlashSaleTimerProps) {
  const [timeLeft, setTimeLeft] = useState(() => getTimeRemaining(new Date(endTime)));
  
  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = getTimeRemaining(new Date(endTime));
      setTimeLeft(remaining);
      
      if (remaining.total <= 0) {
        clearInterval(timer);
        onExpire?.();
      }
    }, 1000);
    
    return () => clearInterval(timer);
  }, [endTime, onExpire]);
  
  if (timeLeft.total <= 0) {
    return (
      <Badge variant="secondary" className={cn("bg-gray-100 text-gray-500", className)}>
        Sale Ended
      </Badge>
    );
  }
  
  const pad = (n: number) => n.toString().padStart(2, '0');
  
  if (variant === 'badge') {
    const displayTime = timeLeft.days > 0 
      ? `${timeLeft.days}d ${pad(timeLeft.hours)}h`
      : timeLeft.hours > 0
        ? `${pad(timeLeft.hours)}:${pad(timeLeft.minutes)}:${pad(timeLeft.seconds)}`
        : `${pad(timeLeft.minutes)}:${pad(timeLeft.seconds)}`;
    
    return (
      <Badge 
        className={cn(
          "bg-gradient-to-r from-red-500 to-orange-500 text-white animate-pulse",
          className
        )}
      >
        <Zap className="h-3 w-3 mr-1" />
        {displayTime}
      </Badge>
    );
  }
  
  if (variant === 'compact') {
    return (
      <div className={cn("flex items-center gap-1 text-red-600 dark:text-red-400 text-sm font-medium", className)}>
        <Clock className="h-3.5 w-3.5" />
        <span>
          {timeLeft.days > 0 && `${timeLeft.days}d `}
          {pad(timeLeft.hours)}:{pad(timeLeft.minutes)}:{pad(timeLeft.seconds)}
        </span>
      </div>
    );
  }
  
  return (
    <div className={cn(
      "bg-gradient-to-r from-red-500 via-orange-500 to-yellow-500 p-4 rounded-xl text-white",
      className
    )}>
      <div className="flex items-center gap-2 mb-2">
        <Zap className="h-5 w-5 animate-pulse" />
        <span className="font-bold text-lg">Flash Sale!</span>
      </div>
      
      <div className="flex items-center justify-center gap-2">
        {timeLeft.days > 0 && (
          <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
            <span className="text-2xl font-bold">{timeLeft.days}</span>
            <span className="text-xs uppercase tracking-wide">Days</span>
          </div>
        )}
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold">{pad(timeLeft.hours)}</span>
          <span className="text-xs uppercase tracking-wide">Hrs</span>
        </div>
        <span className="text-2xl font-bold">:</span>
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold">{pad(timeLeft.minutes)}</span>
          <span className="text-xs uppercase tracking-wide">Min</span>
        </div>
        <span className="text-2xl font-bold">:</span>
        <div className="flex flex-col items-center bg-white/20 rounded-lg p-2 min-w-[50px]">
          <span className="text-2xl font-bold animate-pulse">{pad(timeLeft.seconds)}</span>
          <span className="text-xs uppercase tracking-wide">Sec</span>
        </div>
      </div>
      
      <p className="text-center text-sm mt-2 opacity-90">
        Hurry! Limited time offer
      </p>
    </div>
  );
}

export function FlashSaleBadge({ 
  discount, 
  endTime, 
  className 
}: { 
  discount: string; 
  endTime?: Date | string; 
  className?: string 
}) {
  return (
    <div className={cn("relative", className)}>
      <Badge className="bg-gradient-to-r from-red-500 to-orange-500 text-white text-xs px-2 py-1">
        <Zap className="h-3 w-3 mr-1 inline" />
        {discount}
      </Badge>
      {endTime && (
        <div className="absolute -bottom-4 left-0 right-0">
          <FlashSaleTimer endTime={endTime} variant="compact" className="text-[10px] justify-center" />
        </div>
      )}
    </div>
  );
}
```

---

## FILE 6: client/src/components/google-maps-button.tsx

```tsx
import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface GoogleMapsButtonProps {
  address?: string;
  latitude?: number;
  longitude?: number;
  placeName?: string;
  className?: string;
  variant?: 'button' | 'link' | 'icon';
}

export function GoogleMapsButton({
  address,
  latitude,
  longitude,
  placeName,
  className,
  variant = 'button'
}: GoogleMapsButtonProps) {
  const getMapsUrl = () => {
    if (latitude && longitude) {
      const label = encodeURIComponent(placeName || address || 'Location');
      return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}&query_place_id=${label}`;
    }
    
    if (address) {
      const encodedAddress = encodeURIComponent(address);
      return `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
    }
    
    return null;
  };
  
  const mapsUrl = getMapsUrl();
  
  if (!mapsUrl) {
    return null;
  }
  
  const handleClick = () => {
    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };
  
  if (variant === 'icon') {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={className}
        onClick={handleClick}
        title="View on Google Maps"
      >
        <MapPin className="h-4 w-4" />
      </Button>
    );
  }
  
  if (variant === 'link') {
    return (
      <button
        onClick={handleClick}
        className={cn(
          "inline-flex items-center gap-1 text-primary hover:underline text-sm",
          className
        )}
      >
        <MapPin className="h-3.5 w-3.5" />
        <span>View on Maps</span>
        <ExternalLink className="h-3 w-3" />
      </button>
    );
  }
  
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("gap-2", className)}
      onClick={handleClick}
    >
      <Navigation className="h-4 w-4" />
      Get Directions
    </Button>
  );
}
```

---

## FILE 7: client/src/components/low-stock-badge.tsx

```tsx
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface LowStockBadgeProps {
  stock: number;
  threshold?: number;
  className?: string;
}

export function LowStockBadge({ stock, threshold = 5, className }: LowStockBadgeProps) {
  if (stock <= 0) {
    return (
      <Badge 
        variant="destructive" 
        className={cn("bg-red-600 text-white text-xs", className)}
      >
        Sold Out
      </Badge>
    );
  }
  
  if (stock <= threshold) {
    return (
      <Badge 
        variant="secondary" 
        className={cn(
          "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-xs",
          "animate-pulse",
          className
        )}
      >
        <AlertTriangle className="h-3 w-3 mr-1" />
        Only {stock} left!
      </Badge>
    );
  }
  
  return null;
}
```

---

## FILE 8: client/src/components/order-status-tracker.tsx

```tsx
import { CheckCircle, Clock, ChefHat, Package, ShoppingBag, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface OrderStatusTrackerProps {
  status: string;
  orderType?: string;
  estimatedPickupTime?: string;
  className?: string;
}

const ORDER_STATUSES = [
  { key: 'PENDING', label: 'Order Placed', icon: Clock },
  { key: 'CONFIRMED', label: 'Confirmed', icon: CheckCircle },
  { key: 'PREPARING', label: 'Preparing', icon: ChefHat },
  { key: 'READY', label: 'Ready for Pickup', icon: Package },
  { key: 'COMPLETED', label: 'Picked Up', icon: ShoppingBag },
];

export function OrderStatusTracker({ status, orderType, estimatedPickupTime, className }: OrderStatusTrackerProps) {
  if (status === 'CANCELLED') {
    return (
      <div className={cn("p-4 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-800", className)}>
        <div className="flex items-center gap-3">
          <div className="p-2 bg-red-100 dark:bg-red-900/50 rounded-full">
            <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
          </div>
          <div>
            <p className="font-medium text-red-900 dark:text-red-100">Order Cancelled</p>
            <p className="text-sm text-red-600 dark:text-red-400">This order has been cancelled</p>
          </div>
        </div>
      </div>
    );
  }

  const currentIndex = ORDER_STATUSES.findIndex(s => s.key === status);
  
  return (
    <div className={cn("p-4 bg-gradient-to-br from-primary/5 to-primary/10 dark:from-primary/10 dark:to-primary/20 rounded-lg border border-primary/20", className)}>
      {estimatedPickupTime && status !== 'COMPLETED' && (
        <div className="mb-4 text-center">
          <p className="text-sm text-muted-foreground">Estimated Pickup</p>
          <p className="text-lg font-semibold text-primary">{estimatedPickupTime}</p>
        </div>
      )}
      
      <div className="relative">
        <div className="flex items-center justify-between">
          {ORDER_STATUSES.map((step, index) => {
            const Icon = step.icon;
            const isActive = index === currentIndex;
            const isCompleted = index < currentIndex;
            const isPending = index > currentIndex;
            
            return (
              <div key={step.key} className="flex flex-col items-center relative z-10">
                <div 
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300",
                    isCompleted && "bg-green-500 text-white",
                    isActive && "bg-primary text-white ring-4 ring-primary/30 animate-pulse",
                    isPending && "bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500"
                  )}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span 
                  className={cn(
                    "text-[10px] mt-1 text-center w-16 leading-tight",
                    isCompleted && "text-green-600 dark:text-green-400 font-medium",
                    isActive && "text-primary font-semibold",
                    isPending && "text-gray-400 dark:text-gray-500"
                  )}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
        
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-gray-200 dark:bg-gray-700 -z-0" style={{ left: '10%', right: '10%' }}>
          <div 
            className="h-full bg-green-500 transition-all duration-500"
            style={{ 
              width: `${(currentIndex / (ORDER_STATUSES.length - 1)) * 100}%`
            }}
          />
        </div>
      </div>
      
      {status === 'READY' && (
        <div className="mt-4 p-3 bg-green-100 dark:bg-green-900/30 rounded-lg border border-green-200 dark:border-green-800">
          <div className="flex items-center gap-2 text-green-700 dark:text-green-300">
            <Package className="h-5 w-5 animate-bounce" />
            <span className="font-medium">Your order is ready for pickup!</span>
          </div>
        </div>
      )}
      
      {status === 'PREPARING' && (
        <div className="mt-4 p-3 bg-amber-100 dark:bg-amber-900/30 rounded-lg border border-amber-200 dark:border-amber-800">
          <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300">
            <ChefHat className="h-5 w-5" />
            <span className="font-medium">Your order is being prepared</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function CompactOrderStatusTracker({ status }: { status: string }) {
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-2 text-red-600">
        <XCircle className="h-4 w-4" />
        <span className="text-sm font-medium">Cancelled</span>
      </div>
    );
  }

  const currentIndex = ORDER_STATUSES.findIndex(s => s.key === status);
  
  return (
    <div className="flex items-center gap-1">
      {ORDER_STATUSES.map((step, index) => {
        const isCompleted = index < currentIndex;
        const isActive = index === currentIndex;
        
        return (
          <div
            key={step.key}
            className={cn(
              "w-2 h-2 rounded-full transition-all",
              isCompleted && "bg-green-500",
              isActive && "bg-primary w-3 h-3",
              !isCompleted && !isActive && "bg-gray-300 dark:bg-gray-600"
            )}
            title={step.label}
          />
        );
      })}
    </div>
  );
}
```

---

## FILE 9: client/src/lib/recently-viewed-store.ts

```tsx
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RecentlyViewedItem {
  id: number;
  name: string;
  price: number;
  imageUrl?: string;
  businessId: number;
  businessName: string;
  type: 'product' | 'menu_item' | 'service';
  viewedAt: number;
}

interface RecentlyViewedState {
  items: RecentlyViewedItem[];
  addItem: (item: Omit<RecentlyViewedItem, 'viewedAt'>) => void;
  clearItems: () => void;
  getRecentItems: (limit?: number) => RecentlyViewedItem[];
}

const MAX_ITEMS = 20;

export const useRecentlyViewedStore = create<RecentlyViewedState>()(
  persist(
    (set, get) => ({
      items: [],
      
      addItem: (item) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) => i.id === item.id && i.type === item.type
          );
          
          let newItems: RecentlyViewedItem[];
          
          if (existingIndex >= 0) {
            const existing = state.items[existingIndex];
            newItems = [
              { ...existing, ...item, viewedAt: Date.now() },
              ...state.items.slice(0, existingIndex),
              ...state.items.slice(existingIndex + 1)
            ];
          } else {
            newItems = [
              { ...item, viewedAt: Date.now() },
              ...state.items
            ];
          }
          
          return { items: newItems.slice(0, MAX_ITEMS) };
        });
      },
      
      clearItems: () => set({ items: [] }),
      
      getRecentItems: (limit = 10) => {
        return get().items.slice(0, limit);
      }
    }),
    {
      name: 'recently-viewed-items',
      version: 1
    }
  )
);
```

---

**(Continued in Part 2...)**

Due to size constraints, the remaining 11 NEW files, all 44 MODIFIED files, SQL migrations, and implementation instructions are continued in subsequent parts.

See: **COMPLETE_APP_EXPORT_PART2.md** for remaining content.
