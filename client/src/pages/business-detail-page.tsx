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
import { 
  businessHeroImages, 
  restaurantMenuItems, 
  retailProducts, 
  serviceOfferings 
} from "@/lib/demo-data";
import { SocialShare } from "@/components/social-share";
import { ReviewCard } from "@/components/review-card";
import { PostReviewModal } from "@/components/post-review-modal";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { PremiumTag } from "@/components/premium-tag";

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

  // Remove unused demo data reference since we're using specific imports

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
      imageUrl: business.imageUrl || (() => {
        switch (business.businessType) {
          case 'RESTAURANT': return businessHeroImages.RESTAURANT;
          case 'SHOP': return businessHeroImages.SHOP;
          case 'SERVICE': return businessHeroImages.SERVICE;
          default: return businessHeroImages.RESTAURANT;
        }
      })(),
      rating: business.avgRating,
      priceRange: business.priceRange || 'MEDIUM',
      isPremium: business.isPremium,
      deliveryAvailable: business.deliveryAvailable
    };

    switch (business.businessType) {
      case 'RESTAURANT':
        return (
          <RestaurantLayout
            business={businessData}
            menuItems={restaurantMenuItems.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price,
              image: item.image,
              category: item.category,
              dietary: item.dietary || [],
              popular: item.popular || false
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
            products={retailProducts.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price,
              image: item.image,
              category: item.category,
              inStock: item.inStock,
              rating: item.rating,
              tags: item.tags || []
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
            services={serviceOfferings.map(item => ({
              id: item.id,
              name: item.name,
              description: item.description,
              price: item.price,
              duration: item.duration,
              category: item.category,
              staff: item.staff,
              popular: item.popular || false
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