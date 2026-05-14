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
            loading="lazy"
            decoding="async"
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
                      loading="lazy"
                      decoding="async"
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
