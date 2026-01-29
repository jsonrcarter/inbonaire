import React, { useState, useEffect, useReducer } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Heart } from "lucide-react";
import { BookingCalendar } from "@/components/booking-calendar";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { ServiceLayout } from "@/components/business-layouts/service-layout";
import { useCartStore } from "@/lib/cart-store";
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  DeliverySettingsEditor,
  ChefProfileEditor,
  PriceRangeEditor,
  LocationEditor,
  SocialMediaEditor,
  TakeoutEditor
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
import { FloatingCartSummary } from "@/components/floating-cart-summary";
import { BusinessReviewsSection } from "@/components/reviews/BusinessReviewsSection";

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

type CartAction = 
  | { type: 'ADD_ITEM'; payload: CartItem }
  | { type: 'UPDATE_QUANTITY'; payload: { id: number; delta: number } }
  | { type: 'REMOVE_ITEM'; payload: number }
  | { type: 'CLEAR_CART' };

function cartReducer(state: CartItem[], action: CartAction): CartItem[] {
  switch (action.type) {
    case 'ADD_ITEM': {
      const existing = state.find(item => item.id === action.payload.id);
      if (existing) {
        return state.map(item => 
          item.id === action.payload.id 
            ? { ...item, quantity: item.quantity + action.payload.quantity }
            : item
        );
      }
      return [...state, action.payload];
    }
    case 'UPDATE_QUANTITY': {
      return state.map(item => {
        if (item.id === action.payload.id) {
          const newQty = item.quantity + action.payload.delta;
          return newQty > 0 ? { ...item, quantity: newQty } : item;
        }
        return item;
      }).filter(item => item.quantity > 0);
    }
    case 'REMOVE_ITEM':
      return state.filter(item => item.id !== action.payload);
    case 'CLEAR_CART':
      return [];
    default:
      return state;
  }
}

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
  const globalCartStore = useCartStore();
  const openTabsStore = useOpenTabsStore();
  
  // Subscribe to pool tabs store for reactive pool payment tracking (any business)
  const activeTabs = openTabsStore.tabs.filter(tab => tab.status === 'active');
  const hasAnyActivePoolPayment = activeTabs.some(tab => tab.isPoolPayment);
  const businessId = parseInt(id || '0');
  
  // Set current business context when on business page
  useEffect(() => {
    if (businessId > 0) {
      globalCartStore.setCurrentBusiness(businessId);
    }
  }, [businessId]);
  
  // Update pool payment state whenever active tabs change (globally, not per-business)
  useEffect(() => {
    globalCartStore.setPoolPaymentActive(hasAnyActivePoolPayment);
  }, [hasAnyActivePoolPayment]);
  
  // Editor modal states
  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
    const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);
  const [isPriceRangeEditorOpen, setIsPriceRangeEditorOpen] = useState(false);
  const [isLocationEditorOpen, setIsLocationEditorOpen] = useState(false);
  const [isSocialMediaEditorOpen, setIsSocialMediaEditorOpen] = useState(false);
  const [isTakeoutEditorOpen, setIsTakeoutEditorOpen] = useState(false);
  
  // Cart state for shop and service businesses
  const [cartItems, dispatchCart] = useReducer(cartReducer, []);
  
  // Cart handlers
  const handleAddToCart = (product: { id: number; name: string; price?: number; basePrice?: number; image?: string; images?: string[] }) => {
    const price = product.price || product.basePrice || 0;
    const imageUrl = product.image || (product.images && product.images[0]) || undefined;
    dispatchCart({
      type: 'ADD_ITEM',
      payload: { id: product.id, name: product.name, price, quantity: 1, imageUrl }
    });
    toast({
      title: "Added to Cart",
      description: `${product.name} has been added to your cart`,
    });
  };
  
  const handleUpdateCartQuantity = (itemId: number, delta: number) => {
    dispatchCart({ type: 'UPDATE_QUANTITY', payload: { id: itemId, delta } });
  };
  
  const handleRemoveFromCart = (itemId: number) => {
    dispatchCart({ type: 'REMOVE_ITEM', payload: itemId });
  };
  
  const handleClearCart = () => {
    dispatchCart({ type: 'CLEAR_CART' });
  };
  
  const handleCheckout = () => {
    toast({
      title: "Proceeding to Checkout",
      description: `${cartItems.length} items ready for checkout`,
    });
  };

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

  // Fetch user's favorites to check if this business is favorited
  const { data: favorites = [] } = useQuery<any[]>({
    queryKey: ['/api/favorites'],
    enabled: !!user
  });

  const isFavorited = favorites.some((fav: any) => fav.businessId === parseInt(id || '0'));

  // Add/remove favorite mutations
  const addFavoriteMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/favorites', { businessId: parseInt(id || '0') }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      toast({ title: "Added to Favorites", description: "This business has been added to your favorites" });
    },
    onError: (error: any) => {
      const message = error?.message || '';
      if (message.includes('already')) {
        toast({ title: "Already Favorited", description: "This business is already in your favorites" });
      } else {
        toast({ title: "Error", description: "Failed to add favorite. Please try again.", variant: "destructive" });
      }
    }
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: () => apiRequest('DELETE', `/api/favorites/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      toast({ title: "Removed from Favorites", description: "This business has been removed from your favorites" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove favorite. Please try again.", variant: "destructive" });
    }
  });

  const handleToggleFavorite = () => {
    if (!user) {
      toast({ title: "Sign in Required", description: "Please sign in to add favorites", variant: "destructive" });
      return;
    }
    if (isFavorited) {
      removeFavoriteMutation.mutate();
    } else {
      addFavoriteMutation.mutate();
    }
  };

  // Add to wishlist mutation for retail products
  const addToWishlistMutation = useMutation({
    mutationFn: (item: { itemType: string; itemId: number; itemName: string; itemPrice?: string; itemImageUrl?: string; businessId: number }) => 
      apiRequest('POST', '/api/wishlists', item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
      toast({ title: "Added to Wishlist", description: "Item has been added to your wishlist" });
    },
    onError: (error: any) => {
      const message = error?.message || '';
      if (message.includes('already') || message.includes('duplicate')) {
        toast({ title: "Already in Wishlist", description: "This item is already in your wishlist" });
      } else {
        toast({ title: "Error", description: "Failed to add item to wishlist. Please try again.", variant: "destructive" });
      }
    }
  });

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
      deliveryAvailable: business.deliveryAvailable,
      tabsEnabled: business.tabsEnabled || false,
      bookingsEnabled: business.bookingsEnabled || false
    };

    // Transform database menu items to RestaurantLayout format
    // Filter out unavailable items: isAvailable=false OR (quantityMode=MANUAL AND availableQuantity=0)
    const menuItemsForLayout = (dbMenuItems && dbMenuItems.length > 0) 
      ? dbMenuItems
        .filter(item => {
          // If explicitly marked as unavailable, don't show
          if (item.isAvailable === false) return false;
          // If manual quantity mode and quantity is exactly 0, don't show
          // (null means not yet set, treat as available)
          if (item.quantityMode === 'MANUAL' && item.availableQuantity === 0) return false;
          return true;
        })
        .map(item => ({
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
            onStartTab={() => navigate(`/start-tab/${business.id}`)}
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
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditChef={() => setIsChefEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onEditSocialMedia={() => setIsSocialMediaEditorOpen(true)}
            onEditTakeout={() => setIsTakeoutEditorOpen(true)}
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
            onAddToCart={handleAddToCart}
            onAddToWishlist={(product) => {
              if (!user) {
                toast({
                  title: "Sign in Required",
                  description: "Please sign in to add items to your wishlist",
                  variant: "destructive"
                });
                return;
              }
              addToWishlistMutation.mutate({
                itemType: 'product',
                itemId: product.id,
                itemName: product.name,
                itemPrice: product.basePrice?.toString() || product.price?.toString(),
                itemImageUrl: product.images?.[0] || product.image,
                businessId: parseInt(id || '0')
              });
            }}
            isWishlistPending={addToWishlistMutation.isPending}
            isOwner={!!isOwner}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onEditSocialMedia={() => setIsSocialMediaEditorOpen(true)}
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
            onStartTab={() => navigate(`/start-tab/${business.id}`)}
            isOwner={!!isOwner}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onEditSocialMedia={() => setIsSocialMediaEditorOpen(true)}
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
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader showBackButton={true} />

      {/* Floating Favorite Button */}
      {business && !isOwner && (
        <div className="fixed top-16 right-4 z-50">
          <Button
            variant={isFavorited ? "default" : "outline"}
            size="icon"
            className={`rounded-full shadow-lg ${isFavorited ? 'bg-red-500 hover:bg-red-600' : 'bg-white dark:bg-gray-800'}`}
            onClick={handleToggleFavorite}
            disabled={addFavoriteMutation.isPending || removeFavoriteMutation.isPending}
          >
            <Heart className={`h-5 w-5 ${isFavorited ? 'fill-white text-white' : 'text-red-500'}`} />
          </Button>
        </div>
      )}

      {/* Render business type-specific layout */}
      {renderBusinessLayout()}

      {/* Reviews Section for Restaurant and Service businesses */}
      {business && (business.businessType === 'RESTAURANT' || business.businessType === 'SERVICE') && (
        <div className="container mx-auto px-4 py-4">
          <BusinessReviewsSection 
            businessId={business.id}
            businessType={business.businessType}
            currentUserId={user?.id}
            isBusinessOwner={isOwner}
          />
        </div>
      )}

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
            open={isAboutEditorOpen}
            onOpenChange={setIsAboutEditorOpen}
            businessId={business.id}
            currentDescription={business.description || ''}
            currentCuisineCategories={business.cuisineCategories || []}
          />
          
          <ContactInfoEditor
            open={isContactEditorOpen}
            onOpenChange={setIsContactEditorOpen}
            businessId={business.id}
            currentAddress={business.address || ''}
            currentPhone={business.phone || ''}
            currentEmail={business.email || ''}
            currentWebsite={business.website || ''}
          />
          
          <BusinessHoursEditor
            open={isHoursEditorOpen}
            onOpenChange={setIsHoursEditorOpen}
            businessId={business.id}
            currentHours={business.operatingHours || {
              Monday: { open: "09:00", close: "22:00", closed: false },
              Tuesday: { open: "09:00", close: "22:00", closed: false },
              Wednesday: { open: "09:00", close: "22:00", closed: false },
              Thursday: { open: "09:00", close: "22:00", closed: false },
              Friday: { open: "09:00", close: "22:00", closed: false },
              Saturday: { open: "10:00", close: "23:00", closed: false },
              Sunday: { open: "10:00", close: "21:00", closed: false }
            }}
          />
          
          <GalleryEditor
            open={isGalleryEditorOpen}
            onOpenChange={setIsGalleryEditorOpen}
            businessId={business.id}
            currentImages={business.galleryImages || []}
          />

          <HeroImageEditor
            open={isHeroEditorOpen}
            onOpenChange={setIsHeroEditorOpen}
            businessId={business.id}
            currentHeroImage={business.imageUrl || ''}
            currentProfileImage={business.profileImageUrl || ''}
          />

          <KeyFeaturesEditor
            open={isFeaturesEditorOpen}
            onOpenChange={setIsFeaturesEditorOpen}
            businessId={business.id}
            currentFeatures={business.keyFeatures || []}
          />

          <DeliverySettingsEditor
            open={isOrderTypesEditorOpen}
            onOpenChange={setIsOrderTypesEditorOpen}
            businessId={business.id}
            currentSettings={{
              deliveryAvailable: business.deliveryAvailable || false,
              mobileServiceAvailable: business.mobileServiceAvailable || false,
              hasBookingCalendar: business.hasBookingCalendar || false,
              giftsEnabled: business.giftsEnabled || false
            }}
            businessType={business.businessType}
          />

          <PriceRangeEditor
            open={isPriceRangeEditorOpen}
            onOpenChange={setIsPriceRangeEditorOpen}
            businessId={business.id}
            currentPriceRange={business.priceRange || 'MEDIUM'}
          />

          <LocationEditor
            open={isLocationEditorOpen}
            onOpenChange={setIsLocationEditorOpen}
            businessId={business.id}
            currentLatitude={business.latitude}
            currentLongitude={business.longitude}
          />

          <SocialMediaEditor
            open={isSocialMediaEditorOpen}
            onOpenChange={setIsSocialMediaEditorOpen}
            businessId={business.id}
            currentSocialMedia={business.socialMedia || {}}
          />

          {business.businessType === 'RESTAURANT' && (
            <>
              <ChefProfileEditor
                open={isChefEditorOpen}
                onOpenChange={setIsChefEditorOpen}
                businessId={business.id}
                currentChefName={business.chefName || ''}
                currentChefBio={business.chefBio || ''}
                currentChefPhoto={business.chefPhotoUrl || ''}
              />

              <TakeoutEditor
                open={isTakeoutEditorOpen}
                onOpenChange={setIsTakeoutEditorOpen}
                businessId={business.id}
                currentTakeoutAvailable={business.takeoutAvailable || false}
              />
            </>
          )}

          <AddListingModal
            isOpen={isAddListingOpen}
            onClose={() => setIsAddListingOpen(false)}
            businessId={business.id}
            businessType={business.businessType}
          />
        </>
      )}

      {/* Floating Cart for Shop and Service businesses */}
      {business && (business.businessType === 'SHOP' || business.businessType === 'SERVICE') && (
        <FloatingCartSummary
          items={cartItems}
          onUpdateQuantity={handleUpdateCartQuantity}
          onRemoveItem={handleRemoveFromCart}
          onCheckout={handleCheckout}
          onClearCart={handleClearCart}
          businessName={business.name}
        />
      )}
    </div>
  );
}