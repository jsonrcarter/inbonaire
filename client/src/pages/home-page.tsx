import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { VeganFilter } from "@/components/vegan-filter";
import { DealCard } from "@/components/deal-card";
import { AdBanner } from "@/components/ad-banner";
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Map } from "lucide-react";
import { RESTAURANT_CATEGORIES } from "@/lib/utils/constants";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { formatCategory } from "@/lib/utils/constants";
import { useLocation } from "wouter";
import { useLanguage } from '@/hooks/use-language';
import { MapDrawer, Location } from "@/components/map-drawer";
import { GoogleMapsProvider } from "@/components/google-maps-provider";

export default function HomePage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();

  useEffect(() => {
    if (user?.role === "BUSINESS") {
      navigate("/business-dashboard");
    }
  }, [navigate, user]);

  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [isMapDrawerOpen, setIsMapDrawerOpen] = useState(false);

  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch restaurants");
      return res.json();
    }
  });

  const { data: deals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals"],
    queryFn: async () => {
      const res = await fetch("/api/deals");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  const { data: mapData = [] } = useQuery({
    queryKey: ["/api/businesses/map-locations", { type: "RESTAURANT" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses/map-locations?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch map locations");
      return res.json();
    }
  });

  const mapLocations: Location[] = useMemo(() => {
    return (mapData as any[])
      .map((b: any) => {
        const lat = parseFloat(b.latitude);
        const lng = parseFloat(b.longitude);
        if (isNaN(lat) || isNaN(lng)) return null;
        return {
          id: b.id,
          name: b.name,
          position: { lat, lng },
          imageUrl: b.imageUrl ?? undefined,
          logoUrl: b.logoUrl ?? undefined,
          address: b.address ?? undefined,
          description: b.description ?? undefined,
          slug: b.slug ?? undefined,
        } as Location;
      })
      .filter((l): l is Location => l !== null);
  }, [mapData]);

  const toggleVeganFilter = () => setVeganFilterActive(!veganFilterActive);

  const toggleMapDrawer = useCallback(() => {
    setIsMapDrawerOpen(prev => !prev);
  }, []);

  const handleBusinessClick = useCallback((businessId: number, slug?: string) => {
    navigate(slug ? `/business/${slug}` : `/business/${businessId}`);
    setIsMapDrawerOpen(false);
  }, [navigate]);

  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    if (searchQuery && !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }
    if (selectedCategory !== "ALL" && !restaurant.categories?.includes(selectedCategory)) {
      return false;
    }
    if (veganFilterActive) {
      const hasVeganOptions =
        (restaurant.name && restaurant.name.toLowerCase().includes("vegan")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("vegan"));
      if (!hasVeganOptions) return false;
    }
    return true;
  });

  return (
    <div className="pb-20">
      <AppHeader onSearch={setSearchQuery} />

      <main className="container mx-auto px-4 pb-20">
        <div className="my-2">
          <CustomBreadcrumbs
            items={[{ label: t('home.food', 'Food') }]}
          />
        </div>

        <section className="mt-2 mb-4">
          <AdBanner />
        </section>

        <section className="mb-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-lg font-bold">{t('home.dealsOfTheWeek', 'Deals of the Week')}</h2>
            <a href="/shopping" className="text-sm text-primary font-medium">{t('common.viewAll', 'View All')}</a>
          </div>

          <div className="overflow-x-auto pb-2 -mx-4 px-4">
            <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
              {dealsLoading ? (
                <div className="w-full py-8 text-center text-muted-foreground">
                  {t('home.loadingDeals', 'Loading deals...')}
                </div>
              ) : deals.length > 0 ? (
                deals.map((deal: any) => (
                  <DealCard key={deal.id} deal={deal} />
                ))
              ) : (
                <div className="w-full py-8 text-center text-muted-foreground">
                  {t('home.noDeals', 'No deals available at this time')}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="my-4">
          <div className="mb-2 flex justify-between items-center">
            <h2 className="text-lg font-bold">{t('home.restaurants', 'Restaurants')}</h2>
            <div className="flex items-center space-x-2">
              <VeganFilter
                isActive={veganFilterActive}
                onClick={toggleVeganFilter}
              />
              <Button
                variant={isMapDrawerOpen ? "default" : "outline"}
                size="sm"
                className="flex items-center gap-1"
                onClick={toggleMapDrawer}
              >
                <Map className="h-4 w-4" />
                {t('home.viewMap', 'View Map')}
                {mapLocations.length > 0 && (
                  <Badge variant={isMapDrawerOpen ? "secondary" : "outline"} className="ml-1 h-4 px-1 text-[10px]">
                    {mapLocations.length}
                  </Badge>
                )}
              </Button>
            </div>
          </div>

          <CategoryFilters
            categories={[
              { id: "ALL", label: t('home.all', 'All') },
              ...RESTAURANT_CATEGORIES
            ]}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
          />
        </section>

        <section className="mb-6">
          {restaurantsLoading ? (
            <div className="py-8 text-center text-muted-foreground">
              {t('home.loadingRestaurants', 'Loading restaurants...')}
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
            <div className="py-8 text-center text-muted-foreground">
              {t('home.noRestaurantsFound', 'No restaurants found for your search')}
            </div>
          )}
        </section>
      </main>

      <GoogleMapsProvider>
        <MapDrawer
          isOpen={isMapDrawerOpen}
          onClose={() => setIsMapDrawerOpen(false)}
          locations={mapLocations}
          onBusinessClick={handleBusinessClick}
        />
      </GoogleMapsProvider>
    </div>
  );
}
