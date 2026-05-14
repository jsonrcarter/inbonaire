import { sanitizePlainText } from '@/lib/sanitize';
import { Star, MapPin, Clock, Heart, ExternalLink, ChefHat, Store, ShoppingBag, Calendar, Wrench, Gift, Palmtree } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PremiumTag } from "@/components/premium-tag";
import { PriceRangeBadge } from "@/components/price-range-badge";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { formatCategory } from "@/lib/utils/constants";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme-minimal";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";

interface BusinessCardProps {
  business: {
    id: number;
    name: string;
    description?: string;
    rating?: number;
    reviewCount?: number;
    priceRange?: string;
    distance?: string;
    estimatedWait?: string;
    imageUrl?: string;
    categories?: string[];
    businessType?: string;
    isOpen?: boolean;
    hours?: string;
    address?: string;
    isPremium?: boolean;
    premiumStatus?: string;
    priceRangeMin?: number | null;
    priceRangeMax?: number | null;
    acceptsOrders?: boolean;
    hasTableReservation?: boolean;
    hasBookingCalendar?: boolean;
    mobileServiceAvailable?: boolean;
    giftsEnabled?: boolean;
    keyFeatures?: string[];
  };
  compact?: boolean;
  onViewMenu?: (business: any) => void;
  showOrderButton?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent, business: any) => void;
}

export function BusinessCard({ business, compact = false, onViewMenu, showOrderButton = false, isFavorite = false, onToggleFavorite }: BusinessCardProps) {
  const [, navigate] = useLocation();
  const { theme } = useTheme();
  const { t } = useLanguage();

  const { data: vacationData } = useQuery({
    queryKey: ['/api/business', business.id, 'vacation-info'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business.id}/vacation-info`);
      if (!res.ok) return { isOnVacation: false };
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const handleCardClick = () => {
    navigate(`/business/${business.id}`);
  };

  const handleExternalClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if ((business as any).website) {
      window.open((business as any).website, '_blank', 'noopener,noreferrer');
    } else if (business.address) {
      window.open(`https://maps.google.com/?q=${encodeURIComponent(business.address)}`, '_blank', 'noopener,noreferrer');
    } else if (business.name) {
      window.open(`https://www.google.com/search?q=${encodeURIComponent(business.name + ' Bonaire')}`, '_blank', 'noopener,noreferrer');
    }
  };

  const handleViewMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onViewMenu) {
      onViewMenu(business);
    }
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(e, business);
    }
  };

  if (compact) {
    return (
      <Card 
        className={cn(
          "cursor-pointer transition-all duration-200 hover:shadow-md",
          "bg-card text-card-foreground border-border",
          "hover:scale-[1.02]"
        )}
        onClick={handleCardClick}
      >
        <CardContent className="p-4">
          <div className="flex space-x-3">
            <div className="flex-shrink-0 w-15 h-15 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
              {business.imageUrl ? (
                <img
                  src={business.imageUrl}
                  alt={business.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
                    if (fallback) (fallback as HTMLElement).style.display = 'flex';
                  }}
                />
              ) : null}
              <div className={cn(
                "fallback-icon items-center justify-center w-full h-full bg-muted text-muted-foreground",
                business.imageUrl ? "hidden" : "flex"
              )}>
                <Store className="h-8 w-8" />
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className={cn(
                      "font-semibold text-sm truncate",
                      "text-card-foreground"
                    )}>
                      {business.name}
                    </h3>
                    {business.isPremium && (
                      <PremiumTag isPremium={business.isPremium} size="sm" />
                    )}
                    {vacationData?.isOnVacation && (
                      <Badge className="bg-amber-500 text-white border-0 text-[10px] px-1.5 py-0 flex items-center gap-0.5">
                        <Palmtree className="h-2.5 w-2.5" />
                        {t('business.card.vacation', 'Vacation')}
                      </Badge>
                    )}
                  </div>

                  {business.rating && (
                    <div className="flex items-center space-x-1 mt-1">
                      <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      <span className="text-xs text-muted-foreground">
                        {business.rating} ({business.reviewCount || 0})
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {onToggleFavorite && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleFavoriteClick}
                      className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                    >
                      <Heart className={cn("h-4 w-4 transition-colors", isFavorite ? "fill-red-500 text-red-500" : "")} />
                    </Button>
                  )}
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={handleExternalClick}
                    className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                  >
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {business.categories && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {business.categories.slice(0, 2).map((category) => (
                    <Badge 
                      key={category} 
                      variant="secondary" 
                      className="text-xs px-2 py-0 bg-muted text-muted-foreground"
                    >
                      {formatCategory(category)}
                    </Badge>
                  ))}
                </div>
              )}

              {business.keyFeatures && business.keyFeatures.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {business.keyFeatures.slice(0, 2).map((feature) => (
                    <Badge 
                      key={feature} 
                      variant="outline" 
                      className="text-[10px] px-1.5 py-0 font-normal text-muted-foreground border-border/60"
                    >
                      {feature}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="group cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card text-card-foreground hover:bg-accent/50"
      onClick={handleCardClick}
      data-tour="restaurant-card"
    >
      <div className="relative h-48 bg-muted flex items-center justify-center overflow-hidden">
        {business.imageUrl ? (
          <img
            src={business.imageUrl}
            alt={business.name}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
              const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
              if (fallback) (fallback as HTMLElement).style.display = 'flex';
            }}
          />
        ) : null}
        <div className={cn(
          "fallback-icon items-center justify-center w-full h-full bg-muted text-muted-foreground",
          business.imageUrl ? "hidden" : "flex"
        )}>
          <Store className="h-12 w-12" />
        </div>

        {/* Vacation Badge */}
        {vacationData?.isOnVacation && (
          <div className="absolute top-2 right-2 z-10">
            <Badge className="bg-amber-500 text-white border-0 shadow-md flex items-center gap-1 px-2 py-1">
              <Palmtree className="h-3 w-3" />
              <span className="text-xs font-medium">{t('business.card.onVacation', 'On Vacation')}</span>
            </Badge>
          </div>
        )}

        {/* Favorite Button */}
        {onToggleFavorite && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleFavoriteClick}
            className="absolute top-2 left-2 h-9 w-9 p-0 bg-black/60 backdrop-blur-sm hover:bg-black/75 rounded-full border border-white/50 shadow-md transition-all z-10"
          >
            <Heart 
              className={cn(
                "h-5 w-5 transition-colors drop-shadow",
                isFavorite ? "fill-red-500 text-red-500" : "text-white"
              )} 
            />
          </Button>
        )}

        {/* Premium Badge - Upper Right Corner of Thumbnail */}
        {business.isPremium && (
          <div className="absolute top-2 right-2">
            <Badge className="bg-orange-500 text-white text-xs font-bold px-2 py-1 shadow-lg">
              {t('businessProfile.featured', 'PREMIUM')}
            </Badge>
          </div>
        )}

      </div>

      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <h3 className={cn(
              "font-semibold text-lg line-clamp-1",
              "text-card-foreground"
            )}>
              {business.name}
            </h3>

            <p className={cn(
              "text-sm text-muted-foreground line-clamp-2 mt-1"
            )}>
              {business.description && <TranslatableText text={sanitizePlainText(business.description)} context="business description" />}
            </p>
          </div>
        </div>

        {/* Star Rating Display - 5 Stars Filled Based on Rating */}
        <div className="flex items-center space-x-2 mt-3">
          <div className="flex items-center space-x-0.5">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star 
                key={star}
                className="h-4 w-4"
                style={{
                  fill: Number(business.rating || 0) >= star ? '#FFD216' : '#9ca3af',
                  color: Number(business.rating || 0) >= star ? '#FFD216' : '#9ca3af'
                }}
              />
            ))}
          </div>
          <span className="text-sm font-medium text-foreground">
            {Number(business.rating || 0).toFixed(1)}
          </span>
          <span className="text-xs text-muted-foreground">
            ({business.reviewCount || 0})
          </span>
        </div>

        {/* Price Range Badge - Under Star Rating */}
        {((business.priceRangeMin !== null && business.priceRangeMax !== null) || business.priceRange) && (
          <div className="mt-2" data-testid={`price-range-${business.id}`}>
            <div
              className="inline-block font-bold text-sm"
              style={{
                color: '#00A822'
              }}
            >
              {business.priceRangeMin !== null && business.priceRangeMax !== null
                ? (business.priceRangeMin === business.priceRangeMax 
                    ? `$${business.priceRangeMin}` 
                    : `$${business.priceRangeMin} - $${business.priceRangeMax}`)
                : business.priceRange === 'LOW' ? '$5 - $15'
                : business.priceRange === 'MEDIUM' ? '$15 - $35'
                : business.priceRange === 'HIGH' ? '$35 - $75'
                : null
              }
            </div>
          </div>
        )}

        {/* Open/Closed Status Badge - Under Price Range */}
        {business.isOpen !== undefined && (
          <div className="mt-2 flex items-center gap-2">
            <Badge 
              className={cn(
                "text-xs font-semibold",
                business.isOpen 
                  ? "bg-green-500 text-white" 
                  : "bg-orange-500 text-white"
              )}
            >
              {business.isOpen ? t('businessProfile.openNow', 'Open') : t('businessProfile.closedNow', 'Closed')}
            </Badge>
          </div>
        )}

        {/* Order Type Indicators - Gift and Booking only (max 2) */}
        {(() => {
          const indicators: { icon: any; label: string; available: boolean }[] = [];
          
          if (business.giftsEnabled) indicators.push({ icon: Gift, label: t('businessProfile.share', 'Gift'), available: true });
          if (business.hasBookingCalendar || business.hasTableReservation) indicators.push({ icon: Calendar, label: t('businessProfile.booking', 'Booking'), available: true });
          
          if (indicators.length === 0) return null;
          
          // Limit to max 2 indicators
          const displayIndicators = indicators.slice(0, 2);
          
          return (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5" data-testid={`order-types-${business.id}`}>
              {displayIndicators.map(({ icon: Icon, label }) => (
                <div 
                  key={label}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-muted/60 border border-border/50"
                  title={label}
                >
                  <Icon className="h-3 w-3 text-muted-foreground" />
                  <span className="text-[10px] font-medium text-muted-foreground">{label}</span>
                </div>
              ))}
            </div>
          );
        })()}
      </CardHeader>

      <CardContent className="pt-0">
        {business.categories && (
          <div className="flex flex-wrap gap-1 mb-3">
            {business.categories.slice(0, 2).map((category) => (
              <Badge 
                key={category} 
                variant="secondary" 
                className="text-xs bg-muted text-muted-foreground"
              >
                {formatCategory(category)}
              </Badge>
            ))}
          </div>
        )}

        {business.keyFeatures && business.keyFeatures.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {business.keyFeatures.slice(0, 3).map((feature) => (
              <Badge 
                key={feature} 
                variant="outline" 
                className="text-[10px] px-1.5 py-0 font-normal text-muted-foreground border-border/60"
              >
                {feature}
              </Badge>
            ))}
          </div>
        )}

        {/* Action buttons for restaurants */}
        {business.businessType === 'RESTAURANT' && showOrderButton && (
          <div className="mt-3">
            <Button 
              size="sm" 
              className="w-full text-primary-foreground hover:opacity-90 bg-primary"
              onClick={handleViewMenu}
            >
              <ChefHat className="h-4 w-4 mr-2" />
              {t('businessProfile.viewFullMenu', 'View Menu')}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}