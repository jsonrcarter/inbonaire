import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState } from "react";
import { Sliders, MapPin, Clock, Beer, Store, RefreshCcw, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

export default function ShoppingPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Fetch shops
  const { data: shops = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SHOP");
      if (!res.ok) throw new Error("Failed to fetch shops");
      return res.json();
    }
  });
  
  // Fetch bars and restaurants with happy hours
  const { data: happyHourEvents = [], isLoading: happyHourLoading } = useQuery({
    queryKey: ["/api/events", { category: "Happy Hour" }],
    queryFn: async () => {
      const res = await fetch("/api/events?category=Happy%20Hour");
      if (!res.ok) throw new Error("Failed to fetch happy hour events");
      return res.json();
    }
  });
  
  // Filter shops based on selected category
  const filteredShops = shops.filter((shop: any) => {
    if (selectedCategory === "ALL") return true;
    return shop.categories.includes(selectedCategory);
  });
  
  // Handle Trading Post item submission (placeholder)
  const handleSubmitItem = () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to post items for trade",
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }
    
    toast({
      title: "Coming Soon",
      description: "Trading Post feature is under development",
      variant: "default"
    });
  };
  
  return (
    <div className="pb-20">
      <AppHeader />
      
      <div className="container mx-auto px-4 pb-20">
        {/* Ad Banner */}
        <section className="mt-4">
          <AdBanner />
        </section>
        
        <div className="mt-4">
          <Tabs defaultValue="shopping">
            <TabsList className="grid grid-cols-3 mb-4">
              <TabsTrigger value="shopping" className="flex items-center">
                <Store className="mr-1 h-4 w-4" /> Shopping
              </TabsTrigger>
              <TabsTrigger value="happyhour" className="flex items-center">
                <Beer className="mr-1 h-4 w-4" /> Happy Hour
              </TabsTrigger>
              <TabsTrigger value="trading" className="flex items-center">
                <RefreshCcw className="mr-1 h-4 w-4" /> Trading Post
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="shopping">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Shopping</h2>
                <Button variant="ghost" size="sm" className="text-primary">
                  <Sliders className="mr-1 h-4 w-4" /> Filters
                </Button>
              </div>
              
              <CategoryFilters 
                categories={[
                  { id: "ALL", label: "All" },
                  ...SHOP_CATEGORIES
                ]}
                selectedCategory={selectedCategory}
                onSelectCategory={setSelectedCategory}
                className="mb-4"
              />
          
              <div className="mb-12">
                {isLoading ? (
                  <div className="py-8 text-center text-muted-foreground">
                    Loading shops...
                  </div>
                ) : filteredShops.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredShops.map((shop: any) => (
                      <div 
                        key={shop.id} 
                        className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer flex flex-col h-full"
                        onClick={() => navigate(`/business/${shop.id}`)}
                      >
                        <div className="h-40 relative">
                          <img 
                            src={shop.imageUrl} 
                            alt={shop.name}
                            className="w-full h-full object-cover"
                          />
                          {shop.isPremium && (
                            <div className="absolute top-2 right-2">
                              <PremiumBadge size="sm" />
                            </div>
                          )}
                        </div>
                        <div className="p-3 flex-grow flex flex-col">
                          <h3 className="font-medium text-sm line-clamp-1">{shop.name}</h3>
                          <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                            {shop.categories.map((category: any) => (
                              category.replace(/_/g, ' ').toLowerCase()
                                .split(' ')
                                .map((word: any) => word.charAt(0).toUpperCase() + word.slice(1))
                                .join(' ')
                            )).join(', ')}
                          </p>
                          <div className="mb-2">
                            <InbonaireRating 
                              rating={Math.round(shop.avgRating)} 
                              showCount={true} 
                              count={shop.reviewCount}
                              size="sm"
                            />
                          </div>
                          <div className="flex items-center text-xs text-muted-foreground mt-auto">
                            <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="line-clamp-1">{shop.address}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    No shops found in this category
                  </div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="happyhour">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Happy Hour Locations</h2>
              </div>
              
              <div className="mb-12">
                {happyHourLoading ? (
                  <div className="py-8 text-center text-muted-foreground">
                    Loading happy hour locations...
                  </div>
                ) : happyHourEvents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {happyHourEvents.map((event: any) => (
                      <div 
                        key={event.id} 
                        className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer flex flex-col h-full"
                      >
                        <div className="h-40 relative">
                          <img 
                            src={event.imageUrl} 
                            alt={event.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black to-transparent">
                            <h3 className="text-white font-medium text-sm">{event.title}</h3>
                          </div>
                        </div>
                        <div className="p-3 flex-grow flex flex-col">
                          <div className="flex items-center mb-2">
                            <Clock className="text-primary mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="text-xs">
                              {format(new Date(event.startDate), 'h:mm a')} - {format(new Date(event.endDate), 'h:mm a')}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                            {event.description}
                          </p>
                          <div className="flex items-center text-xs text-muted-foreground mt-auto">
                            <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="line-clamp-1">{event.location}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    No happy hour events found
                  </div>
                )}
              </div>
            </TabsContent>
            
            <TabsContent value="trading">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Trading Post</h2>
                <Button onClick={handleSubmitItem} size="sm" className="text-white">
                  <Plus className="mr-1 h-4 w-4" /> Post Item
                </Button>
              </div>
              
              <div className="bg-white p-6 rounded-lg shadow-md mb-8">
                <div className="text-center py-12">
                  <RefreshCcw className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                  <h3 className="text-lg font-medium mb-2">Community Trading Post</h3>
                  <p className="text-muted-foreground mb-4">
                    Buy, sell, or trade items with other community members in Bonaire.
                  </p>
                  {user ? (
                    <Button onClick={handleSubmitItem}>
                      <Plus className="mr-1 h-4 w-4" /> Post Your Item
                    </Button>
                  ) : (
                    <Button onClick={() => navigate("/auth")}>
                      Login to Post Items
                    </Button>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}