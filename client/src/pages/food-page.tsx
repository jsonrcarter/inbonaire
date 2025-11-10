import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DealCard } from "@/components/deal-card";
import { DietaryFilters } from "@/components/dietary-filters";

import { LoadingSkeleton, ErrorFallback } from "@/components/loading-skeleton";
import React, { useState, useCallback, useEffect } from "react";
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X } from "lucide-react";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { useAuth } from '@/hooks/use-auth';
import { useLocation } from "wouter";
import { useUserTour } from '@/hooks/use-user-tour';
import UserTour from '@/components/user-tour';
import { OrderDialog } from "@/components/order-dialog";
import { WalletIntegration } from "@/components/wallet-integration";
import { RestaurantMap } from "@/components/restaurant-map";
import { useLocation as useUserLocation } from "@/hooks/use-location";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Search } from "lucide-react";

export default function FoodPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { currentLocation } = useUserLocation();
  const { shouldShowTourForTab, completeTour, skipTour, currentTab } = useUserTour();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showSponsoredPopup, setShowSponsoredPopup] = useState(false);
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<any>(null);
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showWalletDialog, setShowWalletDialog] = useState(false);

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

  // Handle view menu functionality - shows menu in popup
  const handleViewMenu = (restaurant: any) => {
    setSelectedRestaurant(restaurant);
    setShowMenuPopup(true);
  };

  // Handle order now
  const handleOrderNow = (restaurant: any) => {
    setSelectedRestaurant(restaurant);
    setShowOrderDialog(true);
  };

  // Toggle dietary filters
  const toggleVeganFilter = () => setVeganFilterActive(!veganFilterActive);
  const toggleGlutenFreeFilter = () => setGlutenFreeFilterActive(!glutenFreeFilterActive);
  const toggleHealthyChoiceFilter = () => setHealthyChoiceFilterActive(!healthyChoiceFilterActive);

  // Auto-scroll for sponsored slideshow
  useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 10000);

      return () => clearInterval(intervalId);
    }
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Restaurant categories with icons
  const RESTAURANT_CATEGORIES = [
    { id: "LOCAL_CUISINE", label: "Local Cuisine", icon: "🌴" },
    { id: "FINE_DINING", label: "Fine dining", icon: "🍽️" },
    { id: "INTERNATIONAL", label: "International", icon: "🌎" },
    { id: "FAST_FOOD", label: "Fast food", icon: "🍔" },
    { id: "FOOD_TRUCK", label: "Food truck", icon: "🚚" },
    { id: "SEAFOOD", label: "Seafood", icon: "🦞" },
    { id: "ITALIAN", label: "Italian", icon: "🍝" },
    { id: "ASIAN", label: "Asian", icon: "🍜" },
    { id: "MEXICAN", label: "Mexican", icon: "🌮" }
  ];

  // Sample menu items for popup (fallback if no real menu available)
  const sampleMenuItems = [
    {
      id: 1,
      name: "Grilled Fish Special",
      description: "Fresh local fish grilled to perfection with island spices",
      price: 28.00,
      category: "Main Course",
      isVegan: false,
      isGlutenFree: true,
      isHealthy: true
    },
    {
      id: 2,
      name: "Caribbean Lobster",
      description: "Lobster tail with garlic butter and coconut rice",
      price: 45.00,
      category: "Seafood",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false
    },
    {
      id: 3,
      name: "Vegan Paradise Bowl",
      description: "Fresh vegetables, quinoa, and tropical fruits",
      price: 22.00,
      category: "Vegan",
      isVegan: true,
      isGlutenFree: true,
      isHealthy: true
    },
    {
      id: 4,
      name: "Island BBQ Ribs",
      description: "Slow-cooked ribs with house-made BBQ sauce",
      price: 32.00,
      category: "Main Course",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false
    },
    {
      id: 5,
      name: "Tropical Fruit Salad",
      description: "Fresh seasonal fruits with mint and lime",
      price: 12.00,
      category: "Dessert",
      isVegan: true,
      isGlutenFree: true,
      isHealthy: true
    },
    {
      id: 6,
      name: "Coconut Shrimp",
      description: "Crispy coconut-crusted shrimp with mango sauce",
      price: 24.00,
      category: "Appetizer",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false
    }
  ];

  // Filter restaurants based on category, search query, and dietary preferences
  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    // Category filter
    if (selectedCategory !== "ALL" && 
        (!restaurant.categories || !restaurant.categories.includes(selectedCategory))) {
      return false;
    }

    // Search filter
    if (searchQuery && 
        !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !restaurant.description?.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // Vegan filter
    if (veganFilterActive) {
      const isVeganCertified = restaurant.isVeganCertified;
      const hasVeganOptions = restaurant.hasVeganOptions;
      const containsVeganKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("vegan")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("vegan")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("plant")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("vegan") || restaurant.tags.includes("plant-based") || restaurant.tags.includes("vegetarian")));

      if (!(isVeganCertified || hasVeganOptions || containsVeganKeywords)) {
        return false;
      }
    }

    // Gluten-free filter
    if (glutenFreeFilterActive) {
      const isGlutenFreeCertified = restaurant.isGlutenFreeCertified;
      const hasGlutenFreeOptions = restaurant.hasGlutenFreeOptions;
      const containsGlutenFreeKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("gluten")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("gluten")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("celiac")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("gluten-free") || restaurant.tags.includes("celiac-friendly")));

      if (!(isGlutenFreeCertified || hasGlutenFreeOptions || containsGlutenFreeKeywords)) {
        return false;
      }
    }

    // Healthy choice filter
    if (healthyChoiceFilterActive) {
      const isHealthyCertified = restaurant.isHealthyCertified;
      const hasHealthyOptions = restaurant.hasHealthyOptions;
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

  // Promotional content
  const promotionalContent = [
    {
      id: 1,
      title: "Weekend Seafood Special",
      description: "Fresh lobster and fish specials all weekend long",
      imageUrl: "/api/placeholder/400/200",
      businessName: "Ocean View Restaurant"
    },
    {
      id: 2,
      title: "Happy Hour Daily",
      description: "50% off cocktails and appetizers 4-6 PM",
      imageUrl: "/api/placeholder/400/200",
      businessName: "Sunset Bar & Grill"
    }
  ];

  return (
    <div>
      <div className="pb-20 bg-background text-foreground">
        <AppHeader onSearch={setSearchQuery} />

        {/* Search Section - Positioned to right corner */}
        <section className="container mx-auto px-4 mt-4">
          <div className="flex justify-end">
            <div className="relative w-[150px]">
              <Input
                type="text"
                placeholder="Search for restaurants..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-4 rounded-full shadow-md w-full"
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            </div>
          </div>
        </section>

        <main className="w-[93%] max-w-full mx-auto px-4 pb-24">
          {/* Advertisement Banner */}
          <section className="mt-4">
            <AdBanner />
          </section>

          <div className="mb-2">
            <CustomBreadcrumbs 
              items={[
                { label: 'Food' }
              ]}
            />
          </div>

          {/* Deals Section - Updated button text */}
          <section className="mb-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Special Deals</h2>
            </div>

            <div className="overflow-x-auto pb-2 -mx-4 px-4">
              <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                {dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    Loading deals...
                  </div>
                ) : deals.length > 0 ? (
                  deals.slice(0, 3).map((deal: any) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                    />
                  ))
                ) : (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    No deals available at the moment
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Dietary Filters - Color coded as requested */}
          <DietaryFilters 
            veganActive={veganFilterActive}
            glutenFreeActive={glutenFreeFilterActive}
            healthyChoiceActive={healthyChoiceFilterActive}
            onToggleVegan={toggleVeganFilter}
            onToggleGlutenFree={toggleGlutenFreeFilter}
            onToggleHealthyChoice={toggleHealthyChoiceFilter}
          />

          {/* Category Filters - Matching Services sub-tabs style with square buttons */}
          <div className="mb-4">
            <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="w-full">
              <TabsList className="grid grid-cols-5 mb-4 h-auto gap-2 bg-transparent p-0">
                <TabsTrigger 
                  value="ALL" 
                  className="flex items-center justify-center gap-1 data-[state=active]:text-white data-[state=active]:font-semibold transition-all duration-300 whitespace-nowrap rounded-md h-10" 
                  style={{ 
                    backgroundColor: selectedCategory === "ALL" ? '#FFA600' : 'rgba(255, 166, 0, 0.1)',
                    color: selectedCategory === "ALL" ? 'white' : 'inherit'
                  }}
                >
                  <span className="text-base">🍴</span>
                  All
                </TabsTrigger>
                {RESTAURANT_CATEGORIES.slice(0, 4).map((category) => (
                  <TabsTrigger 
                    key={category.id}
                    value={category.id} 
                    className="flex items-center justify-center gap-1 data-[state=active]:text-white data-[state=active]:font-semibold transition-all duration-300 whitespace-nowrap rounded-md h-10" 
                    style={{ 
                      backgroundColor: selectedCategory === category.id ? '#FFA600' : 'rgba(255, 166, 0, 0.1)',
                      color: selectedCategory === category.id ? 'white' : 'inherit'
                    }}
                  >
                    <span className="text-base">{category.icon}</span>
                    {category.label}
                  </TabsTrigger>
                ))}
              </TabsList>
              
              {/* Second row for remaining categories */}
              {RESTAURANT_CATEGORIES.length > 4 && (
                <TabsList className="grid grid-cols-4 gap-2 bg-transparent p-0">
                  {RESTAURANT_CATEGORIES.slice(4).map((category) => (
                    <TabsTrigger 
                      key={category.id}
                      value={category.id} 
                      className="flex items-center justify-center gap-1 data-[state=active]:text-white data-[state=active]:font-semibold transition-all duration-300 whitespace-nowrap rounded-md h-10" 
                      style={{ 
                        backgroundColor: selectedCategory === category.id ? '#FFA600' : 'rgba(255, 166, 0, 0.1)',
                        color: selectedCategory === category.id ? 'white' : 'inherit'
                      }}
                    >
                      <span className="text-base">{category.icon}</span>
                      {category.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              )}
            </Tabs>
          </div>

          {/* Restaurants Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Restaurants</h2>
            </div>

            {restaurantsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                <LoadingSkeleton type="card" rows={8} />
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
                    onViewMenu={handleViewMenu}
                    showOrderButton={true}
                  />
                ))}
              </div>
            ) : (
              <div className="py-8 text-center">
                <p className="text-muted-foreground mb-4">No restaurants found matching your criteria</p>
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setSelectedCategory("ALL");
                    setSearchQuery("");
                    setVeganFilterActive(false);
                    setGlutenFreeFilterActive(false);
                    setHealthyChoiceFilterActive(false);
                  }}
                >
                  Clear Filters
                </Button>
              </div>
            )}
          </section>

          {/* Interactive Restaurant Map */}
          <section className="mt-8 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold">Restaurant Locations</h2>
              <Badge variant="outline" className="text-xs">
                {filteredRestaurants.length} nearby
              </Badge>
            </div>

            <RestaurantMap 
              restaurants={filteredRestaurants}
              userLocation={currentLocation ? {
                lat: currentLocation.coordinates.lat,
                lng: currentLocation.coordinates.lng
              } : undefined}
              className="rounded-lg shadow-md"
            />
          </section>
        </main>

        {/* Menu Popup Dialog - Shows full menu vertically when View Menu is clicked */}
        <Dialog open={showMenuPopup} onOpenChange={setShowMenuPopup}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
            <DialogHeader className="pb-4 border-b">
              <DialogTitle className="text-xl font-bold">
                {selectedRestaurant?.name} - Full Menu
              </DialogTitle>
              <p className="text-sm text-muted-foreground">
                Browse our complete selection of dishes
              </p>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {sampleMenuItems.map((item) => (
                <div key={item.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card">
                  <div className="flex justify-between items-start gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <h3 className="font-semibold text-lg">{item.name}</h3>
                        <Badge variant="secondary" className="text-xs">
                          {item.category}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-3 leading-relaxed">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {item.isVegan && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                            🌱 Vegan
                          </Badge>
                        )}
                        {item.isGlutenFree && (
                          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                            🌾 Gluten Free
                          </Badge>
                        )}
                        {item.isHealthy && (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">
                            💚 Healthy Choice
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex-shrink-0 text-right">
                      <span className="font-bold text-xl text-primary">
                        ${item.price.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4 border-t mt-auto">
              <div className="flex gap-3">
                <Button 
                  variant="outline"
                  className="flex-1" 
                  onClick={() => setShowMenuPopup(false)}
                >
                  Close
                </Button>
                <Button 
                  className="flex-1" 
                  onClick={() => {
                    setShowMenuPopup(false);
                    navigate(`/business/${selectedRestaurant?.id}`);
                  }}
                >
                  Visit Restaurant Page
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Sponsored Content Popup */}
        <Dialog open={showSponsoredPopup} onOpenChange={setShowSponsoredPopup}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Special Offers & Deals</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {deals.map((deal: any) => (
                <div key={deal.id} className="border rounded-lg p-4">
                  <h3 className="font-semibold mb-2">{deal.title}</h3>
                  <p className="text-sm text-muted-foreground mb-2">{deal.description}</p>
                  <div className="flex justify-between items-center">
                    <Badge variant="secondary">{deal.businessName}</Badge>
                    <Button size="sm">View Details</Button>
                  </div>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>

        {/* Order Dialog */}
        <OrderDialog
          open={showOrderDialog}
          onClose={() => setShowOrderDialog(false)}
          businessId={selectedRestaurant?.id || 0}
          businessName={selectedRestaurant?.name || ""}
        />

        {/* Wallet Integration */}
        <WalletIntegration
          open={showWalletDialog}
          onClose={() => setShowWalletDialog(false)}
          onBalanceUpdate={(newBalance) => {
            console.log('Wallet balance updated:', newBalance);
          }}
        />
      </div>

      {/* User Tour */}
      <UserTour
        isActive={shouldShowTourForTab('food')}
        currentTab={currentTab}
        onComplete={completeTour}
        onSkip={skipTour}
      />
    </div>
  );
}