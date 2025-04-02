import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { TabNavigation } from "@/components/tab-navigation";
import { useState } from "react";
import { Sliders, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryFilters } from "@/components/category-filters";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { FlamingoRating } from "@/components/flamingo-rating";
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
      <TabNavigation />
      
      <div className="container mx-auto px-4 pb-20">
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
          
          <div className="grid grid-cols-1 gap-4 mb-12">
            {isLoading ? (
              <div className="py-8 text-center text-muted-foreground">
                Loading services...
              </div>
            ) : filteredServices.length > 0 ? (
              filteredServices.map(service => (
                <div 
                  key={service.id} 
                  className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer"
                  onClick={() => navigate(`/business/${service.id}`)}
                >
                  <div className="flex">
                    <div className="w-1/3">
                      <img 
                        src={service.imageUrl} 
                        alt={service.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="w-2/3 p-3">
                      <div className="flex items-start justify-between mb-1">
                        <h3 className="font-medium">{service.name}</h3>
                        {service.isPremium && <PremiumBadge size="sm" />}
                      </div>
                      <p className="text-xs text-muted-foreground mb-2">
                        {service.categories.map(category => (
                          category.replace(/_/g, ' ').toLowerCase()
                            .split(' ')
                            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                            .join(' ')
                        )).join(', ')}
                      </p>
                      <div className="mb-2">
                        <FlamingoRating 
                          rating={Math.round(service.avgRating)} 
                          showCount={true} 
                          count={service.reviewCount}
                          size="sm"
                        />
                      </div>
                      <div className="flex flex-wrap gap-1 mb-1">
                        <PriceRangeBadge priceRange={service.priceRange} />
                      </div>
                      <div className="flex items-center text-xs text-muted-foreground">
                        <MapPin className="mr-1 h-3 w-3" />
                        <p>{service.address}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))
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
