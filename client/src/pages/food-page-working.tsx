import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DietaryFilters } from "@/components/dietary-filters";
import { DealCard } from "@/components/deal-card";
import { AnimatedLoadingScreen } from "@/components/loading-fallback";
import { useState, useCallback, useMemo } from "react";
import { Map, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';

export default function FoodPage() {
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  
  useSwipeRegistration({
    type: 'page',
    route: '/'
  });
  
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
  const toggleVeganFilter = () => setVeganFilterActive(!veganFilterActive);
  const toggleGlutenFreeFilter = () => setGlutenFreeFilterActive(!glutenFreeFilterActive);
  const toggleHealthyChoiceFilter = () => setHealthyChoiceFilterActive(!healthyChoiceFilterActive);

  // Toggle map drawer visibility
  const toggleMapDrawer = useCallback(() => setIsMapDrawerOpen(prev => !prev), []);
  const openFullMap = useCallback(() => setIsFullMapOpen(true), []);
  const handleCloseFullMap = useCallback(() => setIsFullMapOpen(false), []);

  // Restaurant categories
  const RESTAURANT_CATEGORIES = [
    { id: "LOCAL_CUISINE", label: t('food.categories.localCuisine', 'Local Cuisine') },
    { id: "FINE_DINING", label: t('food.categories.fineDining', 'Fine dining') },
    { id: "INTERNATIONAL", label: t('food.categories.international', 'International') },
    { id: "FAST_FOOD", label: t('food.categories.fastFood', 'Fast food') },
    { id: "FOOD_TRUCK", label: t('food.categories.foodTruck', 'Food truck') }
  ];

  // Filter restaurants
  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    if (searchQuery) {
      const name = typeof restaurant.name === 'string' ? restaurant.name : '';
      if (!name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    }
    
    if (selectedCategory !== "ALL" && restaurant.categories && Array.isArray(restaurant.categories)) {
      if (!restaurant.categories.includes(selectedCategory)) return false;
    }
    
    if (veganFilterActive) {
      const isVeganCertified = restaurant.isVeganCertified === true;
      const hasVeganOptions = restaurant.hasVeganOptions === true;
      const containsVeganKeywords = 
        (restaurant.name && typeof restaurant.name === 'string' && restaurant.name.toLowerCase().includes("vegan")) || 
        (restaurant.description && typeof restaurant.description === 'string' && restaurant.description.toLowerCase().includes("vegan")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && restaurant.tags.includes("vegan"));
      if (!(isVeganCertified || hasVeganOptions || containsVeganKeywords)) return false;
    }

    if (glutenFreeFilterActive) {
      const isGlutenFreeCertified = restaurant.isGlutenFreeCertified === true;
      const hasGlutenFreeOptions = restaurant.hasGlutenFreeOptions === true;
      const containsGlutenFreeKeywords = 
        (restaurant.name && typeof restaurant.name === 'string' && restaurant.name.toLowerCase().includes("gluten")) || 
        (restaurant.description && typeof restaurant.description === 'string' && restaurant.description.toLowerCase().includes("gluten")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && restaurant.tags.includes("gluten-free"));
      if (!(isGlutenFreeCertified || hasGlutenFreeOptions || containsGlutenFreeKeywords)) return false;
    }

    if (healthyChoiceFilterActive) {
      const isHealthyCertified = restaurant.isHealthyCertified === true;
      const hasHealthyOptions = restaurant.hasHealthyOptions === true;
      const containsHealthyKeywords = 
        (restaurant.name && typeof restaurant.name === 'string' && restaurant.name.toLowerCase().includes("healthy")) || 
        (restaurant.description && typeof restaurant.description === 'string' && restaurant.description.toLowerCase().includes("healthy")) ||
        (restaurant.description && typeof restaurant.description === 'string' && restaurant.description.toLowerCase().includes("organic")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("healthy") || restaurant.tags.includes("organic") || restaurant.tags.includes("fresh")));
      if (!(isHealthyCertified || hasHealthyOptions || containsHealthyKeywords)) return false;
    }
    
    return true;
  });

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader onSearch={setSearchQuery} />
      
      <main className="container mx-auto px-4 pb-20">
        {/* Advertisement Banner */}
        <section className="mt-4 mb-4">
          <AdBanner />
        </section>

        <div className="my-2">
          <CustomBreadcrumbs 
            items={[{ label: t('navigation.food') }]}
          />
        </div>

        <section className="mb-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-bold">{t('food.specialDeals', 'Special Deals')}</h2>
            <a href="/shopping" className="text-sm text-primary font-medium">{t('common.viewAll')}</a>
          </div>
          
          <div className="overflow-x-auto pb-2 -mx-4 px-4">
            <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
              {dealsLoading ? (
                <div className="w-full py-8 text-center text-muted-foreground">{t('food.loadingDeals', 'Loading deals...')}</div>
              ) : deals.length > 0 ? (
                deals.map((deal: any) => <DealCard key={deal.id} deal={deal} />)
              ) : (
                <div className="w-full py-8 text-center text-muted-foreground">{t('food.noDeals', 'No deals available at this time')}</div>
              )}
            </div>
          </div>
        </section>
        
        {/* Restaurant Filters */}
        <section className="my-4">
          <div className="mb-2">
            <h2 className="text-lg font-bold">{t('food.restaurants')}</h2>
          </div>
          
          <DietaryFilters
            veganActive={veganFilterActive}
            glutenFreeActive={glutenFreeFilterActive}
            healthyChoiceActive={healthyChoiceFilterActive}
            onToggleVegan={toggleVeganFilter}
            onToggleGlutenFree={toggleGlutenFreeFilter}
            onToggleHealthyChoice={toggleHealthyChoiceFilter}
          />
          
          <CategoryFilters 
            categories={[{ id: "ALL", label: t('common.all', 'All') }, ...RESTAURANT_CATEGORIES]}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        </section>
        
        {/* Restaurant Grid */}
        <section className="mb-6">
          {restaurantsLoading ? (
            <AnimatedLoadingScreen />
          ) : filteredRestaurants.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredRestaurants.map((restaurant: any) => (
                <BusinessCard
                  key={restaurant.id}
                  business={restaurant}
                  onViewMenu={() => {/* handleViewMenu(restaurant) */}}
                  showOrderButton={true}
                />
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 max-w-sm mx-auto">
                <h3 className="font-medium text-yellow-800 mb-2">{t('food.noRestaurantsFound', 'No restaurants found')}</h3>
                <p className="text-sm text-yellow-700 mb-3">{t('food.tryAdjustingFilters', 'Try adjusting your filters or search terms')}</p>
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
                  {t('food.clearAllFilters', 'Clear All Filters')}
                </button>
              </div>
            </div>
          )}
        </section>
        

      </main>
    </div>
  );
}