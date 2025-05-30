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
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { X } from "lucide-react";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { useAuth } from '@/hooks/use-auth';
import { useLocation } from "wouter";
import { useUserTour } from '@/hooks/use-user-tour';
import UserTour from '@/components/user-tour';
import { OrderDialog } from "@/components/order-dialog";
import { WalletIntegration } from "@/components/wallet-integration";

export default function FoodPage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { isTourActive, currentTab, shouldShowTourForTab, completeTour, skipTour } = useUserTour();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState<number | null>(null);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showAllDeals, setShowAllDeals] = useState(false);
  const [showSponsoredPopup, setShowSponsoredPopup] = useState(false);
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<any>(null);
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showWalletDialog, setShowWalletDialog] = useState(false);
  const [orderItems, setOrderItems] = useState<any[]>([]);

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

  // Handle marker click
  const handleMarkerClick = useCallback((businessId: number) => {
    setSelectedBusinessId(businessId);
  }, []);

  // Restaurant categories
  const RESTAURANT_CATEGORIES = [
    { id: "FINE_DINING", label: "Fine Dining" },
    { id: "CASUAL_DINING", label: "Casual Dining" },
    { id: "FAST_FOOD", label: "Fast Food" },
    { id: "COFFEE_SHOP", label: "Coffee & Bakery" },
    { id: "BAR_GRILL", label: "Bar & Grill" },
    { id: "FOOD_TRUCK", label: "Food Truck" },
    { id: "SEAFOOD", label: "Seafood" },
    { id: "ITALIAN", label: "Italian" },
    { id: "ASIAN", label: "Asian" },
    { id: "MEXICAN", label: "Mexican" },
    { id: "VEGETARIAN", label: "Vegetarian" },
    { id: "DESSERT", label: "Dessert" }
  ];

  // Handle view menu
  const handleViewMenu = (restaurant: any) => {
    setSelectedRestaurant(restaurant);
    setShowMenuPopup(true);
  };

  // Handle order now
  const handleOrderNow = (restaurant: any) => {
    setSelectedRestaurant(restaurant);
    setShowOrderDialog(true);
  };

  // Sample menu items for popup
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
          {/* Food Sponsored Slideshow */}
          <div className="relative rounded-lg overflow-hidden mb-6 mt-4">
            <div className="absolute top-2 right-2 z-10">
              <div className="text-xs font-medium px-2 py-1 bg-black/50 text-white rounded-sm">
                Sponsored
              </div>
            </div>

            <div className="embla" ref={emblaRef}>
              <div className="embla__container flex">
                {promotionalContent.map((promo, index) => (
                  <div
                    key={index}
                    className="embla__slide flex-none w-full relative h-40 cursor-pointer"
                    onClick={() => setShowSponsoredPopup(true)}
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
              variant="outline" 
              className="absolute left-2 top-1/2 transform -translate-y-1/2 z-10 w-8 h-8 bg-white/80 hover:bg-white"
              onClick={() => emblaApi?.scrollPrev()}
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Button 
              size="icon" 
              variant="outline" 
              className="absolute right-2 top-1/2 transform -translate-y-1/2 z-10 w-8 h-8 bg-white/80 hover:bg-white"
              onClick={() => emblaApi?.scrollNext()}
            >
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-2">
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
              <button 
                className="text-sm text-primary font-medium hover:text-primary/80 transition-colors cursor-pointer"
                onClick={() => {
                  setShowSponsoredPopup(true);
                }}
              >
                View Deals
              </button>
            </div>

            <div className={`transition-all duration-300 ${showAllDeals ? 'pb-4' : 'overflow-x-auto pb-2 -mx-4 px-4'}`}>
              <div className={showAllDeals ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' : 'flex space-x-3'} style={!showAllDeals ? { minWidth: "max-content" } : {}}>
                {dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    Loading deals...
                  </div>
                ) : deals.length > 0 ? (
                  (showAllDeals ? deals : deals.slice(0, 3)).map((deal: any) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                      onClick={() => setShowSponsoredPopup(true)}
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

          {/* Dietary Filters */}
          <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
            <Button
              variant={veganFilterActive ? "default" : "outline"}
              size="sm"
              onClick={toggleVeganFilter}
              className="whitespace-nowrap bg-green-500 hover:bg-green-600 text-white"
            >
              Vegan
            </Button>
            <Button
              variant={glutenFreeFilterActive ? "default" : "outline"}
              size="sm"
              onClick={toggleGlutenFreeFilter}
              className="whitespace-nowrap bg-yellow-500 hover:bg-yellow-600 text-white"
            >
              Gluten-Free
            </Button>
            <Button
              variant={healthyChoiceFilterActive ? "default" : "outline"}
              size="sm"
              onClick={toggleHealthyChoiceFilter}
              className="whitespace-nowrap bg-purple-500 hover:bg-purple-600 text-white"
            >
              Healthy Choice
            </Button>
          </div>

          {/* Category Filters */}
          <CategoryFilters 
            categories={[
              { id: "ALL", label: "All" },
              ...RESTAURANT_CATEGORIES
            ]}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />

          {/* Restaurants Section */}
          <section className="mb-6" data-restaurants-section>
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Restaurants</h2>
            </div>

            {restaurantsLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {[...Array(8)].map((_, index) => (
                  <div key={index} className="animate-pulse">
                    <div className="bg-gray-300 dark:bg-gray-700 rounded-lg h-48 mb-2"></div>
                    <div className="bg-gray-300 dark:bg-gray-700 rounded h-4 mb-1"></div>
                    <div className="bg-gray-300 dark:bg-gray-700 rounded h-3 w-3/4"></div>
                  </div>
                ))}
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
        </main>

        {/* Menu Popup Dialog */}
        <Dialog open={showMenuPopup} onOpenChange={setShowMenuPopup}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center justify-between">
                {selectedRestaurant?.name} Menu
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowMenuPopup(false)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </DialogTitle>
            </DialogHeader>
            
            <div className="space-y-4">
              {sampleMenuItems.map((item) => (
                <div key={item.id} className="border rounded-lg p-4">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold">{item.name}</h3>
                    <span className="font-bold text-lg">${item.price.toFixed(2)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mb-2">{item.description}</p>
                  
                  <div className="flex gap-2 mb-2">
                    {item.isVegan && (
                      <Badge variant="outline" className="bg-green-100 text-green-800">
                        Vegan
                      </Badge>
                    )}
                    {item.isGlutenFree && (
                      <Badge variant="outline" className="bg-yellow-100 text-yellow-800">
                        GF
                      </Badge>
                    )}
                    {item.isHealthy && (
                      <Badge variant="outline" className="bg-purple-100 text-purple-800">
                        Healthy
                      </Badge>
                    )}
                  </div>
                  
                  <Badge variant="secondary" className="text-xs">
                    {item.category}
                  </Badge>
                </div>
              ))}
              
              <div className="mt-6 pt-4 border-t border-border">
                <div className="flex gap-2">
                  <Button 
                    className="flex-1" 
                    onClick={() => {
                      setShowMenuPopup(false);
                      navigate(`/business/${selectedRestaurant?.id}`);
                    }}
                  >
                    Visit Page
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setShowMenuPopup(false);
                      handleOrderNow(selectedRestaurant);
                    }}
                  >
                    Order Now
                  </Button>
                </div>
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
          restaurant={selectedRestaurant}
          onPlaceOrder={(orderData) => {
            console.log('Order placed:', orderData);
            setShowOrderDialog(false);
            setShowWalletDialog(true);
          }}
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
    </SwipeContainer>
  );
}