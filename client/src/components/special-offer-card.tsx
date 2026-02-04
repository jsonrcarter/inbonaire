import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Sparkles, Tag } from "lucide-react";
import { FlashSaleTimer } from "./flash-sale-timer";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useCartStore } from "@/lib/cart-store";

interface SpecialOfferItem {
  id: number;
  name: string;
  image?: string;
  originalPrice: number;
  quantity: number;
}

export interface SpecialOffer {
  id: number;
  name: string;
  description?: string;
  items: SpecialOfferItem[];
  offerPrice: number;
  originalTotalPrice: number;
  image?: string;
  validUntil?: string;
  isFlashSale?: boolean;
  flashSaleEndTime?: string;
  maxQuantity?: number;
  soldCount?: number;
  businessId?: number;
  businessName?: string;
}

interface SpecialOfferCardProps {
  offer: SpecialOffer;
  variant?: "default" | "compact";
}

const gradientVariants = [
  "from-violet-500 via-purple-500 to-fuchsia-500",
  "from-cyan-500 via-blue-500 to-indigo-500",
  "from-orange-400 via-pink-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-500",
  "from-amber-400 via-orange-500 to-red-500",
  "from-blue-400 via-indigo-500 to-purple-600",
];

export function SpecialOfferCard({
  offer,
  variant = "default"
}: SpecialOfferCardProps) {
  const [, navigate] = useLocation();
  const cartStore = useCartStore();
  
  // Guard against undefined offer data
  if (!offer) return null;
  
  const originalTotal = offer.originalTotalPrice ?? 0;
  const offerPrice = offer.offerPrice ?? 0;
  const savings = originalTotal > 0 ? originalTotal - offerPrice : 0;
  const savingsPercentage = originalTotal > 0 
    ? Math.round((savings / originalTotal) * 100) 
    : 0;
  
  const isFlashSaleActive = offer.isFlashSale && offer.flashSaleEndTime && 
    new Date(offer.flashSaleEndTime) > new Date();

  const gradientClass = gradientVariants[offer.id % gradientVariants.length];

  const handleAddToCart = () => {
    const businessId = offer.businessId || 999;
    const businessName = offer.businessName || "Special Offer";
    
    offer.items?.forEach((item) => {
      const priceRatio = originalTotal > 0 ? offerPrice / originalTotal : 1;
      cartStore.addItem({
        menuItemId: item.id,
        name: item.name,
        price: item.originalPrice * priceRatio,
        quantity: item.quantity,
        businessId: businessId,
        businessName: businessName,
        notes: `Special Offer: ${offer.name}`,
        imageUrl: item.image
      });
    });

    if (offer.businessId) {
      navigate(`/business/${offer.businessId}`);
    }
  };

  if (variant === "compact") {
    return (
      <Card className="overflow-hidden hover:shadow-lg transition-all cursor-pointer w-[200px] flex-shrink-0 border-0">
        <div className={cn("relative h-28 bg-gradient-to-br", gradientClass)}>
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-12 h-12 text-white/80" />
          </div>
          {savingsPercentage > 0 && (
            <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold shadow-lg">
              Save {savingsPercentage}%
            </Badge>
          )}
          {/* Always show countdown timer - flash sale or validUntil (top-right for consistency) */}
          {(isFlashSaleActive || offer.validUntil) && (
            <div className="absolute top-2 right-2">
              <FlashSaleTimer 
                endTime={isFlashSaleActive ? offer.flashSaleEndTime! : offer.validUntil!} 
                variant="badge" 
              />
            </div>
          )}
        </div>
        <CardContent className="p-3 bg-card">
          <h4 className="font-bold text-sm line-clamp-1">{offer.name}</h4>
          <div className="flex items-center gap-2 mt-1">
            <span className="text-xs text-muted-foreground line-through">
              ${originalTotal.toFixed(2)}
            </span>
            <span className="font-bold text-sm bg-gradient-to-r from-green-500 to-emerald-600 bg-clip-text text-transparent">
              ${offerPrice.toFixed(2)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            {offer.items?.length || 0} items included
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden hover:shadow-xl transition-all border-0 rounded-xl">
      <div className="relative">
        <div className={cn(
          "w-full h-32 bg-gradient-to-br flex items-center justify-center relative overflow-hidden",
          gradientClass
        )}>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.2),transparent_50%)]" />
          
          {offer.image ? (
            <img 
              src={offer.image} 
              alt={offer.name}
              className="w-full h-full object-cover mix-blend-overlay opacity-80"
            />
          ) : (
            <div className="relative z-10 flex flex-col items-center">
              <Sparkles className="w-12 h-12 text-white drop-shadow-lg animate-pulse" />
              <Tag className="w-6 h-6 text-white/80 absolute -bottom-1 -right-1" />
            </div>
          )}
        </div>
        
        {savingsPercentage > 0 && (
          <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold text-xs px-2 py-0.5 shadow-lg border-0">
            <span className="mr-1">🔥</span> Save {savingsPercentage}%
          </Badge>
        )}
        
        {/* Always show countdown timer - flash sale or validUntil */}
        {(isFlashSaleActive || offer.validUntil) && (
          <div className="absolute top-2 right-2">
            <FlashSaleTimer 
              endTime={isFlashSaleActive ? offer.flashSaleEndTime! : offer.validUntil!} 
              variant="badge" 
            />
          </div>
        )}
        
        {offer.soldCount !== undefined && offer.maxQuantity && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/30 rounded-full overflow-hidden backdrop-blur-sm">
                <div 
                  className="h-full bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full transition-all duration-500"
                  style={{ width: `${(offer.soldCount / offer.maxQuantity) * 100}%` }}
                />
              </div>
              <span className="text-white text-[10px] font-bold bg-black/40 px-1.5 py-0.5 rounded-full">
                {offer.maxQuantity - offer.soldCount} left!
              </span>
            </div>
          </div>
        )}
      </div>
      
      <CardContent className="p-3 bg-card">
        <div className="mb-2">
          <h3 className="font-bold text-base text-card-foreground line-clamp-1">{offer.name}</h3>
          {offer.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {offer.description}
            </p>
          )}
        </div>
        
        <div className="flex items-center justify-between py-1.5 px-2 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg mb-2">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
              ${offerPrice.toFixed(2)}
            </span>
            <span className="text-xs text-muted-foreground line-through">
              ${originalTotal.toFixed(2)}
            </span>
          </div>
          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
            {offer.items?.length || 0} items
          </span>
        </div>
        
        <Button 
          size="sm"
          className={cn(
            "w-full font-bold text-white text-xs h-8 border-0 transition-all hover:scale-[1.02] active:scale-[0.98]",
            "bg-gradient-to-r shadow-lg",
            gradientClass
          )}
          onClick={handleAddToCart}
        >
          <ShoppingCart className="w-3.5 h-3.5 mr-1.5" />
          Add to Cart
        </Button>
      </CardContent>
    </Card>
  );
}

interface SpecialOffersSectionProps {
  offers: SpecialOffer[];
  variant?: "grid" | "carousel";
  title?: string;
}

export function SpecialOffersSection({
  offers,
  variant = "carousel",
  title = "Special Offers"
}: SpecialOffersSectionProps) {
  if (!offers || offers.length === 0) {
    return null;
  }
  
  return (
    <div className="py-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <h3 className="font-bold text-lg">{title}</h3>
        <Badge variant="secondary" className="ml-auto bg-gradient-to-r from-violet-100 to-fuchsia-100 dark:from-violet-900/30 dark:to-fuchsia-900/30 text-violet-700 dark:text-violet-300 border-0">
          {offers.length} offer{offers.length !== 1 ? 's' : ''}
        </Badge>
      </div>
      
      {variant === "carousel" ? (
        <div className="flex gap-3 overflow-x-auto pb-4 -mx-4 px-4 scrollbar-thin">
          {offers.map((offer) => (
            <div key={offer.id} className="w-[240px] flex-shrink-0">
              <SpecialOfferCard offer={offer} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {offers.map((offer) => (
            <SpecialOfferCard key={offer.id} offer={offer} />
          ))}
        </div>
      )}
    </div>
  );
}
