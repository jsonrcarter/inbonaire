import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState } from "react";
import { 
  MapPin, ChevronUp, ShoppingBag, ChevronDown, Truck
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { SHOP_CATEGORIES } from "@/lib/utils/constants";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { useLanguage } from '@/hooks/use-language';

// Placeholder for PriceRangeBadge component as it's not provided in the original code
// Assuming it exists and takes a priceRange prop.
const PriceRangeBadge = ({ priceRange }: { priceRange: string }) => (
  <span className="text-xs font-medium px-2 py-1 rounded-md bg-muted">
    {priceRange}
  </span>
);

export default function ShoppingPage() {
  const { t } = useLanguage();
  const [selectedShopCategory, setSelectedShopCategory] = useState("ALL");
  const [, navigate] = useLocation();
  const [showBackToTop, setShowBackToTop] = useState(false);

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

  // Check scroll position for "Back to Top" button
  useState(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  });

  // Filter shops based on selected category
  const filteredShops = shops.filter((shop: any) => {
    if (selectedShopCategory === "ALL") return true;
    return shop.categories.includes(selectedShopCategory);
  });

  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader />

      <div className="w-[93%] max-w-full mx-auto px-4 pb-24">
        {/* Advertisement Banner */}
        <section className="mt-4 mb-6">
          <AdBanner />
        </section>

        <div className="mt-4">
          <div className="mb-3">
            <h2 className="text-xl font-bold">{t('navigation.shopping')}</h2>
          </div>

          <div className="mb-4">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="outline" 
                  className="w-full h-10 justify-between text-foreground hover:text-foreground"
                  style={{ 
                    backgroundColor: 'rgba(255, 166, 0, 1)', 
                    borderColor: 'rgba(255, 166, 0, 1)' 
                  }}
                >
                  <span className="flex items-center gap-2">
                    <ShoppingBag className="h-4 w-4" />
                    {SHOP_CATEGORIES.find(cat => cat.id === selectedShopCategory)?.label || t('common.all', 'All')}
                  </span>
                  <ChevronDown className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent 
                className="w-full" 
                align="start"
                style={{ backgroundColor: 'rgba(255, 166, 0, 1)' }}
              >
                {SHOP_CATEGORIES.map((category) => (
                  <DropdownMenuItem
                    key={category.id}
                    onClick={() => setSelectedShopCategory(category.id)}
                    className="cursor-pointer"
                    style={{
                      backgroundColor: selectedShopCategory === category.id ? '#FFE9D4' : 'transparent',
                      color: selectedShopCategory === category.id ? '#000' : 'inherit'
                    }}
                  >
                    {category.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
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
        </div>
      </div>

      {/* Back to Top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-20 right-4 h-10 w-10 rounded-full p-0 shadow-lg"
          onClick={scrollToTop}
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}