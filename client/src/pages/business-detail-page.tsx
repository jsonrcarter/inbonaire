import React, { useState } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { BookingCalendar } from "@/components/booking-calendar";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { ServiceLayout } from "@/components/business-layouts/service-layout";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isVegan: boolean;
  isGlutenFree: boolean;
  isHealthy: boolean;
  category: string;
}

export default function BusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isBookingOpen, setIsBookingOpen] = useState(false);

  // Fetch business details
  const { data: business, isLoading } = useQuery({
    queryKey: [`/api/businesses/${id}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}`);
      if (!res.ok) throw new Error("Failed to fetch business details");
      return res.json();
    }
  });

  // Sample menu data for demonstration
  const menuItems: MenuItem[] = [
    {
      id: 1,
      name: "Fresh Catch of the Day",
      description: "Local fish served with island vegetables and plantains",
      price: 28.00,
      imageUrl: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b",
      isVegan: false,
      isGlutenFree: true,
      isHealthy: true,
      category: "Main Course"
    },
    {
      id: 2,
      name: "Caribbean Lobster Special",
      description: "Grilled Caribbean lobster with garlic butter and coconut rice",
      price: 45.00,
      imageUrl: "https://images.unsplash.com/photo-1565958011703-44f9829ba187",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false,
      category: "Seafood"
    },
    {
      id: 3,
      name: "Vegan Island Bowl",
      description: "Fresh vegetables, quinoa, and tropical fruit with tahini dressing",
      price: 22.00,
      imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
      isVegan: true,
      isGlutenFree: true,
      isHealthy: true,
      category: "Healthy"
    }
  ];

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="container mx-auto px-4 py-12 text-center">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
          <p>Loading business details...</p>
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="container mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold mb-4">Business Not Found</h2>
          <p className="text-muted-foreground mb-6">The business you're looking for doesn't exist or has been removed.</p>
        </div>
      </div>
    );
  }

  // Render business type-specific layout
  const renderBusinessLayout = () => {
    const businessData = {
      id: business.id,
      name: business.name,
      description: business.description || '',
      address: business.address || '',
      phone: business.phone || '',
      imageUrl: business.imageUrl || 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0',
      rating: business.avgRating,
      priceRange: business.priceRange || 'MEDIUM'
    };

    switch (business.businessType) {
      case 'RESTAURANT':
        return (
          <RestaurantLayout
            business={businessData}
            menuItems={menuItems.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price.toString(),
              image: item.imageUrl,
              category: item.category.toLowerCase(),
              dietary: [
                ...(item.isVegan ? ['vegan'] : []),
                ...(item.isGlutenFree ? ['gluten-free'] : []),
                ...(item.isHealthy ? ['healthy'] : [])
              ],
              popular: item.price > 30
            }))}
            onReserveTable={() => setIsBookingOpen(true)}
            onOrderItem={(item, quantity) => {
              toast({
                title: "Added to Order",
                description: `${item.name} x${quantity} added to your order`,
              });
            }}
          />
        );

      case 'SHOP':
        return (
          <RetailLayout
            business={businessData}
            products={menuItems.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price.toString(),
              image: item.imageUrl,
              category: item.category.toLowerCase(),
              inStock: true,
              rating: 4.5,
              tags: [
                ...(item.isVegan ? ['vegan'] : []),
                ...(item.isGlutenFree ? ['gluten-free'] : []),
                ...(item.isHealthy ? ['healthy'] : [])
              ]
            }))}
            onAddToCart={(product) => {
              toast({
                title: "Added to Cart",
                description: `${product.name} has been added to your cart`,
              });
            }}
            onAddToWishlist={(product) => {
              toast({
                title: "Added to Wishlist",
                description: `${product.name} has been added to your wishlist`,
              });
            }}
          />
        );

      case 'SERVICE':
        return (
          <ServiceLayout
            business={businessData}
            services={menuItems.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price.toString(),
              duration: "60 minutes",
              category: item.category.toLowerCase(),
              popular: item.price > 30
            }))}
            onBookService={() => setIsBookingOpen(true)}
            onViewCalendar={() => setIsBookingOpen(true)}
          />
        );

      default:
        return (
          <div className="container mx-auto px-4 py-8">
            <p className="text-center text-muted-foreground">
              Business type not supported yet
            </p>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader showBackButton={true} />
      
      {/* Render business type-specific layout */}
      {renderBusinessLayout()}

      {/* Booking Dialog */}
      <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle>Book with {business?.name}</DialogTitle>
          </DialogHeader>
          <BookingCalendar
            businessId={parseInt(id || '0')}
            businessName={business?.name || ''}
            isOpen={isBookingOpen}
            onClose={() => setIsBookingOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}