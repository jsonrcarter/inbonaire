import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { VeganFilter } from "@/components/vegan-filter";
import { DealCard } from "@/components/deal-card";
import { AdBanner } from "@/components/ad-banner";
import { FeaturedBusinessesCarousel } from "@/components/featured-businesses-carousel";
import { QuickFavorites } from "@/components/quick-favorites";
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Sliders, Map, Navigation, Search, MapPin, Filter, ChefHat } from "lucide-react";
import { RESTAURANT_CATEGORIES } from "@/lib/utils/constants";

import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { formatCategory } from "@/lib/utils/constants";
import { useLocation } from "wouter";

export default function HomePage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  // Redirect based on user type
  useEffect(() => {
    if (user?.role === "BUSINESS") {
      navigate("/business-dashboard");
    }
    // Remove automatic redirect to /food to prevent 404 errors
  }, [navigate, user]);

  // These states would only be used if the redirect fails
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);
  const [isFullMapOpen, setIsFullMapOpen] = useState(false);
  const [selectedBusinessId, setSelectedBusinessId] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Get user location for distance calculations
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.warn('Geolocation error:', error);
          // Default to Bonaire center coordinates
          setUserLocation({
            lat: 12.1784,
            lng: -68.2385
          });
        }
      );
    } else {
      // Default to Bonaire center coordinates
      setUserLocation({
        lat: 12.1784,
        lng: -68.2385
      });
    }
  }, []);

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

  // Toggle vegan filter
  const toggleVeganFilter = () => {
    setVeganFilterActive(!veganFilterActive);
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

  // Filter restaurants based on search query, selected category, and vegan filter
  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    // Filter by search query
    if (searchQuery && !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // Filter by category
    if (selectedCategory !== "ALL" && !restaurant.categories.includes(selectedCategory)) {
      return false;
    }

    // Filter vegan options (for demonstration, we'll use a simple check if name or description contains "vegan")
    if (veganFilterActive) {
      const hasVeganOptions = 
        (restaurant.name && restaurant.name.toLowerCase().includes("vegan")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("vegan"));
      if (!hasVeganOptions) {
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
      <div className="pb-20">
        <AppHeader onSearch={setSearchQuery} />

        <main className="container mx-auto px-4 pb-20">
          {/* Enhanced Search Bar with Location */}
          <section className="my-4">
            <div className="relative">
              <div className="flex items-center space-x-2 bg-card border border-border rounded-lg p-3">
                <Search className="h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Search restaurants, cuisines, or dishes..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="border-0 bg-transparent focus-visible:ring-0 text-base"
                />
                <div className="flex items-center space-x-2">
                  {userLocation && (
                    <Button variant="ghost" size="sm" className="text-muted-foreground">
                      <MapPin className="h-4 w-4 mr-1" />
                      Bonaire
                    </Button>
                  )}
                  <Button variant="ghost" size="sm">
                    <Filter className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* Ad Banner */}
          <section className="mb-6">
            <AdBanner />
          </section>

          {/* Quick Favorites Section */}
          <QuickFavorites className="mb-6" />

          {/* Featured Businesses Carousel */}
          <FeaturedBusinessesCarousel className="mb-6" />

          {/* Deals of the Week Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">Deals of the Week</h2>
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => navigate('/food')}
                className="text-primary hover:text-primary/80"
              >
                View All
              </Button>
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
                  <Card className="p-6 text-center min-w-[300px]">
                    <div className="space-y-2">
                      <h3 className="font-medium">No active deals</h3>
                      <p className="text-sm text-muted-foreground">
                        Check back soon for exciting offers from local businesses!
                      </p>
                    </div>
                  </Card>
                )}
              </div>
            </div>
          </section>

          {/* Restaurant Filters */}
          <section className="my-4">
            <div className="mb-2 flex justify-between items-center">
              <h2 className="text-lg font-bold">Restaurants</h2>
              <div className="flex items-center space-x-2">
                <VeganFilter 
                  isActive={veganFilterActive}
                  onClick={toggleVeganFilter}
                />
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

          {/* Local Restaurants Grid */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-bold">Local Restaurants</h2>
              <div className="flex items-center space-x-2">
                <VeganFilter 
                  isActive={veganFilterActive}
                  onClick={toggleVeganFilter}
                />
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
            </div>

            <CategoryFilters 
              categories={[
                { id: "ALL", label: "All" },
                ...RESTAURANT_CATEGORIES
              ]}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
            />

            <div className="mt-4">
              {restaurantsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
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
                      userLocation={userLocation || undefined}
                    />
                  ))}
                </div>
              ) : (
                <Card className="p-8 text-center">
                  <div className="space-y-3">
                    <ChefHat className="h-12 w-12 mx-auto text-muted-foreground" />
                    <h3 className="font-medium">No restaurants found</h3>
                    <p className="text-sm text-muted-foreground">
                      {searchQuery ? `No results for "${searchQuery}"` : 'Try adjusting your filters or search for different cuisines'}
                    </p>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedCategory("ALL");
                        setVeganFilterActive(false);
                      }}
                    >
                      Clear Filters
                    </Button>
                  </div>
                </Card>
              )}
            </div>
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


        </main>
      </div>
  );
}