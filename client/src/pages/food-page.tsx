import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DietaryFilters, BusinessContact } from "@/components/dietary-filters";
import { DealCard } from "@/components/deal-card";
import { SwipeContainer } from "@/components/swipe-container";
import { useState, useCallback, useMemo } from "react";
import { Map, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { MapDrawer, Location } from "@/components/map-drawer";
import { FullScreenMap } from "@/components/full-screen-map";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";

export default function FoodPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState<number | null>(null);
  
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
        
        <main className="container mx-auto px-4 pb-20">
          {/* Breadcrumbs */}
          <div className="my-2">
            <CustomBreadcrumbs 
              items={[
                { label: 'Food' }
              ]}
            />
          </div>

          {/* Deals Section */}
          <section className="mb-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Deals of the Week</h2>
              <a href="#" className="text-sm text-primary font-medium">View All</a>
            </div>
            
            <div className="overflow-x-auto pb-2 -mx-4 px-4">
              <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                {dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    Loading deals...
                  </div>
                ) : deals.length > 0 ? (
                  deals.map((deal: any) => (
                    <DealCard key={deal.id} deal={deal} />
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
            <div className="mb-2 flex justify-between items-center">
              <h2 className="text-lg font-bold">Restaurants</h2>
              <Button 
                variant="outline" 
                size="sm" 
                className="flex items-center" 
                onClick={toggleMapDrawer}
              >
                <Map className="h-4 w-4 mr-1" />
                {isMapDrawerOpen ? "Hide Map" : "View Map"}
              </Button>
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
          
          {/* Explore Bonaire Map Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Explore Bonaire</h2>
            </div>
            
            <div className="rounded-lg overflow-hidden h-48 relative cursor-pointer" onClick={openFullMap}>
              <img 
                src="https://images.unsplash.com/photo-1582153465136-002668022c0e" 
                alt="Bonaire map"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-gray-900 to-transparent opacity-60"></div>
              <div className="absolute bottom-0 left-0 p-4 text-white">
                <h3 className="text-lg font-bold mb-1">Discover the Island</h3>
                <p className="text-sm">Find local businesses across Bonaire</p>
              </div>
              <div className="absolute top-0 right-0 p-3">
                <Button variant="default" size="sm" className="shadow-lg">
                  <Navigation className="mr-1 h-4 w-4" /> Open Full Map
                </Button>
              </div>
            </div>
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
      </SwipeContainer>
    </GoogleMapsProvider>
  );
}