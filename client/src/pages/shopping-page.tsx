import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { DealCard } from "@/components/deal-card";
import { useState, useEffect } from "react";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ChevronUp, ShoppingBag, ChevronDown, Truck,
  Shirt, Apple, Gift, Sofa, Wrench, Laptop, Heart, Home, DollarSign
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';
import { useAuth } from "@/hooks/use-auth";

// Placeholder for PriceRangeBadge component as it's not provided in the original code
// Assuming it exists and takes a priceRange prop.
const PriceRangeBadge = ({ priceRange }: { priceRange: string }) => (
  <span className="text-xs font-medium px-2 py-1 rounded-md bg-muted">
    {priceRange}
  </span>
);

export default function ShoppingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const cartStore = useCartStore();
  const [selectedShopCategory, setSelectedShopCategory] = useState("ALL");
  const [, navigate] = useLocation();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const BUDGET_LIMIT = 25.00;

  // Clear business context and track pool payments on shopping page
  useCartVisibility({ isBusinessPage: false });

  // Mock favorites for shopping (demo mode)
  const mockFavorites = [
    { id: 101, name: "Healthy Life Store", imageUrl: "/api/placeholder/100/100", categories: ["HEALTH"] },
    { id: 102, name: "Island Home Goods", imageUrl: "/api/placeholder/100/100", categories: ["HOME_SHOP"] }
  ];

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

  // Fetch shop deals
  const { data: shopDeals = [], isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals", { businessType: "SHOP" }],
    queryFn: async () => {
      const res = await fetch("/api/deals?businessType=SHOP");
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    }
  });

  // Check scroll position for "Back to Top" button
  useState(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  });

  // Filter shops based on selected category and budget
  const filteredShops = shops.filter((shop: any) => {
    // Category filter
    if (selectedShopCategory !== "ALL" && !shop.categories.includes(selectedShopCategory)) {
      return false;
    }
    // Budget filter - only show shops with items under budget limit
    if (budgetFilterActive) {
      const maxPrice = shop.priceRangeMax || (shop.priceRange === 'LOW' ? 15 : shop.priceRange === 'MEDIUM' ? 35 : 75);
      if (maxPrice > BUDGET_LIMIT) return false;
    }
    return true;
  });

  // Filter deals by budget if active
  const filteredDeals = budgetFilterActive 
    ? shopDeals.filter((deal: any) => {
        const price = parseFloat(deal.dealPrice || deal.originalPrice || 0);
        return price <= BUDGET_LIMIT;
      })
    : shopDeals;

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
        {/* Advertisement Banner */}
        <section className="mt-4 mb-6">
          <AdBanner />
        </section>

        <div className="mt-4">
          <div className="mb-3">
            <h2 className="text-xl font-bold">{t('navigation.shopping')}</h2>
          </div>

          {/* Special Offers Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">{t('shopping.specialOffers')}</h2>
            </div>

            <div className="overflow-x-auto pb-2 -mx-4 px-4">
              <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                {dealsLoading ? (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    {t('shopping.loadingOffers')}
                  </div>
                ) : filteredDeals.length > 0 ? (
                  filteredDeals.slice(0, 4).map((deal: any) => (
                    <DealCard
                      key={deal.id}
                      deal={deal}
                      hideDietaryFilters={true}
                    />
                  ))
                ) : (
                  <div className="w-full py-8 text-center text-muted-foreground">
                    {t('shopping.noOffersAvailable')}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Category Filter Buttons - 1x1 Grid Style */}
          <div className="mb-4">
            <div className="grid grid-cols-3 md:grid-cols-9 gap-2">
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

          {/* Budget Filter */}
          <div className="mb-4">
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
              <span className="text-sm font-medium">Budget ${BUDGET_LIMIT}</span>
            </button>
          </div>

          <div className="mb-12">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                {t('shopping.loadingShops', 'Loading shops...')}
              </div>
            ) : filteredShops.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredShops.map((shop: any) => (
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
                      
                      {/* Open/Closed Status Badge with Delivery Icon */}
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
                            {shop.isOpen ? "Open" : "Closed"}
                          </Badge>
                          
                          {/* Delivery Icon - Only shown if business offers delivery */}
                          {shop.deliveryAvailable && (
                            <div className="flex items-center" title="Delivery Available">
                              <Truck className="h-4 w-4 text-green-600 dark:text-green-400" />
                            </div>
                          )}
                        </div>
                      )}
                      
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
                {t('shopping.noShopsFound', 'No shops found in this category')}
              </div>
            )}
          </div>

          {/* Favorites Section - Visible only to logged-in users */}
          {user && (
            <section className="mb-8">
              <h2 className="text-lg font-bold mb-3">{t('shopping.favorites', 'Your Favorite Shops')}</h2>
              <div className="overflow-x-auto pb-2 -mx-4 px-4">
                <div className="flex space-x-3" style={{ minWidth: "max-content" }}>
                  {mockFavorites.map((fav) => (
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