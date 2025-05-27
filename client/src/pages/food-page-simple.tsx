import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { useState } from "react";

export default function FoodPageSimple() {
  const [searchQuery, setSearchQuery] = useState("");
  
  // Fetch restaurants directly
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
      
      <main className="container mx-auto px-4 py-6">
        {/* Status */}
        <div className="bg-green-100 border border-green-300 rounded p-3 mb-6">
          <p className="text-green-800 font-medium">
            Food Tab Status: {isLoading ? 'Loading...' : `${restaurants.length} restaurants found`}
          </p>
        </div>

        {/* Title */}
        <h1 className="text-2xl font-bold mb-6">Restaurants in Bonaire</h1>

        {/* Loading */}
        {isLoading && (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
            <p>Loading restaurants...</p>
          </div>
        )}

        {/* Restaurants Grid */}
        {!isLoading && filteredRestaurants.length > 0 && (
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
        )}

        {/* No Results */}
        {!isLoading && filteredRestaurants.length === 0 && (
          <div className="text-center py-8">
            <h3 className="text-lg font-semibold mb-2">No restaurants found</h3>
            <p className="text-muted-foreground">Try a different search term</p>
          </div>
        )}

        {/* Raw Data Debug */}
        <div className="mt-8 p-4 bg-gray-100 rounded">
          <h3 className="font-bold mb-2">Debug Info:</h3>
          <p>Total restaurants: {restaurants.length}</p>
          <p>After filter: {filteredRestaurants.length}</p>
          <p>Search query: "{searchQuery}"</p>
          {restaurants.length > 0 && (
            <div className="mt-2">
              <p className="font-medium">First restaurant:</p>
              <pre className="text-xs bg-white p-2 rounded overflow-auto">
                {JSON.stringify(restaurants[0], null, 2)}
              </pre>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}