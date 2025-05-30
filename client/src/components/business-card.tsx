import { InbonaireRating } from "./inbonaire-rating";
import { PremiumBadge } from "./ui/premium-badge";
import { VeganBadge } from "./ui/vegan-badge";
import { PriceRangeBadge } from "./price-range-badge";
import { SocialShare } from "./social-share";
import { BusinessContact } from "./dietary-filters";
import { Heart, Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { formatCategory } from "@/lib/utils/constants";
import { useTheme } from "@/hooks/use-theme";
import { useInterAppSync } from "@/hooks/use-inter-app-sync";
import { useEffect } from "react";

interface BusinessCardProps {
  business: {
    id: number;
    name: string;
    imageUrl: string;
    priceRange: string;
    isPremium: boolean;
    avgRating: number;
    reviewCount: number;
    categories: string[];
    isFavorite: boolean;
    businessType?: string;
    isVeganCertified?: boolean;
    hasVeganOptions?: boolean;
    isGlutenFreeCertified?: boolean;
    hasGlutenFreeOptions?: boolean;
    isHealthyCertified?: boolean;
    hasHealthyOptions?: boolean;
    tags?: string[];
    phone?: string | null;
    address?: string | null;
  };
  className?: string;
  onFavoriteToggle?: (businessId: number, isFavorite: boolean) => void;
  onViewMenu?: (restaurant: any) => void;
  showOrderButton?: boolean;
  hideVisitButton?: boolean;
}

export function BusinessCard({ business, className, onFavoriteToggle, onViewMenu, showOrderButton, hideVisitButton }: BusinessCardProps) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const { theme } = useTheme();
  const { broadcastUpdate } = useInterAppSync();
  
  // Force the component to re-render when theme changes
  useEffect(() => {
    // This empty effect depends on theme to trigger re-renders
  }, [theme]);
  
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("You must be logged in to save favorites");
      
      if (business.isFavorite) {
        await apiRequest("DELETE", `/api/favorites/${business.id}`);
      } else {
        await apiRequest("POST", "/api/favorites", { businessId: business.id });
      }
    },
    onSuccess: () => {
      // Invalidate all business related queries to refresh the UI
      queryClient.invalidateQueries({ queryKey: ["/api/businesses"] });
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
      
      // Broadcast favorite change to Teams app
      broadcastUpdate('favorite_update', {
        businessId: business.id,
        userId: user?.id,
        isFavorite: !business.isFavorite,
        businessName: business.name
      });
      
      // Call the parent component's handler if provided
      if (onFavoriteToggle) {
        onFavoriteToggle(business.id, !business.isFavorite);
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFavorite.mutate();
  };
  
  const handleViewMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Always use the popup callback if available, otherwise navigate
    if (onViewMenu) {
      onViewMenu(business);
    } else {
      // Fallback to navigation if no popup handler is provided
      navigate(`/business/${business.id}#menu`);
    }
  };
  
  // Determine if this is a restaurant for showing menu button
  const isRestaurant = business.businessType === 'RESTAURANT' || 
                      (business.categories && business.categories.some(cat => 
                        cat.includes('FOOD') || cat.includes('RESTAURANT') || 
                        cat.includes('DINING') || cat.includes('CUISINE')));

  // Determine if this business is vegan
  const isVegan = business.isVeganCertified === true || business.hasVeganOptions === true ||
                  (business.tags && business.tags.includes('vegan')) ||
                  business.name?.toLowerCase().includes('vegan') || 
                  business.categories?.some(cat => cat.toLowerCase().includes('vegan'));

  return (
    <div 
      className={cn(
        "rounded-lg overflow-hidden shadow-md transition-colors duration-300", 
        theme === 'dark' ? 'bg-gray-900 text-white' : 'bg-white text-gray-900',
        className
      )} 
    >
      <div className="relative cursor-pointer" onClick={() => navigate(`/business/${business.id}`)}>
        <img 
          src={business.imageUrl} 
          alt={business.name}
          className="w-full h-36 object-cover" 
        />
        <div className="absolute top-2 right-2 flex space-x-1">
          <button 
            className={cn(
              "bg-white bg-opacity-70 rounded-full p-1.5 text-xs",
              business.isFavorite ? "text-amber-500" : "text-gray-700"
            )}
            onClick={handleFavoriteClick}
          >
            <Heart className={cn("h-4 w-4", business.isFavorite && "fill-amber-500")} />
          </button>
          <div 
            onClick={(e) => e.stopPropagation()} 
            className="bg-white bg-opacity-70 rounded-full p-1.5"
          >
            <SocialShare 
              title={business.name}
              description={`Check out ${business.name} on inBonaire app`}
              imageUrl={business.imageUrl}
              url={`/business/${business.id}`}
            />
          </div>
        </div>
        
        <div className="absolute bottom-2 left-2 flex space-x-2">
          {business.isPremium && <PremiumBadge />}
          {isVegan && <VeganBadge size="sm" />}
        </div>
      </div>
      
      <div className="p-3">
        <div className="flex items-start justify-between cursor-pointer" onClick={() => navigate(`/business/${business.id}`)}>
          <h3 className={cn("font-medium", theme === 'dark' ? 'text-white' : 'text-gray-900')}>{business.name}</h3>
          <PriceRangeBadge priceRange={business.priceRange} />
        </div>
        
        <div className="mt-1 mb-1.5 cursor-pointer" onClick={() => navigate(`/business/${business.id}`)}>
          <InbonaireRating 
            rating={Math.round(business.avgRating)} 
            showCount={true} 
            count={business.reviewCount}
          />
        </div>
        
        <div className="flex flex-wrap gap-1 mb-2 cursor-pointer" onClick={() => navigate(`/business/${business.id}`)}>
          {business.categories.slice(0, 2).map((category, i) => (
            <span 
              key={i} 
              className={cn(
                "text-xs rounded-full px-2 py-0.5",
                theme === 'dark' ? 'bg-gray-800' : 'bg-gray-100'
              )}
            >
              {formatCategory(category)}
            </span>
          ))}
        </div>
        

        
        <div className="flex space-x-2 mt-2 pt-2 border-t border-gray-100 dark:border-gray-800">
          {!hideVisitButton && (
            <Button
              variant="default"
              size="sm"
              className="flex-1 h-8 text-xs"
              onClick={() => navigate(`/business/${business.id}`)}
            >
              Visit Page
            </Button>
          )}
          
          {isRestaurant && (
            <Button
              variant="outline"
              size="sm"
              className={hideVisitButton ? "flex-1 h-8 text-xs" : "flex-1 h-8 text-xs"}
              onClick={handleViewMenu}
            >
              <Menu className="h-3 w-3 mr-1" /> Menu
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
