import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { PaginatedGrid } from "@/components/paginated-grid";
import LoadingFallback from "@/components/loading-fallback";
import { useState, useMemo, useEffect, useRef } from "react";
import { RestaurantMap } from "@/components/restaurant-map";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  ChevronUp, ShoppingBag, Store, Tag,
  Heart, DollarSign, Sparkles, X,
  LayoutGrid, Shirt, Apple, Gift, Heart as HeartIcon, Laptop, Home, Map
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { useLocation } from "wouter";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { LegalFooterLinks } from "@/components/legal-footer-links";

import { BusinessCard } from "@/components/business-card";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";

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
  const [showMapView, setShowMapView] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const budgetWasActiveOnMount = useRef(false);
  const [budgetBannerDismissed, setBudgetBannerDismissed] = useState(false);
  const [budgetLimit, setBudgetLimit] = useState<number>(() => {
    const saved = localStorage.getItem("inbonaire_shop_budget_limit");
    const parsed = saved ? Number(saved) : 25;
    return Math.max(10, Number.isFinite(parsed) ? parsed : 25);
  });

  useEffect(() => { localStorage.removeItem("inbonaire_shop_budget"); }, []);

  useEffect(() => {
    localStorage.setItem("inbonaire_shop_budget_limit", budgetLimit.toString());
  }, [budgetLimit]);
  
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

  // Build ItemList JSON-LD for the shops directory
  const shopsJsonLd = useMemo(() => {
    if (!shops.length) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Local Shops & Shopping in Bonaire',
      description: 'Directory of local stores and boutiques on the island of Bonaire.',
      url: 'https://inbonaire.com/shopping',
      numberOfItems: shops.length,
      itemListElement: (shops as any[]).slice(0, 50).map((shop: any, index: number) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Store',
          '@id': `https://inbonaire.com/business/${shop.id}`,
          name: shop.name,
          url: `https://inbonaire.com/business/${shop.id}`,
          ...(shop.description ? { description: shop.description } : {}),
          ...(shop.address ? {
            address: {
              '@type': 'PostalAddress',
              streetAddress: shop.address,
              addressLocality: 'Bonaire',
              addressCountry: 'BQ',
            }
          } : {}),
          ...(shop.phone ? { telephone: shop.phone } : {}),
          ...(shop.logoUrl || shop.imageUrl ? { image: shop.logoUrl || shop.imageUrl } : {}),
        },
      })),
    };
  }, [shops]);

  useJsonLd(shopsJsonLd);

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

  // Category icons mapped for the pill UI
  const categoryIcons: Record<string, any> = {
    ALL: LayoutGrid,
    CLOTHING: Shirt,
    GROCERIES: Apple,
    JEWELRY: Gift,
    ART: HeartIcon,
    SOUVENIRS: Gift,
    ELECTRONICS: Laptop,
    PRODUCTS: ShoppingBag,
    OTHER: Home,
  };

  // Filter shops — category + budget
  const filteredShops = useMemo(() => {
    return shops.filter((shop: any) => {
      // Category filter
      if (selectedCategory !== "ALL") {
        const shopCategories = (shop.categories || []).map((c: string) => c.toUpperCase());
        const shopMain = (shop.mainCategory || '').toUpperCase();
        const shopSub = (shop.subCategory || '').toUpperCase();
        const target = selectedCategory.toUpperCase();
        const matches = shopCategories.includes(target) || shopMain === target || shopSub === target;
        if (!matches) return false;
      }

      // Budget filter
      if (budgetFilterActive) {
        const hasPriceData = shop.priceRangeMin != null || shop.priceRangeMax != null || shop.priceRange != null;
        if (!hasPriceData) return false;
        const shopMinPrice = shop.priceRangeMin ?? (shop.priceRange === 'LOW' ? 5 : shop.priceRange === 'MEDIUM' ? 15 : shop.priceRange === 'HIGH' ? 35 : null);
        if (shopMinPrice !== null && shopMinPrice > budgetLimit) return false;
      }
      return true;
    });
  }, [shops, selectedCategory, budgetFilterActive, budgetLimit]);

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
            className="mb-6 p-5 cursor-pointer hover:shadow-xl transition-all duration-300 border-[#6300CC]/25 hover:border-[#FFBC15]/50 overflow-hidden relative"
            onClick={() => navigate('/trading')}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-md border-2 border-white/60"
                  style={{ background: 'linear-gradient(135deg, #6300CC22, #FFBC1522)' }}
                >
                  <ShoppingBag className="w-7 h-7 text-[#6300CC] drop-shadow-sm" />
                </div>
                <div>
                  <h3 className="font-bold text-base">{t('shopping.marketplace', 'Marketplace')}</h3>
                  <p className="text-xs text-muted-foreground">{t('shopping.marketplaceDesc', 'Buy, sell & trade locally')}</p>
                </div>
              </div>
              <div
                className="shrink-0 px-5 py-2 rounded-full text-white font-bold text-sm border-[3px] border-white/50 shadow-lg flex items-center gap-1.5 hover:scale-105 transition-transform"
                style={{ background: 'linear-gradient(90deg, #6300CC, #FFBC15)' }}
              >
                <ShoppingBag className="w-4 h-4" />
                Browse
              </div>
            </div>
          </Card>

          {/* Map / Grid Toggle */}
          <div className="flex justify-end mb-2">
            <Button variant="outline" size="sm" onClick={() => setShowMapView(!showMapView)} className="gap-1.5">
              {showMapView ? <LayoutGrid className="h-4 w-4" /> : <Map className="h-4 w-4" />}
              {showMapView ? 'Grid' : 'Map'}
            </Button>
          </div>

          {/* Shop Category Filters */}
          <div className="mb-4 -mx-4 px-4">
            <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
              {/* All Button */}
              <button
                onClick={() => setSelectedCategory("ALL")}
                className={cn(
                  "flex flex-col items-center justify-center p-2 rounded-lg border-[1.4px] transition-all duration-200",
                  "hover:scale-105 hover:shadow-md cursor-pointer min-h-[48px] min-w-[72px]",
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

              {/* Category Buttons */}
              {SHOP_CATEGORIES.filter(c => c.id !== "ALL").map((category, idx) => {
                const IconComponent = categoryIcons[category.id] || ShoppingBag;
                const isSelected = selectedCategory === category.id;
                const borderColors = ['border-blue-500/60', 'border-green-500/60', 'border-purple-500/60', 'border-pink-500/60', 'border-orange-500/60', 'border-cyan-500/60', 'border-rose-500/60', 'border-emerald-500/60'];
                const borderColor = borderColors[idx % borderColors.length];

                return (
                  <button
                    key={category.id}
                    onClick={() => setSelectedCategory(category.id)}
                    className={cn(
                      "flex flex-col items-center justify-center p-2 rounded-lg border-[1.4px] transition-all duration-200",
                      "hover:scale-105 hover:shadow-md cursor-pointer min-h-[48px] min-w-[80px]",
                      isSelected
                        ? "bg-primary border-primary text-white shadow-lg"
                        : cn("bg-card text-foreground hover:border-primary/50", borderColor)
                    )}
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

          {/* Active filters bar */}
          {(selectedCategory !== "ALL" || budgetFilterActive) && (
            <div className="mb-4 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Filters:</span>
              {selectedCategory !== "ALL" && (
                <Badge variant="secondary" className="flex items-center gap-1 px-2 py-0.5">
                  {SHOP_CATEGORIES.find(c => c.id === selectedCategory)?.label || selectedCategory}
                  <button onClick={() => setSelectedCategory("ALL")} aria-label="Clear category filter">
                    <X className="h-3 w-3 ml-1 cursor-pointer" />
                  </button>
                </Badge>
              )}
              {budgetFilterActive && (
                <Badge variant="secondary" className="flex items-center gap-1 px-2 py-0.5 bg-green-50 text-green-700 border-green-200">
                  Budget &lt; ${budgetLimit}
                  <button onClick={() => setBudgetFilterActive(false)} aria-label="Clear budget filter">
                    <X className="h-3 w-3 ml-1 cursor-pointer" />
                  </button>
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-xs h-7 px-2"
                onClick={() => {
                  setSelectedCategory("ALL");
                  setBudgetFilterActive(false);
                }}
              >
                Clear all
              </Button>
            </div>
          )}

          <div className="mb-12">
            {shopsError ? (
              <LoadingFallback
                type="error"
                title="Unable to load shops"
                description="Please check your connection and try again."
                onRetry={() => refetchShops()}
              />
            ) : showMapView ? (
              <GoogleMapsProvider>
                <RestaurantMap key={`map-${selectedCategory}`} restaurants={filteredShops} label="Shop Locations" />
              </GoogleMapsProvider>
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