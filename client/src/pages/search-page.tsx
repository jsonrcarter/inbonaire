import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BusinessCard } from "@/components/business-card";
import { Search, MapPin, Loader2 } from "lucide-react";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/use-language";

export default function SearchPage() {
  const [, navigate] = useLocation();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState("restaurants");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  
  // Debounce search query
  useEffect(() => {
    const timerId = setTimeout(() => {
      setDebouncedQuery(searchQuery);
    }, 300);
    
    return () => {
      clearTimeout(timerId);
    };
  }, [searchQuery]);
  
  // Fetch restaurants
  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch restaurants");
      return res.json();
    }
  });
  
  // Fetch shops
  const { data: shops = [], isLoading: shopsLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SHOP");
      if (!res.ok) throw new Error("Failed to fetch shops");
      return res.json();
    }
  });
  
  // Fetch services
  const { data: services = [], isLoading: servicesLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch services");
      return res.json();
    }
  });
  
  // Filter businesses based on search query
  const filterBusinesses = (businesses: any[]) => {
    if (!debouncedQuery) return businesses;
    
    return businesses.filter(business => 
      business.name.toLowerCase().includes(debouncedQuery.toLowerCase()) ||
      (business.description && business.description.toLowerCase().includes(debouncedQuery.toLowerCase())) ||
      (business.categories && business.categories.some((category: string) => 
        category.toLowerCase().includes(debouncedQuery.toLowerCase())
      ))
    );
  };
  
  const filteredRestaurants = filterBusinesses(restaurants);
  const filteredShops = filterBusinesses(shops);
  const filteredServices = filterBusinesses(services);
  
  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <AppHeader showSearch={false} showBackButton={true} title={t('common.search')} />
      
      <div className="container mx-auto px-4 pb-20">
        <div className="my-4 relative max-w-xs mx-auto">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('search.searchPlaceholder')}
            className="w-full rounded-full pl-10"
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
        </div>
        
        <Tabs defaultValue="restaurants" value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 mb-6">
            <TabsTrigger value="restaurants">{t('search.restaurants')}</TabsTrigger>
            <TabsTrigger value="shops">{t('search.shops')}</TabsTrigger>
            <TabsTrigger value="services">{t('search.services')}</TabsTrigger>
          </TabsList>
          
          <TabsContent value="restaurants">
            {restaurantsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredRestaurants.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {filteredRestaurants.map(restaurant => (
                  <BusinessCard key={restaurant.id} business={restaurant} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">{t('search.noRestaurantsFound')}</h3>
                <p className="text-muted-foreground mb-6">{t('search.adjustSearchTerms')}</p>
                <Button variant="outline" onClick={() => setSearchQuery("")}>
                  {t('search.clearSearch')}
                </Button>
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="shops">
            {shopsLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredShops.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {filteredShops.map(shop => (
                  <BusinessCard key={shop.id} business={shop} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">{t('search.noShopsFound')}</h3>
                <p className="text-muted-foreground mb-6">{t('search.adjustSearchTerms')}</p>
                <Button variant="outline" onClick={() => setSearchQuery("")}>
                  {t('search.clearSearch')}
                </Button>
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="services">
            {servicesLoading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredServices.length > 0 ? (
              <div className="grid grid-cols-2 gap-4">
                {filteredServices.map(service => (
                  <BusinessCard key={service.id} business={service} />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <Search className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">{t('search.noServicesFound')}</h3>
                <p className="text-muted-foreground mb-6">{t('search.adjustSearchTerms')}</p>
                <Button variant="outline" onClick={() => setSearchQuery("")}>
                  {t('search.clearSearch')}
                </Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
