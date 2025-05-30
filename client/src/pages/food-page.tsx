import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DietaryFilters } from "@/components/dietary-filters";
import { DealCard } from "@/components/deal-card";
import { SwipeContainer } from "@/components/swipe-container";
import { useState, useCallback, useMemo, useEffect } from "react";
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { MapDrawer, Location } from "@/components/map-drawer";
import { FullScreenMap } from "@/components/full-screen-map";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { useAuth } from '@/hooks/use-auth';
import { useUserTour } from '@/hooks/use-user-tour';
import UserTour from '@/components/user-tour';
import { RestaurantMap } from "@/components/restaurant-map";

export default function FoodPage() {
  const { user } = useAuth();
  const { isTourActive, currentTab, shouldShowTourForTab, completeTour, skipTour } = useUserTour();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState<number | null>(null);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showAllDeals, setShowAllDeals] = useState(false);

  // Auto-scroll for sponsored slideshow
  useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 5000);

      return () => clearInterval(intervalId);
    }
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Fetch restaurants
  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }], 
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch restaurants");
      return res.json();
    }
  });

  // Fetch deals
  const { data: deals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals"],
    queryFn: async () => {
      const res = await fetch("/api/deals");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Toggle dietary filters
  const toggleVeganFilter = () => {
    setVeganFilterActive(!veganFilterActive);
  };

  const toggleGlutenFreeFilter = () => {
    setGlutenFreeFilterActive(!glutenFreeFilterActive);
  };

  const toggleHealthyChoiceFilter = () => {
    setHealthyChoiceFilterActive(!healthyChoiceFilterActive);
  };

  // Toggle map drawer visibility
  const toggleMapDrawer = useCallback(() => {
    setIsMapDrawerOpen(prev => !prev);
  }, []);

  // Open full screen map
  const openFullMap = useCallback(() => {
    setIsFullMapOpen(true);
  }, []);

  // Close full screen map
  const handleCloseFullMap = useCallback(() => {
    setIsFullMapOpen(false);
  }, []);

  // Handle marker click
  const handleMarkerClick = useCallback((businessId: number) => {
    setSelectedBusinessId(businessId);
  }, []);

  // Restaurant categories
  const RESTAURANT_CATEGORIES = [
    { id: "FINE_DINING", label: "Fine Dining" },
    { id: "CASUAL", label: "Casual" },
    { id: "FAST_FOOD", label: "Fast Food" },
    { id: "SEAFOOD", label: "Seafood" },
    { id: "INTERNATIONAL", label: "International" },
    { id: "LOCAL", label: "Local Cuisine" },
    { id: "CAFE", label: "Cafe" },
    { id: "BAR", label: "Bar & Grill" }
  ];

  // Format category helper
  const formatCategory = (cat: string) => {
    const category = RESTAURANT_CATEGORIES.find(c => c.id === cat);
    return category ? category.label : cat;
  };

  // Filter restaurants based on search query, selected category, and dietary filters
  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    // Filter by search query
    if (searchQuery && !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // Filter by category - check if restaurant has categories array
    if (selectedCategory !== "ALL" && restaurant.categories && Array.isArray(restaurant.categories)) {
      if (!restaurant.categories.includes(selectedCategory)) {
        return false;
      }
    }

    // Vegan filter
    if (veganFilterActive) {
      const isVeganCertified = restaurant.isVeganCertified === true;
      const hasVeganOptions = restaurant.hasVeganOptions === true;
      const containsVeganKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("vegan")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("vegan")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && restaurant.tags.includes("vegan"));

      if (!(isVeganCertified || hasVeganOptions || containsVeganKeywords)) {
        return false;
      }
    }

    // Gluten-Free filter
    if (glutenFreeFilterActive) {
      const isGlutenFreeCertified = restaurant.isGlutenFreeCertified === true;
      const hasGlutenFreeOptions = restaurant.hasGlutenFreeOptions === true;
      const containsGlutenFreeKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("gluten")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("gluten")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && restaurant.tags.includes("gluten-free"));

      if (!(isGlutenFreeCertified || hasGlutenFreeOptions || containsGlutenFreeKeywords)) {
        return false;
      }
    }

    // Healthy Choice filter
    if (healthyChoiceFilterActive) {
      const isHealthyCertified = restaurant.isHealthyCertified === true;
      const hasHealthyOptions = restaurant.hasHealthyOptions === true;
      const containsHealthyKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("healthy")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("healthy")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("organic")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("healthy") || restaurant.tags.includes("organic") || restaurant.tags.includes("fresh")));

      if (!(isHealthyCertified || hasHealthyOptions || containsHealthyKeywords)) {
        return false;
      }
    }

    return true;
  });

  // Convert restaurants to map locations
  const mapLocations: Location[] = useMemo(() => {
    return restaurants.map((restaurant: any) => ({
      id: restaurant.id,
      name: restaurant.name,
      position: {
        lat: restaurant.latitude || 12.1784 + (Math.random() * 0.04 - 0.02), // Generate random positions if not available
        lng: restaurant.longitude || -68.2385 + (Math.random() * 0.04 - 0.02)
      },
      imageUrl: restaurant.imageUrl,
      categories: restaurant.categories?.map((cat: string) => formatCategory(cat)) || []
    }));
  }, [restaurants]);

  // Convert filtered restaurants to map locations
  const filteredMapLocations: Location[] = useMemo(() => {
    return filteredRestaurants.map((restaurant: any) => ({
      id: restaurant.id,
      name: restaurant.name,
      position: {
        lat: restaurant.latitude || 12.1784 + (Math.random() * 0.04 - 0.02),
        lng: restaurant.longitude || -68.2385 + (Math.random() * 0.04 - 0.02)
      },
      imageUrl: restaurant.imageUrl,
      categories: restaurant.categories?.map((cat: string) => formatCategory(cat)) || []
    }));
  }, [filteredRestaurants]);

  return (
    <GoogleMapsProvider>
      <SwipeContainer>
        <div className="pb-20">
          <AppHeader onSearch={setSearchQuery} />

          {/* Debug Status Indicator */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
            <div className="flex items-center gap-2 text-sm">
              <div className={`w-2 h-2 rounded-full ${restaurantsLoading ? 'bg-yellow-500' : 'bg-green-500'}`}></div>
              <span className="font-medium">
                Food Tab Status: {restaurantsLoading ? 'Loading...' : `${restaurants.length} restaurants loaded`}
              </span>
              {filteredRestaurants.length !== restaurants.length && (
                <span className="text-blue-600">
                  • {filteredRestaurants.length} shown after filters
                </span>
              )}
            </div>
          </div>

        <main className="container mx-auto px-4 pb-24">
          {/* Food Sponsored Slideshow - One post per slide like shopping tab */}
          <div className="relative rounded-lg overflow-hidden mb-6 mt-4">
            <div className="absolute top-2 right-2 z-10">
              <div className="text-xs font-medium px-2 py-1 bg-black/50 text-white rounded-sm">
                Sponsored
              </div>
            </div>

            <div className="overflow-hidden" ref={emblaRef}>
              <div className="flex">
                {[
                  {
                    id: 1,
                    title: "Farm-to-Table Experience",
                    description: "Fresh local ingredients prepared by award-winning chefs",
                    imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=350&h=150&fit=crop",
                    businessName: "Ocean View Restaurant"
                  },
                  {
                    id: 2,
                    title: "Seafood Special Weekend",
                    description: "Catch of the day with traditional Caribbean flavors",
                    imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=350&h=150&fit=crop",
                    businessName: "Waterfront Grill"
                  },
                  {
                    id: 3,
                    title: "Coffee Tasting Experience",
                    description: "Premium local coffee beans from island roasters",
                    imageUrl: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=350&h=150&fit=crop",
                    businessName: "Bean There Coffee Co."
                  }
                ].map((promo) => (
                  <div
                    key={promo.id}
                    className="relative flex-[0_0_100%] min-w-0 h-[180px] sm:h-[220px]"
                  >
                    <div 
                      className="absolute inset-0 bg-cover bg-center"
                      style={{
                        backgroundImage: `url(${promo.imageUrl})`
                      }}
                    />

                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-4">
                      <h3 className="text-xl sm:text-2xl font-bold text-white mb-1">
                        {promo.title}
                      </h3>
                      <p className="text-sm sm:text-base text-white/90 mb-2">
                        {promo.description}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-white/80">
                          {promo.businessName}
                        </span>
                        <Button size="sm" variant="secondary">
                          Learn More
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Button 
              size="icon" 
              variant="ghost" 
              className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white h-8 w-8 p-1.5"
              onClick={scrollPrev}
            >
              <ArrowLeft />
            </Button>

            <Button 
              size="icon" 
              variant="ghost" 
              className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white h-8 w-8 p-1.5"
              onClick={scrollNext}
            >
              <ArrowRight />
            </Button>
          </div>

          {/* Breadcrumbs */}
          <div className="my-2">
            <CustomBreadcrumbs 
              items={[
                { label: 'Food' }
              ]}
            />
          </div>

          {/* Deals Section */}
          <section className="mb-4" data-deals-section>
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Deals of the Week</h2>
              {deals.length > 3 && (
                <button 
                  className="text-sm text-primary font-medium hover:text-primary/80 transition-colors cursor-pointer flex items-center gap-1"
                  onClick={() => {
                    setShowAllDeals(!showAllDeals);
                    // Smooth scroll to deals section after state change
                    setTimeout(() => {
                      const dealsSection = document.querySelector('[data-deals-section]');
                      if (dealsSection && showAllDeals) {
                        dealsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }
                    }, 100);
                  }}
                >
                  {showAllDeals ? 'View Less' : `View All (${deals.length})`}
                  <span className={`transition-transform duration-200 ${showAllDeals ? 'rotate-180' : ''}`}>
                    ↓
                  </span>
                </button>
              )}
            </div>

            <div className={`transition-all duration-300 ${showAllDeals ? 'pb-4' : 'overflow-x-auto pb-2 -mx-4 px-4'}`}>
              <div className={showAllDeals ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'flex space-x-3'} style={!showAllDeals ? { minWidth: "max-content" } : {}}>
                {dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    Loading deals...
                  </div>
                ) : deals.length > 0 ? (
                  (showAllDeals ? deals : deals.slice(0, 3)).map((deal: any) => (
                    <div
                      key={deal.id}
                      className="transform transition-all duration-300 hover:scale-105"
                    >
                      <DealCard deal={deal} />
                    </div>
                  ))
                ) : (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    No deals available at this time
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Restaurant Filters */}
          <section className="my-4">
            <div className="mb-2">
              <h2 className="text-lg font-bold">Restaurants</h2>
            </div>

            {/* Dietary Filters - positioned under Restaurants text */}
            <DietaryFilters
              veganActive={veganFilterActive}
              glutenFreeActive={glutenFreeFilterActive}
              healthyChoiceActive={healthyChoiceFilterActive}
              onToggleVegan={toggleVeganFilter}
              onToggleGlutenFree={toggleGlutenFreeFilter}
              onToggleHealthyChoice={toggleHealthyChoiceFilter}
            />

            <CategoryFilters 
              categories={[
                { id: "ALL", label: "All" },
                ...RESTAURANT_CATEGORIES
              ]}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />
          </section>

          {/* Restaurant Grid */}
          <section className="mb-6">
            {restaurantsLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                Loading restaurants...
              </div>
            ) : filteredRestaurants.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredRestaurants.map((restaurant: any) => (
                  <BusinessCard 
                    key={restaurant.id} 
                    business={{
                      ...restaurant,
                      businessType: 'RESTAURANT'
                    }}
                  />
                ))}
              </div>
            ) : (
              <div className="py-8 text-center">
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 max-w-sm mx-auto">
                  <h3 className="font-medium text-yellow-800 mb-2">No restaurants found</h3>
                  <p className="text-sm text-yellow-700 mb-3">
                    Try adjusting your filters or search terms
                  </p>
                  <button 
                    onClick={() => {
                      setSelectedCategory("ALL");
                      setSearchQuery("");
                      setVeganFilterActive(false);
                      setGlutenFreeFilterActive(false);
                      setHealthyChoiceFilterActive(false);
                    }}
                    className="bg-yellow-100 hover:bg-yellow-200 text-yellow-800 px-3 py-1 rounded text-sm"
                  >
                    Clear All Filters
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Interactive Google Maps Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Restaurant Locations</h2>
            </div>

            <RestaurantMap 
              restaurants={filteredRestaurants}
              onRestaurantClick={(restaurantId) => {
                setSelectedBusinessId(restaurantId);
              }}
              className="h-64"
            />
          </section>

          {/* Map Drawer */}
          <MapDrawer 
            isOpen={isMapDrawerOpen} 
            onClose={() => setIsMapDrawerOpen(false)}
            locations={mapLocations}
            visibleLocations={filteredMapLocations}
            onMarkerClick={handleMarkerClick}
          />

          {/* Full Screen Map */}
          <FullScreenMap 
            isOpen={isFullMapOpen}
            onClose={handleCloseFullMap}
            locations={mapLocations}
            onMarkerClick={handleMarkerClick}
          />
        </main>
        </div>

      {/* User Tour */}
      <UserTour
        isActive={shouldShowTourForTab('food')}
        currentTab={currentTab}
        onComplete={completeTour}
        onSkip={skipTour}
      />
    </SwipeContainer>
    </GoogleMapsProvider>
  );
}