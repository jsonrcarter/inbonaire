import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, Star, MapPin, Plus } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

interface FavoriteBusiness {
  id: number;
  name: string;
  imageUrl?: string;
  rating?: number;
  distance?: string;
  categories?: string[];
  isOpen?: boolean;
}

interface QuickFavoritesProps {
  className?: string;
}

export function QuickFavorites({ className }: QuickFavoritesProps) {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  // Fetch user's favorite businesses
  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ["/api/user/favorites"],
    queryFn: async () => {
      if (!user) return [];
      const res = await fetch("/api/user/favorites");
      if (!res.ok) {
        // If favorites endpoint doesn't exist, return empty array
        return [];
      }
      return res.json();
    },
    enabled: !!user
  });

  const handleFavoriteClick = (businessId: number) => {
    navigate(`/business/${businessId}`);
  };

  const handleAddFavorites = () => {
    navigate('/search');
  };

  if (!user) {
    return (
      <div className={cn("space-y-3", className)}>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">Quick Favorites</h2>
        </div>
        <Card className="p-6 text-center">
          <div className="space-y-2">
            <Heart className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              Sign in to save your favorite businesses
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => navigate('/auth')}
            >
              Sign In
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className={cn("space-y-3", className)}>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">Quick Favorites</h2>
        </div>
        <div className="overflow-x-auto pb-2 -mx-4 px-4">
          <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="w-48 h-24 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (favorites.length === 0) {
    return (
      <div className={cn("space-y-3", className)}>
        <div className="flex justify-between items-center">
          <h2 className="text-lg font-bold">Quick Favorites</h2>
        </div>
        <Card className="p-6 text-center">
          <div className="space-y-2">
            <Heart className="h-8 w-8 mx-auto text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              No favorites yet. Discover amazing local businesses!
            </p>
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleAddFavorites}
            >
              <Plus className="h-4 w-4 mr-1" />
              Explore Businesses
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-bold">Quick Favorites</h2>
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate('/favorites')}
          className="text-primary hover:text-primary/80"
        >
          View All
        </Button>
      </div>

      <div className="overflow-x-auto pb-2 -mx-4 px-4">
        <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
          {favorites.slice(0, 5).map((business: FavoriteBusiness) => (
            <Card 
              key={business.id} 
              className="w-48 flex-shrink-0 cursor-pointer transition-all duration-200 hover:shadow-md border border-border bg-card hover:bg-accent/30"
              onClick={() => handleFavoriteClick(business.id)}
            >
              <div className="relative">
                <img
                  src={business.imageUrl || "/api/placeholder/200/80"}
                  alt={business.name}
                  className="w-full h-20 object-cover rounded-t-lg"
                />
                
                {/* Open/Closed Status */}
                {business.isOpen !== undefined && (
                  <div className="absolute top-1 right-1">
                    <Badge 
                      className={cn(
                        "text-xs py-0 px-1",
                        business.isOpen 
                          ? "bg-green-500 text-white" 
                          : "bg-red-500 text-white"
                      )}
                    >
                      {business.isOpen ? "Open" : "Closed"}
                    </Badge>
                  </div>
                )}

                {/* Favorite indicator */}
                <div className="absolute top-1 left-1">
                  <Heart className="h-4 w-4 fill-red-500 text-red-500" />
                </div>
              </div>

              <CardContent className="p-3 space-y-1">
                <h3 className="font-semibold text-sm truncate">{business.name}</h3>
                
                <div className="flex items-center justify-between text-xs">
                  {business.rating && (
                    <div className="flex items-center space-x-1">
                      <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      <span className="font-medium">{business.rating}</span>
                    </div>
                  )}
                  
                  {business.distance && (
                    <div className="flex items-center space-x-1 text-muted-foreground">
                      <MapPin className="h-3 w-3" />
                      <span>{business.distance}</span>
                    </div>
                  )}
                </div>

                {business.categories && business.categories.length > 0 && (
                  <div className="flex">
                    <Badge 
                      variant="outline" 
                      className="text-xs px-1 py-0 bg-orange-50 text-orange-700 border-orange-200"
                    >
                      {business.categories[0].toLowerCase().replace('_', ' ')}
                    </Badge>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Add more favorites card */}
          <Card 
            className="w-48 flex-shrink-0 cursor-pointer transition-all duration-200 hover:shadow-md border border-dashed border-muted-foreground/30 hover:border-primary/50 bg-muted/30 hover:bg-muted/50"
            onClick={handleAddFavorites}
          >
            <CardContent className="p-6 flex flex-col items-center justify-center h-full text-center space-y-2">
              <Plus className="h-6 w-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                Discover more favorites
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}