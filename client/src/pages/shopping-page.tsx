import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { SpecialOfferCard, SpecialOffer } from "@/components/special-offer-card";
import { PaginatedGrid } from "@/components/paginated-grid";
import { useState, useMemo } from "react";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { 
  MapPin, ChevronUp, ShoppingBag,
  Shirt, Apple, Gift, Sofa, Wrench, Laptop, Heart, Home, DollarSign
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';
import { useAuth } from "@/hooks/use-auth";
import { ProductFiltersPanel, ProductFilters, getDefaultFilters } from "@/components/product-filters";

function generateSpecialOffers(): SpecialOffer[] {
  const today = new Date();
  const dateKey = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const seedValue = dateKey.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  
  const flashSaleEndTime = new Date();
  flashSaleEndTime.setHours(flashSaleEndTime.getHours() + 4 + (seedValue % 8));
  
  return [
    {
      id: 1001,
      name: "Beach Day Essentials",
      description: "Everything you need for a perfect day at the beach",
      items: [
        { id: 1, name: "Beach Towel", originalPrice: 15.99, quantity: 1 },
        { id: 2, name: "Sunscreen SPF 50", originalPrice: 12.99, quantity: 1 },
        { id: 3, name: "Beach Umbrella", originalPrice: 29.99, quantity: 1 },
        { id: 4, name: "Cooler Bag", originalPrice: 18.99, quantity: 1 }
      ],
      offerPrice: 59.99,
      originalTotalPrice: 77.96,
      isFlashSale: true,
      flashSaleEndTime: flashSaleEndTime.toISOString(),
      maxQuantity: 50,
      soldCount: 23 + (seedValue % 15),
      businessId: 101,
      businessName: "Beach Supplies Co"
    },
    {
      id: 1002,
      name: "Island Gift Set",
      description: "Perfect souvenirs from Bonaire to take home",
      items: [
        { id: 5, name: "Local Art Print", originalPrice: 24.99, quantity: 1 },
        { id: 6, name: "Handmade Bracelet", originalPrice: 8.99, quantity: 2 },
        { id: 7, name: "Caribbean Spice Mix", originalPrice: 6.99, quantity: 1 }
      ],
      offerPrice: 39.99,
      originalTotalPrice: 49.96,
      isFlashSale: false,
      businessId: 102,
      businessName: "Island Gifts & Souvenirs"
    },
    {
      id: 1003,
      name: "Snorkeling Starter Pack",
      description: "Explore Bonaire's underwater world with this complete kit",
      items: [
        { id: 8, name: "Snorkel Mask", originalPrice: 34.99, quantity: 1 },
        { id: 9, name: "Fins", originalPrice: 29.99, quantity: 1 },
        { id: 10, name: "Waterproof Bag", originalPrice: 14.99, quantity: 1 },
        { id: 11, name: "Reef-Safe Sunscreen", originalPrice: 16.99, quantity: 1 }
      ],
      offerPrice: 79.99,
      originalTotalPrice: 96.96,
      isFlashSale: true,
      flashSaleEndTime: new Date(flashSaleEndTime.getTime() + 2 * 60 * 60 * 1000).toISOString(),
      maxQuantity: 30,
      soldCount: 12 + (seedValue % 10),
      businessId: 103,
      businessName: "Dive & Snorkel Bonaire"
    },
    {
      id: 1004,
      name: "Tropical Home Decor",
      description: "Bring the island vibes to your living space",
      items: [
        { id: 12, name: "Flamingo Cushion Cover", originalPrice: 19.99, quantity: 2 },
        { id: 13, name: "Seashell Wind Chimes", originalPrice: 22.99, quantity: 1 },
        { id: 14, name: "Tropical Candle Set", originalPrice: 15.99, quantity: 1 }
      ],
      offerPrice: 64.99,
      originalTotalPrice: 78.96,
      isFlashSale: false,
      businessId: 104,
      businessName: "Caribbean Home Decor"
    }
  ];
}

const MIN_PRICE = 0;
const MAX_PRICE = 100;

export default function ShoppingPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [selectedShopCategory, setSelectedShopCategory] = useState("ALL");
  const [, navigate] = useLocation();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const BUDGET_LIMIT = 25.00;
  
  const [productFilters, setProductFilters] = useState<ProductFilters>(() => 
    getDefaultFilters(MIN_PRICE, MAX_PRICE)
  );

  useCartVisibility({ isBusinessPage: false });

  const specialOffers = useMemo(() => generateSpecialOffers(), []);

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

  // Merge real deals with mock offers, prioritizing real ones
  const allSpecialOffers = useMemo(() => {
    // Convert real deals to SpecialOffer format
    const convertedRealDeals: SpecialOffer[] = realDeals.map((deal: any, index: number) => ({
      id: deal.id,
      name: deal.title,
      description: deal.description || '',
      items: deal.items || [],
      offerPrice: parseFloat(deal.dealPrice || '0'),
      originalTotalPrice: parseFloat(deal.originalPrice || '0'),
      isFlashSale: deal.isFlashSale || false,
      flashSaleEndTime: deal.flashSaleEndTime,
      maxQuantity: deal.maxQuantity || 50,
      soldCount: deal.soldCount || 0,
      businessId: deal.businessId,
      businessName: deal.businessName || 'Local Business'
    }));

    // If we have real deals, show them first, then fill with mock if needed
    if (convertedRealDeals.length >= 4) {
      return convertedRealDeals.slice(0, 4);
    }

    // Merge real deals with mock offers
    const mockOffers = specialOffers.slice(0, Math.max(0, 4 - convertedRealDeals.length));
    return [...convertedRealDeals, ...mockOffers];
  }, [realDeals, specialOffers]);

  // Check scroll position for "Back to Top" button
  useState(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  });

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
        if (maxPrice > BUDGET_LIMIT) return false;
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
  }, [shops, selectedShopCategory, budgetFilterActive, productFilters, BUDGET_LIMIT]);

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

          {/* Special Offers Section */}
          <section className="mb-6">
            <div className="flex justify-between items-center mb-3">
              <h2 className="text-lg font-bold">{t('shopping.specialOffers', 'Special Offers')}</h2>
              <Badge variant="secondary" className="bg-gradient-to-r from-violet-100 to-fuchsia-100 dark:from-violet-900/30 dark:to-fuchsia-900/30 text-violet-700 dark:text-violet-300 border-0">
                {allSpecialOffers.length} offers
              </Badge>
            </div>

            <div className="overflow-x-auto pb-2 -mx-4 px-4">
              <div className="flex space-x-4" style={{ minWidth: "max-content" }}>
                {allSpecialOffers.map((offer) => (
                  <div key={offer.id} className="w-[300px] flex-shrink-0">
                    <SpecialOfferCard offer={offer} />
                  </div>
                ))}
              </div>
            </div>
          </section>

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
                          {shop.isOpen ? "Open" : "Closed"}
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
              loadingSkeleton={
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div key={i} className="h-48 bg-muted animate-pulse rounded-lg" />
                  ))}
                </div>
              }
              emptyMessage={t('shopping.noShopsFound', 'No shops found in this category')}
            />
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

          {/* Advertisement Banner moved to bottom */}
          <section className="mt-4 mb-6">
            <AdBanner />
          </section>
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