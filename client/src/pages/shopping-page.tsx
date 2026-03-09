import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { PaginatedGrid } from "@/components/paginated-grid";
import { useState, useMemo, useEffect } from "react";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ChevronUp, ShoppingBag, Store,
  Shirt, Apple, Gift, Sofa, Wrench, Laptop, Heart, Home, DollarSign, Sparkles
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';
import { useAuth } from "@/hooks/use-auth";
import { ProductFiltersPanel, ProductFilters, getDefaultFilters } from "@/components/product-filters";

const MIN_PRICE = 0;
const MAX_PRICE = 100;
const BUDGET_PRESETS = [10, 15, 25, 50, 75];

export default function ShoppingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [selectedShopCategory, setSelectedShopCategory] = useState(() => localStorage.getItem("inbonaire_shop_category") || "ALL");
  const [budgetFilterActive, setBudgetFilterActive] = useState(() => localStorage.getItem("inbonaire_shop_budget") === "true");
  const [budgetLimit, setBudgetLimit] = useState<number>(() => {
    const saved = localStorage.getItem("inbonaire_shop_budget_limit");
    return saved ? Number(saved) : 25;
  });

  useEffect(() => {
    localStorage.setItem("inbonaire_shop_category", selectedShopCategory);
  }, [selectedShopCategory]);

  useEffect(() => {
    localStorage.setItem("inbonaire_shop_budget", budgetFilterActive.toString());
  }, [budgetFilterActive]);

  useEffect(() => {
    localStorage.setItem("inbonaire_shop_budget_limit", budgetLimit.toString());
  }, [budgetLimit]);
  
  const [productFilters, setProductFilters] = useState<ProductFilters>(() => 
    getDefaultFilters(MIN_PRICE, MAX_PRICE)
  );

  useCartVisibility({ isBusinessPage: false });

  // Fetch user's favorite shops
  const { data: favoriteShops = [] } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
    select: (data) => {
      // Filter to only SHOP type businesses (businessType field from API)
      return (data || []).filter((fav: any) => fav.businessType === 'SHOP');
    }
  });

  useSwipeRegistration({
    type: 'page',
    route: '/shopping'
  });

  // Fetch shops
  const { data: shops = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SHOP");
      if (!res.ok) throw new Error("Failed to fetch shops");
      return res.json();
    }
  });

  // Fetch real special offers from database
  const { data: realDeals = [] } = useQuery<any[]>({
    queryKey: ["/api/deals", { businessType: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=SHOP");
      if (!res.ok) return [];
      const deals = await res.json();
      // Filter to only active, paid deals
      return deals.filter((deal: any) => deal.isActive && deal.paymentStatus === 'PAID');
    }
  });

  // Sort real deals by newest first
  const sortedRealDeals = useMemo(() => {
    return [...realDeals].sort((a, b) => b.id - a.id);
  }, [realDeals]);

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Filter and sort shops based on selected category, budget, and product filters
  const filteredShops = useMemo(() => {
    let result = shops.filter((shop: any) => {
      // Category filter
      if (selectedShopCategory !== "ALL" && !shop.categories.includes(selectedShopCategory)) {
        return false;
      }
      // Budget filter - only show shops with items under budget limit
      if (budgetFilterActive) {
        const maxPrice = shop.priceRangeMax || (shop.priceRange === 'LOW' ? 15 : shop.priceRange === 'MEDIUM' ? 35 : 75);
        if (maxPrice > budgetLimit) return false;
      }
      
      // Price range filter
      const shopMinPrice = shop.priceRangeMin ?? (shop.priceRange === 'LOW' ? 5 : shop.priceRange === 'MEDIUM' ? 15 : 35);
      const shopMaxPrice = shop.priceRangeMax ?? (shop.priceRange === 'LOW' ? 15 : shop.priceRange === 'MEDIUM' ? 35 : 75);
      if (shopMaxPrice < productFilters.priceRange[0] || shopMinPrice > productFilters.priceRange[1]) {
        return false;
      }
      
      // Rating filter
      if (productFilters.minRating > 0) {
        const shopRating = shop.avgRating ?? 0;
        if (shopRating < productFilters.minRating) {
          return false;
        }
      }
      
      // In-stock filter
      if (productFilters.inStockOnly) {
        if (shop.isOpen === false || shop.inStock === false) {
          return false;
        }
      }
      
      return true;
    });
    
    // Apply sorting
    if (productFilters.sortBy !== "default") {
      result = [...result].sort((a: any, b: any) => {
        switch (productFilters.sortBy) {
          case "price-low":
            const aMinPrice = a.priceRangeMin ?? (a.priceRange === 'LOW' ? 5 : a.priceRange === 'MEDIUM' ? 15 : 35);
            const bMinPrice = b.priceRangeMin ?? (b.priceRange === 'LOW' ? 5 : b.priceRange === 'MEDIUM' ? 15 : 35);
            return aMinPrice - bMinPrice;
          case "price-high":
            const aMaxPrice = a.priceRangeMax ?? (a.priceRange === 'LOW' ? 15 : a.priceRange === 'MEDIUM' ? 35 : 75);
            const bMaxPrice = b.priceRangeMax ?? (b.priceRange === 'LOW' ? 15 : b.priceRange === 'MEDIUM' ? 35 : 75);
            return bMaxPrice - aMaxPrice;
          case "rating":
            return (b.avgRating ?? 0) - (a.avgRating ?? 0);
          case "newest":
            return new Date(b.createdAt ?? 0).getTime() - new Date(a.createdAt ?? 0).getTime();
          default:
            return 0;
        }
      });
    }
    
    return result;
  }, [shops, selectedShopCategory, budgetFilterActive, budgetLimit, productFilters]);

  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        <div className="mt-4">
          <div className="mb-3">
            <h2 className="text-xl font-bold">{t('navigation.shopping')}</h2>
          </div>

          <section className="mb-6">
            <AdBanner />
          </section>

          {/* Special Offers Section - Same layout as business profile page */}
          {sortedRealDeals.length > 0 && (
            <section className="mb-6 py-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">{t('shopping.specialOffers', 'Special Offers')}</h3>
              </div>
              
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                {sortedRealDeals.map((deal: any) => (
                  <DealCard
                    key={deal.id}
                    deal={deal}
                    businessType="SHOP"
                  />
                ))}
              </div>
            </section>
          )}

          {/* Category Filter Buttons - 1x1 Grid Style */}
          <div className="mb-4">
            <div className="grid grid-cols-3 md:grid-cols-5 gap-2">
              {SHOP_CATEGORIES.map((category, idx) => {
                const isSelected = selectedShopCategory === category.id;
                const IconComponent = {
                  ShoppingBag, Shirt, Apple, Gift, Sofa, Wrench, Laptop, Heart, Home
                }[category.icon] || ShoppingBag;
                
                const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60', 'border-teal-500/60', 'border-red-500/60'];
                const borderColor = borderColors[idx % borderColors.length];
                
                return (
                  <button
                    key={category.id}
                    onClick={() => setSelectedShopCategory(category.id)}
                    className={cn(
                      "flex flex-col items-center justify-center p-3 rounded-lg border-[1.4px] transition-all duration-200",
                      "hover:scale-105 hover:shadow-md cursor-pointer min-h-[80px]",
                      isSelected 
                        ? "bg-[#FFA600] border-[#FFA600] text-white shadow-lg" 
                        : cn("bg-card text-foreground hover:border-[#FFA600]/50", borderColor)
                    )}
                    data-testid={`button-category-${category.id.toLowerCase()}`}
                  >
                    <IconComponent className={cn(
                      "h-6 w-6 mb-1",
                      isSelected ? "text-white" : "text-[#FFA600]"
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

          {/* Advanced Filters Panel */}
          <ProductFiltersPanel
            filters={productFilters}
            onFiltersChange={setProductFilters}
            minPrice={MIN_PRICE}
            maxPrice={MAX_PRICE}
          />

          {/* Budget Filter */}
          <div className="mb-4 space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setBudgetFilterActive(!budgetFilterActive)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2 rounded-full border-2 transition-all duration-200",
                  budgetFilterActive
                    ? "bg-green-600 border-green-600 text-white"
                    : "bg-card border-green-600/50 text-foreground hover:border-green-600"
                )}
              >
                <DollarSign className="h-4 w-4" />
                <span className="text-sm font-medium">Budget ${budgetLimit}</span>
              </button>
              {budgetFilterActive && (
                <div className="flex items-center gap-1">
                  {BUDGET_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setBudgetLimit(preset)}
                      className={cn(
                        "px-3 py-1 rounded-full text-xs font-medium border transition-all",
                        budgetLimit === preset
                          ? "bg-green-600 border-green-600 text-white"
                          : "bg-card border-border text-foreground hover:border-green-500"
                      )}
                    >
                      ${preset}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {budgetFilterActive && (
              <div className="flex items-center gap-3 px-1">
                <span className="text-xs text-muted-foreground w-6">$5</span>
                <Slider
                  value={[budgetLimit]}
                  onValueChange={([val]) => setBudgetLimit(val)}
                  min={5}
                  max={100}
                  step={5}
                  className="flex-1"
                />
                <span className="text-xs text-muted-foreground w-8">$100</span>
              </div>
            )}
          </div>

          <div className="mb-12">
            <PaginatedGrid
              items={filteredShops}
              renderItem={(shop: any) => (
                <div 
                  key={shop.id} 
                  className="bg-card text-card-foreground border border-border rounded-lg overflow-hidden shadow-md cursor-pointer flex flex-col h-full hover:shadow-lg transition-all"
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
                    <h3 className="font-medium text-sm line-clamp-1 text-card-foreground">{shop.name}</h3>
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
                    {/* Price Range Display */}
                    {((shop.priceRangeMin !== null && shop.priceRangeMax !== null) || shop.priceRange) && (
                      <div className="mb-2">
                        <div
                          className="inline-block font-bold text-sm"
                          style={{
                            color: '#00A822'
                          }}
                        >
                          {shop.priceRangeMin !== null && shop.priceRangeMax !== null
                            ? (shop.priceRangeMin === shop.priceRangeMax 
                                ? `$${shop.priceRangeMin}` 
                                : `$${shop.priceRangeMin} - $${shop.priceRangeMax}`)
                            : shop.priceRange === 'LOW' ? '$5 - $15'
                            : shop.priceRange === 'MEDIUM' ? '$15 - $35'
                            : shop.priceRange === 'HIGH' ? '$35 - $75'
                            : null
                          }
                        </div>
                      </div>
                    )}
                    
                    {/* Open/Closed Status Badge */}
                    {shop.isOpen !== undefined && (
                      <div className="mb-2 flex items-center gap-2">
                        <Badge 
                          className={cn(
                            "text-xs font-semibold",
                            shop.isOpen 
                              ? "bg-green-500 text-white" 
                              : "bg-orange-500 text-white"
                          )}
                        >
                          {shop.isOpen ? t('common.open') : t('common.closed')}
                        </Badge>
                      </div>
                    )}
                    
                    <div className="flex items-center text-xs text-muted-foreground mt-auto">
                      <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                      <p className="line-clamp-1">{shop.address}</p>
                    </div>
                  </div>
                </div>
              )}
              isLoading={isLoading}
              itemsPerPage={20}
              loadingSkeleton={
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 20 }).map((_, i) => (
                    <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              }
              emptyMessage={t('shopping.noShopsFound', 'No shops found in this category')}
            />
          </div>

          {/* Favorites Section - Visible only to logged-in users with favorites */}
          {user && favoriteShops.length > 0 && (
            <section className="mb-8">
              <h2 className="text-lg font-bold mb-3">{t('shopping.favorites', 'Your Favorite Shops')}</h2>
              <div className="overflow-x-auto pb-2 -mx-4 px-4">
                <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                  {favoriteShops.map((fav) => (
                    <div
                      key={fav.id}
                      className="w-32 flex-shrink-0 cursor-pointer hover:opacity-90 transition-opacity"
                      onClick={() => navigate(`/business/${fav.id}`)}
                    >
                      <div className="aspect-square rounded-lg overflow-hidden mb-2 border border-border bg-muted">
                        {fav.logo || fav.heroImage ? (
                          <img
                            src={fav.logo || fav.heroImage}
                            alt={fav.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Store className="h-8 w-8 text-muted-foreground" />
                          </div>
                        )}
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

      {/* Back to Top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-[calc(var(--bottom-nav-height)+1rem)] right-4 h-10 w-10 rounded-full p-0 shadow-lg"
          onClick={scrollToTop}
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}