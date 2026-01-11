import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useAuth } from "@/hooks/use-auth";
import { queryClient } from "@/lib/queryClient";
import { BookingCalendar } from "@/components/booking-calendar";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { ServiceLayout } from "@/components/business-layouts/service-layout";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor
} from "@/components/profile-editors";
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
import { AddListingModal } from "@/components/add-listing-modal";
import { BusinessOrderSettingsPanel } from "@/components/business-order-settings-panel";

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
  const { user } = useAuth();
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const { lastMessage } = useWebSocket();
  
  // Editor modal states
  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);

  // Fetch business details
  const { data: business, isLoading } = useQuery({
    queryKey: [`/api/businesses/${id}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}`);
      if (!res.ok) throw new Error("Failed to fetch business details");
      return res.json();
    }
  });

  // Fetch menu items from database
  const { data: dbMenuItems } = useQuery<any[]>({
    queryKey: ['/api/menu-items', id],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && business?.businessType === 'RESTAURANT'
  });

  // Listen for menu updates via WebSocket
  useEffect(() => {
    if (lastMessage?.type === 'menu_updated' && (lastMessage as any)?.businessId === parseInt(id || '0')) {
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items', id] });
    }
  }, [lastMessage, id]);

  // Check if current user is the owner of this business
  // Normalize types for comparison (user.businessId may be string, business.id is number)
  const isOwner = user && business && (
    user.role === 'SUPERADMIN' || 
    (user.role === 'BUSINESS' && Number(user.businessId) === Number(business.id))
  );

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

    // Transform database menu items to RestaurantLayout format
    const menuItemsForLayout = (dbMenuItems && dbMenuItems.length > 0) 
      ? dbMenuItems.map(item => ({
          id: item.id,
          name: item.name,
          description: item.description || '',
          price: item.price?.toString() || '0',
          image: item.imageUrl || 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=400&fit=crop&auto=format&q=80',
          category: item.categoryName || item.category || 'Menu',
          dietary: item.dietaryTags || [],
          popular: item.isPopular || false,
          isPopular: item.isPopular || false,
          sizeKidsAvailable: item.sizeKidsAvailable || false,
          sizeSmallAvailable: item.sizeSmallAvailable || false,
          sizeLargeAvailable: item.sizeLargeAvailable || false,
          availableQuantity: item.availableQuantity,
          quantityMode: item.quantityMode
        }))
      : restaurantMenuItems.map(item => ({
          id: item.id,
          name: item.name,
          description: item.description,
          price: item.price,
          image: item.image,
          category: item.category,
          dietary: item.dietary || [],
          popular: item.popular || false
        }));

    switch (business.businessType) {
      case 'RESTAURANT':
        return (
          <RestaurantLayout
            business={businessData}
            menuItems={menuItemsForLayout}
            onReserveTable={() => setIsBookingOpen(true)}
            onOrderItem={(item, quantity) => {
              toast({
                title: "Added to Order",
                description: `${item.name} x${quantity} added to your order`,
              });
            }}
            isOwner={!!isOwner}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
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
            isOwner={!!isOwner}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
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
            isOwner={!!isOwner}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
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

      {/* Editor Modals - Only rendered for owners */}
      {isOwner && business && (
        <>
          <AboutEditor
            isOpen={isAboutEditorOpen}
            onClose={() => setIsAboutEditorOpen(false)}
            businessId={business.id}
            currentDescription={business.description || ''}
            currentTagline={business.tagline || ''}
          />
          
          <ContactInfoEditor
            isOpen={isContactEditorOpen}
            onClose={() => setIsContactEditorOpen(false)}
            businessId={business.id}
            currentAddress={business.address || ''}
            currentPhone={business.phone || ''}
            currentEmail={business.email || ''}
            currentWebsite={business.website || ''}
          />
          
          <BusinessHoursEditor
            isOpen={isHoursEditorOpen}
            onClose={() => setIsHoursEditorOpen(false)}
            businessId={business.id}
            currentHours={business.businessHours || {}}
          />
          
          <GalleryEditor
            isOpen={isGalleryEditorOpen}
            onClose={() => setIsGalleryEditorOpen(false)}
            businessId={business.id}
            currentPhotos={business.galleryPhotos || []}
          />

          <AddListingModal
            isOpen={isAddListingOpen}
            onClose={() => setIsAddListingOpen(false)}
            businessId={business.id}
            businessType={business.businessType}
          />
        </>
      )}
    </div>
  );
}