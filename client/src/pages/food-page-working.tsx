import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DietaryFilters } from "@/components/dietary-filters";
import { DealCard } from "@/components/deal-card";
import { useState, useCallback, useMemo } from "react";
import { Map, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";

export default function FoodPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  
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
    { id: "FINE_DINING", label: "Fine Dining" },
    { id: "CASUAL", label: "Casual" },
    { id: "FAST_FOOD", label: "Fast Food" },
    { id: "SEAFOOD", label: "Seafood" },
    { id: "INTERNATIONAL", label: "International" },
    { id: "LOCAL", label: "Local Cuisine" },
    { id: "CAFE", label: "Cafe" },
    { id: "BAR", label: "Bar & Grill" }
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
{/* Temporarily commented out to isolate .contains error
      <AppHeader onSearch={setSearchQuery} />
*/}
      
      <main className="container mx-auto px-4 pb-20">
{/* Temporarily commented out to isolate .contains error
        <div className="my-2">
          <CustomBreadcrumbs 
            items={[{ label: 'Food' }]}
          />
        </div>
*/}

{/* Temporarily commented out Deals section to isolate .contains error
        <section className="mb-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-bold">Deals of the Week</h2>
            <a href="#" className="text-sm text-primary font-medium">View All</a>
          </div>
          
          <div className="overflow-x-auto pb-2 -mx-4 px-4">
            <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
              {dealsLoading ? (
                <div className="w-full py-8 text-center text-muted-foreground">Loading deals...</div>
              ) : deals.length > 0 ? (
                deals.map((deal: any) => <DealCard key={deal.id} deal={deal} />)
              ) : (
                <div className="w-full py-8 text-center text-muted-foreground">No deals available at this time</div>
              )}
            </div>
          </div>
        </section>
*/}
        
        {/* Restaurant Filters */}
        <section className="my-4">
          <div className="mb-2 flex justify-between items-center">
            <h2 className="text-lg font-bold">Restaurants</h2>
            <Button variant="outline" size="sm" className="flex items-center" onClick={toggleMapDrawer}>
              <Map className="h-4 w-4 mr-1" />
              {isMapDrawerOpen ? "Hide Map" : "View Map"}
            </Button>
          </div>
          
{/* Temporarily commented out to isolate .contains error 
          <DietaryFilters
            veganActive={veganFilterActive}
            glutenFreeActive={glutenFreeFilterActive}
            healthyChoiceActive={healthyChoiceFilterActive}
            onToggleVegan={toggleVeganFilter}
            onToggleGlutenFree={toggleGlutenFreeFilter}
            onToggleHealthyChoice={toggleHealthyChoiceFilter}
          />
*/}
          
{/* Temporarily commented out to isolate .contains error
          <CategoryFilters 
            categories={[{ id: "ALL", label: "All" }, ...RESTAURANT_CATEGORIES]}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
*/}
        </section>
        
        {/* Restaurant Grid */}
        <section className="mb-6">
          {restaurantsLoading ? (
            <div className="py-8 text-center text-muted-foreground">Loading restaurants...</div>
          ) : filteredRestaurants.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {/* Temporarily commented out BusinessCard to isolate .contains error */}
              {filteredRestaurants.map((restaurant: any) => (
                <div key={restaurant.id} className="p-4 border rounded-lg">
                  <h3 className="font-semibold">{restaurant.name}</h3>
                  <p className="text-sm text-gray-600">{restaurant.description}</p>
                  <p className="text-xs text-gray-500">Restaurant placeholder</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 max-w-sm mx-auto">
                <h3 className="font-medium text-yellow-800 mb-2">No restaurants found</h3>
                <p className="text-sm text-yellow-700 mb-3">Try adjusting your filters or search terms</p>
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
        

      </main>
    </div>
  );
}