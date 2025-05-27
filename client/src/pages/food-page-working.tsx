import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { useState } from "react";

export default function FoodPage() {
  const [searchQuery, setSearchQuery] = useState("");
  
  const { data: restaurants = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }], 
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch restaurants");
      return res.json();
    }
  });

  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    if (searchQuery && !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-background">
      <AppHeader onSearch={setSearchQuery} />
      
      <main className="container mx-auto px-4 py-6 pb-20">
        <h1 className="text-2xl font-bold mb-6">Restaurants in Bonaire</h1>

        {isLoading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p>Loading restaurants...</p>
          </div>
        ) : filteredRestaurants.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
          <div className="text-center py-8">
            <h3 className="text-lg font-semibold mb-2">No restaurants found</h3>
            <p className="text-muted-foreground">Try a different search term</p>
          </div>
        )}
      </main>
    </div>
  );
}