import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState, useMemo } from "react";
import { Sliders, MapPin, ArrowUp, Shield, Award, Clock, Scissors, Dumbbell, Heart, Palette, Car, Wrench, Home, Briefcase, Utensils, Baby, Shirt, Camera, Plus, Calendar, MessageCircle, BadgeCheck, Key, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { PriceRangeBadge } from "@/components/price-range-badge";
import { 
  SERVICE_CATEGORIES, 
  SPA_WELLNESS_CATEGORIES,
  RENTAL_SERVICE_CATEGORIES,
  RENTAL_CATEGORIES,
  REPAIR_CATEGORIES,
  OTHER_SERVICE_CATEGORIES,
  formatCategory 
} from "@/lib/utils/constants";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";

export default function ServicesPage() {
  const [activeTab, setActiveTab] = useState("SPA_WELLNESS");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedRentalCategory, setSelectedRentalCategory] = useState("ALL_RENTALS");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { hasBusinessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);

  // Listen for scroll to show/hide back to top button
  if (typeof window !== 'undefined') {
    window.addEventListener('scroll', () => {
      if (window.scrollY > 300) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    });
  }

  // Scroll to top function
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };

  // Fetch services
  const { data: services = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch services");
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

  // Get subcategories based on the active main category
  const getSubcategories = () => {
    switch(activeTab) {
      case "SPA_WELLNESS": return SPA_WELLNESS_CATEGORIES;
      case "RENTAL": return RENTAL_SERVICE_CATEGORIES;
      case "REPAIR": return REPAIR_CATEGORIES;
      case "OTHER_SERVICES": return OTHER_SERVICE_CATEGORIES;
      default: return [];
    }
  };

  const subcategories = getSubcategories();

  // Get icon for subcategory
  const getSubcategoryIcon = (categoryId: string) => {
    const iconMap: Record<string, any> = {
      // Spa & Wellness
      'HAIR_SALON': Scissors,
      'NAIL_SALON': Palette,
      'SPA_MASSAGE': Heart,
      'FITNESS_GYM': Dumbbell,
      'BEAUTY_SERVICES': Palette,

      // Rental Services
      'CAR_RENTAL': Car,
      'EQUIPMENT_RENTAL': Wrench,
      'PROPERTY_RENTAL': Home,
      'EVENT_RENTAL': Briefcase,

      // Repair Services
      'AUTO_REPAIR': Car,
      'HOME_REPAIR': Home,
      'ELECTRONICS_REPAIR': Wrench,
      'APPLIANCE_REPAIR': Wrench,

      // Other Services
      'CATERING': Utensils,
      'CLEANING': Home,
      'CHILDCARE': Baby,
      'LAUNDRY': Shirt,
      'PHOTOGRAPHY': Camera,
      'CONSULTING': Briefcase,
    };

    const IconComponent = iconMap[categoryId];
    return IconComponent ? <IconComponent className="h-4 w-4 mr-2" /> : null;
  };

  // Filter services based on selected category and tab
  const filteredServices = useMemo(() => {
    return services.filter((service: any) => {
      // For specific tab with a subcategory selected
      if (selectedCategory) {
        return service.categories.includes(selectedCategory);
      }

      // For specific tab with no subcategory selected, show all services in that main category
      return service.mainCategory === activeTab;
    });
  }, [services, activeTab, selectedCategory]);

  // Filter rentals based on selected category and location
  const filteredRentals = useMemo(() => {
    return rentals.filter((rental: any) => {
      // Category filtering
      let categoryMatch = true;
      if (selectedRentalCategory !== "ALL_RENTALS") {
        // Handle nested categories
        if (
          selectedRentalCategory === "VEHICLE_RENTALS" && 
          ["CAR_RENTALS", "BIKE_RENTALS", "BOAT_RENTALS"].includes(rental.category)
        ) {
          categoryMatch = true;
        } else if (
          selectedRentalCategory === "HOME_RENTALS" && 
          ["VACATION_HOMES", "ROOM_RENTALS"].includes(rental.category)
        ) {
          categoryMatch = true;
        } else if (
          selectedRentalCategory === "EQUIPMENT_RENTALS" && 
          ["EVENT_GEAR"].includes(rental.category)
        ) {
          categoryMatch = true;
        } else {
          categoryMatch = rental.category === selectedRentalCategory;
        }
      }

      // Location filtering
      let locationMatch = true;
      if (selectedLocation !== "all") {
        locationMatch = rental.location?.toLowerCase() === selectedLocation;
      }

      return categoryMatch && locationMatch;
    });
  }, [rentals, selectedRentalCategory, selectedLocation]);

  // Check if service provider is verified
  const isVerified = (service: any) => {
    return service.verificationStatus === "VERIFIED";
  };

  // Check if service provider has safety certification
  const hasSafetyCert = (service: any) => {
    return service.safetyCertified === true;
  };

  // Handle tab change
  const handleTabChange = (value: string) => {
    setActiveTab(value);

    // Auto-select first subcategory for non-ALL_SERVICES tabs
    if (value !== "ALL_SERVICES") {
      const subcats = getSubcategoriesForTab(value);
      if (subcats.length > 0) {
        setSelectedCategory(subcats[0].id);
      } else {
        setSelectedCategory("");
      }
    } else {
      setSelectedCategory("");
    }
  };

  // Helper to get subcategories for a specific tab
  const getSubcategoriesForTab = (tab: string) => {
    switch(tab) {
      case "SPA_WELLNESS": return SPA_WELLNESS_CATEGORIES;
      case "RENTAL": return RENTAL_SERVICE_CATEGORIES;
      case "REPAIR": return REPAIR_CATEGORIES;
      case "OTHER_SERVICES": return OTHER_SERVICE_CATEGORIES;
      default: return [];
    }
  };

  // Handle category selection
  const handleCategorySelect = (category: string) => {
    setSelectedCategory(category);
  };

  // Handle rental listing submission
  const handleSubmitRental = () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to create a rental listing",
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }
    
    if (!hasBusinessAccount) {
      toast({
        title: "Business Account Required",
        description: "You need a registered business account to create rental listings",
        variant: "destructive"
      });
      navigate("/business-setup");
      return;
    }
    
    // Navigate to business dashboard where they can add rental listings
    navigate("/business-dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20 relative">
      <AppHeader />

      <div className="container mx-auto px-4 pb-20">
        {/* Advertisement Banner */}
        <section className="mt-4 mb-6">
          <AdBanner />
        </section>

        <div className="mt-4">
          <div className="mb-3 flex justify-between items-center">
            <h2 className="text-xl font-bold">Services</h2>
            {user?.role === "BUSINESS" && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => navigate(hasBusinessAccount ? "/business-dashboard" : "/business-setup")}
              >
                {hasBusinessAccount ? "Manage Your Services" : "Add Your Services"}
              </Button>
            )}
          </div>

          {/* Main Category Tabs */}
          <Tabs defaultValue="SPA_WELLNESS" value={activeTab} onValueChange={handleTabChange} className="w-full mb-4">
            <TabsList className="grid grid-cols-4 mb-4">
              <TabsTrigger value="SPA_WELLNESS" className="flex items-center gap-1">
                <Heart className="h-4 w-4" />
                Wellness
              </TabsTrigger>
              <TabsTrigger value="RENTAL" className="flex items-center gap-1">
                <Car className="h-4 w-4" />
                Rentals
              </TabsTrigger>
              <TabsTrigger value="REPAIR" className="flex items-center gap-1">
                <Wrench className="h-4 w-4" />
                Repair
              </TabsTrigger>
              <TabsTrigger value="OTHER_SERVICES" className="flex items-center gap-1">
                <Briefcase className="h-4 w-4" />
                Other
              </TabsTrigger>
            </TabsList>

            {/* Subcategory filters - show for non-RENTAL tabs */}
            {activeTab !== "ALL_SERVICES" && activeTab !== "RENTAL" && subcategories.length > 0 && (
              <ScrollArea className="w-full whitespace-nowrap pb-4">
                <div className="flex space-x-2 pb-2">
                  {subcategories.map((category) => {
                    const IconComponent = getSubcategoryIcon(category.id);
                    return (
                      <Button
                        key={category.id}
                        variant={selectedCategory === category.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleCategorySelect(category.id)}
                        className="rounded-full flex items-center whitespace-nowrap"
                      >
                        {IconComponent}
                        {category.label}
                      </Button>
                    );
                  })}
                </div>
              </ScrollArea>
            )}

            {/* RENTAL TAB - Special filters */}
            {activeTab === "RENTAL" && (
              <div className="space-y-4 mb-4">
                {/* Rental Category Filters */}
                <ScrollArea className="w-full whitespace-nowrap">
                  <div className="flex space-x-2 pb-2">
                    {RENTAL_CATEGORIES.map((category) => (
                      <Button
                        key={category.id}
                        variant={selectedRentalCategory === category.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedRentalCategory(category.id)}
                        className="rounded-full whitespace-nowrap"
                        data-testid={`filter-rental-${category.id.toLowerCase()}`}
                      >
                        {category.label}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>

                {/* Location Filter */}
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <Select value={selectedLocation} onValueChange={setSelectedLocation}>
                    <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-rental-location">
                      <SelectValue placeholder="All Areas" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Areas</SelectItem>
                      <SelectItem value="north">North Side</SelectItem>
                      <SelectItem value="east">East Side</SelectItem>
                      <SelectItem value="west">West Side</SelectItem>
                      <SelectItem value="south">South Side</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
          </Tabs>

          {/* RENTAL TAB CONTENT */}
          {activeTab === "RENTAL" ? (
            <div className="mb-12">
              {rentalsLoading ? (
                <div className="py-8 text-center text-muted-foreground">
                  Loading rentals...
                </div>
              ) : filteredRentals.length > 0 ? (
                /* When rentals are available, show them in a grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {filteredRentals.map((rental: any) => (
                    <Card 
                      key={rental.id} 
                      className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                      onClick={() => navigate(`/rental/${rental.id}`)}
                      data-testid={`card-rental-${rental.id}`}
                    >
                      <div className="h-40 relative">
                        <img 
                          src={rental.imageUrl} 
                          alt={rental.title}
                          className="w-full h-full object-cover"
                        />
                        {rental.verified && (
                          <div className="absolute top-2 right-2 bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded">
                            Verified
                          </div>
                        )}
                      </div>
                      <CardContent className="p-3 flex-grow flex flex-col">
                        <div className="text-xs font-semibold mb-1">{rental.category}</div>
                        <h3 className="font-medium text-sm line-clamp-1">{rental.title}</h3>
                        <div className="text-xs text-muted-foreground mb-2">{rental.price}</div>
                        <div className="flex items-center text-xs text-muted-foreground mt-auto">
                          <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                          <p className="line-clamp-1">{rental.location}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                /* When no rentals are available, show placeholder */
                <>
                  {/* Rental Listings Coming Soon Placeholder */}
                  <Card className="mb-8">
                    <CardContent className="p-6">
                      <div className="text-center py-8">
                        <Car className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                        <h3 className="text-lg font-medium mb-2">Rental Listings Coming Soon</h3>
                        <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                          Be the first to list your vehicles, homes, or equipment for rent in our new rental marketplace.
                        </p>
                        
                        {/* Feature Highlights */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-2xl mx-auto mb-6">
                          <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                            <Calendar className="h-5 w-5 text-primary mb-1" />
                            <span className="text-xs text-center">Availability Calendar</span>
                          </div>
                          <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                            <BadgeCheck className="h-5 w-5 text-primary mb-1" />
                            <span className="text-xs text-center">Verification Badges</span>
                          </div>
                          <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                            <MessageCircle className="h-5 w-5 text-primary mb-1" />
                            <span className="text-xs text-center">Direct Messaging</span>
                          </div>
                          <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                            <Key className="h-5 w-5 text-primary mb-1" />
                            <span className="text-xs text-center">Rental Agreements</span>
                          </div>
                        </div>
                        
                        <Button onClick={handleSubmitRental} data-testid="button-create-rental">
                          <Plus className="mr-1 h-4 w-4" /> Create Rental Listing
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  
                  {/* Sample Rental Listing Design */}
                  <Card>
                    <CardContent className="p-3">
                      <div className="font-medium mb-2 text-sm">Sample Rental Listing Design</div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Sample Vehicle Rental */}
                        <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                          <div className="text-xs font-semibold mb-1">Vehicle Rental</div>
                          <div className="h-32 bg-muted rounded-md mb-2 relative flex items-center justify-center">
                            <Car className="h-8 w-8 text-muted-foreground" />
                            <div className="absolute top-2 right-2 bg-emerald-100 text-emerald-800 text-xs px-2 py-0.5 rounded">
                              Verified
                            </div>
                          </div>
                          <div className="text-sm font-medium">Sedan - Daily Rental</div>
                          <div className="text-xs text-muted-foreground mb-2">$45/day</div>
                          <div className="flex items-center text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 mr-1" />
                            Kralendijk
                          </div>
                        </div>

                        {/* Sample Home Rental */}
                        <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                          <div className="text-xs font-semibold mb-1">Home Rental</div>
                          <div className="h-32 bg-muted rounded-md mb-2 relative flex items-center justify-center">
                            <Home className="h-8 w-8 text-muted-foreground" />
                            <div className="absolute top-2 right-2 bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded">
                              Featured
                            </div>
                          </div>
                          <div className="text-sm font-medium">Beachfront Villa</div>
                          <div className="text-xs text-muted-foreground mb-2">$150/night</div>
                          <div className="flex items-center text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 mr-1" />
                            North Side
                          </div>
                        </div>

                        {/* Sample Equipment Rental */}
                        <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                          <div className="text-xs font-semibold mb-1">Equipment Rental</div>
                          <div className="h-32 bg-muted rounded-md mb-2 relative flex items-center justify-center">
                            <Package className="h-8 w-8 text-muted-foreground" />
                          </div>
                          <div className="text-sm font-medium">Snorkel Gear Set</div>
                          <div className="text-xs text-muted-foreground mb-2">$20/day</div>
                          <div className="flex items-center text-xs text-muted-foreground">
                            <MapPin className="h-3 w-3 mr-1" />
                            Kralendijk
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          ) : (
            /* OTHER SERVICE TABS CONTENT */
            <div className="mb-12">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                Loading services...
              </div>
            ) : filteredServices.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredServices.map((service: any) => (
                  <Card 
                    key={service.id} 
                    className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                    onClick={() => navigate(`/business/${service.id}`)}
                  >
                    <div className="h-40 relative">
                      <img 
                        src={service.imageUrl} 
                        alt={service.name}
                        className="w-full h-full object-cover"
                      />
                      {service.isPremium && (
                        <div className="absolute top-2 right-2">
                          <PremiumBadge size="sm" />
                        </div>
                      )}
                      {/* Verification badges */}
                      <div className="absolute bottom-2 right-2 flex space-x-1">
                        {isVerified(service) && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                  <Award className="h-3 w-3 mr-1" />
                                  Verified
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Verified service provider</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                        {hasSafetyCert(service) && (
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                                  <Shield className="h-3 w-3 mr-1" />
                                  Safety
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Safety certified provider</p>
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        )}
                      </div>
                    </div>
                    <CardContent className="p-3 flex-grow flex flex-col">
                      <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                        {service.categories.map((category: string) => formatCategory(category)).join(', ')}
                      </p>
                      <div className="mb-2">
                        <InbonaireRating 
                          rating={Math.round(service.avgRating)} 
                          showCount={true} 
                          count={service.reviewCount}
                          size="sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1 mb-1">
                        <PriceRangeBadge priceRange={service.priceRange} />
                        {service.responseTime && (
                          <Badge variant="outline" className="text-xs flex items-center">
                            <Clock className="h-3 w-3 mr-1" />
                            {service.responseTime}
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center text-xs text-muted-foreground mt-auto">
                        <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                        <p className="line-clamp-1">{service.address}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                No services found in this category
              </div>
            )}
            </div>
          )}
        </div>
      </div>

      {/* Back to top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-24 right-4 rounded-full shadow-lg z-10 h-10 w-10 p-0"
          onClick={scrollToTop}
        >
          <ArrowUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}