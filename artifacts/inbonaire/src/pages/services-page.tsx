import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { AnimatedLoadingScreen } from "@/components/loading-fallback";
import { PaginatedGrid } from "@/components/paginated-grid";
import LoadingFallback from "@/components/loading-fallback";
import { useState, useMemo, useEffect, useRef } from "react";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ArrowUp, Shield, Award, Clock, 
  Scissors, Dumbbell, Heart, Car, Wrench, Home, 
  Briefcase, Baby, Camera, Plus, Calendar, 
  MessageCircle, BadgeCheck, Key, Package,
  Sparkles, Activity, Stethoscope, Bike, Building2,
  HardHat, Hammer, GraduationCap, Scale, Tv, Megaphone, Radio, Shirt, Truck, Gift, DollarSign, Loader2,
  ChevronLeft, ChevronRight, ImageIcon, X as XIcon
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
import { Slider } from "@/components/ui/slider";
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
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { getUserFriendlyErrorMessage } from "@/lib/error-utils";
import { LegalFooterLinks } from "@/components/legal-footer-links";
import { ViewServicesPopup } from "@/components/view-services-popup";

interface BudgetFilterControlProps {
  active: boolean;
  onToggle: () => void;
  limit: number;
  onLimitChange: (value: number) => void;
  presets: number[];
  className?: string;
  wasActiveOnMount?: boolean;
  bannerDismissed?: boolean;
  onDismissBanner?: () => void;
}

function BudgetFilterControl({ active, onToggle, limit, onLimitChange, presets, className, wasActiveOnMount, bannerDismissed, onDismissBanner }: BudgetFilterControlProps) {
  return (
    <div className={cn("mb-4 space-y-3", className)}>
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={onToggle}
          className={cn(
            "flex items-center gap-2 px-4 py-2 rounded-full border-2 transition-all duration-200",
            active
              ? "bg-orange-500 border-orange-500 text-white"
              : "bg-card border-orange-500/50 text-foreground hover:border-orange-500"
          )}
        >
          <DollarSign className="h-4 w-4" />
          <span className="text-sm font-medium">Budget ${limit}</span>
        </button>
        {active && (
          <div className="flex items-center gap-1 flex-wrap">
            {presets.map((preset) => (
              <button
                key={preset}
                onClick={() => onLimitChange(preset)}
                className={cn(
                  "px-3 py-1 rounded-full text-xs font-medium border transition-all",
                  limit === preset
                    ? "bg-orange-500 border-orange-500 text-white"
                    : "bg-card border-border text-foreground hover:border-orange-400"
                )}
              >
                ${preset}
              </button>
            ))}
          </div>
        )}
      </div>
      {active && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs text-muted-foreground w-6">$10</span>
          <Slider
            value={[limit]}
            onValueChange={([val]) => onLimitChange(val)}
            min={10}
            max={150}
            step={5}
            className="flex-1"
          />
          <span className="text-xs text-muted-foreground w-8">$150</span>
        </div>
      )}
      {wasActiveOnMount && active && !bannerDismissed && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/40">
          <span className="text-xs text-orange-700 dark:text-orange-300 font-medium flex-1">
            Budget filter from last visit — showing services under ${limit}
          </span>
          <button
            onClick={onDismissBanner}
            className="text-orange-400 hover:text-orange-600 dark:hover:text-orange-200 flex-shrink-0 transition-colors"
            aria-label="Dismiss budget filter notice"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function ServicesPage() {
  const { t } = useLanguage();

  useDocumentMeta({
    title: 'Services in Bonaire',
    description: 'Find local services in Bonaire: beauty, wellness, fitness, home repair, healthcare, professional services, and more from trusted island providers.',
    ogUrl: 'https://inbonaire.com/services',
    canonicalUrl: 'https://inbonaire.com/services',
  });

  const cartStore = useCartStore();
  const [activeTab, setActiveTab] = useState("WELLNESS");
  const [activeSubTab, setActiveSubTab] = useState("BEAUTY");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [budgetFilterActive, setBudgetFilterActive] = useState(() => localStorage.getItem("inbonaire_services_budget") === "true");
  const budgetWasActiveOnMount = useRef(localStorage.getItem("inbonaire_services_budget") === "true");
  const [budgetBannerDismissed, setBudgetBannerDismissed] = useState(false);
  const [budgetLimit, setBudgetLimit] = useState<number>(() => {
    const saved = localStorage.getItem("inbonaire_services_budget_limit");
    const parsed = saved ? Number(saved) : 25;
    return Number.isFinite(parsed) && parsed <= 150 ? Math.max(10, parsed) : 25;
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { hasBusinessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showServicesPopup, setShowServicesPopup] = useState(false);
  const [selectedServiceBusiness, setSelectedServiceBusiness] = useState<any>(null);
  const [lightboxPhotos, setLightboxPhotos] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [selectedRental, setSelectedRental] = useState<any>(null);

  // Clear business context and track pool payments on services page
  useCartVisibility({ isBusinessPage: false });

  useSwipeRegistration({
    type: 'services-subtab',
    route: '/services',
    servicesTab: activeTab,
    servicesSubTab: activeSubTab,
  });

  useEffect(() => {
    localStorage.setItem("inbonaire_services_budget", budgetFilterActive.toString());
  }, [budgetFilterActive]);

  useEffect(() => {
    localStorage.setItem("inbonaire_services_budget_limit", budgetLimit.toString());
  }, [budgetLimit]);

  const BUDGET_PRESETS = [15, 25, 50, 75, 100];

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
  const { data: services = [], isLoading, isError: servicesError, refetch: refetchServices } = useQuery({
    queryKey: ["/api/businesses", { type: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch services");
      return res.json();
    }
  });

  // Fetch service deals
  const { data: serviceDeals = [], isLoading: dealsLoading, isError: dealsError, refetch: refetchDeals } = useQuery({
    queryKey: ["/api/deals", { businessType: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Fetch rental listings from real API
  const { data: rentalListings = [], isLoading: rentalsLoading, isError: rentalsError, refetch: refetchRentals } = useQuery({
    queryKey: ["/api/rental-listings"],
    queryFn: async () => {
      const res = await fetch("/api/rental-listings");
      if (!res.ok) throw new Error("Failed to fetch rentals");
      return res.json();
    }
  });

  // Fetch budget services from API (enabled only when budget filter is active)
  // Include activeTab and activeSubTab in the query key so results are scoped to the current category view
  const { data: budgetServices = [] } = useQuery<any[]>({
    queryKey: ["/api/budget-services", { minPrice: 10, maxPrice: budgetLimit, activeTab, activeSubTab }],
    queryFn: async () => {
      const params = new URLSearchParams({
        minPrice: "10",
        maxPrice: String(budgetLimit),
        serviceType: activeTab,
        subType: activeSubTab,
      });
      const res = await fetch(`/api/budget-services?${params}`);
      if (!res.ok) throw new Error("Failed to fetch budget services");
      return res.json();
    },
    enabled: budgetFilterActive
  });

  // Filter rentals based on sub-tab
  const filteredRentals = useMemo(() => {
    return rentalListings.filter((rental: any) => {
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = rental.name?.toLowerCase().includes(query);
        const descMatch = rental.description?.toLowerCase().includes(query);
        if (!nameMatch && !descMatch) return false;
      }

      if (budgetFilterActive) {
        // Derive an effective daily rate: use dailyRate first, then weeklyRate/7, then monthlyRate/30
        let effectiveDailyRate: number | null = null;
        if (rental.dailyRate != null) {
          const r = parseFloat(String(rental.dailyRate).replace(/[^0-9.]/g, ''));
          if (Number.isFinite(r)) effectiveDailyRate = r;
        }
        if (effectiveDailyRate === null && rental.weeklyRate != null) {
          const r = parseFloat(String(rental.weeklyRate).replace(/[^0-9.]/g, ''));
          if (Number.isFinite(r)) effectiveDailyRate = r / 7;
        }
        if (effectiveDailyRate === null && rental.monthlyRate != null) {
          const r = parseFloat(String(rental.monthlyRate).replace(/[^0-9.]/g, ''));
          if (Number.isFinite(r)) effectiveDailyRate = r / 30;
        }
        if (effectiveDailyRate === null) return false; // No parseable rate — exclude when budget is active
        if (effectiveDailyRate > budgetLimit) return false;
      }

      const vehicleCategories = ['CAR_RENTAL', 'MOTORBIKE_RENTAL', 'OTHER_VEHICLE', 'VEHICLES'];
      const housingCategories = ['LONG_TERM', 'SHORT_TERM', 'COMMERCIAL', 'HOUSING'];
      const equipmentCategories = ['HEAVY_EQUIPMENT', 'PARTY_RENTAL', 'OTHER_EQUIPMENT', 'EQUIPMENT'];

      if (activeSubTab === 'VEHICLES') {
        return vehicleCategories.includes(rental.subCategory) || 
               rental.categories?.some((cat: string) => vehicleCategories.includes(cat));
      }
      if (activeSubTab === 'HOUSING') {
        return housingCategories.includes(rental.subCategory) || 
               rental.categories?.some((cat: string) => housingCategories.includes(cat));
      }
      if (activeSubTab === 'EQUIPMENT') {
        return equipmentCategories.includes(rental.subCategory) || 
               rental.categories?.some((cat: string) => equipmentCategories.includes(cat));
      }
      return true;
    });
  }, [rentalListings, activeSubTab, searchQuery, budgetFilterActive, budgetLimit]);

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

    setSelectedCategory("");
    setSearchQuery("");
  };

  // Handle sub-tab change - reset category and search per sub-tab
  const handleSubTabChange = (value: string) => {
    setActiveSubTab(value);
    setSelectedCategory("");
    setSearchQuery("");
  };

  // Filter services based on selected category, tab, budget, and search
  // When budget is active, use API-fetched budgetServices as the primary source;
  // client-side price checks below remain as a secondary safety net.
  const filteredServices = useMemo(() => {
    const source = budgetFilterActive ? budgetServices : services;
    return source.filter((service: any) => {
      // Search filter - applies to all tabs
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const nameMatch = service.name?.toLowerCase().includes(query);
        const descMatch = service.description?.toLowerCase().includes(query);
        if (!nameMatch && !descMatch) return false;
      }
      
      // Resolve numeric price bounds — prefer explicit fields, fall back to enum
      const enumToRange = (pr: string): { min: number; max: number } | null => {
        if (pr === 'LOW') return { min: 5, max: 15 };
        if (pr === 'MEDIUM') return { min: 15, max: 35 };
        if (pr === 'HIGH') return { min: 35, max: 75 };
        return null;
      };
      const resolvePrice = (raw: any): number | null => {
        if (raw == null) return null;
        const v = parseFloat(String(raw).replace(/[^0-9.]/g, ''));
        return Number.isFinite(v) ? v : null;
      };
      const getServicePriceBounds = (svc: any): { min: number | null; max: number | null } => {
        let min = resolvePrice(svc.priceRangeMin);
        let max = resolvePrice(svc.priceRangeMax);
        if (min === null && max === null && svc.priceRange) {
          const r = enumToRange(svc.priceRange);
          if (r) { min = r.min; max = r.max; }
        }
        return { min, max };
      };
      const BUDGET_FLOOR = 10;
      const exceedsBudget = (svc: any): boolean => {
        const { min, max } = getServicePriceBounds(svc);
        if (min !== null && max !== null) {
          if (min < BUDGET_FLOOR) return true; // effective min below floor
          return max > budgetLimit;
        }
        if (min !== null) {
          if (min < BUDGET_FLOOR) return true;
          return min > budgetLimit;
        }
        if (max !== null) {
          if (max < BUDGET_FLOOR) return true; // no explicit min — use max as floor proxy
          return max > budgetLimit;
        }
        return true; // No price data — exclude when budget filter active
      };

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
        
        if (budgetFilterActive && exceedsBudget(service)) return false;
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

        if (budgetFilterActive && exceedsBudget(service)) return false;
      }
      if (activeTab === 'RENTAL') {
        const rentalCategories = ['CAR_RENTAL', 'MOTORBIKE_RENTAL', 'OTHER_VEHICLE', 'LONG_TERM', 'SHORT_TERM', 'COMMERCIAL', 'HEAVY_EQUIPMENT', 'PARTY_RENTAL', 'OTHER_EQUIPMENT', 'RENTAL', 'VEHICLES', 'HOUSING', 'EQUIPMENT'];
        const isRental = service.mainCategory === 'RENTAL' ||
          rentalCategories.includes(service.subCategory) ||
          service.categories?.some((cat: string) => rentalCategories.includes(cat));
        if (!isRental) return false;

        if (budgetFilterActive && exceedsBudget(service)) return false;
      }
      
      return true;
    });
  }, [services, budgetServices, activeTab, activeSubTab, selectedCategory, budgetFilterActive, budgetLimit, searchQuery]);

  // Check if service provider is verified
  const isVerified = (service: any) => {
    return service.verificationStatus === "VERIFIED";
  };

  // Check if service provider has safety certification
  const hasSafetyCert = (service: any) => {
    return service.safetyCertified === true;
  };

  // Fetch all favorites (shared key for cross-tab sync)
  const { data: allFavorites = [], isLoading: favoritesLoading, isError: favoritesError } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user
  });

  const favoriteServices = allFavorites.filter((fav: any) => fav.businessType === 'SERVICE');

  const handleToggleFavorite = async (e: React.MouseEvent, service: any) => {
    e.stopPropagation();
    if (!user) {
      toast({ title: t('services.loginRequired', 'Login required'), description: t('services.loginToFavorite', 'Please log in to save favorites'), variant: "destructive" });
      navigate("/auth");
      return;
    }
    const isFav = allFavorites.some((fav: any) => fav.id === service.id);
    try {
      if (isFav) {
        const res = await fetch(`/api/favorites/${service.id}`, { method: 'DELETE' });
        if (!res.ok) throw new Error('DELETE failed');
        toast({ title: t('services.removedFromFavorites', 'Removed from favorites') });
      } else {
        const res = await fetch('/api/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId: service.id }),
        });
        if (!res.ok) throw new Error('POST failed');
        toast({ title: t('services.addedToFavorites', 'Added to favorites!') });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
    } catch {
      toast({ title: isFav ? t('services.failedToRemoveFavorite', 'Failed to remove favorite') : t('services.failedToSaveFavorite', 'Failed to save favorite'), variant: "destructive" });
    }
  };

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
    onSuccess: (_data, variables) => {
      toast({
        title: t('services.contactRequestSent'),
        description: t('services.contactRequestDesc'),
      });
      setSelectedRental(null);
      navigate(`/chat?userId=${variables.recipientId}`);
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error'),
        description: getUserFriendlyErrorMessage(error),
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

    const recipientId = selectedRental.ownerId || selectedRental.userId || selectedRental.businessId;
    if (!recipientId) {
      toast({
        title: t('common.error'),
        description: "Unable to contact this provider. No owner information available.",
        variant: "destructive",
      });
      return;
    }
    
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
              {dealsError ? (
                <div className="w-full py-4">
                  <LoadingFallback
                    type="error"
                    title="Unable to load offers"
                    description="Please check your connection and try again."
                    onRetry={() => refetchDeals()}
                  />
                </div>
              ) : dealsLoading ? (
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

                {/* Category filters */}
                <ScrollArea className="w-full whitespace-nowrap pb-4">
                  <div className="flex space-x-1.5 sm:space-x-2 pb-2">
                    {getActiveCategories().map((category, idx) => {
                      const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60'];
                      const borderColor = borderColors[idx % borderColors.length];
                      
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
                          {getCategoryIcon(category.id)}
                          {category.label}
                        </Button>
                      );
                    })}
                  </div>
                </ScrollArea>

                <BudgetFilterControl
                  active={budgetFilterActive}
                  onToggle={() => setBudgetFilterActive(!budgetFilterActive)}
                  limit={budgetLimit}
                  onLimitChange={setBudgetLimit}
                  presets={BUDGET_PRESETS}
                  wasActiveOnMount={budgetWasActiveOnMount.current}
                  bannerDismissed={budgetBannerDismissed}
                  onDismissBanner={() => setBudgetBannerDismissed(true)}
                />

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
                  {servicesError ? (
                    <LoadingFallback
                      type="error"
                      title="Unable to load services"
                      description="Please check your connection and try again."
                      onRetry={() => refetchServices()}
                    />
                  ) : <PaginatedGrid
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
                          {/* Favorite heart button */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleToggleFavorite(e, service)}
                            className="absolute top-2 left-2 h-8 w-8 p-0 bg-black/50 backdrop-blur-sm hover:bg-black/70 rounded-full border border-white/40 shadow z-10"
                          >
                            <Heart
                              className={cn(
                                "h-4 w-4 transition-colors",
                                allFavorites.some((f: any) => f.id === service.id) ? "fill-red-500 text-red-500" : "text-white"
                              )}
                            />
                          </Button>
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
                                {(() => {
                                  const min = service.priceRangeMin;
                                  const max = service.priceRangeMax;
                                  if (min !== null && max !== null) {
                                    if (min === max) return `$${min}`;
                                    const exceedsBudget = budgetFilterActive && Number(max) > budgetLimit;
                                    return exceedsBudget
                                      ? `from $${min} – $${max}`
                                      : `$${min} – $${max}`;
                                  }
                                  if (min !== null) return `from $${min}`;
                                  return service.priceRange === 'LOW' ? '$5 – $15'
                                    : service.priceRange === 'MEDIUM' ? '$15 – $35'
                                    : service.priceRange === 'HIGH' ? '$35 – $75'
                                    : null;
                                })()}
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
                    emptyMessage={
                      budgetFilterActive
                        ? `No wellness services found under $${budgetLimit}. Try increasing your budget or clearing the filter.`
                        : t('services.noServicesFound', 'No services found in this category')
                    }
                  />}
                </div>
              </TabsContent>

              {/* RENTALS TAB CONTENT */}
              <TabsContent value="RENTAL" className="mt-0">
                {/* Rental Sub-tabs */}
                <div className="mb-4">
                  <Tabs value={activeSubTab} onValueChange={handleSubTabChange} className="w-full">
                    <ScrollArea className="w-full">
                      <TabsList className="inline-flex w-full min-w-max mb-4">
                        <TabsTrigger 
                          value="VEHICLES" 
                          className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                          data-testid="subtab-vehicles"
                        >
                          <Car className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          {t('services.vehicles')}
                        </TabsTrigger>
                        <TabsTrigger 
                          value="HOUSING" 
                          className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                          data-testid="subtab-housing"
                        >
                          <Home className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          {t('services.housing')}
                        </TabsTrigger>
                        <TabsTrigger 
                          value="EQUIPMENT" 
                          className="flex items-center gap-1.5 px-3 text-xs sm:text-sm sm:px-4 sm:gap-2 flex-1"
                        >
                          <Package className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                          {t('services.equipment')}
                        </TabsTrigger>
                      </TabsList>
                    </ScrollArea>
                  </Tabs>
                </div>

                <BudgetFilterControl
                  active={budgetFilterActive}
                  onToggle={() => setBudgetFilterActive(!budgetFilterActive)}
                  limit={budgetLimit}
                  onLimitChange={setBudgetLimit}
                  presets={BUDGET_PRESETS}
                  wasActiveOnMount={budgetWasActiveOnMount.current}
                  bannerDismissed={budgetBannerDismissed}
                  onDismissBanner={() => setBudgetBannerDismissed(true)}
                />

                {rentalsError ? (
                  <LoadingFallback
                    type="error"
                    title="Unable to load rentals"
                    description="Please check your connection and try again."
                    onRetry={() => refetchRentals()}
                  />
                ) : rentalsLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : filteredRentals.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
                    {filteredRentals.map((rental: any) => (
                      <Card 
                        key={rental.id} 
                        className="overflow-hidden cursor-pointer hover:shadow-lg transition-all border-none shadow-md group"
                        onClick={() => navigate(`/business/${rental.businessId || rental.id}`)}
                      >
                        <div
                          className="relative aspect-video bg-muted overflow-hidden"
                          onClick={(e) => {
                            const rentalPhotos = Array.isArray(rental.photos) && rental.photos.length > 0 ? rental.photos : [];
                            if (rentalPhotos.length > 0) {
                              e.stopPropagation();
                              setLightboxPhotos(rentalPhotos);
                              setLightboxIndex(0);
                              setLightboxOpen(true);
                            }
                          }}
                        >
                          {Array.isArray(rental.photos) && rental.photos[0] ? (
                            <img 
                              src={rental.photos[0]} 
                              alt={rental.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                                e.currentTarget.parentElement?.querySelector('.fallback-icon')?.classList.remove('hidden');
                              }}
                            />
                          ) : null}
                          <div className={cn(
                            "fallback-icon absolute inset-0 flex items-center justify-center bg-muted",
                            Array.isArray(rental.photos) && rental.photos[0] ? "hidden" : ""
                          )}>
                            {activeSubTab === 'VEHICLES' ? <Car className="h-12 w-12 text-muted-foreground/40" /> :
                             activeSubTab === 'HOUSING' ? <Home className="h-12 w-12 text-muted-foreground/40" /> :
                             <Package className="h-12 w-12 text-muted-foreground/40" />}
                          </div>

                          {/* Photo count badge */}
                          {Array.isArray(rental.photos) && rental.photos.length > 1 && (
                            <div className="absolute top-2 left-2 bg-black/60 text-white text-xs px-2 py-1 rounded-md flex items-center gap-1 backdrop-blur-sm">
                              <ImageIcon className="h-3 w-3" />
                              {rental.photos.length}
                            </div>
                          )}

                          {/* Favorites heart */}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute top-2 right-2 h-8 w-8 rounded-full bg-black/40 hover:bg-black/60 backdrop-blur-sm z-10"
                            onClick={(e) => {
                              const businessId = rental.businessId || rental.id;
                              handleToggleFavorite(e, { id: businessId });
                            }}
                          >
                            <Heart
                              className={cn(
                                "h-4 w-4",
                                allFavorites?.some((fav: any) => fav.id === (rental.businessId || rental.id))
                                  ? "fill-red-500 text-red-500"
                                  : "text-white"
                              )}
                            />
                          </Button>

                          {/* Daily rate badge */}
                          {rental.dailyRate && (
                            <div className="absolute bottom-2 right-2 bg-black/70 text-white px-2 py-1 rounded-md text-sm font-bold backdrop-blur-sm">
                              ${rental.dailyRate}/day
                            </div>
                          )}
                        </div>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start mb-2">
                            <h3 className="font-bold text-lg line-clamp-1">{rental.name}</h3>
                            {rental.verificationStatus === 'VERIFIED' && (
                              <BadgeCheck className="h-5 w-5 text-blue-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                            {rental.description}
                          </p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {rental.location || "Bonaire"}
                            </div>
                            {rental.rating && (
                              <div className="flex items-center gap-1 text-yellow-500 font-medium">
                                <Award className="h-3 w-3 fill-current" />
                                {rental.rating}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-16 bg-muted/20 rounded-xl border-2 border-dashed mb-12">
                    <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto mb-4">
                      {activeSubTab === 'VEHICLES' ? <Car className="h-8 w-8 text-muted-foreground/40" /> :
                       activeSubTab === 'HOUSING' ? <Home className="h-8 w-8 text-muted-foreground/40" /> :
                       <Package className="h-8 w-8 text-muted-foreground/40" />}
                    </div>
                    <h3 className="text-lg font-semibold mb-1">
                      {budgetFilterActive
                        ? `No ${activeSubTab === 'VEHICLES' ? 'vehicles' : activeSubTab === 'HOUSING' ? 'housing' : 'rentals'} found under $${budgetLimit}/day`
                        : activeSubTab === 'VEHICLES' ? t('services.noVehiclesAvailable') || "No vehicles available yet"
                        : activeSubTab === 'HOUSING' ? t('services.noHousingAvailable') || "No housing available yet"
                        : t('services.noRentalsAvailable') || "No rentals available yet"}
                    </h3>
                    <p className="text-muted-foreground text-sm max-w-xs mx-auto">
                      {budgetFilterActive
                        ? "Try increasing your budget limit or clearing the filter."
                        : "Check back soon for new listings in this category."}
                    </p>
                  </div>
                )}
              </TabsContent>

              {/* SPECIALISTS TAB CONTENT */}
              <TabsContent value="SPECIALISTS" className="mt-0">
                {/* Budget + Specialist Categories */}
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

                <BudgetFilterControl
                  active={budgetFilterActive}
                  onToggle={() => setBudgetFilterActive(!budgetFilterActive)}
                  limit={budgetLimit}
                  onLimitChange={setBudgetLimit}
                  presets={BUDGET_PRESETS}
                  wasActiveOnMount={budgetWasActiveOnMount.current}
                  bannerDismissed={budgetBannerDismissed}
                  onDismissBanner={() => setBudgetBannerDismissed(true)}
                />
                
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

                {/* inBonaire pinned card — shown in Other filter or no filter */}
                {(selectedCategory === '' || selectedCategory === 'OTHER') &&
                  (!searchQuery || 'inbonaire'.includes(searchQuery.toLowerCase()) || 'bonaire marketplace community platform'.includes(searchQuery.toLowerCase())) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-4">
                    <Card
                      className="overflow-hidden flex flex-col h-full hover:shadow-lg transition-shadow cursor-pointer border-[#FFA600]/30"
                      data-testid="card-inbonaire"
                      onClick={() => navigate('/user/1')}
                    >
                      <div className="h-40 relative bg-gradient-to-br from-[#FFA600] via-[#FF8C00] to-[#E07000] flex items-center justify-center">
                        <div className="text-white text-center">
                          <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center mx-auto mb-2 border-2 border-white/40">
                            <span className="text-white font-black text-2xl">iB</span>
                          </div>
                          <p className="text-white/90 text-xs font-medium">Official Platform</p>
                        </div>
                        <Badge className="absolute top-2 left-2 text-xs bg-purple-500">Other</Badge>
                        <Badge className="absolute bottom-2 right-2 bg-emerald-100 text-emerald-800 border-emerald-200 text-[10px]">
                          <Award className="h-3 w-3 mr-1" />
                          Verified
                        </Badge>
                        <Badge className="absolute top-2 right-2 bg-[#FFA600]/90 text-white border-none text-[10px]">
                          <BadgeCheck className="h-3 w-3 mr-1" />
                          Official
                        </Badge>
                      </div>
                      <CardContent className="p-3 flex-grow flex flex-col">
                        <h3 className="font-medium text-sm line-clamp-1">inBonaire</h3>
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">Your official Bonaire local marketplace and community platform.</p>
                        <div className="mb-2">
                          <InbonaireRating rating={5} showCount={false} size="sm" />
                        </div>
                        <div className="flex items-center text-xs text-muted-foreground mb-2">
                          <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                          <p className="line-clamp-1">Bonaire, Caribbean Netherlands</p>
                        </div>
                        <Button
                          size="sm"
                          className="w-full mt-auto bg-[#FFA600] hover:bg-[#E69500] text-white"
                          onClick={(e) => { e.stopPropagation(); navigate('/user/1'); }}
                        >
                          View Profile
                        </Button>
                      </CardContent>
                    </Card>
                  </div>
                )}

                <div className="mb-12">
                  {servicesError ? (
                    <LoadingFallback
                      type="error"
                      title="Unable to load services"
                      description="Please check your connection and try again."
                      onRetry={() => refetchServices()}
                    />
                  ) : <PaginatedGrid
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
                          {/* Favorite heart button */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => handleToggleFavorite(e, service)}
                            className="absolute bottom-2 left-2 h-8 w-8 p-0 bg-black/50 backdrop-blur-sm hover:bg-black/70 rounded-full border border-white/40 shadow z-10"
                          >
                            <Heart
                              className={cn(
                                "h-4 w-4 transition-colors",
                                allFavorites.some((f: any) => f.id === service.id) ? "fill-red-500 text-red-500" : "text-white"
                              )}
                            />
                          </Button>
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
                                {(() => {
                                  const min = service.priceRangeMin;
                                  const max = service.priceRangeMax;
                                  if (min !== null && max !== null) {
                                    if (min === max) return `$${min}`;
                                    const exceedsBudget = budgetFilterActive && Number(max) > budgetLimit;
                                    return exceedsBudget
                                      ? `from $${min} – $${max}`
                                      : `$${min} – $${max}`;
                                  }
                                  if (min !== null) return `from $${min}`;
                                  return service.priceRange === 'LOW' ? '$5 – $15'
                                    : service.priceRange === 'MEDIUM' ? '$15 – $35'
                                    : service.priceRange === 'HIGH' ? '$35 – $75'
                                    : null;
                                })()}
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
                    emptyMessage={
                      budgetFilterActive
                        ? `No specialists found under $${budgetLimit}. Try increasing your budget or clearing the filter.`
                        : "No specialists found in this category"
                    }
                  />}
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* User's Favorite Services Section */}
          {user && (
            <section className="mb-6 mt-8">
              <div className="flex items-center gap-2 mb-3">
                <Heart className="w-5 h-5 text-red-500" />
                <h3 className="font-bold text-lg">{t('services.myFavoriteServices')}</h3>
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
                  <p className="text-sm text-muted-foreground">{t('services.noFavoriteServicesYet')}</p>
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

      {/* Rental Photo Lightbox */}
      <Dialog open={lightboxOpen} onOpenChange={setLightboxOpen}>
        <DialogContent className="max-w-3xl p-0 overflow-hidden bg-black border-0 gap-0">
          <div className="relative">
            {lightboxPhotos[lightboxIndex] && (
              <img
                src={lightboxPhotos[lightboxIndex]}
                alt={`Photo ${lightboxIndex + 1}`}
                className="w-full max-h-[75vh] object-contain"
              />
            )}
            {/* Close */}
            <Button
              variant="ghost"
              size="sm"
              className="absolute top-2 right-2 text-white hover:bg-black/50 h-8 w-8 p-0 z-10"
              onClick={() => setLightboxOpen(false)}
            >
              <XIcon className="h-4 w-4" />
            </Button>
            {/* Prev */}
            {lightboxPhotos.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                className="absolute left-2 top-1/2 -translate-y-1/2 text-white hover:bg-black/50 h-9 w-9 p-0"
                onClick={() => setLightboxIndex((lightboxIndex - 1 + lightboxPhotos.length) % lightboxPhotos.length)}
              >
                <ChevronLeft className="h-6 w-6" />
              </Button>
            )}
            {/* Next */}
            {lightboxPhotos.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-white hover:bg-black/50 h-9 w-9 p-0"
                onClick={() => setLightboxIndex((lightboxIndex + 1) % lightboxPhotos.length)}
              >
                <ChevronRight className="h-6 w-6" />
              </Button>
            )}
            {/* Counter */}
            <div className="absolute bottom-0 left-0 right-0 bg-black/60 py-1.5 text-white text-xs text-center">
              {lightboxIndex + 1} / {lightboxPhotos.length}
            </div>
          </div>
          {/* Thumbnail strip */}
          {lightboxPhotos.length > 1 && (
            <div className="flex gap-2 p-3 bg-black justify-center">
              {lightboxPhotos.map((url, i) => (
                <button
                  key={i}
                  onClick={() => setLightboxIndex(i)}
                  className={`w-14 h-10 rounded overflow-hidden border-2 transition-all flex-shrink-0 ${i === lightboxIndex ? 'border-white' : 'border-transparent opacity-50 hover:opacity-100'}`}
                >
                  <img src={url} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <div className="mt-4">
        <LegalFooterLinks />
      </div>
    </div>
  );
}