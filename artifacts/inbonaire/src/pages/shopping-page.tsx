import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { PaginatedGrid } from "@/components/paginated-grid";
import LoadingFallback from "@/components/loading-fallback";
import { useState, useMemo, useEffect, useRef } from "react";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ChevronUp, ShoppingBag, Store, Tag,
  Shirt, Apple, Gift, Sofa, Wrench, Laptop, Heart, Home, DollarSign, Sparkles, Building2, X
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { ProductFiltersPanel, ProductFilters, getDefaultFilters } from "@/components/product-filters";
import { LegalFooterLinks } from "@/components/legal-footer-links";

import { BusinessCard } from "@/components/business-card";

const MIN_PRICE = 10;
const MAX_PRICE = 100;
const BUDGET_PRESETS = [10, 15, 25, 50, 75];

import { queryClient } from "@/lib/queryClient";

export default function ShoppingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  useDocumentMeta({
    title: 'Local Shops & Shopping in Bonaire',
    description: 'Shop local stores and boutiques in Bonaire. Find clothing, souvenirs, groceries, electronics, home goods, and more from island businesses.',
    ogUrl: 'https://inbonaire.com/shopping',
    canonicalUrl: 'https://inbonaire.com/shopping',
  });
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [selectedShopCategory, setSelectedShopCategory] = useState(() => localStorage.getItem("inbonaire_shop_category") || "ALL");
  const [budgetFilterActive, setBudgetFilterActive] = useState(() => localStorage.getItem("inbonaire_shop_budget") === "true");
  const budgetWasActiveOnMount = useRef(localStorage.getItem("inbonaire_shop_budget") === "true");
  const [budgetBannerDismissed, setBudgetBannerDismissed] = useState(false);
  const [budgetLimit, setBudgetLimit] = useState<number>(() => {
    const saved = localStorage.getItem("inbonaire_shop_budget_limit");
    const parsed = saved ? Number(saved) : 25;
    return Math.max(10, Number.isFinite(parsed) ? parsed : 25);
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

  const { data: favoriteShops = [], isLoading: favoritesLoading, isError: favoritesError } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user,
  });

  const handleToggleFavorite = async (e: React.MouseEvent, business: any) => {
    e.stopPropagation();
    if (!user) {
      toast({ title: "Please log in to save favorites", variant: "destructive" });
      return;
    }

    const isFavorite = favoriteShops.some((fav: any) => fav.id === business.id);

    try {
      if (isFavorite) {
        await fetch(`/api/favorites/${business.id}`, { method: 'DELETE' });
        toast({ title: "Removed from favorites" });
      } else {
        await fetch('/api/favorites', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businessId: business.id })
        });
        toast({ title: "Added to favorites!" });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
    } catch (error) {
      toast({ title: isFavorite ? "Failed to remove favorite" : "Failed to save favorite", variant: "destructive" });
    }
  };

  useSwipeRegistration({
    type: 'page',
    route: '/shopping'
  });

  // Fetch shops
  const { data: shops = [], isLoading, isError: shopsError, refetch: refetchShops } = useQuery({
    queryKey: ["/api/businesses", { type: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SHOP");
      if (!res.ok) throw new Error("Failed to fetch shops");
      return res.json();
    }
  });

  // Fetch real special offers from database
  const { data: realDeals = [], isError: dealsError, refetch: refetchDeals } = useQuery<any[]>({
    queryKey: ["/api/deals", { businessType: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=SHOP");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Fetch budget products (only when budget filter is active)
  const { data: budgetProducts = [], isLoading: budgetProductsLoading, isError: budgetProductsError, refetch: refetchBudgetProducts } = useQuery<any[]>({
    queryKey: ["/api/budget-products", { minPrice: 10, maxPrice: budgetLimit }],
    queryFn: async () => {
      const res = await fetch(`/api/budget-products?minPrice=10&maxPrice=${budgetLimit}`);
      if (!res.ok) throw new Error("Failed to fetch budget products");
      return res.json();
    },
    enabled: budgetFilterActive
  });

  // Sort real deals by newest first, filter by budget when active
  const sortedRealDeals = useMemo(() => {
    let result = [...realDeals].sort((a, b) => b.id - a.id);
    if (budgetFilterActive) {
      result = result.filter((deal: any) => {
        const rawPrice = deal.dealPrice || deal.originalPrice;
        if (!rawPrice) return false;
        const price = parseFloat(rawPrice);
        return !isNaN(price) && price >= 10 && price <= budgetLimit;
      });
    }
    return result;
  }, [realDeals, budgetFilterActive, budgetLimit]);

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
      
      // Price range filter
      // Enum-to-dollar approximations (update these if business pricing tiers change):
      //   LOW    → $5  – $15
      //   MEDIUM → $15 – $35
      //   HIGH   → $35 – $75
      const hasPriceData = shop.priceRangeMin != null || shop.priceRangeMax != null || shop.priceRange != null;
      const shopMinPrice = shop.priceRangeMin ?? (shop.priceRange === 'LOW' ? 5 : shop.priceRange === 'MEDIUM' ? 15 : shop.priceRange === 'HIGH' ? 35 : null);
      const shopMaxPrice = shop.priceRangeMax ?? (shop.priceRange === 'LOW' ? 15 : shop.priceRange === 'MEDIUM' ? 35 : shop.priceRange === 'HIGH' ? 75 : null);
      
      // Budget filter
      if (budgetFilterActive) {
        if (!hasPriceData) {
          // Conservatively exclude shops with no price range data when budget filter is active
          return false;
        }
        if (shopMinPrice !== null && shopMinPrice > budgetLimit) return false;
      }

      if ((shopMaxPrice !== null && shopMaxPrice < productFilters.priceRange[0]) || (shopMinPrice !== null && shopMinPrice > productFilters.priceRange[1])) {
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
            const aMinPrice = a.priceRangeMin ?? (a.priceRange === 'LOW' ? 5 : a.priceRange === 'MEDIUM' ? 15 : a.priceRange === 'HIGH' ? 35 : 0);
            const bMinPrice = b.priceRangeMin ?? (b.priceRange === 'LOW' ? 5 : b.priceRange === 'MEDIUM' ? 15 : b.priceRange === 'HIGH' ? 35 : 0);
            return aMinPrice - bMinPrice;
          case "price-high":
            const aMaxPrice = a.priceRangeMax ?? (a.priceRange === 'LOW' ? 15 : a.priceRange === 'MEDIUM' ? 35 : a.priceRange === 'HIGH' ? 75 : 0);
            const bMaxPrice = b.priceRangeMax ?? (b.priceRange === 'LOW' ? 15 : b.priceRange === 'MEDIUM' ? 35 : b.priceRange === 'HIGH' ? 75 : 0);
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

          <Card
            className="mb-6 p-4 cursor-pointer hover:shadow-md transition-all border-primary/20 bg-gradient-to-r from-primary/5 to-primary/10"
            onClick={() => navigate('/trading')}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Tag className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm">{t('shopping.marketplace', 'Marketplace')}</h3>
                  <p className="text-xs text-muted-foreground">{t('shopping.marketplaceDesc', 'Buy, sell & trade locally')}</p>
                </div>
              </div>
              <Badge variant="outline" className="text-primary border-primary/30">Browse</Badge>
            </div>
          </Card>

          {/* Special Offers Section - Same layout as business profile page */}
          {(sortedRealDeals.length > 0 || dealsError) && (
            <section className="mb-6 py-4">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-5 h-5 text-primary" />
                <h3 className="font-bold text-lg">{t('shopping.specialOffers', 'Special Offers')}</h3>
              </div>
              
              {dealsError ? (
                <LoadingFallback
                  type="error"
                  title="Unable to load deals"
                  description="Please check your connection and try again."
                  onRetry={() => refetchDeals()}
                />
              ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
                {sortedRealDeals.map((deal: any) => (
                  <DealCard
                    key={deal.id}
                    deal={deal}
                    businessType="SHOP"
                  />
                ))}
              </div>
              )}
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
                      "flex flex-col items-center justify-center p-2 rounded-lg border-[1.4px] transition-all duration-200",
                      "hover:scale-105 hover:shadow-md cursor-pointer min-h-[48px]",
                      isSelected 
                        ? "bg-[#FFA600] border-[#FFA600] text-white shadow-lg" 
                        : cn("bg-card text-foreground hover:border-[#FFA600]/50", borderColor)
                    )}
                    data-testid={`button-category-${category.id.toLowerCase()}`}
                  >
                    <IconComponent className={cn(
                      "h-5 w-5 mb-0.5",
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
                <span className="text-xs text-muted-foreground w-6">$10</span>
                <Slider
                  value={[budgetLimit]}
                  onValueChange={([val]) => setBudgetLimit(val)}
                  min={10}
                  max={100}
                  step={5}
                  className="flex-1"
                />
                <span className="text-xs text-muted-foreground w-8">$100</span>
              </div>
            )}
            {budgetWasActiveOnMount.current && budgetFilterActive && !budgetBannerDismissed && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800/40">
                <span className="text-xs text-green-700 dark:text-green-300 font-medium flex-1">
                  Budget filter from last visit — showing products under ${budgetLimit}
                </span>
                <button
                  onClick={() => setBudgetBannerDismissed(true)}
                  className="text-green-400 hover:text-green-600 dark:hover:text-green-200 flex-shrink-0 transition-colors"
                  aria-label="Dismiss budget filter notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="mb-12">
            {shopsError ? (
              <LoadingFallback
                type="error"
                title="Unable to load shops"
                description="Please check your connection and try again."
                onRetry={() => refetchShops()}
              />
            ) : (
              <PaginatedGrid
                items={filteredShops}
                renderItem={(shop: any) => (
                  <BusinessCard
                    key={shop.id}
                    business={{
                      ...shop,
                      businessType: 'SHOP'
                    }}
                    isFavorite={favoriteShops.some((fav: any) => fav.id === shop.id)}
                    onToggleFavorite={handleToggleFavorite}
                  />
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
            )}
          </div>

          {/* Budget Products Section - visible when budget filter is active */}
          {budgetFilterActive && (
            <section className="mb-6 mt-8">
              <h2 className="text-lg font-bold mb-3">Products Under ${budgetLimit}</h2>
              {budgetProductsError ? (
                <LoadingFallback
                  type="error"
                  title="Unable to load budget products"
                  description="Please check your connection and try again."
                  onRetry={() => refetchBudgetProducts()}
                />
              ) : budgetProductsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="h-28 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              ) : budgetProducts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {budgetProducts.map((product: any) => (
                    <div
                      key={product.id}
                      className="border rounded-lg p-4 hover:shadow-md transition-shadow bg-card cursor-pointer"
                      onClick={() => navigate(`/business/${product.businessId}`)}
                    >
                      <div className="flex gap-3">
                        {product.imageUrl && (
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            className="w-20 h-20 object-cover rounded-lg flex-shrink-0"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-sm truncate">{product.name}</h3>
                          <p className="text-xs text-muted-foreground truncate">{product.business?.name}</p>
                          <p className="font-bold text-green-600 mt-1">${parseFloat(product.price).toFixed(2)}</p>
                          {product.category && (
                            <Badge variant="outline" className="text-[10px] px-1 py-0 mt-1">{product.category}</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 flex flex-col items-center justify-center text-center bg-muted/30 rounded-xl border border-dashed">
                  <div className="p-3 rounded-full bg-primary/10 mb-4">
                    <ShoppingBag className="h-8 w-8 text-primary opacity-60" />
                  </div>
                  <h3 className="text-lg font-medium text-foreground mb-1">No budget products found</h3>
                  <p className="text-sm text-muted-foreground max-w-[250px]">
                    No products found under ${budgetLimit}. Try increasing your budget limit.
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Favorites Section - Visible only to logged-in users */}
          {user && (
            <section className="mb-6 mt-8">
              <div className="flex items-center gap-2 mb-3">
                <Heart className="w-5 h-5 text-red-500" />
                <h3 className="font-bold text-lg">{t('shopping.myFavoriteStores', 'My Favorite Stores')}</h3>
              </div>

              {favoritesLoading ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[...Array(2)].map((_, i) => (
                    <div key={i} className="h-24 bg-muted animate-pulse rounded-lg"></div>
                  ))}
                </div>
              ) : favoriteShops.filter((fav: any) => fav.businessType === 'SHOP').length > 0 ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {favoriteShops.filter((fav: any) => fav.businessType === 'SHOP').map((fav: any) => (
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
                  <p className="text-sm text-muted-foreground">{t('shopping.noFavoriteStores', 'No favorite stores yet')}</p>
                  <Button
                    variant="link"
                    size="sm"
                    className="text-primary mt-1"
                    onClick={() => navigate('/shopping')}
                  >
                    {t('shopping.exploreStores', 'Explore Stores')}
                  </Button>
                </div>
              )}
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
      <div className="mt-4">
        <LegalFooterLinks />
      </div>
    </div>
  );
}