import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Star, MapPin, Crown, Clock } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface FeaturedBusiness {
  id: number;
  name: string;
  description?: string;
  rating?: number;
  reviewCount?: number;
  averageCost?: number;
  imageUrl?: string;
  categories?: string[];
  isPremium?: boolean;
  isOpen?: boolean;
  distance?: string;
  estimatedWait?: string;
}

interface FeaturedBusinessesCarouselProps {
  className?: string;
}

export function FeaturedBusinessesCarousel({ className }: FeaturedBusinessesCarouselProps) {
  const [, navigate] = useLocation();

  // Fetch featured businesses (businesses with highest ratings or premium status)
  const { data: featuredBusinesses = [], isLoading } = useQuery({
    queryKey: ["/api/businesses/featured"],
    queryFn: async () => {
      const res = await fetch("/api/businesses?featured=true&limit=6");
      if (!res.ok) {
        // Fallback to regular businesses if featured endpoint doesn't exist
        const fallbackRes = await fetch("/api/businesses?limit=6");
        if (!fallbackRes.ok) throw new Error("Failed to fetch businesses");
        return fallbackRes.json();
      }
      return res.json();
    }
  });

  const handleBusinessClick = (businessId: number) => {
    navigate(`/business/${businessId}`);
  };

  const getCostRating = (averageCost?: number) => {
    if (!averageCost) return '$';
    if (averageCost <= 30) return '$';
    if (averageCost <= 60) return '$$';
    return '$$$';
  };

  if (isLoading) {
    return (
      <div className={cn("space-y-3", className)}>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">Featured Businesses</h2>
        </div>
        <div className="overflow-x-auto pb-2 -mx-4 px-4">
          <div className="flex space-x-4" style={{ minWidth: "max-content" }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-72 h-48 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (featuredBusinesses.length === 0) {
    return null;
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">Featured Businesses</h2>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/search')}
          className="text-primary hover:text-primary/80"
        >
          View All
        </Button>
      </div>

      <div className="overflow-x-auto pb-2 -mx-4 px-4">
        <div className="flex space-x-4" style={{ minWidth: "max-content" }}>
          {featuredBusinesses.map((business: FeaturedBusiness) => (
            <Card 
              key={business.id} 
              className="w-72 flex-shrink-0 cursor-pointer transition-all duration-200 hover:shadow-lg border border-border bg-card hover:bg-accent/50"
              onClick={() => handleBusinessClick(business.id)}
            >
              <div className="relative">
                <img
                  src={business.imageUrl || "/api/placeholder/300/160"}
                  alt={business.name}
                  className="w-full h-40 object-cover rounded-t-lg"
                />
                
                {/* Premium Badge */}
                {business.isPremium && (
                  <div className="absolute top-2 left-2">
                    <Badge className="bg-amber-500 text-white border-0 px-2 py-1">
                      <Crown className="h-3 w-3 mr-1" />
                      Premium
                    </Badge>
                  </div>
                )}

                {/* Open/Closed Status */}
                {business.isOpen !== undefined && (
                  <div className="absolute top-2 right-2">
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

              <CardContent className="p-4 space-y-2">
                <div className="space-y-1">
                  <h3 className="font-semibold text-base truncate">{business.name}</h3>
                  {business.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">
                      {business.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    {/* Rating */}
                    {business.rating && (
                      <div className="flex items-center space-x-1">
                        <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                        <span className="text-sm font-medium">
                          {business.rating}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          ({business.reviewCount || 0})
                        </span>
                      </div>
                    )}

                    {/* Cost Rating */}
                    <div className="flex items-center">
                      <span className="text-sm font-medium text-foreground">
                        {getCostRating(business.averageCost)}
                      </span>
                    </div>
                  </div>

                  {/* Distance & Wait Time */}
                  <div className="flex items-center space-x-3 text-xs text-muted-foreground">
                    {business.distance && (
                      <div className="flex items-center space-x-1">
                        <MapPin className="h-3 w-3" />
                        <span>{business.distance}</span>
                      </div>
                    )}
                    {business.estimatedWait && (
                      <div className="flex items-center space-x-1">
                        <Clock className="h-3 w-3" />
                        <span>{business.estimatedWait}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Categories */}
                {business.categories && business.categories.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {business.categories.slice(0, 2).map((category) => (
                      <Badge 
                        key={category} 
                        variant="outline" 
                        className="text-xs px-2 py-0 bg-orange-50 text-orange-700 border-orange-200"
                      >
                        {category.toLowerCase().replace('_', ' ')}
                      </Badge>
                    ))}
                    {business.categories.length > 2 && (
                      <Badge 
                        variant="outline" 
                        className="text-xs px-2 py-0 bg-muted text-muted-foreground"
                      >
                        +{business.categories.length - 2}
                      </Badge>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}