import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { AnimatedLoadingScreen } from "@/components/loading-fallback";
import { useState, useMemo, useEffect } from "react";
import { 
  MapPin, ArrowUp, Shield, Award, Clock, 
  Scissors, Dumbbell, Heart, Car, Wrench, Home, 
  Briefcase, Baby, Camera, Plus, Calendar, 
  MessageCircle, BadgeCheck, Key, Package,
  Sparkles, Activity, Stethoscope, Bike, Building2,
  HardHat, Hammer, GraduationCap, Scale, Tv, Megaphone, Radio, Shirt, Truck, Gift
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { PriceRangeBadge } from "@/components/price-range-badge";
import { 
  WELLNESS_SUB_TABS,
  BEAUTY_CATEGORIES,
  FITNESS_CATEGORIES,
  CARE_CATEGORIES,
  RENTAL_SUB_TABS,
  VEHICLE_RENTAL_CATEGORIES,
  HOUSING_RENTAL_CATEGORIES,
  EQUIPMENT_RENTAL_CATEGORIES,
  TECHNICIAN_SUB_TABS,
  TECHNICIAN_CATEGORIES,
  BUILDER_CATEGORIES,
  SPECIALIST_SUB_TABS,
  EDUCATION_CATEGORIES,
  LAW_FINANCE_CATEGORIES,
  MEDIA_CATEGORIES,
  RENTAL_CATEGORIES,
  formatCategory 
} from "@/lib/utils/constants";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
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
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { NavigationStep } from "@/lib/navigation-sequence";
import { useSwipeNavigation } from "@/contexts/swipe-navigation-context";
import { useLanguage } from '@/hooks/use-language';

export default function ServicesPage() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState("WELLNESS");
  const [activeSubTab, setActiveSubTab] = useState("BEAUTY");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("all");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { hasBusinessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);

  useSwipeRegistration({
    type: 'services-subtab',
    route: '/services',
    servicesTab: activeTab,
    servicesSubTab: activeSubTab,
    label: `Services - ${activeTab} - ${activeSubTab}`
  });

  const { swipeOffset, isTransitioning, transitionDirection, animationProgress } = useSwipeNavigation();
  
  // Calculate animation transform and opacity
  const getAnimationStyle = () => {
    if (!isTransitioning) {
      return {
        transform: `translateX(${swipeOffset}px)`,
        transition: swipeOffset === 0 ? 'transform 0.2s ease-out' : 'none',
        opacity: 1
      };
    }
    
    const direction = transitionDirection === 'left' ? -1 : 1;
    const slideDistance = 30; // pixels to slide
    const progress = animationProgress;
    
    // Easing function for smooth animation
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const easedProgress = easeOutCubic(progress);
    
    return {
      transform: `translateX(${direction * slideDistance * (1 - easedProgress)}px)`,
      opacity: 0.3 + (0.7 * easedProgress),
      transition: 'none'
    };
  };

  // Listen for scroll to show/hide back to top button
  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowBackToTop(true);
      } else {
        setShowBackToTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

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

  // Fetch rentals (placeholder)
  const { data: rentals = [], isLoading: rentalsLoading } = useQuery({
    queryKey: ["/api/rentals"],
    queryFn: async () => {
      return [];
    },
    enabled: false
  });

  // Get icon for sub-tabs
  const getSubTabIcon = (tabId: string, subTabId: string) => {
    const iconMap: Record<string, any> = {
      // Wellness
      'BEAUTY': Sparkles,
      'FITNESS': Dumbbell,
      'CARE': Stethoscope,
      // Rentals
      'VEHICLES': Car,
      'HOUSING': Home,
      'EQUIPMENT': Package,
      // Technicians
      'TECHNICIANS': Wrench,
      'BUILDERS': HardHat,
      // Specialists
      'EDUCATION': GraduationCap,
      'LAW_FINANCE': Scale,
      'MEDIA': Camera,
    };
    return iconMap[subTabId] || null;
  };

  // Get categories for active sub-tab
  const getActiveCategories = () => {
    if (activeTab === 'WELLNESS') {
      switch(activeSubTab) {
        case 'BEAUTY': return BEAUTY_CATEGORIES;
        case 'FITNESS': return FITNESS_CATEGORIES;
        case 'CARE': return CARE_CATEGORIES;
        default: return [];
      }
    }
    if (activeTab === 'RENTAL') {
      switch(activeSubTab) {
        case 'VEHICLES': return VEHICLE_RENTAL_CATEGORIES;
        case 'HOUSING': return HOUSING_RENTAL_CATEGORIES;
        case 'EQUIPMENT': return EQUIPMENT_RENTAL_CATEGORIES;
        default: return [];
      }
    }
    if (activeTab === 'TECHNICIANS') {
      switch(activeSubTab) {
        case 'TECHNICIANS': return TECHNICIAN_CATEGORIES;
        case 'BUILDERS': return BUILDER_CATEGORIES;
        default: return [];
      }
    }
    if (activeTab === 'SPECIALISTS') {
      switch(activeSubTab) {
        case 'EDUCATION': return EDUCATION_CATEGORIES;
        case 'LAW_FINANCE': return LAW_FINANCE_CATEGORIES;
        case 'MEDIA': return MEDIA_CATEGORIES;
        default: return [];
      }
    }
    return [];
  };

  // Get icon for category
  const getCategoryIcon = (categoryId: string) => {
    const iconMap: Record<string, any> = {
      // Beauty
      'SPA': Heart,
      'SALON': Scissors,
      'BARBERSHOP': Scissors,
      'MAKEUP': Sparkles,
      'TAILORS': Shirt,
      // Fitness
      'GYM': Dumbbell,
      'PHYSIOTHERAPIST': Activity,
      'PRIVATE_TRAINER': Dumbbell,
      'SELF_DEFENCE': Activity,
      'GROUP_CLASSES': Activity,
      // Care
      'ELDERLY_CARE': Heart,
      'DENTAL': Stethoscope,
      'PSYCHOLOGIST': Stethoscope,
      'BABYSITTING': Baby,
      // Vehicles
      'CAR_RENTAL': Car,
      'MOTORBIKE_RENTAL': Bike,
      'OTHER_VEHICLE': Car,
      // Housing
      'LONG_TERM': Home,
      'SHORT_TERM': Home,
      'COMMERCIAL': Building2,
      // Equipment
      'HEAVY_EQUIPMENT': HardHat,
      'PARTY_RENTAL': Package,
      'OTHER_EQUIPMENT': Package,
      // Technicians
      'AUTO_MECHANIC': Car,
      'ELECTRICIAN': Wrench,
      'IT_SPECIALIST': Wrench,
      'OTHER_TECH': Wrench,
      // Builders
      'BUILDER': HardHat,
      'CONTRACTOR': Hammer,
      'CONSTRUCTION': Building2,
      'PLUMBER': Wrench,
      'LANDSCAPER': HardHat,
      'POOL_CLEANER': Activity,
      // Education
      'TUTOR': GraduationCap,
      'MUSIC_LESSONS': Megaphone,
      'DANCE_LESSONS': Activity,
      'SELF_DEFENSE': Activity,
      'MARTIAL_ARTS': Activity,
      // Law & Finance
      'ACCOUNTING': Scale,
      'LAW_OFFICE': Scale,
      'FINANCIAL': Briefcase,
      // Media
      'PHOTOGRAPHY': Camera,
      'DJ_ENTERTAINMENT': Megaphone,
      'RADIO': Radio,
      'VIDEOGRAPHY': Camera,
      'TV_STATION': Tv,
      'INTERNET_PROVIDER': Tv,
    };

    const IconComponent = iconMap[categoryId];
    return IconComponent ? <IconComponent className="h-4 w-4 mr-2" /> : null;
  };

  // Handle main tab change
  const handleTabChange = (value: string) => {
    setActiveTab(value);

    // Set default sub-tab for each main tab
    if (value === 'WELLNESS') {
      setActiveSubTab('BEAUTY');
    } else if (value === 'RENTAL') {
      setActiveSubTab('VEHICLES');
    } else if (value === 'TECHNICIANS') {
      setActiveSubTab('TECHNICIANS');
    } else if (value === 'SPECIALISTS') {
      setActiveSubTab('EDUCATION');
    }

    setSelectedCategory("");
  };

  // Handle sub-tab change
  const handleSubTabChange = (value: string) => {
    setActiveSubTab(value);
    setSelectedCategory("");
  };

  // Filter services based on selected category and tab
  const filteredServices = useMemo(() => {
    return services.filter((service: any) => {
      if (selectedCategory) {
        return service.categories?.includes(selectedCategory);
      }
      // For now, show all services (mainCategory/subCategory will be added later)
      return true;
    });
  }, [services, activeTab, activeSubTab, selectedCategory]);

  // Filter rentals based on selected category and location
  const filteredRentals = useMemo(() => {
    return rentals.filter((rental: any) => {
      let categoryMatch = true;

      // Use selectedCategory if a specific category is selected, otherwise filter by sub-tab
      if (selectedCategory) {
        categoryMatch = rental.category === selectedCategory;
      } else {
        // Filter by sub-tab
        if (activeSubTab === "VEHICLES") {
          categoryMatch = ["CAR_RENTAL", "MOTORBIKE_RENTAL", "OTHER_VEHICLE"].includes(rental.category);
        } else if (activeSubTab === "HOUSING") {
          categoryMatch = ["LONG_TERM", "SHORT_TERM", "COMMERCIAL"].includes(rental.category);
        } else if (activeSubTab === "EQUIPMENT") {
          categoryMatch = ["HEAVY_EQUIPMENT", "PARTY_RENTAL", "OTHER_EQUIPMENT"].includes(rental.category);
        }
      }

      let locationMatch = true;
      if (selectedLocation !== "all") {
        locationMatch = rental.location?.toLowerCase() === selectedLocation;
      }

      return categoryMatch && locationMatch;
    });
  }, [rentals, activeSubTab, selectedCategory, selectedLocation]);

  // Check if service provider is verified
  const isVerified = (service: any) => {
    return service.verificationStatus === "VERIFIED";
  };

  // Check if service provider has safety certification
  const hasSafetyCert = (service: any) => {
    return service.safetyCertified === true;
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

    navigate("/business-dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground relative">
      <AppHeader />

      <div className="w-[93%] max-w-full mx-auto px-4 pb-24">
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
                data-testid="button-manage-services"
              >
                {hasBusinessAccount ? "Manage Your Services" : "Add Your Services"}
              </Button>
            )}
          </div>

          <div 
            style={getAnimationStyle()}
          >
            {/* Main Category Tabs */}
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full mb-4">
              <TabsList className="grid grid-cols-4 mb-4" style={{ backgroundColor: 'rgba(255, 166, 0, 1)' }}>
                <TabsTrigger value="WELLNESS" className="flex items-center gap-1 data-[state=active]:text-black" style={{ backgroundColor: activeTab === 'WELLNESS' ? '#FFE9D4' : 'transparent' }} data-testid="tab-wellness">
                  <Heart className="h-4 w-4" />
                  Wellness
                </TabsTrigger>
                <TabsTrigger value="RENTAL" className="flex items-center gap-1 data-[state=active]:text-black" style={{ backgroundColor: activeTab === 'RENTAL' ? '#FFE9D4' : 'transparent' }} data-testid="tab-rentals">
                  <Car className="h-4 w-4" />
                  Rentals
                </TabsTrigger>
                <TabsTrigger value="TECHNICIANS" className="flex items-center gap-1 data-[state=active]:text-black" style={{ backgroundColor: activeTab === 'TECHNICIANS' ? '#FFE9D4' : 'transparent' }} data-testid="tab-technicians">
                  <Wrench className="h-4 w-4" />
                  Technicians
                </TabsTrigger>
                <TabsTrigger value="SPECIALISTS" className="flex items-center gap-1 data-[state=active]:text-black" style={{ backgroundColor: activeTab === 'SPECIALISTS' ? '#FFE9D4' : 'transparent' }} data-testid="tab-specialists">
                  <GraduationCap className="h-4 w-4" />
                  Specialists
                </TabsTrigger>
              </TabsList>

              {/* WELLNESS TAB CONTENT */}
              <TabsContent value="WELLNESS" className="mt-0">
                {/* Wellness Sub-tabs */}
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <TabsList className="grid grid-cols-3 mb-4">
                      {WELLNESS_SUB_TABS.map((subTab) => {
                        const IconComponent = getSubTabIcon('WELLNESS', subTab.id);
                        return (
                          <TabsTrigger 
                            key={subTab.id} 
                            value={subTab.id} 
                            className="flex items-center gap-2"
                            data-testid={`subtab-${subTab.id.toLowerCase()}`}
                          >
                            {IconComponent && <IconComponent className="h-4 w-4" />}
                            {subTab.label}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>
                  </Tabs>
                </div>

                {/* Category filters */}
                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-2 pb-2">
                    {getActiveCategories().map((category) => (
                      <Button
                        key={category.id}
                        variant={selectedCategory === category.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedCategory(category.id)}
                        className="rounded-full flex items-center whitespace-nowrap"
                        data-testid={`filter-${category.id.toLowerCase()}`}
                      >
                        {getCategoryIcon(category.id)}
                        {category.label}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>

                {/* Services Grid */}
                <div className="mb-12">
                  {isLoading ? (
                    <AnimatedLoadingScreen />
                  ) : filteredServices.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {filteredServices.map((service: any) => (
                        <Card 
                          key={service.id} 
                          className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                          onClick={() => navigate(`/business/${service.id}`)}
                          data-testid={`card-service-${service.id}`}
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
                            <div className="absolute bottom-2 right-2 flex space-x-1">
                              {isVerified(service) && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                        <Award className="h-3 w-3 mr-1" />
                                        {t('services.verified', 'Verified')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.verifiedProvider', 'Verified service provider')}</p>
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
                                        {t('services.safety', 'Safety')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.safetyCertified', 'Safety certified provider')}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </div>
                          <CardContent className="p-3 flex-grow flex flex-col">
                            <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                            <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                              {service.categories?.map((category: string) => formatCategory(category)).join(', ')}
                            </p>
                            <div className="mb-2">
                              <InbonaireRating 
                                rating={Math.round(service.avgRating || 0)} 
                                showCount={true} 
                                count={service.reviewCount || 0}
                                size="sm"
                              />
                            </div>
                            
                            {/* Price Range Display */}
                            {((service.priceRangeMin !== null && service.priceRangeMax !== null) || service.priceRange) && (
                              <div className="mb-2">
                                <div
                                  className="inline-block font-bold text-sm"
                                  style={{
                                    color: '#00A822'
                                  }}
                                >
                                  {service.priceRangeMin !== null && service.priceRangeMax !== null
                                    ? (service.priceRangeMin === service.priceRangeMax 
                                        ? `$${service.priceRangeMin}` 
                                        : `$${service.priceRangeMin} - $${service.priceRangeMax}`)
                                    : service.priceRange === 'LOW' ? '$5 - $15'
                                    : service.priceRange === 'MEDIUM' ? '$15 - $35'
                                    : service.priceRange === 'HIGH' ? '$35 - $75'
                                    : null
                                  }
                                </div>
                              </div>
                            )}
                            
                            {/* Open/Closed Status Badge */}
                            {service.isOpen !== undefined && (
                              <div className="mb-1 flex items-center gap-2">
                                <Badge 
                                  className={cn(
                                    "text-xs font-semibold",
                                    service.isOpen 
                                      ? "bg-green-500 text-white" 
                                      : "bg-orange-500 text-white"
                                  )}
                                >
                                  {service.isOpen ? "Open" : "Closed"}
                                </Badge>
                              </div>
                            )}
                            
                            {/* Order Type Indicators */}
                            {(() => {
                              const indicators: { icon: any; label: string }[] = [];
                              if (service.hasBookingCalendar) indicators.push({ icon: Calendar, label: 'Booking' });
                              if (service.mobileServiceAvailable) indicators.push({ icon: Wrench, label: 'Mobile' });
                              if (service.deliveryAvailable) indicators.push({ icon: Truck, label: 'Delivery' });
                              if (service.giftsEnabled) indicators.push({ icon: Gift, label: 'Gift' });
                              
                              if (indicators.length === 0) return null;
                              
                              return (
                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  {indicators.map(({ icon: Icon, label }) => (
                                    <div 
                                      key={label}
                                      className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-muted/60 border border-border/50"
                                      title={label}
                                    >
                                      <Icon className="h-2.5 w-2.5 text-muted-foreground" />
                                      <span className="text-[9px] font-medium text-muted-foreground">{label}</span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                            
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
                      {t('services.noServicesFound', 'No services found in this category')}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* RENTALS TAB CONTENT */}
              <TabsContent value="RENTAL" className="mt-0">
                {/* Rental Sub-tabs */}
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <TabsList className="grid grid-cols-3 mb-4">
                      {RENTAL_SUB_TABS.map((subTab) => {
                        const IconComponent = getSubTabIcon('RENTAL', subTab.id);
                        return (
                          <TabsTrigger 
                            key={subTab.id} 
                            value={subTab.id} 
                            className="flex items-center gap-2"
                            data-testid={`subtab-${subTab.id.toLowerCase()}`}
                          >
                            {IconComponent && <IconComponent className="h-4 w-4" />}
                            {subTab.label}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>
                  </Tabs>
                </div>

                {/* Category filters for Rentals */}
                <div className="space-y-4 mb-4">
                  <ScrollArea className="w-full whitespace-nowrap">
                    <div className="flex space-x-2 pb-2">
                      {getActiveCategories().map((category) => (
                        <Button
                          key={category.id}
                          variant={selectedCategory === category.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(category.id)}
                          className="rounded-full flex items-center whitespace-nowrap"
                          data-testid={`filter-${category.id.toLowerCase()}`}
                        >
                          {getCategoryIcon(category.id)}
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
                        <SelectValue placeholder={t('services.allAreas', 'All Areas')} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">{t('services.allAreas', 'All Areas')}</SelectItem>
                        <SelectItem value="north">{t('services.northSide', 'North Side')}</SelectItem>
                        <SelectItem value="east">{t('services.eastSide', 'East Side')}</SelectItem>
                        <SelectItem value="west">{t('services.westSide', 'West Side')}</SelectItem>
                        <SelectItem value="south">{t('services.southSide', 'South Side')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Rental Listings */}
                <div className="mb-12">
                  {rentalsLoading ? (
                    <div className="py-8 text-center text-muted-foreground">
                      {t('services.loadingRentals', 'Loading rentals...')}
                    </div>
                  ) : filteredRentals.length > 0 ? (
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
                                {t('services.verified', 'Verified')}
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
                    <>
                      <Card className="mb-8">
                        <CardContent className="p-6">
                          <div className="text-center py-8">
                            <Car className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                            <h3 className="text-lg font-medium mb-2">{t('services.rentalComingSoon', 'Rental Listings Coming Soon')}</h3>
                            <p className="text-muted-foreground mb-4 max-w-md mx-auto">
                              {t('services.rentalComingSoonDesc', 'Be the first to list your vehicles, homes, or equipment for rent in our new rental marketplace.')}
                            </p>

                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-2xl mx-auto mb-6">
                              <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                                <Calendar className="h-5 w-5 text-primary mb-1" />
                                <span className="text-xs text-center">{t('services.availabilityCalendar', 'Availability Calendar')}</span>
                              </div>
                              <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                                <BadgeCheck className="h-5 w-5 text-primary mb-1" />
                                <span className="text-xs text-center">{t('services.verificationBadges', 'Verification Badges')}</span>
                              </div>
                              <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                                <MessageCircle className="h-5 w-5 text-primary mb-1" />
                                <span className="text-xs text-center">{t('services.directMessaging', 'Direct Messaging')}</span>
                              </div>
                              <div className="flex flex-col items-center p-3 border rounded-lg bg-background">
                                <Key className="h-5 w-5 text-primary mb-1" />
                                <span className="text-xs text-center">{t('services.rentalAgreements', 'Rental Agreements')}</span>
                              </div>
                            </div>

                            <Button onClick={handleSubmitRental} data-testid="button-create-rental">
                              <Plus className="mr-1 h-4 w-4" /> {t('services.createRentalListing', 'Create Rental Listing')}
                            </Button>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardContent className="p-3">
                          <div className="font-medium mb-2 text-sm">{t('services.sampleRentalDesign', 'Sample Rental Listing Design')}</div>
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                              <div className="text-xs font-semibold mb-1">{t('services.vehicleRental', 'Vehicle Rental')}</div>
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

                            <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                              <div className="text-xs font-semibold mb-1">{t('services.homeRental', 'Home Rental')}</div>
                              <div className="h-32 bg-muted rounded-md mb-2 relative flex items-center justify-center">
                                <Home className="h-8 w-8 text-muted-foreground" />
                                <div className="absolute top-2 right-2 bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded">
                                  {t('services.featured', 'Featured')}
                                </div>
                              </div>
                              <div className="text-sm font-medium">Beachfront Villa</div>
                              <div className="text-xs text-muted-foreground mb-2">$150/night</div>
                              <div className="flex items-center text-xs text-muted-foreground">
                                <MapPin className="h-3 w-3 mr-1" />
                                North Side
                              </div>
                            </div>

                            <div className="bg-muted/30 rounded-lg p-3 flex flex-col">
                              <div className="text-xs font-semibold mb-1">{t('services.equipmentRental', 'Equipment Rental')}</div>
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
              </TabsContent>

              {/* TECHNICIANS TAB CONTENT */}
              <TabsContent value="TECHNICIANS" className="mt-0">
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <TabsList className="grid grid-cols-2 mb-4">
                      {TECHNICIAN_SUB_TABS.map((subTab) => {
                        const IconComponent = getSubTabIcon('TECHNICIANS', subTab.id);
                        return (
                          <TabsTrigger 
                            key={subTab.id} 
                            value={subTab.id} 
                            className="flex items-center gap-2"
                            data-testid={`subtab-${subTab.id.toLowerCase()}`}
                          >
                            {IconComponent && <IconComponent className="h-4 w-4" />}
                            {subTab.label}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>
                  </Tabs>
                </div>

                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-2 pb-2">
                    {getActiveCategories().map((category) => (
                      <Button
                        key={category.id}
                        variant={selectedCategory === category.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedCategory(category.id)}
                        className="rounded-full flex items-center whitespace-nowrap"
                        data-testid={`filter-${category.id.toLowerCase()}`}
                      >
                        {getCategoryIcon(category.id)}
                        {category.label}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>

                <div className="mb-12">
                  {isLoading ? (
                    <AnimatedLoadingScreen />
                  ) : filteredServices.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {filteredServices.map((service: any) => (
                        <Card 
                          key={service.id} 
                          className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                          onClick={() => navigate(`/business/${service.id}`)}
                          data-testid={`card-service-${service.id}`}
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
                            <div className="absolute bottom-2 right-2 flex space-x-1">
                              {isVerified(service) && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                        <Award className="h-3 w-3 mr-1" />
                                        {t('services.verified', 'Verified')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.verifiedProvider', 'Verified service provider')}</p>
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
                                        {t('services.safety', 'Safety')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.safetyCertified', 'Safety certified provider')}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </div>
                          <CardContent className="p-3 flex-grow flex flex-col">
                            <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                            <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                              {service.categories?.map((category: string) => formatCategory(category)).join(', ')}
                            </p>
                            <div className="mb-2">
                              <InbonaireRating 
                                rating={Math.round(service.avgRating || 0)} 
                                showCount={true} 
                                count={service.reviewCount || 0}
                                size="sm"
                              />
                            </div>
                            
                            {/* Price Range Display */}
                            {((service.priceRangeMin !== null && service.priceRangeMax !== null) || service.priceRange) && (
                              <div className="mb-2">
                                <div
                                  className="inline-block font-bold text-sm"
                                  style={{
                                    color: '#00A822'
                                  }}
                                >
                                  {service.priceRangeMin !== null && service.priceRangeMax !== null
                                    ? (service.priceRangeMin === service.priceRangeMax 
                                        ? `$${service.priceRangeMin}` 
                                        : `$${service.priceRangeMin} - $${service.priceRangeMax}`)
                                    : service.priceRange === 'LOW' ? '$5 - $15'
                                    : service.priceRange === 'MEDIUM' ? '$15 - $35'
                                    : service.priceRange === 'HIGH' ? '$35 - $75'
                                    : null
                                  }
                                </div>
                              </div>
                            )}
                            
                            {/* Open/Closed Status Badge */}
                            {service.isOpen !== undefined && (
                              <div className="mb-1 flex items-center gap-2">
                                <Badge 
                                  className={cn(
                                    "text-xs font-semibold",
                                    service.isOpen 
                                      ? "bg-green-500 text-white" 
                                      : "bg-orange-500 text-white"
                                  )}
                                >
                                  {service.isOpen ? "Open" : "Closed"}
                                </Badge>
                              </div>
                            )}
                            
                            {/* Order Type Indicators */}
                            {(() => {
                              const indicators: { icon: any; label: string }[] = [];
                              if (service.hasBookingCalendar) indicators.push({ icon: Calendar, label: 'Booking' });
                              if (service.mobileServiceAvailable) indicators.push({ icon: Wrench, label: 'Mobile' });
                              if (service.deliveryAvailable) indicators.push({ icon: Truck, label: 'Delivery' });
                              if (service.giftsEnabled) indicators.push({ icon: Gift, label: 'Gift' });
                              
                              if (indicators.length === 0) return null;
                              
                              return (
                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  {indicators.map(({ icon: Icon, label }) => (
                                    <div 
                                      key={label}
                                      className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-muted/60 border border-border/50"
                                      title={label}
                                    >
                                      <Icon className="h-2.5 w-2.5 text-muted-foreground" />
                                      <span className="text-[9px] font-medium text-muted-foreground">{label}</span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                            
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
                      {t('services.noServicesFound', 'No services found in this category')}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* SPECIALISTS TAB CONTENT */}
              <TabsContent value="SPECIALISTS" className="mt-0">
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <TabsList className="grid grid-cols-3 mb-4">
                      {SPECIALIST_SUB_TABS.map((subTab) => {
                        const IconComponent = getSubTabIcon('SPECIALISTS', subTab.id);
                        return (
                          <TabsTrigger 
                            key={subTab.id} 
                            value={subTab.id} 
                            className="flex items-center gap-2"
                            data-testid={`subtab-${subTab.id.toLowerCase()}`}
                          >
                            {IconComponent && <IconComponent className="h-4 w-4" />}
                            {subTab.label}
                          </TabsTrigger>
                        );
                      })}
                    </TabsList>
                  </Tabs>
                </div>

                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-2 pb-2">
                    {getActiveCategories().map((category) => (
                      <Button
                        key={category.id}
                        variant={selectedCategory === category.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedCategory(category.id)}
                        className="rounded-full flex items-center whitespace-nowrap"
                        data-testid={`filter-${category.id.toLowerCase()}`}
                      >
                        {getCategoryIcon(category.id)}
                        {category.label}
                      </Button>
                    ))}
                  </div>
                </ScrollArea>

                <div className="mb-12">
                  {isLoading ? (
                    <AnimatedLoadingScreen />
                  ) : filteredServices.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                      {filteredServices.map((service: any) => (
                        <Card 
                          key={service.id} 
                          className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                          onClick={() => navigate(`/business/${service.id}`)}
                          data-testid={`card-service-${service.id}`}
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
                            <div className="absolute bottom-2 right-2 flex space-x-1">
                              {isVerified(service) && (
                                <TooltipProvider>
                                  <Tooltip>
                                    <TooltipTrigger asChild>
                                      <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                                        <Award className="h-3 w-3 mr-1" />
                                        {t('services.verified', 'Verified')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.verifiedProvider', 'Verified service provider')}</p>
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
                                        {t('services.safety', 'Safety')}
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>{t('services.safetyCertified', 'Safety certified provider')}</p>
                                    </TooltipContent>
                                  </Tooltip>
                                </TooltipProvider>
                              )}
                            </div>
                          </div>
                          <CardContent className="p-3 flex-grow flex flex-col">
                            <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                            <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                              {service.categories?.map((category: string) => formatCategory(category)).join(', ')}
                            </p>
                            <div className="mb-2">
                              <InbonaireRating 
                                rating={Math.round(service.avgRating || 0)} 
                                showCount={true} 
                                count={service.reviewCount || 0}
                                size="sm"
                              />
                            </div>
                            
                            {/* Price Range Display */}
                            {((service.priceRangeMin !== null && service.priceRangeMax !== null) || service.priceRange) && (
                              <div className="mb-2">
                                <div
                                  className="inline-block font-bold text-sm"
                                  style={{
                                    color: '#00A822'
                                  }}
                                >
                                  {service.priceRangeMin !== null && service.priceRangeMax !== null
                                    ? (service.priceRangeMin === service.priceRangeMax 
                                        ? `$${service.priceRangeMin}` 
                                        : `$${service.priceRangeMin} - $${service.priceRangeMax}`)
                                    : service.priceRange === 'LOW' ? '$5 - $15'
                                    : service.priceRange === 'MEDIUM' ? '$15 - $35'
                                    : service.priceRange === 'HIGH' ? '$35 - $75'
                                    : null
                                  }
                                </div>
                              </div>
                            )}
                            
                            {/* Open/Closed Status Badge */}
                            {service.isOpen !== undefined && (
                              <div className="mb-1 flex items-center gap-2">
                                <Badge 
                                  className={cn(
                                    "text-xs font-semibold",
                                    service.isOpen 
                                      ? "bg-green-500 text-white" 
                                      : "bg-orange-500 text-white"
                                  )}
                                >
                                  {service.isOpen ? "Open" : "Closed"}
                                </Badge>
                              </div>
                            )}
                            
                            {/* Order Type Indicators */}
                            {(() => {
                              const indicators: { icon: any; label: string }[] = [];
                              if (service.hasBookingCalendar) indicators.push({ icon: Calendar, label: 'Booking' });
                              if (service.mobileServiceAvailable) indicators.push({ icon: Wrench, label: 'Mobile' });
                              if (service.deliveryAvailable) indicators.push({ icon: Truck, label: 'Delivery' });
                              if (service.giftsEnabled) indicators.push({ icon: Gift, label: 'Gift' });
                              
                              if (indicators.length === 0) return null;
                              
                              return (
                                <div className="mb-2 flex flex-wrap items-center gap-1">
                                  {indicators.map(({ icon: Icon, label }) => (
                                    <div 
                                      key={label}
                                      className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-muted/60 border border-border/50"
                                      title={label}
                                    >
                                      <Icon className="h-2.5 w-2.5 text-muted-foreground" />
                                      <span className="text-[9px] font-medium text-muted-foreground">{label}</span>
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                            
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
                      {t('services.noServicesFound', 'No services found in this category')}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>

      {/* Back to top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-24 right-4 rounded-full shadow-lg z-10 h-10 w-10 p-0"
          onClick={scrollToTop}
          data-testid="button-back-to-top"
        >
          <ArrowUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}