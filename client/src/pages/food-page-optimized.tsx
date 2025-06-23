import React, { useState, useCallback, useEffect, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { ErrorBoundary } from "@/components/error-boundary";
import { PerformanceMonitor } from "@/components/performance-monitor";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DealCard } from "@/components/deal-card";
import { DietaryFilters } from "@/components/dietary-filters";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { Search, ArrowLeft, ArrowRight, X, MapPin, Clock, Star } from "lucide-react";
import useEmblaCarousel from 'embla-carousel-react';

// Lazy load heavy components
const OrderDialog = React.lazy(() => import("@/components/order-dialog").then(module => ({ default: module.OrderDialog })));
const WalletIntegration = React.lazy(() => import("@/components/wallet-integration").then(module => ({ default: module.WalletIntegration })));
const RestaurantMap = React.lazy(() => import("@/components/restaurant-map").then(module => ({ default: module.RestaurantMap })));

interface Restaurant {
  id: number;
  name: string;
  category: string;
  cuisine: string;
  rating: number;
  priceRange: string;
  deliveryTime: string;
  isOpen: boolean;
  imageUrl?: string;
  distance?: string;
  deals?: any[];
}

const OptimizedFoodPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showSponsoredPopup, setShowSponsoredPopup] = useState(false);
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showWalletDialog, setShowWalletDialog] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  // Optimized restaurants query with retry logic
  const { 
    data: restaurants = [], 
    isLoading: restaurantsLoading, 
    error: restaurantsError,
    refetch: refetchRestaurants 
  } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }], 
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) {
        throw new Error(`Failed to fetch restaurants: ${res.status}`);
      }
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: (failureCount, error) => {
      if (failureCount < 3) {
        console.log(`Retrying restaurants fetch, attempt ${failureCount + 1}`);
        return true;
      }
      return false;
    },
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 5000),
  });

  // Optimized deals query
  const { 
    data: deals = [], 
    isLoading: dealsLoading, 
    error: dealsError,
    refetch: refetchDeals 
  } = useQuery({
    queryKey: ["/api/deals"],
    queryFn: async () => {
      const res = await fetch("/api/deals");
      if (!res.ok) {
        throw new Error(`Failed to fetch deals: ${res.status}`);
      }
      return res.json();
    },
    staleTime: 3 * 60 * 1000, // 3 minutes for deals
    retry: 2,
  });

  // Filter restaurants based on search and filters
  const filteredRestaurants = restaurants.filter((restaurant: Restaurant) => {
    const matchesSearch = restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         restaurant.cuisine.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === "ALL" || restaurant.category === selectedCategory;
    
    // Apply dietary filters (would need restaurant data to include this info)
    return matchesSearch && matchesCategory;
  });

  // Handle view menu functionality
  const handleViewMenu = useCallback((restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
    setShowMenuPopup(true);
  }, []);

  // Handle order now
  const handleOrderNow = useCallback((restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
    setShowOrderDialog(true);
  }, []);

  // Toggle dietary filters
  const toggleVeganFilter = useCallback(() => setVeganFilterActive(!veganFilterActive), [veganFilterActive]);
  const toggleGlutenFreeFilter = useCallback(() => setGlutenFreeFilterActive(!glutenFreeFilterActive), [glutenFreeFilterActive]);
  const toggleHealthyChoiceFilter = useCallback(() => setHealthyChoiceFilterActive(!healthyChoiceFilterActive), [healthyChoiceFilterActive]);

  // Auto-scroll for sponsored slideshow
  useEffect(() => {
    if (emblaApi && deals.length > 0) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 10000);
      return () => clearInterval(intervalId);
    }
  }, [emblaApi, deals.length]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Handle retry on errors
  const handleRetry = useCallback(() => {
    setRetryCount(prev => prev + 1);
    refetchRestaurants();
    refetchDeals();
  }, [refetchRestaurants, refetchDeals]);

  // Error fallback component
  const ErrorFallback = ({ error, onRetry }: { error: any; onRetry: () => void }) => (
    <div className="flex flex-col items-center justify-center p-8 text-center">
      <div className="text-red-500 text-xl mb-4">Unable to load restaurants</div>
      <p className="text-gray-600 mb-4">
        {error?.message || "Something went wrong. Please try again."}
      </p>
      <Button onClick={onRetry} className="bg-orange-500 hover:bg-orange-600">
        Try Again ({retryCount + 1}/3)
      </Button>
    </div>
  );

  // Loading fallback with timeout
  const LoadingFallback = () => {
    const [showTimeout, setShowTimeout] = useState(false);

    useEffect(() => {
      const timeout = setTimeout(() => setShowTimeout(true), 5000); // 5 second timeout
      return () => clearTimeout(timeout);
    }, []);

    if (showTimeout) {
      return (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <div className="text-yellow-600 text-xl mb-4">Taking longer than expected...</div>
          <Button onClick={handleRetry} variant="outline">
            Refresh Page
          </Button>
        </div>
      );
    }

    return <LoadingSkeleton />;
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-gray-50">
        <AppHeader />
        <PerformanceMonitor />
        
        <div className="max-w-4xl mx-auto px-4 py-6">
          <CustomBreadcrumbs />
          
          {/* Search Bar */}
          <div className="relative mb-6">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
            <Input
              type="text"
              placeholder="Search restaurants, cuisines..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10 pr-4 py-3 w-full border border-gray-200 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            />
          </div>

          {/* Category Filters */}
          <CategoryFilters 
            selectedCategory={selectedCategory} 
            onCategoryChange={setSelectedCategory} 
          />

          {/* Dietary Filters */}
          <DietaryFilters
            veganFilterActive={veganFilterActive}
            glutenFreeFilterActive={glutenFreeFilterActive}
            healthyChoiceFilterActive={healthyChoiceFilterActive}
            onToggleVegan={toggleVeganFilter}
            onToggleGlutenFree={toggleGlutenFreeFilter}
            onToggleHealthyChoice={toggleHealthyChoiceFilter}
          />

          {/* Advertisement Banner */}
          <AdBanner />

          {/* Sponsored Deals Carousel */}
          {deals.length > 0 && (
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-900">Featured Deals</h2>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowSponsoredPopup(true)}
                  className="text-orange-600 border-orange-600 hover:bg-orange-50"
                >
                  View All Deals
                </Button>
              </div>
              
              <div className="relative">
                <div className="overflow-hidden" ref={emblaRef}>
                  <div className="flex">
                    {deals.map((deal: any, index: number) => (
                      <div key={index} className="flex-[0_0_80%] min-w-0 mr-4">
                        <DealCard deal={deal} onViewMenu={handleViewMenu} />
                      </div>
                    ))}
                  </div>
                </div>
                
                {deals.length > 1 && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={scrollPrev}
                      className="absolute left-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={scrollNext}
                      className="absolute right-2 top-1/2 transform -translate-y-1/2 bg-white/80 hover:bg-white"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Restaurant Grid */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                {searchQuery ? `Search Results (${filteredRestaurants.length})` : 'All Restaurants'}
              </h2>
              {filteredRestaurants.length > 0 && (
                <div className="text-sm text-gray-500">
                  Showing {filteredRestaurants.length} restaurant{filteredRestaurants.length !== 1 ? 's' : ''}
                </div>
              )}
            </div>

            {restaurantsLoading || dealsLoading ? (
              <LoadingFallback />
            ) : restaurantsError ? (
              <ErrorFallback error={restaurantsError} onRetry={handleRetry} />
            ) : filteredRestaurants.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-gray-500 text-lg mb-2">No restaurants found</div>
                <p className="text-gray-400">
                  {searchQuery ? 'Try adjusting your search terms' : 'Check back later for new restaurants'}
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredRestaurants.map((restaurant: Restaurant) => (
                  <BusinessCard
                    key={restaurant.id}
                    business={restaurant}
                    onViewMenu={() => handleViewMenu(restaurant)}
                    onOrderNow={() => handleOrderNow(restaurant)}
                    showOrderButton={true}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Modals and Dialogs */}
        <Suspense fallback={<div>Loading...</div>}>
          {showOrderDialog && selectedRestaurant && (
            <OrderDialog
              restaurant={selectedRestaurant}
              open={showOrderDialog}
              onClose={() => setShowOrderDialog(false)}
            />
          )}

          {showWalletDialog && (
            <WalletIntegration
              open={showWalletDialog}
              onClose={() => setShowWalletDialog(false)}
            />
          )}
        </Suspense>

        {/* View All Deals Dialog */}
        <Dialog open={showSponsoredPopup} onOpenChange={setShowSponsoredPopup}>
          <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                All Featured Deals
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowSponsoredPopup(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 md:grid-cols-2">
              {deals.map((deal: any, index: number) => (
                <DealCard
                  key={index}
                  deal={deal}
                  onViewMenu={handleViewMenu}
                  showFullDetails={true}
                />
              ))}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </ErrorBoundary>
  );
};

export default OptimizedFoodPage;