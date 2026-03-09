import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { AnimatedLoadingScreen } from "@/components/loading-fallback";
import { PaginatedGrid } from "@/components/paginated-grid";
import { useState, useMemo, useEffect } from "react";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ArrowUp, Shield, Award, Clock, 
  Scissors, Dumbbell, Heart, Car, Wrench, Home, 
  Briefcase, Baby, Camera, Plus, Calendar, 
  MessageCircle, BadgeCheck, Key, Package,
  Sparkles, Activity, Stethoscope, Bike, Building2,
  HardHat, Hammer, GraduationCap, Scale, Tv, Megaphone, Radio, Shirt, Truck, Gift, DollarSign, Loader2
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { PriceRangeBadge } from "@/components/price-range-badge";
import { 
  SERVICE_CATEGORIES,
  WELLNESS_SUB_TABS,
  BEAUTY_CATEGORIES,
  FITNESS_CATEGORIES,
  CARE_CATEGORIES,
  SPECIALIST_CATEGORIES,
  formatCategory 
} from "@/lib/utils/constants";
import { Input } from "@/components/ui/input";
import { Search, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { ViewServicesPopup } from "@/components/view-services-popup";

export default function ServicesPage() {
  const { t } = useLanguage();
  const cartStore = useCartStore();
  const [activeTab, setActiveTab] = useState("WELLNESS");
  const [activeSubTab, setActiveSubTab] = useState("BEAUTY");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const BUDGET_LIMIT = 25.00;
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { hasBusinessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showServicesPopup, setShowServicesPopup] = useState(false);
  const [selectedServiceBusiness, setSelectedServiceBusiness] = useState<any>(null);

  // Clear business context and track pool payments on services page
  useCartVisibility({ isBusinessPage: false });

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

  // Fetch service deals
  const { data: serviceDeals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals", { businessType: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Rental popup state
  const [selectedRental, setSelectedRental] = useState<any>(null);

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
      // Specialist categories
      'TECHNICIAN': Wrench,
      'EDUCATION': GraduationCap,
      'LAW_FINANCE': Scale,
      'MEDIA': Camera,
      'OTHER': Briefcase,
    };
    return iconMap[subTabId] || null;
  };

  // Get icon component from string name
  const getIconFromString = (iconName: string) => {
    const iconMap: Record<string, any> = {
      'Heart': Heart,
      'Car': Car,
      'Wrench': Wrench,
      'GraduationCap': GraduationCap,
    };
    return iconMap[iconName] || Heart;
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
    // Rentals have no category filters per spec
    if (activeTab === 'RENTAL') {
      return [];
    }
    // Specialists have direct categories, no subcategories
    if (activeTab === 'SPECIALISTS') {
      return SPECIALIST_CATEGORIES;
    }
    return [];
  };

  // Get icon for category
  const getCategoryIcon = (categoryId: string) => {
    const iconMap: Record<string, any> = {
      // Beauty (DB enum values)
      'SPA_WELLNESS': Heart,
      'BEAUTY': Scissors,
      'MASSAGE': Sparkles,
      'TAILORING': Shirt,
      // Care (DB enum values)
      'OTHER_SERVICES': Stethoscope,
      'CHILDCARE': Heart,
      'PETCARE': Activity,
      // Fitness (DB enum values)
      'FITNESS': Dumbbell,
      'YOGA': Activity,
      'DIVE_SHOPS': Activity,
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
      // Specialist (direct categories, no subcategories)
      'TECHNICIAN': Wrench,
      'EDUCATION': GraduationCap,
      'LAW_FINANCE': Scale,
      'MEDIA': Camera,
      'OTHER': Briefcase,
    };

    const IconComponent = iconMap[categoryId];
    return IconComponent ? <IconComponent className="h-4 w-4 mr-2" /> : null;
  };

  // Handle main tab change - reset all filter/search state per tab
  const handleTabChange = (value: string) => {
    setActiveTab(value);

    // Set default sub-tab for each main tab
    if (value === 'WELLNESS') {
      setActiveSubTab('BEAUTY');
    } else if (value === 'RENTAL') {
      setActiveSubTab('VEHICLES');
    } else if (value === 'SPECIALISTS') {
      setActiveSubTab(''); // Specialists have no sub-tabs
    }

    // Reset all filter state when switching tabs
    setSelectedCategory("");
    setSearchQuery("");
    setBudgetFilterActive(false);
  };

  // Handle sub-tab change - reset category and search per sub-tab
  const handleSubTabChange = (value: string) => {
    setActiveSubTab(value);
    setSelectedCategory("");
    setSearchQuery("");
  };

  // Filter services based on selected category, tab, budget, and search
  // Each tab has its own filtering logic
  const filteredServices = useMemo(() => {
    return services.filter((service: any) => {
      // Search filter - applies to all tabs
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = service.name?.toLowerCase().includes(query);
        const descMatch = service.description?.toLowerCase().includes(query);
        if (!nameMatch && !descMatch) return false;
      }
      
      // Tab-specific filtering
      if (activeTab === 'WELLNESS') {
        // Wellness sub-tab category filtering using actual DB enum values
        const wellnessCategories = {
          'BEAUTY': ['SPA_WELLNESS', 'BEAUTY', 'TAILORING', 'MASSAGE'],
          'CARE': ['CHILDCARE', 'PETCARE', 'OTHER_SERVICES'],
          'FITNESS': ['FITNESS', 'YOGA', 'DIVE_SHOPS']
        };
        const validCategories = wellnessCategories[activeSubTab as keyof typeof wellnessCategories] || [];
        const hasWellnessCategory = service.categories?.some((cat: string) => validCategories.includes(cat));
        if (!hasWellnessCategory && validCategories.length > 0) return false;
        
        // Category filter for selected category within wellness (IDs now match DB enums directly)
        if (selectedCategory) {
          if (!service.categories?.includes(selectedCategory)) return false;
        }
        
        // Budget filter - only applies to Wellness tab
        if (budgetFilterActive) {
          const price = parseFloat(service.price || service.startingPrice || 0);
          if (price > BUDGET_LIMIT || price === 0) return false;
        }
      } else if (activeTab === 'SPECIALISTS') {
        const specialistMainCategories = ['SPECIALISTS', 'TECHNICIANS'];
        const specialistSubCategories = ['TECHNICIAN', 'EDUCATION', 'LAW_FINANCE', 'MEDIA', 'OTHER', 'TECHNICIANS', 'BUILDERS'];
        const specialistCategoryTags = ['TECHNICIAN', 'EDUCATION', 'LAW_FINANCE', 'MEDIA', 'OTHER'];
        const isSpecialist = specialistMainCategories.includes(service.mainCategory) ||
          specialistSubCategories.includes(service.subCategory) ||
          service.categories?.some((cat: string) => specialistCategoryTags.includes(cat));
        if (!isSpecialist) return false;
        
        if (selectedCategory) {
          const matchesCategory = service.subCategory === selectedCategory ||
            service.mainCategory === selectedCategory ||
            service.categories?.includes(selectedCategory);
          const technicianAliases = ['TECHNICIAN', 'TECHNICIANS', 'BUILDERS'];
          if (selectedCategory === 'TECHNICIAN') {
            if (!technicianAliases.includes(service.subCategory) && !technicianAliases.includes(service.mainCategory) && !service.categories?.some((c: string) => technicianAliases.includes(c))) return false;
          } else if (!matchesCategory) return false;
        }
      }
      if (activeTab === 'RENTAL') {
        const rentalCategories = ['CAR_RENTAL', 'MOTORBIKE_RENTAL', 'OTHER_VEHICLE', 'LONG_TERM', 'SHORT_TERM', 'COMMERCIAL', 'HEAVY_EQUIPMENT', 'PARTY_RENTAL', 'OTHER_EQUIPMENT', 'RENTAL', 'VEHICLES', 'HOUSING', 'EQUIPMENT'];
        const isRental = service.mainCategory === 'RENTAL' ||
          rentalCategories.includes(service.subCategory) ||
          service.categories?.some((cat: string) => rentalCategories.includes(cat));
        if (!isRental) return false;
      }
      
      return true;
    });
  }, [services, activeTab, activeSubTab, selectedCategory, budgetFilterActive, BUDGET_LIMIT, searchQuery]);

  // Rentals no longer need filtering per spec - mock data is displayed directly

  // Check if service provider is verified
  const isVerified = (service: any) => {
    return service.verificationStatus === "VERIFIED";
  };

  // Check if service provider has safety certification
  const hasSafetyCert = (service: any) => {
    return service.safetyCertified === true;
  };

  // Fetch verified service favorites for the authenticated user
  const { data: favoriteServices = [], isLoading: favoritesLoading } = useQuery({
    queryKey: ["/api/favorites", { type: "SERVICE" }],
    queryFn: async () => {
      if (!user) return [];
      const res = await fetch("/api/favorites?type=SERVICE");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user
  });

  // Handle rental listing submission
  const handleSubmitRental = () => {
    if (!user) {
      toast({
        title: t('services.loginRequired'),
        description: t('services.loginToCreate'),
        variant: "destructive"
      });
      navigate("/auth");
      return;
    }

    if (!hasBusinessAccount) {
      toast({
        title: t('services.businessRequired'),
        description: t('services.businessRequiredDesc'),
        variant: "destructive"
      });
      navigate("/business-setup");
      return;
    }

    navigate("/business-dashboard");
  };

  const contactProviderMutation = useMutation({
    mutationFn: async ({ recipientId, content }: { recipientId: number; content: string }) => {
      return apiRequest("POST", "/api/messages", { recipientId, content });
    },
    onSuccess: () => {
      toast({
        title: t('services.contactRequestSent'),
        description: t('services.contactRequestDesc'),
      });
      setSelectedRental(null);
      navigate("/chat");
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error'),
        description: error.message || "Failed to contact provider",
        variant: "destructive",
      });
    },
  });

  const handleContactProvider = () => {
    if (!user) {
      toast({
        title: t('services.loginRequired'),
        description: t('services.loginToContact'),
        variant: "destructive",
      });
      navigate("/auth");
      return;
    }

    if (!selectedRental) return;

    // In a real app, selectedRental would have an ownerId or businessId
    // For this task, we use a fallback ID if not present
    const recipientId = selectedRental.ownerId || selectedRental.businessId || 1;
    
    contactProviderMutation.mutate({
      recipientId,
      content: `Hi, I'm interested in your rental: ${selectedRental.title}. Could you provide more details?`,
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground relative pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        {/* Advertisement Banner */}
        <section className="mt-4 mb-6">
          <AdBanner />
        </section>

        {/* User's Service Favorites Section */}
        {user && (
          <section className="mb-6">
            <div className="flex items-center gap-2 mb-3">
              <Heart className="w-5 h-5 text-red-500" />
              <h3 className="font-bold text-lg">{t('services.myFavorites')}</h3>
            </div>
            
            {favoritesLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-24 bg-muted animate-pulse rounded-lg"></div>
                ))}
              </div>
            ) : favoriteServices.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {favoriteServices.map((favorite: any) => (
                  <Card 
                    key={favorite.id}
                    className="p-3 cursor-pointer hover:shadow-md transition-shadow"
                    onClick={() => navigate(`/business/${favorite.businessId || favorite.id}`)}
                  >
                    <div className="flex flex-col items-center text-center">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                        <Building2 className="w-6 h-6 text-primary" />
                      </div>
                      <span className="text-xs font-medium line-clamp-1">{favorite.businessName || favorite.name}</span>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="py-6 text-center border-2 border-dashed rounded-lg bg-muted/30">
                <Heart className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                <p className="text-sm text-muted-foreground">{t('services.noFavoritesYet')}</p>
                <Button 
                  variant="link" 
                  size="sm" 
                  className="text-primary mt-1"
                  onClick={() => handleTabChange('WELLNESS')}
                >
                  {t('services.exploreServices')}
                </Button>
              </div>
            )}
          </section>
        )}

        <div className="mt-4">
          <div className="mb-3 flex justify-between items-center">
            <h2 className="text-xl font-bold">{t('services.services')}</h2>
            {user?.role === "BUSINESS" && (
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => navigate(hasBusinessAccount ? "/business-dashboard" : "/business-setup")}
                data-testid="button-manage-services"
              >
                {hasBusinessAccount ? t('services.manageYourServices') : t('services.addYourServices')}
              </Button>
            )}
          </div>

          {/* Special Offers Section */}
          <section className="mb-6 py-4">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5 text-primary" />
              <h3 className="font-bold text-lg">{t('services.specialOffers')}</h3>
            </div>

            <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
              {dealsLoading ? (
                <div className="w-full py-8 text-center text-muted-foreground">
                  {t('services.loadingOffers')}
                </div>
              ) : serviceDeals.length > 0 ? (
                serviceDeals.slice(0, 4).map((deal: any) => (
                  <DealCard
                    key={deal.id}
                    deal={deal}
                    businessType="SERVICE"
                  />
                ))
              ) : (
                <div className="w-full py-8 text-center text-muted-foreground">
                  {t('services.noOffersAvailable')}
                </div>
              )}
            </div>
          </section>

          <div 
            style={getAnimationStyle()}
          >
            {/* Main Category Buttons - 1x1 Grid Style */}
            <div className="mb-6">
              <div className="grid grid-cols-3 gap-2">
                {SERVICE_CATEGORIES.map((category, idx) => {
                  const isSelected = activeTab === category.id;
                  const IconComponent = getIconFromString(category.icon);
                  
                  const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60'];
                  const borderColor = borderColors[idx % borderColors.length];
                  
                  return (
                    <button
                      key={category.id}
                      onClick={() => handleTabChange(category.id)}
                      className={cn(
                        "flex flex-col items-center justify-center p-3 rounded-lg border-[1.4px] transition-all duration-200",
                        "hover:scale-105 hover:shadow-md",
                        isSelected 
                          ? "bg-[#FFA600] text-white border-[#FFA600] shadow-lg" 
                          : cn("bg-card text-card-foreground hover:border-[#FFA600]/50", borderColor)
                      )}
                      data-testid={`tab-${category.id.toLowerCase()}`}
                    >
                      <IconComponent className={cn(
                        "h-5 w-5 mb-1",
                        isSelected ? "text-white" : "text-muted-foreground"
                      )} />
                      <span className={cn(
                        "text-xs font-medium text-center",
                        isSelected ? "text-white" : "text-foreground"
                      )}>
                        {category.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Contents */}
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full mb-4">

              {/* WELLNESS TAB CONTENT */}
              <TabsContent value="WELLNESS" className="mt-0">
                {/* Wellness Sub-tabs */}
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <ScrollArea className="w-full">
                      <TabsList className="inline-flex w-full min-w-max mb-4">
                        {WELLNESS_SUB_TABS.map((subTab) => {
                          const IconComponent = getSubTabIcon('WELLNESS', subTab.id);
                          return (
                            <TabsTrigger 
                              key={subTab.id} 
                              value={subTab.id} 
                              className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                              data-testid={`subtab-${subTab.id.toLowerCase()}`}
                            >
                              {IconComponent && <IconComponent className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
                              {subTab.label}
                            </TabsTrigger>
                          );
                        })}
                      </TabsList>
                    </ScrollArea>
                  </Tabs>
                </div>

                {/* Budget Filter + Category filters */}
                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-1.5 sm:space-x-2 pb-2">
                    {/* Budget Filter Button */}
                    <Button
                      variant={budgetFilterActive ? "default" : "outline"}
                      size="sm"
                      onClick={() => setBudgetFilterActive(!budgetFilterActive)}
                      className={cn(
                        "rounded-full flex items-center whitespace-nowrap transition-all duration-200 text-xs sm:text-sm px-2.5 sm:px-3 h-8 sm:h-9",
                        budgetFilterActive
                          ? "bg-orange-500 hover:bg-orange-600 text-white border-orange-500"
                          : "text-orange-600 border-orange-500 hover:bg-orange-50"
                      )}
                    >
                      <DollarSign className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-0.5 sm:mr-1" />
                      ≤${BUDGET_LIMIT}
                    </Button>
                    
                    {getActiveCategories().map((category, idx) => {
                      const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60'];
                      const borderColor = borderColors[idx % borderColors.length];
                      
                      return (
                        <Button
                          key={category.id}
                          variant={selectedCategory === category.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(category.id)}
                          className={cn(
                            "rounded-full flex items-center whitespace-nowrap border-[1.4px] text-xs sm:text-sm px-2.5 sm:px-3 h-8 sm:h-9",
                            selectedCategory === category.id 
                              ? "bg-[#FFA600] border-[#FFA600] text-white" 
                              : borderColor
                          )}
                          data-testid={`filter-${category.id.toLowerCase()}`}
                        >
                          {getCategoryIcon(category.id)}
                          {category.label}
                        </Button>
                      );
                    })}
                  </div>
                </ScrollArea>

                {/* Search Bar - Above Business Cards */}
                <div className="mb-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder={t('search.searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Services Grid */}
                <div className="mb-12">
                  <PaginatedGrid
                    items={filteredServices}
                    renderItem={(service: any) => (
                      <Card 
                        key={service.id} 
                        className="overflow-hidden flex flex-col h-full hover:shadow-lg transition-shadow cursor-pointer"
                        data-testid={`card-service-${service.id}`}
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
                          
                          {/* Availability Indicators (Gift, MobileService, Booking, Availability) */}
                          {(() => {
                            const indicators: { icon: any; label: string }[] = [];
                            if (service.giftsEnabled) indicators.push({ icon: Gift, label: 'Gift' });
                            if (service.mobileServiceAvailable) indicators.push({ icon: Truck, label: 'Mobile Service' });
                            if (service.hasBookingCalendar) indicators.push({ icon: Calendar, label: 'Booking' });
                            if (service.isOpen !== undefined) indicators.push({ 
                              icon: Clock, 
                              label: service.isOpen ? 'Available' : 'Unavailable' 
                            });
                            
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
                          
                          <div className="flex items-center text-xs text-muted-foreground mb-2">
                            <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="line-clamp-1">{service.address}</p>
                          </div>
                          
                          {/* View Services Button */}
                          <Button
                            size="sm"
                            className="w-full mt-auto bg-[#FFA600] hover:bg-[#E69500] text-white"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedServiceBusiness(service);
                              setShowServicesPopup(true);
                            }}
                          >
                            View Services
                          </Button>
                        </CardContent>
                      </Card>
                    )}
                    isLoading={isLoading}
                    loadingSkeleton={
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {Array.from({ length: 12 }).map((_, i) => (
                          <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                        ))}
                      </div>
                    }
                    emptyMessage={t('services.noServicesFound', 'No services found in this category')}
                  />
                </div>
              </TabsContent>

              {/* RENTALS TAB CONTENT */}
              <TabsContent value="RENTAL" className="mt-0">
                {/* Rental Sub-tabs - Vehicles and Housing only */}
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <TabsList className="inline-flex w-full mb-4">
                      <TabsTrigger 
                        value="VEHICLES" 
                        className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                        data-testid="subtab-vehicles"
                      >
                        <Car className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        Vehicles
                      </TabsTrigger>
                      <TabsTrigger 
                        value="HOUSING" 
                        className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                        data-testid="subtab-housing"
                      >
                        <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                        Housing
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>

                {/* No filters or search per spec */}
                
                {/* Create Listing Button - Only for service business accounts */}
                {user?.role === "BUSINESS" && hasBusinessAccount && (
                  <div className="mb-4">
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => navigate("/business-dashboard")}
                      className="flex items-center gap-2"
                    >
                      <Plus className="h-4 w-4" />
                      Create Listing
                    </Button>
                  </div>
                )}

                {/* Rental Listings - Mock Data */}
                <div className="mb-12">
                  {activeSubTab === "VEHICLES" ? (
                    <PaginatedGrid
                      items={[
                        { id: 1, title: "Toyota Corolla 2022", price: "$45/day", location: "Kralendijk", features: ["AC", "Automatic", "4 Seats"], available: true, imageUrl: "/api/placeholder/300/200" },
                        { id: 2, title: "Suzuki Jimny 4x4", price: "$55/day", location: "Rincon", features: ["4WD", "Manual", "4 Seats"], available: true, imageUrl: "/api/placeholder/300/200" },
                        { id: 3, title: "Scooter 125cc", price: "$25/day", location: "Kralendijk", features: ["Helmet included", "Automatic"], available: false, imageUrl: "/api/placeholder/300/200" },
                        { id: 4, title: "Pickup Truck", price: "$65/day", location: "North Bonaire", features: ["Large Bed", "Manual", "2 Seats"], available: true, imageUrl: "/api/placeholder/300/200" }
                      ]}
                      renderItem={(vehicle: any) => (
                        <Card 
                          key={vehicle.id} 
                          className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                          onClick={() => setSelectedRental({ ...vehicle, type: 'vehicle' })}
                          data-testid={`card-vehicle-${vehicle.id}`}
                        >
                          <div className="h-40 relative">
                            <img 
                              src={vehicle.imageUrl} 
                              alt={vehicle.title}
                              className="w-full h-full object-cover"
                            />
                            <Badge 
                              className={cn(
                                "absolute top-2 right-2 text-xs",
                                vehicle.available ? "bg-green-500" : "bg-orange-500"
                              )}
                            >
                              {vehicle.available ? "Available" : "Unavailable"}
                            </Badge>
                          </div>
                          <CardContent className="p-3 flex-grow flex flex-col">
                            <h3 className="font-medium text-sm line-clamp-1">{vehicle.title}</h3>
                            <div className="font-bold text-green-600 mb-2">{vehicle.price}</div>
                            <div className="flex flex-wrap gap-1 mb-2">
                              {vehicle.features.map((f: string, i: number) => (
                                <span key={i} className="text-[10px] px-1.5 py-0.5 bg-muted rounded">{f}</span>
                              ))}
                            </div>
                            <div className="flex items-center text-xs text-muted-foreground mt-auto">
                              <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                              <p className="line-clamp-1">{vehicle.location}</p>
                            </div>
                          </CardContent>
                        </Card>
                      )}
                      isLoading={isLoading}
                      loadingSkeleton={
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {Array.from({ length: 12 }).map((_, i) => (
                            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                          ))}
                        </div>
                      }
                      emptyMessage="No vehicles available"
                    />
                  ) : activeSubTab === "HOUSING" ? (
                    <PaginatedGrid
                      items={[
                        { id: 1, title: "Beach Front Apartment", price: "$1,200/mo", location: "Kralendijk", features: ["2 Bed", "Ocean View", "Furnished"], available: true, imageUrl: "/api/placeholder/300/200" },
                        { id: 2, title: "Cozy Studio", price: "$650/mo", location: "Rincon", features: ["1 Bed", "AC", "Utilities incl."], available: true, imageUrl: "/api/placeholder/300/200" },
                        { id: 3, title: "Family House", price: "$2,500/mo", location: "Sabadeco", features: ["4 Bed", "Pool", "Garden"], available: false, imageUrl: "/api/placeholder/300/200" },
                        { id: 4, title: "Commercial Space", price: "$800/mo", location: "Downtown", features: ["50m²", "Street access"], available: true, imageUrl: "/api/placeholder/300/200" }
                      ]}
                      renderItem={(housing: any) => (
                        <Card 
                          key={housing.id} 
                          className="overflow-hidden cursor-pointer flex flex-col h-full hover:shadow-lg transition-shadow"
                          onClick={() => setSelectedRental({ ...housing, type: 'housing' })}
                          data-testid={`card-housing-${housing.id}`}
                        >
                          <div className="h-40 relative">
                            <img 
                              src={housing.imageUrl} 
                              alt={housing.title}
                              className="w-full h-full object-cover"
                            />
                            <Badge 
                              className={cn(
                                "absolute top-2 right-2 text-xs",
                                housing.available ? "bg-green-500" : "bg-orange-500"
                              )}
                            >
                              {housing.available ? "Available" : "Rented"}
                            </Badge>
                          </div>
                          <CardContent className="p-3 flex-grow flex flex-col">
                            <h3 className="font-medium text-sm line-clamp-1">{housing.title}</h3>
                            <div className="font-bold text-green-600 mb-2">{housing.price}</div>
                            <div className="flex flex-wrap gap-1 mb-2">
                              {housing.features.map((f: string, i: number) => (
                                <span key={i} className="text-[10px] px-1.5 py-0.5 bg-muted rounded">{f}</span>
                              ))}
                            </div>
                            <div className="flex items-center text-xs text-muted-foreground mt-auto">
                              <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                              <p className="line-clamp-1">{housing.location}</p>
                            </div>
                          </CardContent>
                        </Card>
                      )}
                      isLoading={isLoading}
                      loadingSkeleton={
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {Array.from({ length: 12 }).map((_, i) => (
                            <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                          ))}
                        </div>
                      }
                      emptyMessage="No housing available"
                    />
                  ) : (
                    <div className="py-8 text-center text-muted-foreground">
                      Select a category above to view listings
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* SPECIALISTS TAB CONTENT */}
              <TabsContent value="SPECIALISTS" className="mt-0">
                {/* Specialist Categories - No sub-tabs, direct category buttons */}
                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-1.5 sm:space-x-2 pb-2">
                    {SPECIALIST_CATEGORIES.map((category, idx) => {
                      const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60'];
                      const borderColor = borderColors[idx % borderColors.length];
                      const IconComponent = getSubTabIcon('SPECIALISTS', category.id);
                      
                      return (
                        <Button
                          key={category.id}
                          variant={selectedCategory === category.id ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(selectedCategory === category.id ? "" : category.id)}
                          className={cn(
                            "rounded-full flex items-center whitespace-nowrap border-[1.4px] text-xs sm:text-sm px-2.5 sm:px-3 h-8 sm:h-9",
                            selectedCategory === category.id 
                              ? "bg-[#FFA600] border-[#FFA600] text-white" 
                              : borderColor
                          )}
                          data-testid={`filter-${category.id.toLowerCase()}`}
                        >
                          {IconComponent && <IconComponent className="h-3.5 w-3.5 sm:h-4 sm:w-4 mr-0.5 sm:mr-1" />}
                          {category.label}
                        </Button>
                      );
                    })}
                  </div>
                </ScrollArea>
                
                {/* Search Bar - Above Business Cards */}
                <div className="mb-4">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="Search specialists..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                <div className="mb-12">
                  <PaginatedGrid
                    items={filteredServices}
                    renderItem={(service: any) => (
                      <Card 
                        key={service.id} 
                        className="overflow-hidden flex flex-col h-full hover:shadow-lg transition-shadow cursor-pointer"
                        data-testid={`card-specialist-${service.id}`}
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
                          <Badge className="absolute top-2 left-2 text-xs bg-purple-500">
                            {formatCategory(service.subCategory || service.mainCategory || (service.categories?.[0] ?? ''))}
                          </Badge>
                          <div className="absolute bottom-2 right-2 flex space-x-1">
                            {isVerified(service) && (
                              <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                                <Award className="h-3 w-3 mr-1" />
                                Verified
                              </Badge>
                            )}
                          </div>
                        </div>
                        <CardContent className="p-3 flex-grow flex flex-col">
                          <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                          <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{service.description}</p>
                          <div className="mb-2">
                            <InbonaireRating 
                              rating={Math.round(service.avgRating || 0)} 
                              showCount={true} 
                              count={service.reviewCount || 0}
                              size="sm"
                            />
                          </div>
                          
                          {((service.priceRangeMin !== null && service.priceRangeMax !== null) || service.priceRange) && (
                            <div className="mb-2">
                              <div
                                className="inline-block font-bold text-sm"
                                style={{ color: '#00A822' }}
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
                          
                          {(() => {
                            const indicators: { icon: any; label: string }[] = [];
                            if (service.giftsEnabled) indicators.push({ icon: Gift, label: 'Gift' });
                            if (service.mobileServiceAvailable) indicators.push({ icon: Truck, label: 'Mobile Service' });
                            if (service.hasBookingCalendar) indicators.push({ icon: Calendar, label: 'Booking' });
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
                          
                          <div className="flex items-center text-xs text-muted-foreground mb-2">
                            <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="line-clamp-1">{service.address}</p>
                          </div>
                          
                          <Button
                            size="sm"
                            className="w-full mt-auto bg-[#FFA600] hover:bg-[#E69500] text-white"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedServiceBusiness(service);
                              setShowServicesPopup(true);
                            }}
                          >
                            View Services
                          </Button>
                        </CardContent>
                      </Card>
                    )}
                    isLoading={isLoading}
                    loadingSkeleton={
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {Array.from({ length: 12 }).map((_, i) => (
                          <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                        ))}
                      </div>
                    }
                    emptyMessage="No specialists found in this category"
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Favorites Section - Visible only to logged-in users */}
          {user && (
            <section className="mb-8">
              <h2 className="text-lg font-bold mb-3">{t('services.favorites', 'Your Favorite Services')}</h2>
              <div className="overflow-x-auto pb-2 -mx-4 px-4">
                <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                  {[
                    { id: 301, name: "Zen Spa & Wellness", imageUrl: "/api/placeholder/100/100" },
                    { id: 302, name: "QuickFix Home Repair", imageUrl: "/api/placeholder/100/100" }
                  ].map((fav) => (
                    <div
                      key={fav.id}
                      className="w-32 flex-shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => navigate(`/business/${fav.id}`)}
                    >
                      <div className="aspect-square rounded-lg overflow-hidden mb-2 border border-border">
                        <img
                          src={fav.imageUrl}
                          alt={fav.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-sm font-medium text-center line-clamp-2">{fav.name}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>

      {/* Back to top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-[calc(var(--bottom-nav-height)+1rem)] right-4 rounded-full shadow-lg z-10 h-10 w-10 p-0"
          onClick={scrollToTop}
          data-testid="button-back-to-top"
        >
          <ArrowUp className="h-5 w-5" />
        </Button>
      )}

      {/* Rental Detail Popup */}
      <Dialog open={!!selectedRental} onOpenChange={(open) => !open && setSelectedRental(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedRental?.title}</DialogTitle>
          </DialogHeader>
          {selectedRental && (
            <div className="space-y-4">
              <div className="aspect-video rounded-lg overflow-hidden">
                <img 
                  src={selectedRental.imageUrl} 
                  alt={selectedRental.title}
                  className="w-full h-full object-cover"
                />
              </div>
              
              <div className="flex items-center justify-between">
                <span className="font-bold text-xl text-green-600">{selectedRental.price}</span>
                <Badge className={cn(
                  selectedRental.available ? "bg-green-500" : "bg-orange-500"
                )}>
                  {selectedRental.available ? "Available" : selectedRental.type === 'housing' ? "Rented" : "Unavailable"}
                </Badge>
              </div>
              
              <div>
                <h4 className="font-medium text-sm mb-2">Features</h4>
                <div className="flex flex-wrap gap-2">
                  {selectedRental.features?.map((f: string, i: number) => (
                    <span key={i} className="text-sm px-2 py-1 bg-muted rounded">{f}</span>
                  ))}
                </div>
              </div>
              
              <div className="flex items-center text-muted-foreground">
                <MapPin className="mr-2 h-4 w-4" />
                <span>{selectedRental.location}</span>
              </div>
              
              {selectedRental.type === 'vehicle' && (
                <div className="pt-2 border-t">
                  <h4 className="font-medium text-sm mb-2">Availability</h4>
                  <p className="text-sm text-muted-foreground">Contact the provider for booking details and availability calendar.</p>
                </div>
              )}
              
              {selectedRental.type === 'housing' && (
                <div className="pt-2 border-t">
                  <h4 className="font-medium text-sm mb-2">Rental Terms</h4>
                  <p className="text-sm text-muted-foreground">Contact the property owner for lease terms and viewing appointments.</p>
                </div>
              )}
              
              <Button 
                className="w-full bg-[#FFA600] hover:bg-[#E69500] text-white" 
                onClick={handleContactProvider}
                disabled={contactProviderMutation.isPending}
              >
                {contactProviderMutation.isPending ? (
                  <span className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </span>
                ) : (
                  'Contact Provider'
                )}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* View Services Popup */}
      <ViewServicesPopup
        isOpen={showServicesPopup}
        onClose={() => {
          setShowServicesPopup(false);
          setSelectedServiceBusiness(null);
        }}
        business={selectedServiceBusiness}
        onVisitProfile={() => {
          setShowServicesPopup(false);
          if (selectedServiceBusiness) {
            navigate(`/business/${selectedServiceBusiness.id}`);
          }
        }}
      />
    </div>
  );
}