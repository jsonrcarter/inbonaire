import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { BusinessCard } from "@/components/business-card";
import { CategoryFilters } from "@/components/category-filters";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { DealCard } from "@/components/deal-card";
import { DietaryFilters } from "@/components/dietary-filters";

import { LoadingSkeleton } from "@/components/loading-skeleton";
import LoadingFallback from "@/components/loading-fallback";
import { PaginatedGrid } from "@/components/paginated-grid";
import React, { useState, useCallback, useEffect, useRef, useMemo } from "react";
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight, LayoutGrid, TreePalm, Wine, Globe, Sandwich, Home, Cake, Heart, Minus, Truck, MapPin, Store, Building2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { X, Share2 } from "lucide-react";
import { CustomBreadcrumbs } from "@/components/custom-breadcrumbs";
import { useAuth } from '@/hooks/use-auth';
import { useLocation } from "wouter";
import { useUserTour } from '@/hooks/use-user-tour';
import UserTour from '@/components/user-tour';
import { WalletIntegration } from "@/components/wallet-integration";
import { RestaurantMap } from "@/components/restaurant-map";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { useLocation as useUserLocation } from "@/hooks/use-location";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Search } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { ShoppingCart, Plus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Separator } from "@/components/ui/separator";
import { LegalFooterLinks } from "@/components/legal-footer-links";
import { CheckoutWizard, CheckoutItem } from "@/components/checkout-wizard";
import { resolveBusinessCapabilities } from "@/lib/business-capabilities";

import { queryClient } from "@/lib/queryClient";

export default function FoodPage() {
  const { user } = useAuth();
  const [currentPath, navigate] = useLocation();
  const { currentLocation } = useUserLocation();
  const { shouldShowTourForTab, completeTour, skipTour, currentTab } = useUserTour();
  const { t } = useLanguage();

  const isHomepage = currentPath === '/' || currentPath === '/home';
  useDocumentMeta({
    title: isHomepage ? undefined : 'Restaurants & Food Delivery in Bonaire',
    description: isHomepage ? undefined : 'Order food from local restaurants, food trucks, and cafés in Bonaire. Browse menus, discover Caribbean cuisine, and get delivery or takeout.',
    ogUrl: isHomepage ? undefined : 'https://inbonaire.com/food',
    canonicalUrl: isHomepage ? undefined : 'https://inbonaire.com/food',
  });
  const { toast } = useToast();
  const cartStore = useCartStore();
  const [selectedCategory, setSelectedCategory] = useState(() => localStorage.getItem("inbonaire_food_category") || "ALL");
  const [searchQuery, setSearchQuery] = useState(() => localStorage.getItem("inbonaire_food_search") || "");
  const [veganFilterActive, setVeganFilterActive] = useState(() => localStorage.getItem("inbonaire_food_vegan") === "true");
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(() => localStorage.getItem("inbonaire_food_gluten_free") === "true");
  const [healthyChoiceFilterActive, setHealthyChoiceFilterActive] = useState(() => localStorage.getItem("inbonaire_food_healthy") === "true");
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const budgetWasActiveOnMount = useRef(false);
  const [budgetBannerDismissed, setBudgetBannerDismissed] = useState(false);

  useEffect(() => {
    localStorage.setItem("inbonaire_food_category", selectedCategory);
  }, [selectedCategory]);

  useEffect(() => {
    localStorage.setItem("inbonaire_food_search", searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    localStorage.setItem("inbonaire_food_vegan", veganFilterActive.toString());
  }, [veganFilterActive]);

  useEffect(() => {
    localStorage.setItem("inbonaire_food_gluten_free", glutenFreeFilterActive.toString());
  }, [glutenFreeFilterActive]);

  useEffect(() => {
    localStorage.setItem("inbonaire_food_healthy", healthyChoiceFilterActive.toString());
  }, [healthyChoiceFilterActive]);

  useEffect(() => { localStorage.removeItem("inbonaire_food_budget"); }, []);
  const [budgetLimit, setBudgetLimit] = useState<number>(() => {
    const saved = localStorage.getItem("inbonaire_food_budget_limit");
    const parsed = saved ? parseFloat(saved) : NaN;
    return Number.isFinite(parsed) ? Math.max(1, parsed) : 20.00;
  });

  useEffect(() => {
    localStorage.setItem("inbonaire_food_budget_limit", budgetLimit.toString());
  }, [budgetLimit]);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showSponsoredPopup, setShowSponsoredPopup] = useState(false);
  const [showMenuPopup, setShowMenuPopup] = useState(false);
  const [selectedRestaurant, setSelectedRestaurant] = useState<any>(null);
  const [showWalletDialog, setShowWalletDialog] = useState(false);
  const [selectedMenuItem, setSelectedMenuItem] = useState<any>(null);
  const [showMenuItemPopup, setShowMenuItemPopup] = useState(false);
  const [menuItemQuantity, setMenuItemQuantity] = useState(1);
  const [menuItemSize, setMenuItemSize] = useState<'small' | 'medium' | 'large'>('medium');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showMapView, setShowMapView] = useState(false);

  const sizeMultipliers = { small: 0.8, medium: 1, large: 1.3 };
  const sizeLabels = { small: 'Small (-20%)', medium: 'Medium', large: 'Large (+30%)' };

  const getAdjustedPrice = (basePrice: number, size: 'small' | 'medium' | 'large') => {
    return basePrice * sizeMultipliers[size];
  };

  // Fetch menu items for selected restaurant
  const { data: menuItems = [], isLoading: menuItemsLoading, isError: menuItemsError, refetch: refetchMenuItems } = useQuery({
    queryKey: ["/api/menu-items", selectedRestaurant?.id],
    queryFn: async () => {
      if (!selectedRestaurant?.id) return [];
      const res = await fetch(`/api/menu-items/${selectedRestaurant.id}`);
      if (!res.ok) throw new Error("Failed to load menu items");
      return res.json();
    },
    enabled: !!selectedRestaurant?.id
  });

  // Fetch restaurants
  const { data: restaurants = [], isLoading: restaurantsLoading, isError: restaurantsError, refetch: refetchRestaurants } = useQuery({
    queryKey: ["/api/businesses", { type: "RESTAURANT" }], 
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch restaurants");
      return res.json();
    }
  });

  const foodJsonLd = useMemo(() => {
    if ((restaurants as any[]).length === 0) return null;
    const itemList = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Restaurants in Bonaire',
      url: 'https://inbonaire.com/food',
      itemListElement: (restaurants as any[]).slice(0, 20).map((r: any, idx: number) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Restaurant',
          '@id': `https://inbonaire.com/business/${r.id}`,
          name: r.name,
          url: `https://inbonaire.com/business/${r.id}`,
          ...(r.address ? { address: { '@type': 'PostalAddress', streetAddress: r.address, addressLocality: 'Bonaire', addressCountry: 'BQ' } } : {}),
          ...(r.logoUrl || r.imageUrl ? { image: r.logoUrl || r.imageUrl } : {}),
          ...(typeof r.avgRating === 'number' && r.avgRating > 0 && (r.reviewCount || r.ratingCount) > 0 ? {
            aggregateRating: { '@type': 'AggregateRating', ratingValue: Math.round(r.avgRating * 10) / 10, reviewCount: r.reviewCount || r.ratingCount, bestRating: 5 }
          } : {}),
        },
      })),
    };
    if (isHomepage) {
      return {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite',
            '@id': 'https://inbonaire.com/#website',
            name: 'inBonaire',
            url: 'https://inbonaire.com',
            description: 'Local marketplace for Bonaire — food ordering, shopping, services, and events',
            potentialAction: {
              '@type': 'SearchAction',
              target: { '@type': 'EntryPoint', urlTemplate: 'https://inbonaire.com/search?q={search_term_string}' },
              'query-input': 'required name=search_term_string',
            },
          },
          {
            '@type': 'Organization',
            '@id': 'https://inbonaire.com/#organization',
            name: 'inBonaire',
            url: 'https://inbonaire.com',
            logo: 'https://inbonaire.com/inbonaire-logo.png',
          },
          itemList,
        ],
      };
    }
    return itemList;
  }, [restaurants, isHomepage]);
  useJsonLd(foodJsonLd);

  const { data: allBusinessLocations = [] } = useQuery<any[]>({
    queryKey: ['/api/business-locations'],
    queryFn: async () => {
      const res = await fetch('/api/business-locations');
      if (!res.ok) return [];
      return res.json();
    },
    enabled: showMapView,
  });

  // Fetch deals (filtered by RESTAURANT type)
  const { data: deals = [], isLoading: dealsLoading, isError: dealsError, refetch: refetchDeals } = useQuery({
    queryKey: ["/api/deals", { businessType: "RESTAURANT" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=RESTAURANT");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Fetch budget menu items (only when budget filter is active)
  const { data: budgetMenuItems = [], isLoading: budgetItemsLoading, isError: budgetItemsError, refetch: refetchBudgetItems } = useQuery({
    queryKey: ["/api/budget-menu-items", { minPrice: 0, maxPrice: budgetLimit }],
    queryFn: async () => {
      const res = await fetch(`/api/budget-menu-items?minPrice=0&maxPrice=${budgetLimit}`);
      if (!res.ok) throw new Error("Failed to fetch budget menu items");
      return res.json();
    },
    enabled: budgetFilterActive
  });

  // Filter budget deals (special offers under budget limit)
  // Exclude deals with no price data (don't treat missing price as $0)
  const budgetDeals = deals.filter((deal: any) => {
    const rawPrice = deal.dealPrice || deal.originalPrice;
    if (!rawPrice) return false;
    const price = parseFloat(rawPrice);
    return !isNaN(price) && price >= 10 && price <= budgetLimit;
  });

  // Handle menu item click in budget mode
  const handleMenuItemClick = (item: any) => {
    setSelectedMenuItem(item);
    setMenuItemQuantity(1);
    setMenuItemSize('medium');
    setShowMenuItemPopup(true);
  };

  // Add item to cart (works for both logged-in and guest users)
  const handleAddToCart = (item: any, business: any, quantity: number = 1, size?: 'small' | 'medium' | 'large') => {
    const basePrice = parseFloat(item.price || '0');
    const adjustedPrice = size ? getAdjustedPrice(basePrice, size) : basePrice;
    const sizeLabel = size && size !== 'medium' ? ` (${size.charAt(0).toUpperCase() + size.slice(1)})` : '';
    
    cartStore.addItem({
      menuItemId: item.id,
      name: `${item.name}${sizeLabel}`,
      price: adjustedPrice,
      quantity,
      businessId: business?.id || item.business?.id || 0,
      businessName: business?.name || item.business?.name || 'Restaurant',
      imageUrl: item.imageUrl,
    });

    toast({
      title: t('cart.addedToCart', 'Added to cart'),
      description: `${quantity}x ${item.name} ${t('cart.addedFrom', 'from')} ${business?.name || item.business?.name}`,
      action: (
        <Button size="sm" onClick={() => setShowCheckout(true)}>
          {t('cart.viewCart', 'View Cart')}
        </Button>
      ),
    });
  };
  
  // Fetch user's favorites
  const { data: favoriteBusinesses = [], isLoading: favoritesLoading, isError: favoritesError } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
  });

  const handleAddToWishlist = async (restaurant: any) => {
    if (!user) {
      toast({ title: "Please log in to save favorites", variant: "destructive" });
      return;
    }
    
    const isFavorite = favoriteBusinesses.some((fav: any) => fav.id === restaurant.id);
    
    try {
      if (isFavorite) {
        await fetch(`/api/favorites/${restaurant.id}`, { method: 'DELETE' });
        toast({ title: "Removed from favorites" });
      } else {
        await fetch('/api/favorites', { 
          method: 'POST', 
          headers: { 'Content-Type': 'application/json' }, 
          body: JSON.stringify({ businessId: restaurant.id }) 
        });
        toast({ title: "Added to favorites!" });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
    } catch (error) {
      toast({ title: isFavorite ? "Failed to remove favorite" : "Failed to save favorite", variant: "destructive" });
    }
  };

  // Quick add to cart from listing
  const handleQuickAdd = (e: React.MouseEvent, item: any, business: any) => {
    e.stopPropagation();
    handleAddToCart(item, business, 1);
  };

  // Handle view menu functionality - shows menu in popup
  const handleViewMenu = (restaurant: any) => {
    setSelectedRestaurant(restaurant);
    setShowMenuPopup(true);
  };

  // Handle order now - navigate to business detail page
  const handleOrderNow = (restaurant: any) => {
    navigate(`/business/${restaurant.id}`);
  };

  // Clear All Filters
  const clearAllFilters = () => {
    setBudgetFilterActive(false);
    setSearchQuery("");
    setSelectedCategory("ALL");
    setVeganFilterActive(false);
    setGlutenFreeFilterActive(false);
    setHealthyChoiceFilterActive(false);
  };

  // Toggle dietary filters - Main Food Page: Budget, Vegan, Healthy Choice, Gluten Free
  const toggleVeganFilter = () => setVeganFilterActive(!veganFilterActive);
  const toggleGlutenFreeFilter = () => setGlutenFreeFilterActive(!glutenFreeFilterActive);
  const toggleHealthyChoiceFilter = () => setHealthyChoiceFilterActive(!healthyChoiceFilterActive);
  const toggleBudgetFilter = () => setBudgetFilterActive(!budgetFilterActive);

  // Clear business context and track pool payments on food page
  const { shouldShowFloatingCart } = useCartVisibility({ isBusinessPage: false });

  // Auto-scroll for sponsored slideshow
  useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 10000);

      return () => clearInterval(intervalId);
    }
    return undefined;
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Restaurant categories with icons - official inBonaire restaurant categories (IDs match DB enum)
  const RESTAURANT_CATEGORIES = [
    { id: "LOCAL_CUISINE", label: t('food.categories.localCuisine', 'Local Cuisine'), icon: TreePalm },
    { id: "DINING", label: t('food.categories.fineDining', 'Dining'), icon: Wine },
    { id: "INTERNATIONAL", label: t('food.categories.international'), icon: Globe },
    { id: "FAST_FOOD", label: t('food.categories.fastFood'), icon: Sandwich },
    { id: "FOOD_TRUCK", label: t('food.categories.foodTruck'), icon: Truck },
    { id: "HOME_KITCHEN", label: t('food.categories.homeKitchen', 'Home Kitchen'), icon: Home },
    { id: "BAKERY", label: t('food.categories.bakery', 'Bakery'), icon: Cake }
  ];


  // Filter restaurants based on category, search query, and dietary preferences
  const filteredRestaurants = restaurants.filter((restaurant: any) => {
    // Category filter
    if (selectedCategory !== "ALL" && 
        (!restaurant.categories || !restaurant.categories.includes(selectedCategory))) {
      return false;
    }

    // Search filter
    if (searchQuery && 
        !restaurant.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !restaurant.description?.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // Vegan filter
    if (veganFilterActive) {
      const isVeganCertified = restaurant.isVeganCertified;
      const hasVeganOptions = restaurant.hasVeganOptions;
      const containsVeganKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("vegan")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("vegan")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("plant")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("vegan") || restaurant.tags.includes("plant-based") || restaurant.tags.includes("vegetarian")));

      if (!(isVeganCertified || hasVeganOptions || containsVeganKeywords)) {
        return false;
      }
    }

    // Gluten-free filter
    if (glutenFreeFilterActive) {
      const isGlutenFreeCertified = restaurant.isGlutenFreeCertified;
      const hasGlutenFreeOptions = restaurant.hasGlutenFreeOptions;
      const containsGlutenFreeKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("gluten")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("gluten")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("celiac")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("gluten-free") || restaurant.tags.includes("celiac-friendly")));

      if (!(isGlutenFreeCertified || hasGlutenFreeOptions || containsGlutenFreeKeywords)) {
        return false;
      }
    }

    // Healthy choice filter
    if (healthyChoiceFilterActive) {
      const isHealthyCertified = restaurant.isHealthyCertified;
      const hasHealthyOptions = restaurant.hasHealthyOptions;
      const containsHealthyKeywords = 
        (restaurant.name && restaurant.name.toLowerCase().includes("healthy")) || 
        (restaurant.description && restaurant.description.toLowerCase().includes("healthy")) ||
        (restaurant.description && restaurant.description.toLowerCase().includes("organic")) ||
        (restaurant.tags && Array.isArray(restaurant.tags) && 
         (restaurant.tags.includes("healthy") || restaurant.tags.includes("organic") || restaurant.tags.includes("fresh")));

      if (!(isHealthyCertified || hasHealthyOptions || containsHealthyKeywords)) {
        return false;
      }
    }

    // Budget filter: only show restaurants that have at least one menu item within the budget.
    // When query is resolved (not loading), apply strictly — zero matches → zero restaurants shown.
    if (budgetFilterActive && !budgetItemsLoading) {
      const budgetRestaurantIds = new Set(
        budgetMenuItems.map((item: any) => item.businessId).filter(Boolean)
      );
      if (!budgetRestaurantIds.has(restaurant.id)) return false;
    }

    return true;
  });


  return (
    <div className="pb-nav-safe bg-background text-foreground overflow-x-hidden">
        <AppHeader onSearch={setSearchQuery} />

        <main className="w-full max-w-[100vw] mx-auto px-4">
          <div className="flex justify-end mt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowMapView(!showMapView)}
              className="gap-2"
            >
              {showMapView ? (
                <>
                  <LayoutGrid className="h-4 w-4" />
                  List View
                </>
              ) : (
                <>
                  <MapPin className="h-4 w-4" />
                  Map View
                </>
              )}
            </Button>
          </div>

          {showMapView ? (
            <div className="mt-4 h-[600px] rounded-xl overflow-hidden border shadow-sm">
              <GoogleMapsProvider>
                <RestaurantMap key={`map-${veganFilterActive}-${glutenFreeFilterActive}-${healthyChoiceFilterActive}-${budgetFilterActive}-${selectedCategory}-${searchQuery}`} restaurants={filteredRestaurants} additionalLocations={allBusinessLocations} />
              </GoogleMapsProvider>
            </div>
          ) : (
            <>
              {/* Advertisement Banner */}
              <section className="mt-4">
                <AdBanner />
              </section>


          <div className="mb-2">
            <CustomBreadcrumbs 
              items={[
                { label: 'Food' }
              ]}
            />
          </div>

          {/* Deals Section - Updated button text */}
          <section className="mb-4">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">{t('food.specialOffers')}</h2>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex space-x-3 w-max">
                {dealsError ? (
                  <div className="w-full py-4">
                    <LoadingFallback
                      type="error"
                      title="Unable to load deals"
                      description="Please check your connection and try again."
                      onRetry={() => refetchDeals()}
                    />
                  </div>
                ) : dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    {t('food.loadingDeals')}
                  </div>
                ) : deals.length > 0 ? (
                  deals.slice(0, 3).map((deal: any) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                    />
                  ))
                ) : (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    {t('food.noDealsAvailable')}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Dietary Filters - Color coded as requested */}
          {/* Main Food Page: Budget, Vegan, Healthy Choice, Gluten Free only */}
          {/* Seasonal and Chef's Choice filters are ONLY on Restaurant Business Profile pages */}
          <DietaryFilters 
            veganActive={veganFilterActive}
            glutenFreeActive={glutenFreeFilterActive}
            healthyChoiceActive={healthyChoiceFilterActive}
            budgetActive={budgetFilterActive}
            budgetLimit={budgetLimit}
            onToggleVegan={toggleVeganFilter}
            onToggleGlutenFree={toggleGlutenFreeFilter}
            onToggleHealthyChoice={toggleHealthyChoiceFilter}
            onToggleBudget={toggleBudgetFilter}
          />

          {budgetWasActiveOnMount.current && budgetFilterActive && !budgetBannerDismissed && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-800/40">
              <span className="text-xs text-orange-700 dark:text-orange-300 font-medium flex-1">
                Budget filter from last visit — showing items under ${budgetLimit}
              </span>
              <button
                onClick={() => setBudgetBannerDismissed(true)}
                className="text-orange-400 hover:text-orange-600 dark:hover:text-orange-200 flex-shrink-0 transition-colors"
                aria-label="Dismiss budget filter notice"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {budgetFilterActive && (
            <div className="mb-6 flex items-center gap-4 bg-muted/50 p-4 rounded-lg border border-dashed">
              <div className="space-y-1">
                <h4 className="text-sm font-semibold">{t('food.setBudgetLimit', 'Set Budget Limit')}</h4>
                <p className="text-xs text-muted-foreground">{t('food.budgetLimitDescription', 'Show items and deals below this price')}</p>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-sm font-medium">$</span>
                <Input
                  type="number"
                  step="0.50"
                  min="10"
                  value={budgetLimit}
                  onChange={(e) => setBudgetLimit(Math.max(10, parseFloat(e.target.value) || 10))}
                  className="w-24 h-9"
                />
              </div>
            </div>
          )}

          {/* Category Filters - 1x1 Grid Style matching Shopping page */}
          <div className="mb-6">
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
              {/* All Category Button */}
              <button
                onClick={() => setSelectedCategory("ALL")}
                className={cn(
                  "flex flex-col items-center justify-center p-2 rounded-lg border-[1.4px] transition-all duration-200",
                  "hover:scale-105 hover:shadow-md cursor-pointer min-h-[48px]",
                  selectedCategory === "ALL"
                    ? "bg-primary border-primary text-white shadow-lg"
                    : "bg-card border-primary/60 text-foreground hover:border-primary/80"
                )}
                data-testid="button-category-all"
              >
                <LayoutGrid className={cn(
                  "h-5 w-5 mb-0.5",
                  selectedCategory === "ALL" ? "text-white" : "text-primary"
                )} />
                <span className={cn(
                  "text-xs font-medium text-center leading-tight",
                  selectedCategory === "ALL" ? "text-white" : "text-foreground"
                )}>
                  {t('common.all')}
                </span>
              </button>
              
              {/* Restaurant Category Buttons */}
              {RESTAURANT_CATEGORIES.map((category, idx) => {
                const IconComponent = category.icon;
                const isSelected = selectedCategory === category.id;
                const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60'];
                const borderColor = borderColors[idx % borderColors.length];
                
                return (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 rounded-lg border-[1.4px] transition-all duration-200",
                      "hover:scale-105 hover:shadow-md cursor-pointer min-h-[48px]",
                      isSelected
                        ? "bg-primary border-primary text-white shadow-lg"
                        : cn("bg-card text-foreground hover:border-primary/50", borderColor)
                    )}
                    data-testid={`button-category-${category.id.toLowerCase()}`}
                  >
                    <IconComponent className={cn(
                      "h-5 w-5 mb-0.5",
                      isSelected ? "text-white" : "text-primary"
                    )} />
                    <span className={cn(
                      "text-xs font-medium text-center leading-tight",
                      isSelected ? "text-white" : "text-foreground"
                    )}>
                      {category.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Find Restaurant Search Bar */}
          <section className="mb-4">
            <div className="flex items-center gap-3">
              <h3 className="text-sm font-semibold text-muted-foreground whitespace-nowrap">{t('food.findRestaurant')}</h3>
              <div className="relative flex-1">
                <Input
                  type="text"
                  placeholder={t('food.searchRestaurants')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 pr-4 rounded-full shadow-md w-full"
                />
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              </div>
            </div>
          </section>

          {/* Clear All Filters — visible whenever any filter is active */}
          {(veganFilterActive || glutenFreeFilterActive || healthyChoiceFilterActive || budgetFilterActive || searchQuery || selectedCategory !== "ALL") && (
            <div className="flex justify-end mb-3">
              <Button
                variant="outline"
                size="sm"
                onClick={clearAllFilters}
                className="gap-1.5 text-xs border-destructive/40 text-destructive hover:bg-destructive/5"
                data-testid="button-clear-all-filters"
              >
                <X className="h-3.5 w-3.5" />
                {t('common.clearFilters', 'Clear All Filters')}
              </Button>
            </div>
          )}

              {/* Budget Mode: Show menu items and special offers */}
              {budgetFilterActive ? (
                <>
                  {/* Budget Special Offers */}
                  {budgetDeals.length > 0 ? (
                    <section className="mb-6">
                      <h2 className="text-lg font-bold mb-3">Special Offers Under ${budgetLimit}</h2>
                  <div className="overflow-x-auto pb-2">
                    <div className="flex space-x-3 w-max">
                      {budgetDeals.map((deal: any) => (
                        <DealCard key={deal.id} deal={deal} />
                      ))}
                    </div>
                  </div>
                </section>
              ) : (
                <div className="py-12 flex flex-col items-center justify-center text-center bg-muted/30 rounded-xl border border-dashed mb-6">
                  <div className="p-3 rounded-full bg-primary/10 mb-4">
                    <Sandwich className="h-8 w-8 text-primary opacity-60" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">No budget deals found</h3>
                  <p className="text-sm text-muted-foreground max-w-[250px]">
                    No special offers found under ${budgetLimit}. Try increasing your budget limit.
                  </p>
                </div>
              )}

              {/* Budget Menu Items */}
              <section className="mb-6">
                <h2 className="text-lg font-bold mb-3">Meals Under ${budgetLimit}</h2>
                {budgetItemsError ? (
                  <LoadingFallback
                    type="error"
                    title="Unable to load budget items"
                    description="Please check your connection and try again."
                    onRetry={() => refetchBudgetItems()}
                  />
                ) : budgetItemsLoading ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    <LoadingSkeleton type="card" rows={6} />
                  </div>
                ) : budgetMenuItems.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                    {budgetMenuItems.map((item: any) => (
                      <div
                        key={item.id}
                        className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card cursor-pointer relative group"
                        onClick={() => handleMenuItemClick(item)}
                      >
                        <div className="flex gap-3">
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              decoding="async"
                              className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                            />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1 mb-1">
                              <h3 className="font-semibold text-sm truncate">{item.name}</h3>
                              {item.isSeasonal && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0 bg-orange-50 text-orange-700 border-orange-200">
                                  🍂
                                </Badge>
                              )}
                              {item.isSpecial && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0 bg-amber-50 text-amber-700 border-amber-200">
                                  ⭐
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">{item.business?.name}</p>
                            <p className="font-bold text-green-600 mt-1">${parseFloat(item.price).toFixed(2)}</p>
                          </div>
                        </div>
                        <Button
                          size="icon"
                          variant="secondary"
                          className="absolute bottom-2 right-2 h-8 w-8 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shadow-md"
                          onClick={(e) => handleQuickAdd(e, item, item.business)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 flex flex-col items-center justify-center text-center bg-muted/30 rounded-xl border border-dashed">
                    <div className="p-3 rounded-full bg-primary/10 mb-4">
                      <Sandwich className="h-8 w-8 text-primary opacity-60" />
                    </div>
                    <h3 className="text-lg font-medium text-foreground mb-1">No budget meals found</h3>
                    <p className="text-sm text-muted-foreground max-w-[250px]">
                      No individual meals found under ${budgetLimit}. Try increasing your budget limit.
                    </p>
                  </div>
                )}
              </section>
            </>
          ) : (
            /* Regular Mode: Show Restaurants */
            <section className="mb-6">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-lg font-bold">{t('food.restaurants')}</h2>
              </div>

              {restaurantsError ? (
                <LoadingFallback
                  type="error"
                  title="Unable to load restaurants"
                  description="Please check your connection and try again."
                  onRetry={() => refetchRestaurants()}
                />
              ) : <PaginatedGrid
                items={filteredRestaurants}
                renderItem={(restaurant: any) => (
                  <BusinessCard 
                    key={restaurant.id} 
                    business={{
                      ...restaurant,
                      businessType: 'RESTAURANT'
                    }}
                    onViewMenu={handleViewMenu}
                    showOrderButton={true}
                    isFavorite={favoriteBusinesses.some((fav: any) => fav.id === restaurant.id)}
                    onToggleFavorite={(e) => {
                      e.stopPropagation();
                      handleAddToWishlist(restaurant);
                    }}
                  />
                )}
                isLoading={restaurantsLoading}
                loadingSkeleton={
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <LoadingSkeleton type="card" rows={12} />
                  </div>
                }
                emptyMessage={
                  <div className="py-8 text-center">
                    <p className="text-muted-foreground mb-4">{t('search.noRestaurantsFound')}</p>
                    <Button 
                      variant="outline" 
                      onClick={clearAllFilters}
                    >
                      {t('common.clearFilters', 'Clear All Filters')}
                    </Button>
                  </div>
                }
              />}
            </section>
          )}

          {/* Favorites Section - Visible only to logged-in users */}
          {user && (
            <section className="mb-6 mt-8">
              <div className="flex items-center gap-2 mb-3">
                <Heart className="w-5 h-5 text-red-500" />
                <h3 className="font-bold text-lg">{t('food.myFavoriteFoodSpots', 'My Favorite Food Spots')}</h3>
              </div>

              {favoritesLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="h-24 bg-muted animate-pulse rounded-lg"></div>
                  ))}
                </div>
              ) : favoriteBusinesses.filter((fav: any) => fav.businessType === 'RESTAURANT').length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {favoriteBusinesses.filter((fav: any) => fav.businessType === 'RESTAURANT').map((fav: any) => (
                    <Card
                      key={fav.id}
                      className="p-3 cursor-pointer hover:shadow-md transition-shadow"
                      onClick={() => navigate(`/business/${fav.id}`)}
                    >
                      <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mb-2">
                          <Store className="w-6 h-6 text-primary" />
                        </div>
                        <span className="text-xs font-medium line-clamp-1">{fav.name}</span>
                      </div>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center border-2 border-dashed rounded-lg bg-muted/30">
                  <Heart className="w-8 h-8 text-muted-foreground mx-auto mb-2 opacity-50" />
                  <p className="text-sm text-muted-foreground">{t('food.noFavoriteFoodSpots', 'No favorite food spots yet')}</p>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-primary mt-1"
                    onClick={() => navigate('/food')}
                  >
                    {t('food.exploreRestaurants', 'Explore Restaurants')}
                  </Button>
                </div>
              )}
            </section>
          )}
            </>
          )}

        </main>

        {/* Menu Popup Dialog - Shows full menu vertically when View Menu is clicked */}
        <Dialog open={showMenuPopup} onOpenChange={setShowMenuPopup}>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-hidden flex flex-col">
            <DialogHeader className="pb-4 border-b">
              <DialogTitle className="text-xl font-bold">
                {selectedRestaurant?.name} - {t('food.fullMenu')}
              </DialogTitle>
              <p className="text-sm text-muted-foreground">
                {t('food.browseMenuDescription')}
              </p>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {menuItemsError ? (
                <LoadingFallback
                  type="error"
                  title="Unable to load menu"
                  description="Please check your connection and try again."
                  onRetry={() => refetchMenuItems()}
                />
              ) : menuItemsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
                </div>
              ) : menuItems.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="text-4xl mb-4">🍽️</div>
                  <h3 className="text-lg font-semibold text-muted-foreground">{t('food.noMenuAvailable')}</h3>
                  <p className="text-sm text-muted-foreground mt-2">
                    {t('food.menuNotAdded')}
                  </p>
                </div>
              ) : (
                menuItems.map((item: any) => (
                <div key={item.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card">
                  <div className="flex gap-4">
                    {/* Thumbnail image */}
                    <div className="flex-shrink-0">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          loading="lazy"
                          decoding="async"
                          className="w-20 h-20 object-cover rounded-lg"
                          onError={(e) => {
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-20 h-20 bg-muted rounded-lg flex items-center justify-center">
                          <span className="text-2xl">🍽️</span>
                        </div>
                      )}
                    </div>
                    
                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-lg truncate">{item.name}</h3>
                        <Badge variant="secondary" className="text-xs flex-shrink-0">
                          {item.category}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mb-2 leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      <div className="flex flex-wrap gap-1">
                        {item.isSeasonal && (
                          <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 text-xs">
                            🍂 {t('food.seasonal')}
                          </Badge>
                        )}
                        {item.isSpecial && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 text-xs">
                            ⭐ {t('food.chefsSpecial')}
                          </Badge>
                        )}
                        {item.isVegan && (
                          <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-xs">
                            🌱 {t('food.vegan')}
                          </Badge>
                        )}
                        {item.isGlutenFree && (
                          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 text-xs">
                            🌾 {t('food.glutenFree')}
                          </Badge>
                        )}
                        {item.isHealthy && (
                          <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200 text-xs">
                            💚 {t('food.healthyChoice')}
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Price and Add button */}
                    <div className="flex-shrink-0 text-right flex flex-col items-end gap-2">
                      <span className="font-bold text-xl text-primary">
                        ${parseFloat(item.price || 0).toFixed(2)}
                      </span>
                      <Button
                        size="sm"
                        onClick={() => handleAddToCart(
                          { id: item.id, name: item.name, price: (item.price || 0).toString() },
                          selectedRestaurant
                        )}
                      >
                        <Plus className="h-4 w-4 mr-1" />
                        {t('food.addToCart')}
                      </Button>
                    </div>
                  </div>
                </div>
              ))
              )}
            </div>

            <div className="pt-4 border-t mt-auto">
              {cartStore.getItemCount() > 0 && (
                <div className="flex justify-between items-center mb-3 p-2 bg-primary/10 rounded-lg">
                  <span className="text-sm font-medium">{t('food.cart')}: {cartStore.getItemCount()} {t('food.items')}</span>
                  <span className="font-bold">${cartStore.getTotal().toFixed(2)}</span>
                </div>
              )}
              <div className="flex gap-3">
                <Button 
                  variant="outline"
                  className="flex-1" 
                  onClick={() => setShowMenuPopup(false)}
                >
                  {t('common.close')}
                </Button>
                {cartStore.getItemCount() > 0 ? (
                  <Button 
                    className="flex-1" 
                    onClick={() => {
                      setShowMenuPopup(false);
                      navigate(`/business/${selectedRestaurant?.id}?checkout=true`);
                    }}
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    {t('food.viewCart')}
                  </Button>
                ) : (
                  <Button 
                    className="flex-1" 
                    onClick={() => {
                      setShowMenuPopup(false);
                      navigate(`/business/${selectedRestaurant?.id}`);
                    }}
                  >
                    {t('food.visitRestaurantPage')}
                  </Button>
                )}
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Sponsored Content Popup */}
        <Dialog open={showSponsoredPopup} onOpenChange={setShowSponsoredPopup}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('food.specialOffersDeals')}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              {deals.map((deal: any) => (
                <div key={deal.id} className="border rounded-lg p-4">
                  <h3 className="font-semibold mb-2">{deal.title}</h3>
                  <p className="text-sm text-muted-foreground mb-2">{deal.description}</p>
                  <div className="flex justify-between items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{deal.businessName}</Badge>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="gap-1.5"
                        onClick={async () => {
                          const url = deal.businessId
                            ? `${window.location.origin}/business/${deal.businessId}`
                            : window.location.href;
                          const shareData = { title: deal.title, text: deal.description || deal.title, url };
                          if (navigator.share && navigator.canShare?.(shareData)) {
                            try { await navigator.share(shareData); } catch (_) {}
                          } else {
                            await navigator.clipboard.writeText(url).catch(() => {});
                            toast({ title: t('common.linkCopied', 'Link copied!'), description: url });
                          }
                        }}
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        {t('common.share', 'Share')}
                      </Button>
                      <Button size="sm" onClick={() => {
                        setShowSponsoredPopup(false);
                        if (deal.businessId) navigate(`/business/${deal.businessId}`);
                      }}>{t('food.viewAtRestaurant', 'View at Restaurant')}</Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>


        {/* Floating Cart Button - Only visible on business page or with active pool payment */}
        {cartStore.shouldShowFloatingCart() && (
          <div className="fixed bottom-20 right-4 z-50">
            <Button
              className="h-14 px-4 shadow-lg rounded-full"
              onClick={() => setShowCheckout(true)}
            >
              <ShoppingCart className="h-5 w-5 mr-2" />
              <span className="font-medium">{cartStore.getItemCount()} {t('food.items')}</span>
              <span className="ml-2 font-bold">${cartStore.getTotal().toFixed(2)}</span>
            </Button>
          </div>
        )}

        {/* Wallet Integration */}
        <WalletIntegration
          open={showWalletDialog}
          onClose={() => setShowWalletDialog(false)}
          onBalanceUpdate={() => {}}
        />

        {/* Menu Item Popup (Budget Mode) */}
        <Dialog open={showMenuItemPopup} onOpenChange={setShowMenuItemPopup}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <div className="flex items-start justify-between">
                <div>
                  <DialogTitle className="text-xl font-bold">{selectedMenuItem?.name}</DialogTitle>
                  <p className="text-sm text-muted-foreground">{selectedMenuItem?.business?.name}</p>
                </div>
                <Button 
                  variant="outline" 
                  size="icon"
                  onClick={() => selectedMenuItem && handleAddToWishlist(selectedMenuItem)}
                  className="flex-shrink-0"
                >
                  <Heart className="h-4 w-4" />
                </Button>
              </div>
            </DialogHeader>

            <div className="space-y-4">
              {selectedMenuItem?.imageUrl && (
                <img
                  src={selectedMenuItem.imageUrl}
                  alt={selectedMenuItem.name}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-48 object-cover rounded-lg"
                />
              )}

              <p className="text-muted-foreground">{selectedMenuItem?.description}</p>

              <div className="flex flex-wrap gap-2">
                {selectedMenuItem?.isSeasonal && (
                  <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                    🍂 {t('food.seasonal')}
                  </Badge>
                )}
                {selectedMenuItem?.isSpecial && (
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                    ⭐ {t('food.chefsSpecial')}
                  </Badge>
                )}
                {selectedMenuItem?.dietaryTags?.map((tag: string, idx: number) => (
                  <Badge key={idx} variant="outline">{tag}</Badge>
                ))}
                {selectedMenuItem?.category && (
                  <Badge variant="secondary">{selectedMenuItem.category}</Badge>
                )}
              </div>

              <Separator />

              {/* Size Selection */}
              <div className="space-y-2">
                <p className="text-sm font-medium">{t('food.selectSize')}</p>
                <div className="grid grid-cols-3 gap-2">
                  {(['small', 'medium', 'large'] as const).map((size) => {
                    const basePrice = selectedMenuItem?.price ? parseFloat(selectedMenuItem.price) : 0;
                    const sizePrice = getAdjustedPrice(basePrice, size);
                    return (
                      <Button
                        key={size}
                        variant={menuItemSize === size ? "default" : "outline"}
                        onClick={() => setMenuItemSize(size)}
                        className="flex flex-col h-auto py-3"
                      >
                        <span className="font-medium capitalize">{size}</span>
                        <span className="text-xs opacity-80">${sizePrice.toFixed(2)}</span>
                      </Button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity Selector */}
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{t('common.quantity')}</p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setMenuItemQuantity(Math.max(1, menuItemQuantity - 1))}
                    disabled={menuItemQuantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span className="w-8 text-center font-medium">{menuItemQuantity}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => setMenuItemQuantity(menuItemQuantity + 1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <Separator />

              {/* Price Display */}
              <div className="flex items-center justify-between py-2">
                <span className="text-sm text-muted-foreground">{t('common.total')}</span>
                <span className="text-2xl font-bold text-green-600">
                  ${selectedMenuItem?.price 
                    ? (getAdjustedPrice(parseFloat(selectedMenuItem.price), menuItemSize) * menuItemQuantity).toFixed(2) 
                    : '0.00'}
                </span>
              </div>

              <div className="flex gap-3 pt-2">
                <Button 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => {
                    setShowMenuItemPopup(false);
                    if (selectedMenuItem?.business?.id) {
                      navigate(`/business/${selectedMenuItem.business.id}`);
                    }
                  }}
                >
                  {t('food.visitRestaurant')}
                </Button>
                <Button 
                  className="flex-1"
                  onClick={() => {
                    if (selectedMenuItem) {
                      handleAddToCart(selectedMenuItem, selectedMenuItem.business, menuItemQuantity, menuItemSize);
                      setShowMenuItemPopup(false);
                    }
                  }}
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  {t('food.addToCart')}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground text-center mt-2">
                {cartStore.getItemCount() > 0 && `${cartStore.getItemCount()} ${t('food.itemsInCart')}`}
              </p>
            </div>
          </DialogContent>
        </Dialog>

      {/* User Tour */}
      <UserTour
        isActive={shouldShowTourForTab('food')}
        currentTab={currentTab}
        onComplete={completeTour}
        onSkip={skipTour}
      />

      {/* Checkout Wizard Dialog */}
      {showCheckout && (
        <SectionErrorBoundary fallbackTitle="Checkout error">
        <CheckoutWizard
          open={showCheckout}
          onClose={() => setShowCheckout(false)}
          items={cartStore.items.map((item): CheckoutItem => ({
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: item.quantity,
            taxCategory: item.taxCategory,
            note: item.notes
          }))}
          businessId={cartStore.items[0]?.businessId || 0}
          businessName={cartStore.items[0]?.businessName || 'Restaurant'}
          capabilities={resolveBusinessCapabilities(cartStore.items[0]?.businessId
            ? restaurants.find((r: any) => r.id === cartStore.items[0]?.businessId)
            : null)}
          onUpdateItem={(itemId, change) => {
            const item = cartStore.items.find(i => i.id === itemId);
            if (item) {
              if (change === 0) {
                cartStore.removeItem(itemId);
              } else {
                cartStore.updateQuantity(itemId, item.quantity + change);
              }
            }
          }}
          onOrderComplete={() => {
            cartStore.clearCart();
            setShowCheckout(false);
            toast({
              title: t('food.orderComplete'),
              description: t('food.orderPlaced')
            });
          }}
        />
        </SectionErrorBoundary>
      )}
      <div className="mt-4">
        <LegalFooterLinks />
      </div>
    </div>
  );
}