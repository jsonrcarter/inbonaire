import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ShoppingCart, Sparkles, Tag, X, Clock } from "lucide-react";
import { FlashSaleTimer } from "./flash-sale-timer";
import { CountdownTimer } from "./countdown-timer";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useCartStore } from "@/lib/cart-store";
import { useLanguage } from "@/hooks/use-language";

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

interface Deal {
  id: number;
  title: string;
  description?: string;
  imageUrl?: string;
  discount?: string;
  validUntil?: string;
  isGiftable?: boolean;
  dietaryTags?: string[];
  originalPrice?: number | string;
  dealPrice?: number | string;
  colorTheme?: string;
  durationDays?: number;
  isActive?: boolean;
  business?: {
    id: number;
    name: string;
    isPremium?: boolean;
    logo?: string;
  };
  businessId?: number;
}

interface SpecialOfferCardProps {
  offer?: SpecialOffer;
  deal?: Deal;
  variant?: "default" | "compact";
  businessType?: string;
  onClick?: () => void;
  isExpired?: boolean;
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
  deal,
  variant = "default",
  businessType,
  onClick,
  isExpired = false
}: SpecialOfferCardProps) {
  const [, navigate] = useLocation();
  const cartStore = useCartStore();
  const { t } = useLanguage();
  
  // Guard against undefined data - accept either offer or deal
  if (!offer && !deal) return null;
  
  // Normalize data from either offer or deal format
  const id = offer?.id ?? deal?.id ?? 0;
  const name = offer?.name ?? deal?.title ?? "";
  const description = offer?.description ?? deal?.description;
  const image = offer?.image ?? deal?.imageUrl;
  const validUntil = offer?.validUntil ?? deal?.validUntil;
  const colorTheme = deal?.colorTheme;
  const businessName = deal?.business?.name || offer?.businessName;
  const businessLogo = deal?.business?.logo;
  
  // Calculate prices
  const originalTotal = offer?.originalTotalPrice ?? 
    (typeof deal?.originalPrice === 'string' ? parseFloat(deal.originalPrice) : deal?.originalPrice) ?? 0;
  const offerPrice = offer?.offerPrice ?? 
    (typeof deal?.dealPrice === 'string' ? parseFloat(deal.dealPrice) : deal?.dealPrice) ?? 0;
  const discount = deal?.discount;
  
  const savings = originalTotal > 0 ? originalTotal - offerPrice : 0;
  const savingsPercentage = originalTotal > 0 
    ? Math.round((savings / originalTotal) * 100) 
    : 0;
  
  const isFlashSaleActive = offer?.isFlashSale && offer?.flashSaleEndTime && 
    new Date(offer.flashSaleEndTime) > new Date();

  // Use color theme from deal or fallback to gradient based on id
  const themeGradients: Record<string, string> = {
    'purple': 'from-violet-500 via-purple-500 to-fuchsia-500',
    'blue': 'from-cyan-500 via-blue-500 to-indigo-500',
    'pink': 'from-orange-400 via-pink-500 to-rose-500',
    'teal': 'from-emerald-400 via-teal-500 to-cyan-500',
    'orange': 'from-amber-400 via-orange-500 to-red-500',
    'indigo': 'from-blue-400 via-indigo-500 to-purple-600',
  };
  const gradientClass = colorTheme && themeGradients[colorTheme] 
    ? themeGradients[colorTheme] 
    : gradientVariants[id % gradientVariants.length];

  const handleAddToCart = () => {
    if (onClick) {
      onClick();
      return;
    }
    
    const businessId = offer?.businessId || 999;
    const businessName = offer?.businessName || "Special Offer";
    
    offer?.items?.forEach((item) => {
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

    if (offer?.businessId) {
      navigate(`/business/${offer.businessId}`);
    }
  };
  
  const handleCardClick = () => {
    if (onClick) {
      onClick();
    }
  };

  if (variant === "compact") {
    return (
      <Card 
        className={cn(
          "overflow-hidden hover:shadow-lg transition-all cursor-pointer w-[200px] flex-shrink-0 border-0",
          isExpired && "opacity-60"
        )}
        onClick={handleCardClick}
      >
        <div className={cn("relative h-28 bg-gradient-to-br", gradientClass)}>
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-12 h-12 text-white/80" />
          </div>
          {(savingsPercentage > 0 || discount) && (
            <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold shadow-lg">
              {discount || `${t('businessProfile.sale', 'Save')} ${savingsPercentage}%`}
            </Badge>
          )}
          {/* Always show countdown timer */}
          {validUntil && (
            <div className="absolute top-2 right-2">
              <FlashSaleTimer 
                endTime={isFlashSaleActive ? offer?.flashSaleEndTime! : validUntil} 
                variant="badge"
                icon={Clock}
                expiredLabel={t('businessProfile.offerEnded', 'Offer Ended')}
                className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold"
              />
            </div>
          )}
        </div>
        <CardContent className="p-3 bg-card">
          {businessName && (
            <div className="flex items-center gap-1.5 mb-1.5">
              {businessLogo ? (
                <img src={businessLogo} alt={businessName} className="w-5 h-5 rounded-full object-cover border border-border flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              ) : (
                <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary border border-border flex-shrink-0">
                  {businessName.charAt(0)}
                </div>
              )}
              <span className="text-xs font-medium text-muted-foreground truncate">{businessName}</span>
            </div>
          )}
          <h4 className="font-bold text-sm line-clamp-1">{name}</h4>
          <div className="flex items-center gap-2 mt-1">
            {originalTotal > 0 && (
              <span className="text-xs text-muted-foreground line-through">
                ${originalTotal.toFixed(2)}
              </span>
            )}
            {offerPrice > 0 && (
              <span className="font-bold text-sm bg-gradient-to-r from-green-500 to-emerald-600 bg-clip-text text-transparent">
                ${offerPrice.toFixed(2)}
              </span>
            )}
          </div>
          {offer?.items && (
            <p className="text-xs text-muted-foreground">
              {offer.items.length} {t('food.items', 'items included')}
            </p>
          )}
          {validUntil && (
            <div className="flex items-center gap-1 mt-1">
              <CountdownTimer targetDate={isFlashSaleActive && offer?.flashSaleEndTime ? offer.flashSaleEndTime : validUntil} />
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card 
      className={cn(
        "overflow-hidden hover:shadow-xl transition-all border-0 rounded-xl cursor-pointer",
        isExpired && "opacity-60"
      )}
      onClick={handleCardClick}
    >
      <div className="relative">
        <div className={cn(
          "w-full h-32 bg-gradient-to-br flex items-center justify-center relative overflow-hidden",
          gradientClass
        )}>
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_50%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.2),transparent_50%)]" />
          
          {image ? (
            <img 
              src={image} 
              alt={name}
              className="w-full h-full object-cover mix-blend-overlay opacity-80"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          ) : (
            <div className="relative z-10 flex flex-col items-center">
              <Sparkles className="w-12 h-12 text-white drop-shadow-lg animate-pulse" />
              <Tag className="w-6 h-6 text-white/80 absolute -bottom-1 -right-1" />
            </div>
          )}
        </div>
        
        {(savingsPercentage > 0 || discount) && (
          <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold text-xs px-2 py-0.5 shadow-lg border-0">
            <span className="mr-1">🔥</span> {discount || `${t('businessProfile.sale', 'Save')} ${savingsPercentage}%`}
          </Badge>
        )}
        
        {/* Always show countdown timer */}
        {validUntil && (
          <div className="absolute top-2 right-2">
            <FlashSaleTimer 
              endTime={isFlashSaleActive ? offer?.flashSaleEndTime! : validUntil} 
              variant="badge"
              icon={Clock}
              expiredLabel={t('businessProfile.offerEnded', 'Offer Ended')}
              className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold"
            />
          </div>
        )}
        
        {offer?.soldCount !== undefined && offer?.maxQuantity && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-2 pt-6">
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 bg-white/30 rounded-full overflow-hidden backdrop-blur-sm">
                <div 
                  className="h-full bg-gradient-to-r from-yellow-400 to-orange-500 rounded-full transition-all duration-500"
                  style={{ width: `${(offer.soldCount / offer.maxQuantity) * 100}%` }}
                />
              </div>
              <span className="text-white text-[10px] font-bold bg-black/40 px-1.5 py-0.5 rounded-full">
                {offer.maxQuantity - offer.soldCount} {t('businessProfile.lowStock', 'left!')}
              </span>
            </div>
          </div>
        )}
      </div>
      
      <CardContent className="p-3 bg-card">
        {businessName && (
          <div className="flex items-center gap-2 mb-2">
            {businessLogo ? (
              <img src={businessLogo} alt={businessName} className="w-6 h-6 rounded-full object-cover border border-border flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            ) : (
              <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary border border-border flex-shrink-0">
                {businessName.charAt(0)}
              </div>
            )}
            <span className="text-sm font-medium text-card-foreground truncate">{businessName}</span>
          </div>
        )}
        <div className="mb-2">
          <h3 className="font-bold text-base text-card-foreground line-clamp-1">{name}</h3>
          {description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
              {description}
            </p>
          )}
        </div>
        
        {(offerPrice > 0 || originalTotal > 0 || discount) && (
          <div className="flex items-center justify-between py-1.5 px-2 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg mb-2">
            <div className="flex items-baseline gap-1.5">
              {offerPrice > 0 && (
                <span className="text-xl font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                  ${offerPrice.toFixed(2)}
                </span>
              )}
              {originalTotal > 0 && (
                <span className="text-xs text-muted-foreground line-through">
                  ${originalTotal.toFixed(2)}
                </span>
              )}
            </div>
            {offer?.items && (
              <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                {offer.items.length} {t('food.items', 'items')}
              </span>
            )}
          </div>
        )}
        
        {validUntil && (
          <div className="flex items-center gap-1 mb-2">
            <CountdownTimer targetDate={isFlashSaleActive && offer?.flashSaleEndTime ? offer.flashSaleEndTime : validUntil} />
          </div>
        )}

        {offer?.items && (
          (offer?.validUntil && new Date(offer.validUntil) < new Date()) ? (
            <Button
              size="sm"
              variant="destructive"
              className="w-full font-bold text-white text-xs h-8 border-0 bg-red-600 hover:bg-red-700"
              onClick={onClick}
            >
              <X className="w-3.5 h-3.5 mr-1.5" />
              {t('businessProfile.specialsOver', "Special's Over")}
            </Button>
          ) : (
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
              {t('businessProfile.addToCart', 'Add to Cart')}
            </Button>
          )
        )}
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
  title
}: SpecialOffersSectionProps) {
  const { t } = useLanguage();
  const displayTitle = title || t('businessProfile.specialOffers', 'Special Offers');
  if (!offers || offers.length === 0) {
    return null;
  }
  
  return (
    <div className="py-4">
      <div className="flex items-center gap-2 mb-4">
        <div className="p-1.5 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500">
          <Sparkles className="w-4 h-4 text-white" />
        </div>
        <h3 className="font-bold text-lg">{displayTitle}</h3>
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
