import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useState } from "react";
import { Sliders, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { useLocation } from "wouter";
import { PriceRangeBadge } from "@/components/price-range-badge";
import { SERVICE_CATEGORIES } from "@/lib/utils/constants";

export default function ServicesPage() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [, navigate] = useLocation();
  
  // Fetch services
  const { data: services = [], isLoading } = useQuery({
    queryKey: ["/api/businesses", { type: "SERVICE" }],
    queryFn: async () => {
      const res = await fetch("/api/businesses?type=SERVICE");
      if (!res.ok) throw new Error("Failed to fetch services");
      return res.json();
    }
  });
  
  // Filter services based on selected category
  const filteredServices = services.filter(service => {
    if (selectedCategory === "ALL") return true;
    return service.categories.includes(selectedCategory);
  });
  
  return (
    <div className="pb-20">
      <AppHeader />
      
      <div className="container mx-auto px-4 pb-20">
        {/* Ad Banner */}
        <section className="mt-4">
          <AdBanner />
        </section>
        
        <div className="mt-4">
          <div className="flex justify-between items-center mb-3">
            <h2 className="text-xl font-bold">Services</h2>
            <Button variant="ghost" size="sm" className="text-primary">
              <Sliders className="mr-1 h-4 w-4" /> Filters
            </Button>
          </div>
          
          <CategoryFilters 
            categories={[
              { id: "ALL", label: "All" },
              ...SERVICE_CATEGORIES
            ]}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            className="mb-4"
          />
          
          <div className="mb-12">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                Loading services...
              </div>
            ) : filteredServices.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {filteredServices.map(service => (
                  <div 
                    key={service.id} 
                    className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer flex flex-col h-full"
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
                    </div>
                    <div className="p-3 flex-grow flex flex-col">
                      <h3 className="font-medium text-sm line-clamp-1">{service.name}</h3>
                      <p className="text-xs text-muted-foreground mb-2 line-clamp-1">
                        {service.categories.map(category => (
                          category.replace(/_/g, ' ').toLowerCase()
                            .split(' ')
                            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(' ')
                        )).join(', ')}
                      </p>
                      <div className="mb-2">
                        <InbonaireRating 
                          rating={Math.round(service.avgRating)} 
                          showCount={true} 
                          count={service.reviewCount}
                          size="sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1 mb-1">
                        <PriceRangeBadge priceRange={service.priceRange} />
                      </div>
                      <div className="flex items-center text-xs text-muted-foreground mt-auto">
                        <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                        <p className="line-clamp-1">{service.address}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                No services found in this category
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
