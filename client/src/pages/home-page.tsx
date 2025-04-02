import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { TabNavigation } from "@/components/tab-navigation";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { DealCard } from "@/components/deal-card";
import { useState } from "react";
import { Sliders, Map } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RESTAURANT_CATEGORIES } from "@/lib/utils/constants";

export default function HomePage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  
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
  
  // Filter restaurants based on search query and selected category
  const filteredRestaurants = restaurants.filter(restaurant => {
    // Filter by search query
    if (searchQuery && !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    
    // Filter by category
    if (selectedCategory !== "ALL" && !restaurant.categories.includes(selectedCategory)) {
      return false;
    }
    
    return true;
  });
  
  return (
    <div className="pb-20">
      <AppHeader onSearch={setSearchQuery} />
      <TabNavigation />
      
      <main className="container mx-auto px-4 pb-20">
        {/* Deals Section */}
        <section className="mt-4">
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
                deals.map(deal => (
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
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-lg font-bold">Restaurants</h2>
            <Button variant="ghost" size="sm" className="text-primary">
              <Sliders className="mr-1 h-4 w-4" /> Filters
            </Button>
          </div>
          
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
        <section className="grid grid-cols-2 gap-4 mb-6">
          {restaurantsLoading ? (
            <div className="col-span-2 py-8 text-center text-muted-foreground">
              Loading restaurants...
            </div>
          ) : filteredRestaurants.length > 0 ? (
            filteredRestaurants.map(restaurant => (
              <BusinessCard key={restaurant.id} business={restaurant} />
            ))
          ) : (
            <div className="col-span-2 py-8 text-center text-muted-foreground">
              No restaurants found for your search
            </div>
          )}
        </section>
        
        {/* Explore Bonaire Map Section */}
        <section className="mb-12">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-bold">Explore Bonaire</h2>
            <Button variant="ghost" size="sm" className="text-primary">
              <Map className="mr-1 h-4 w-4" /> View Map
            </Button>
          </div>
          
          <div className="rounded-lg overflow-hidden h-48 relative">
            <img 
              src="https://images.unsplash.com/photo-1582153465136-002668022c0e" 
              alt="Bonaire map"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-gray-900 to-transparent opacity-50"></div>
            <div className="absolute bottom-0 left-0 p-4 text-white">
              <h3 className="text-lg font-bold mb-1">Discover the Island</h3>
              <p className="text-sm">Find local businesses across Bonaire</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
