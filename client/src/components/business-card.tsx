import { Star, MapPin, Clock, Heart, ExternalLink, ChefHat, DollarSign } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PremiumTag } from "@/components/premium-tag";
import { useLocation } from "wouter";
import { formatCategory } from "@/lib/utils/constants";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme-minimal";

// Category emoji utility function
const getCategoryEmoji = (category: string) => {
  const emojiMap: { [key: string]: string } = {
    'LOCAL_CUISINE': '🏝️',
    'DINING': '🍽️',
    'SOUL_FOOD': '❤️',
    'FAST_FOOD': '🍔',
    'INTERNATIONAL': '🌍',
    'SEAFOOD': '🦞',
    'ITALIAN': '🍝',
    'ASIAN': '🥢',
    'MEXICAN': '🌮',
    'AMERICAN': '🇺🇸',
    'PIZZA': '🍕',
    'DESSERTS': '🍰',
    'COFFEE': '☕',
    'BAR': '🍺',
    'VEGAN': '🌱',
    'HEALTHY': '🥗'
  };
  return emojiMap[category] || '🍴';
};

// Cost rating utility function
const getCostRating = (averageCost?: number) => {
  if (!averageCost) return { level: '$', range: '$0-30', icon: 1 };
  if (averageCost <= 30) return { level: '$', range: '$0-30', icon: 1 };
  if (averageCost <= 60) return { level: '$$', range: '$30-60', icon: 2 };
  return { level: '$$$', range: '$60+', icon: 3 };
};

// Distance calculation utility
const calculateDistance = (lat1?: number, lng1?: number, lat2?: number, lng2?: number) => {
  if (!lat1 || !lng1 || !lat2 || !lng2) return null;
  
  const R = 6371; // Earth's radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c;
  
  if (distance < 1) return `${Math.round(distance * 1000)}m`;
  return `${distance.toFixed(1)}km`;
};

interface BusinessCardProps {
  business: {
    id: number;
    name: string;
    description?: string;
    rating?: number;
    reviewCount?: number;
    priceRange?: string;
    averageCost?: number;
    distance?: string;
    latitude?: number;
    longitude?: number;
    estimatedWait?: string;
    imageUrl?: string;
    categories?: string[];
    businessType?: string;
    isOpen?: boolean;
    hours?: string;
    address?: string;
    isPremium?: boolean;
    premiumStatus?: string;
  };
  compact?: boolean;
  onViewMenu?: (business: any) => void;
  showOrderButton?: boolean;
  userLocation?: { lat: number; lng: number };
}

export function BusinessCard({ business, compact = false, onViewMenu, showOrderButton = false, userLocation }: BusinessCardProps) {
  const [, navigate] = useLocation();
  const { theme } = useTheme();
  
  // Calculate dynamic distance if user location is available
  const calculatedDistance = userLocation && business.latitude && business.longitude 
    ? calculateDistance(userLocation.lat, userLocation.lng, business.latitude, business.longitude)
    : business.distance;
    
  // Get cost rating
  const costRating = getCostRating(business.averageCost);

  const handleCardClick = () => {
    navigate(`/business/${business.id}`);
  };

  const handleExternalClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Handle external link logic here
  };

  const handleViewMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onViewMenu) {
      onViewMenu(business);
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
            <div className="flex-shrink-0">
              <img
                src={business.imageUrl || "/api/placeholder/60/60"}
                alt={business.name}
                className="w-15 h-15 rounded-lg object-cover"
              />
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
                  </div>

                  <div className="flex items-center justify-between mt-1">
                    {business.rating && (
                      <div className="flex items-center space-x-1">
                        <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <span className="text-xs text-muted-foreground">
                          {business.rating} ({business.reviewCount || 0})
                        </span>
                      </div>
                    )}
                    
                    <div className="flex items-center space-x-2">
                      {/* Cost Rating */}
                      <div className="flex items-center">
                        <span className="text-xs font-medium text-foreground" title={costRating.range}>
                          {costRating.level}
                        </span>
                      </div>
                      
                      {/* Distance */}
                      {calculatedDistance && (
                        <div className="flex items-center space-x-1">
                          <MapPin className="h-3 w-3 text-muted-foreground" />
                          <span className="text-xs text-muted-foreground">
                            {calculatedDistance}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={handleExternalClick}
                  className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                >
                  <ExternalLink className="h-4 w-4" />
                </Button>
              </div>

              {business.categories && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {business.categories.slice(0, 2).map((category) => (
                    <Badge 
                      key={category} 
                      variant="outline" 
                      className="text-xs px-2 py-1 bg-orange-50 text-orange-700 border-orange-200 hover:bg-orange-100"
                    >
                      {getCategoryEmoji(category)} {formatCategory(category)}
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
      <div className="relative">
        <img
          src={business.imageUrl || "/api/placeholder/300/200"}
          alt={business.name}
          className="w-full h-48 object-cover"
        />

        <div className="absolute top-2 right-2">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={handleExternalClick}
            className={cn(
              "h-8 w-8 p-0 rounded-full",
              "bg-background/80 backdrop-blur-sm",
              "text-foreground hover:bg-background/90"
            )}
          >
            <Heart className="h-4 w-4" />
          </Button>
        </div>

        {business.isOpen !== undefined && (
          <div className="absolute top-2 left-2">
            <Badge 
              className={cn(
                "text-xs",
                business.isOpen 
                  ? "bg-green-500 text-white" 
                  : "bg-red-500 text-white"
              )}
            >
              {business.isOpen ? "Open" : "Closed"}
            </Badge>
          </div>
        )}
      </div>

      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className={cn(
                "font-semibold text-lg line-clamp-1",
                "text-card-foreground"
              )}>
                {business.name}
              </h3>
              {business.isPremium && (
                <PremiumTag isPremium={business.isPremium} size="md" />
              )}
            </div>

            <p className={cn(
              "text-sm text-muted-foreground line-clamp-2 mt-1"
            )}>
              {business.description}
            </p>
          </div>
        </div>

        {business.rating && (
          <div className="flex items-center space-x-2 mt-2">
            <div className="flex items-center space-x-1">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="font-medium text-foreground">
                {business.rating}
              </span>
              <span className="text-sm text-muted-foreground">
                ({business.reviewCount || 0} reviews)
              </span>
            </div>

            {business.priceRange && (
              <Badge variant="outline" className="text-xs border-border text-muted-foreground">
                {business.priceRange}
              </Badge>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {business.categories && (
          <div className="flex flex-wrap gap-1 mb-3">
            {business.categories.map((category) => (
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

        <div className="space-y-2 text-sm text-muted-foreground">
          {business.address && (
            <div className="flex items-center space-x-2">
              <MapPin className="h-4 w-4" />
              <span className="line-clamp-1">{business.address}</span>
            </div>
          )}

          {business.estimatedWait && (
            <div className="flex items-center space-x-2">
              <Clock className="h-4 w-4" />
              <span>{business.estimatedWait} wait</span>
            </div>
          )}
        </div>

        {/* Action buttons for restaurants */}
        {business.businessType === 'RESTAURANT' && onViewMenu && (
          <div className="mt-4 pt-3 border-t border-border">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={handleViewMenu}
            >
              <ChefHat className="h-4 w-4 mr-2" />
              View Menu
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}