import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState } from "react";
import { 
  Sliders, MapPin, Clock, Store, RefreshCcw, Plus, Car, Home, Package, 
  Calendar, ChevronUp, MessageCircle, AlertTriangle, BadgeCheck, Key
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES, RENTAL_CATEGORIES } from "@/lib/utils/constants";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function ShoppingPage() {
  const [selectedShopCategory, setSelectedShopCategory] = useState("ALL");
  const [selectedRentalCategory, setSelectedRentalCategory] = useState("ALL_RENTALS");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [parentRentalCategory, setParentRentalCategory] = useState("ALL_RENTALS");
  const [showBackToTop, setShowBackToTop] = useState(false);
  
  // Fetch shops
  const { data: shops = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SHOP");
      if (!res.ok) throw new Error("Failed to fetch shops");
      return res.json();
    }
  });
  
  // Fetch rentals (placeholder, would normally be from a real API endpoint)
  const { data: rentals = [], isLoading: rentalsLoading } = useQuery({
    queryKey: ["/api/rentals"],
    queryFn: async () => {
      // Simulate API response for demonstration
      return [];
    },
    enabled: false // Disable this query since it's just a placeholder
  });
  
  // Check scroll position for "Back to Top" button
  useState(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };
    
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  });
  
  // Filter shops based on selected category
  const filteredShops = shops.filter((shop: any) => {
    if (selectedShopCategory === "ALL") return true;
    return shop.categories.includes(selectedShopCategory);
  });
  
  // Filter rentals based on selected category
  const filteredRentals = rentals.filter((rental: any) => {
    if (selectedRentalCategory === "ALL_RENTALS") return true;
    
    // Handle nested categories
    if (
      selectedRentalCategory === "VEHICLE_RENTALS" && 
      ["CAR_RENTALS", "BIKE_RENTALS", "BOAT_RENTALS"].includes(rental.category)
    ) {
      return true;
    }
    
    if (
      selectedRentalCategory === "HOME_RENTALS" && 
      ["VACATION_HOMES", "ROOM_RENTALS"].includes(rental.category)
    ) {
      return true;
    }
    
    if (
      selectedRentalCategory === "EQUIPMENT_RENTALS" && 
      ["EVENT_GEAR"].includes(rental.category)
    ) {
      return true;
    }
    
    return rental.category === selectedRentalCategory;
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
  
  // Handle rental listing submission
  const handleSubmitRental = () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to post a rental listing",
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }
    
    toast({
      title: "Coming Soon",
      description: "Rental listing feature is under development",
      variant: "default"
    });
  };
  
  // Handle parent category selection for rentals
  const handleParentCategoryChange = (category: string) => {
    setParentRentalCategory(category);
    setSelectedRentalCategory(category);
  };
  
  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };
  
  // Get subcategories based on parent category
  const getSubcategories = () => {
    switch (parentRentalCategory) {
      case "VEHICLE_RENTALS":
        return RENTAL_CATEGORIES.filter(cat => 
          ["CAR_RENTALS", "BIKE_RENTALS", "BOAT_RENTALS"].includes(cat.id)
        );
      case "HOME_RENTALS":
        return RENTAL_CATEGORIES.filter(cat => 
          ["VACATION_HOMES", "ROOM_RENTALS"].includes(cat.id)
        );
      case "EQUIPMENT_RENTALS":
        return RENTAL_CATEGORIES.filter(cat => 
          ["EVENT_GEAR", "OTHER_RENTALS"].includes(cat.id)
        );
      default:
        return [];
    }
  };
  
  const subcategories = getSubcategories();
  
  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader />
      
      <div className="container mx-auto px-4 pb-20">
        {/* Advertisement Banner */}
        <section className="mt-4 mb-6">
          <AdBanner />
        </section>
        
        <div className="mt-4">
          <Tabs defaultValue="shopping">
            <TabsList className="grid grid-cols-3 mb-4">
              <TabsTrigger value="shopping" className="flex items-center">
                <Store className="mr-1 h-4 w-4" /> Shopping
              </TabsTrigger>
              <TabsTrigger value="rentals" className="flex items-center">
                <Car className="mr-1 h-4 w-4" /> Rentals
              </TabsTrigger>
              <TabsTrigger value="trading" className="flex items-center">
                <RefreshCcw className="mr-1 h-4 w-4" /> Trading Post
              </TabsTrigger>
            </TabsList>
            
            {/* SHOPPING TAB */}
            <TabsContent value="shopping">
              <div className="mb-3">
                <h2 className="text-xl font-bold">Shopping</h2>
              </div>
              
              <CategoryFilters 
                categories={[
                  { id: "ALL", label: "All" },
                  ...SHOP_CATEGORIES
                ]}
                selectedCategory={selectedShopCategory}
                onSelectCategory={setSelectedShopCategory}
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
            
            {/* RENTALS TAB */}
            <TabsContent value="rentals">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Rentals</h2>
                <Button onClick={handleSubmitRental} size="sm" className="text-white">
                  <Plus className="mr-1 h-4 w-4" /> List a Rental
                </Button>
              </div>
              
              {/* Main rental categories */}
              <div className="mb-4">
                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div 
                    className={`flex flex-col items-center p-3 rounded-lg cursor-pointer transition-colors ${parentRentalCategory === "VEHICLE_RENTALS" ? "bg-primary text-white" : "bg-gray-100 hover:bg-gray-200"}`}
                    onClick={() => handleParentCategoryChange("VEHICLE_RENTALS")}
                  >
                    <Car className={`h-6 w-6 mb-1 ${parentRentalCategory === "VEHICLE_RENTALS" ? "text-white" : "text-primary"}`} />
                    <span className="text-xs font-medium">Vehicles</span>
                  </div>
                  <div 
                    className={`flex flex-col items-center p-3 rounded-lg cursor-pointer transition-colors ${parentRentalCategory === "HOME_RENTALS" ? "bg-primary text-white" : "bg-gray-100 hover:bg-gray-200"}`}
                    onClick={() => handleParentCategoryChange("HOME_RENTALS")}
                  >
                    <Home className={`h-6 w-6 mb-1 ${parentRentalCategory === "HOME_RENTALS" ? "text-white" : "text-primary"}`} />
                    <span className="text-xs font-medium">Homes</span>
                  </div>
                  <div 
                    className={`flex flex-col items-center p-3 rounded-lg cursor-pointer transition-colors ${parentRentalCategory === "EQUIPMENT_RENTALS" ? "bg-primary text-white" : "bg-gray-100 hover:bg-gray-200"}`}
                    onClick={() => handleParentCategoryChange("EQUIPMENT_RENTALS")}
                  >
                    <Package className={`h-6 w-6 mb-1 ${parentRentalCategory === "EQUIPMENT_RENTALS" ? "text-white" : "text-primary"}`} />
                    <span className="text-xs font-medium">Equipment</span>
                  </div>
                </div>
                
                {/* Subcategories */}
                {subcategories.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {subcategories.map(category => (
                      <div 
                        key={category.id}
                        className={`px-3 py-1 text-xs rounded-full cursor-pointer ${selectedRentalCategory === category.id ? "bg-primary text-white" : "bg-gray-100 text-gray-700 hover:bg-gray-200"}`}
                        onClick={() => setSelectedRentalCategory(category.id)}
                      >
                        {category.label}
                      </div>
                    ))}
                  </div>
                )}
                
                {/* Filters section */}
                <div className="bg-gray-50 p-3 rounded-lg mb-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Filters</span>
                    <Sliders className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <Select>
                      <SelectTrigger className="text-xs">
                        <SelectValue placeholder="Price Range" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Prices</SelectItem>
                        <SelectItem value="low">$0-$50</SelectItem>
                        <SelectItem value="medium">$50-$200</SelectItem>
                        <SelectItem value="high">$200+</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select>
                      <SelectTrigger className="text-xs">
                        <SelectValue placeholder="Location" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Locations</SelectItem>
                        <SelectItem value="downtown">Downtown</SelectItem>
                        <SelectItem value="beachfront">Beachfront</SelectItem>
                        <SelectItem value="north">North Side</SelectItem>
                        <SelectItem value="south">South Side</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
              
              <div className="mb-12">
                {/* No rentals available yet - show placeholder content */}
                <div className="bg-white p-6 rounded-lg shadow-md mb-8">
                  <div className="text-center py-8">
                    <Car className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                    <h3 className="text-lg font-medium mb-2">Rental Listings Coming Soon</h3>
                    <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                      Be the first to list your vehicles, homes, or equipment for rent in our new rental marketplace.
                    </p>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-2xl mx-auto mb-6">
                      <div className="flex flex-col items-center p-3 border rounded-lg">
                        <Calendar className="h-5 w-5 text-primary mb-1" />
                        <span className="text-xs text-center">Availability Calendar</span>
                      </div>
                      <div className="flex flex-col items-center p-3 border rounded-lg">
                        <BadgeCheck className="h-5 w-5 text-primary mb-1" />
                        <span className="text-xs text-center">Verification Badges</span>
                      </div>
                      <div className="flex flex-col items-center p-3 border rounded-lg">
                        <MessageCircle className="h-5 w-5 text-primary mb-1" />
                        <span className="text-xs text-center">Direct Messaging</span>
                      </div>
                      <div className="flex flex-col items-center p-3 border rounded-lg">
                        <Key className="h-5 w-5 text-primary mb-1" />
                        <span className="text-xs text-center">Rental Agreements</span>
                      </div>
                    </div>
                    <Button onClick={handleSubmitRental}>
                      <Plus className="mr-1 h-4 w-4" /> Create Rental Listing
                    </Button>
                  </div>
                </div>
                
                {/* Sample listing design for future implementation */}
                <div className="border p-3 rounded-lg shadow-sm bg-white">
                  <div className="font-medium mb-2">Sample Rental Listing Design</div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-gray-100 rounded-lg p-3 flex flex-col">
                      <div className="text-xs font-semibold mb-1">Vehicle Rental</div>
                      <div className="h-32 bg-gray-200 rounded-md mb-2 relative flex items-center justify-center">
                        <Car className="h-8 w-8 text-gray-400" />
                        <div className="absolute top-2 right-2 bg-green-100 text-green-800 text-xs px-2 py-0.5 rounded">
                          Verified
                        </div>
                      </div>
                      <h3 className="text-sm font-medium">Economy Car</h3>
                      <p className="text-xs text-muted-foreground mb-1">$45/day</p>
                      <div className="flex items-center text-xs text-muted-foreground mb-2">
                        <MapPin className="mr-1 h-3 w-3" /> Downtown
                      </div>
                      <Button variant="outline" size="sm" className="text-xs mt-auto">
                        <MessageCircle className="mr-1 h-3 w-3" /> Contact Owner
                      </Button>
                    </div>
                    
                    <div className="bg-gray-100 rounded-lg p-3 flex flex-col">
                      <div className="text-xs font-semibold mb-1">Home Rental</div>
                      <div className="h-32 bg-gray-200 rounded-md mb-2 relative flex items-center justify-center">
                        <Home className="h-8 w-8 text-gray-400" />
                        <div className="absolute top-2 right-2 bg-amber-100 text-amber-800 text-xs px-2 py-0.5 rounded">
                          Featured
                        </div>
                      </div>
                      <h3 className="text-sm font-medium">Beachfront Villa</h3>
                      <p className="text-xs text-muted-foreground mb-1">$195/night</p>
                      <div className="flex items-center text-xs text-muted-foreground mb-2">
                        <MapPin className="mr-1 h-3 w-3" /> Beachfront
                      </div>
                      <Button variant="outline" size="sm" className="text-xs mt-auto">
                        <Calendar className="mr-1 h-3 w-3" /> Check Availability
                      </Button>
                    </div>
                    
                    <div className="bg-gray-100 rounded-lg p-3 flex flex-col">
                      <div className="text-xs font-semibold mb-1">Equipment Rental</div>
                      <div className="h-32 bg-gray-200 rounded-md mb-2 relative flex items-center justify-center">
                        <Package className="h-8 w-8 text-gray-400" />
                      </div>
                      <h3 className="text-sm font-medium">Snorkeling Gear</h3>
                      <p className="text-xs text-muted-foreground mb-1">$15/day</p>
                      <div className="flex items-center text-xs text-muted-foreground mb-2">
                        <MapPin className="mr-1 h-3 w-3" /> North Side
                      </div>
                      <Button variant="outline" size="sm" className="text-xs mt-auto">
                        <MessageCircle className="mr-1 h-3 w-3" /> Contact Owner
                      </Button>
                    </div>
                  </div>
                  
                  <div className="text-xs text-muted-foreground mt-3 flex items-center">
                    <AlertTriangle className="h-3 w-3 mr-1" />
                    This is a sample design for demonstration purposes only.
                  </div>
                </div>
              </div>
            </TabsContent>
            
            {/* TRADING POST TAB */}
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
      
      {/* Back to Top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-20 right-4 h-10 w-10 rounded-full p-0 shadow-lg"
          onClick={scrollToTop}
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}