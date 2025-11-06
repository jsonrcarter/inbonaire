import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState, useMemo } from "react";
import { Sliders, MapPin, ArrowUp, Shield, Award, Clock, Scissors, Dumbbell, Heart, Palette, Car, Wrench, Home, Briefcase, Utensils, Baby, Shirt, Camera } from "lucide-react";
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

export default function ServicesPage() {
  const [activeTab, setActiveTab] = useState("SPA_WELLNESS");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { hasBusinessAccount } = useBusinessAccount();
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

            {/* Subcategory filters - only show if not on ALL_SERVICES tab */}
            {activeTab !== "ALL_SERVICES" && subcategories.length > 0 && (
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
          </Tabs>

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