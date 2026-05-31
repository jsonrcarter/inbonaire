import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";
import { usePremiumStatus } from "@/hooks/use-premium-status";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Heart, Flag } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { buildBusinessJsonLd } from "@/lib/json-ld";
import { BookingCalendar } from "@/components/booking-calendar";
import { ServiceAppointment } from "@/components/service-appointment";
import { TableReservation } from "@/components/table-reservation";
import { JoinWaitlist } from "@/components/join-waitlist";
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
  TakeoutEditor
} from "@/components/profile-editors";
import { SocialShare } from "@/components/social-share";
import { ReviewCard } from "@/components/review-card";
import PostReviewModal from "@/components/post-review-modal";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { PremiumTag } from "@/components/premium-tag";
import { AddListingModal } from "@/components/add-listing-modal";
import { BusinessOrderSettingsPanel } from "@/components/business-order-settings-panel";
import { FloatingCartSummary } from "@/components/floating-cart-summary";
import { BusinessReviewsSection } from "@/components/reviews/BusinessReviewsSection";
import { LoyaltyCard } from "@/components/loyalty-card";
import { BusinessSwitchWarning } from "@/components/business-switch-warning";
import { CheckoutWizard, CheckoutItem, BusinessCapabilities } from "@/components/checkout-wizard";
import { LocationSelector } from "@/components/business-location-selector";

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
  const effectiveRole = useEffectiveRole();
  const { t } = useLanguage();
  const [isBookingOpen, setIsBookingOpen] = useState(false);
  const [isWaitlistOpen, setIsWaitlistOpen] = useState(false);
  const [showCheckout, setShowCheckout] = useState(false);
  const { lastMessage } = useWebSocket();
  const { setCurrentBusiness, setPoolPaymentActive } = useCartStore();
  const openTabsStore = useOpenTabsStore();
  
  // Subscribe to pool tabs store for reactive pool payment tracking (any business)
  const activeTabs = openTabsStore.tabs.filter(tab => tab.status === 'active');
  const hasAnyActivePoolPayment = activeTabs.some(tab => tab.isPoolPayment);
  const businessId = parseInt(id || '0');
  
  // Fetch dynamic premium status based on active paid content (ads, deals, special offers)
  const { data: premiumStatusData } = usePremiumStatus(businessId > 0 ? businessId : undefined);
  
  // Set current business context when on business page
  useEffect(() => {
    if (businessId > 0) {
      setCurrentBusiness(businessId);
    }
  }, [businessId, setCurrentBusiness]);
  
  // Update pool payment state whenever active tabs change (globally, not per-business)
  useEffect(() => {
    setPoolPaymentActive(hasAnyActivePoolPayment);
  }, [hasAnyActivePoolPayment, setPoolPaymentActive]);
  
  // Editor modal states
  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDesc, setReportDesc] = useState('');
    const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);
  const [isPriceRangeEditorOpen, setIsPriceRangeEditorOpen] = useState(false);
  const [isLocationEditorOpen, setIsLocationEditorOpen] = useState(false);
  const [isTakeoutEditorOpen, setIsTakeoutEditorOpen] = useState(false);
  const [isManagerEditorOpen, setIsManagerEditorOpen] = useState(false);
  const [selectedLocationId, setSelectedLocationId] = useState<number | null>(null);
  
  // Use global cart store with reactive subscription for all business types (unified cart system)
  const allCartItems = useCartStore(state => state.items);
  const cartItems = allCartItems.filter(item => item.businessId === businessId);
  const { addItem, updateQuantity, removeItem, clearBusinessItems, needsBusinessSwitchWarning } = useCartStore();
  const [showSwitchWarning, setShowSwitchWarning] = useState(false);
  const [pendingProduct, setPendingProduct] = useState<any>(null);

  // Cart handlers using global store
  const handleAddToCart = (product: any) => {
    if (business?.vacationInfo?.isOnVacation) {
      toast({ title: "Business Closed", description: "This business is currently on vacation and not accepting orders.", variant: "destructive" });
      return;
    }
    const { needsWarning, currentBusinessName } = needsBusinessSwitchWarning(businessId);
    
    if (needsWarning) {
      setPendingProduct(product);
      setShowSwitchWarning(true);
      return;
    }

    const price = Number(product.price) || product.basePrice || 0;
    const imageUrl = product.imageUrl || product.image || (product.images && product.images[0]) || (product.variants?.imageUrls?.[0]) || undefined;
    addItem({
      menuItemId: product.id,
      name: product.name,
      price,
      quantity: 1,
      businessId,
      businessName: business?.name || 'Business',
      imageUrl,
      taxCategory: (product as any).taxCategory ?? 'TAXABLE',
    });

    toast({
      title: "Added to Cart",
      description: `${product.name} has been added to your cart.`,
      action: (
        <Button size="sm" onClick={() => setShowCheckout(true)}>
          View Cart
        </Button>
      ),
    });
  };

  const confirmSwitchBusiness = () => {
    if (pendingProduct) {
      setCurrentBusiness(businessId, true);
      const product = pendingProduct;
      const price = Number(product.price) || product.basePrice || 0;
      const imageUrl = product.imageUrl || product.image || (product.images && product.images[0]) || (product.variants?.imageUrls?.[0]) || undefined;
      addItem({
        menuItemId: product.id,
        name: product.name,
        price,
        quantity: 1,
        businessId,
        businessName: business?.name || 'Business',
        imageUrl,
        taxCategory: (product as any).taxCategory ?? 'TAXABLE',
      });
      setPendingProduct(null);
      setShowSwitchWarning(false);
      
      toast({
        title: "Cart Updated",
        description: `Your cart was cleared and ${product.name} was added.`,
      });
    }
  };
  
  const handleUpdateCartQuantity = (itemId: string, delta: number) => {
    const item = cartItems.find(i => i.id === itemId);
    if (item) {
      updateQuantity(item.id, item.quantity + delta);
    }
  };
  
  const handleRemoveFromCart = (itemId: string) => {
    removeItem(itemId);
  };
  
  const handleClearCart = () => {
    clearBusinessItems(businessId);
  };
  
  const handleCheckout = () => {
    setShowCheckout(true);
  };
  
  const handleOrderComplete = (orderData: any) => {
    const orderId = orderData?.orderId || orderData?.id || '';
    let description = `Your order #${orderId} has been confirmed.`;
    if (orderData?.orderType === 'delivery') {
      description = `Your order #${orderId} is confirmed and will be delivered to ${orderData?.deliveryAddress || 'your address'}.`;
    } else if (orderData?.orderType === 'dine-in') {
      description = `Your order #${orderId} has been confirmed. See you at ${business?.name || 'the restaurant'}!`;
    } else {
      description = `Your order #${orderId} has been confirmed. Pick up at ${business?.name || 'the store'}.`;
    }
    toast({ title: "Order Placed Successfully!", description });
    clearBusinessItems(businessId);
    setShowCheckout(false);
    queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
  };

  const getCheckoutItems = (): CheckoutItem[] => {
    return cartItems.map(item => ({
      id: item.id,
      name: item.name,
      price: Number(item.price),
      quantity: item.quantity,
      taxCategory: item.taxCategory,
      appointment: item.appointment,
    }));
  };

  const getBusinessCapabilities = (): BusinessCapabilities => {
    return {
      businessType: business?.businessType || 'SHOP',
      enablePickup: business?.pickupEnabled ?? true,
      enableDineIn: business?.hasTableReservation ?? false,
      enableTakeout: business?.takeoutAvailable ?? false,
      enableDelivery: business?.deliveryAvailable ?? false,
      enableGifts: business?.giftsEnabled ?? true,
      onlineOrderingEnabled: business?.onlineOrdersEnabled ?? true,
      enableMobileService: business?.mobileServiceAvailable ?? false,
      mobileServiceFee: business?.mobileServiceFee ?? null,
      enableOnlineBooking: business?.hasBookingCalendar ?? false,
      tabsEnabled: business?.tabsEnabled ?? false,
      businessHours: business?.hours || [],
      taxRateEnabled: business?.taxRateEnabled ?? false,
      taxRate: business?.taxRate ?? null,
      taxLabel: (business as any)?.taxLabel ?? null,
      taxInclusive: (business as any)?.taxInclusive ?? false,
    };
  };
  
  const handleLoadSavedCart = (savedCartItems: Array<{ menuItemId: number; name: string; price: number; quantity: number }>) => {
    // Clear current cart for this business first
    clearBusinessItems(businessId);
    
    // Add saved cart items
    savedCartItems.forEach(item => {
      addItem({
        menuItemId: item.menuItemId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        businessId,
        businessName: business?.name || 'Business'
      });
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

  const businessTypeLabel =
    business?.businessType === 'RESTAURANT' ? 'Restaurant' :
    business?.businessType === 'SHOP' ? 'Shop' :
    business?.businessType === 'SERVICE' ? 'Service' : 'Business';

  const businessDescription = business?.name
    ? business.description
      ? `${business.description.slice(0, 140)} — ${business.name} on inBonaire.`
      : `${business.name} is a local ${businessTypeLabel.toLowerCase()} in Bonaire. Find contact info, hours, products, and more on inBonaire.`
    : undefined;

  useDocumentMeta({
    title: business?.name
      ? `${business.name} — ${businessTypeLabel} in Bonaire`
      : undefined,
    description: businessDescription,
    ogImage: business?.logoUrl || business?.imageUrl || undefined,
    ogUrl: `https://inbonaire.com/business/${id}`,
    ogType: 'business.business',
    canonicalUrl: `https://inbonaire.com/business/${id}`,
  });

  useJsonLd(
    business
      ? buildBusinessJsonLd({
          id: business.id,
          name: business.name,
          description: business.description,
          address: business.address,
          phone: business.phone,
          website: business.website,
          email: business.email,
          logoUrl: business.logoUrl,
          imageUrl: business.imageUrl,
          latitude: business.latitude,
          longitude: business.longitude,
          priceRange: business.priceRange,
          businessType: business.businessType,
          operatingHours: business.operatingHours,
          avgRating: business.avgRating,
          reviewCount: business.reviewCount,
          cuisineCategories: business.cuisineCategories,
        })
      : null,
  );

  // Fetch the current user's business account associations to check access
  const { data: userBusinessAccounts = [] } = useQuery<Array<{ businessId: number }>>({
    queryKey: ['/api/business-accounts'],
    queryFn: async () => {
      const res = await fetch('/api/business-accounts', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(user.role || '')
  });

  // Fetch menu items from database
  const { data: dbMenuItems } = useQuery<any[]>({
    queryKey: ['/api/menu-items', id],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && (business?.businessType === 'RESTAURANT' || business?.businessType === 'SHOP')
  });

  // Fetch products for SHOP businesses (public endpoint)
  const { data: businessProducts = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', id, 'products'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}/products`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && business?.businessType === 'SHOP'
  });

  // Fetch services for SERVICE businesses from business_services table
  const { data: businessServicesData = [] } = useQuery<any[]>({
    queryKey: [`/api/business/${id}/services`],
    queryFn: async () => {
      const res = await fetch(`/api/business/${id}/services`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && business?.businessType === 'SERVICE'
  });

  const serviceItems = businessServicesData.map((s: any) => ({
    id: s.id,
    name: s.name,
    description: s.description || '',
    price: s.price ? String(s.price) : '0',
    duration: s.duration ? (typeof s.duration === 'number' || !String(s.duration).includes('min') ? `${s.duration} min` : String(s.duration)) : '60 min',
    category: s.category || 'General',
    imageUrl: s.imageUrl,
    popular: s.isPopular || false,
  }));

  // Fetch active special offers for this business
  const { data: businessDeals = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', id, 'deals'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}/deals`);
      if (!res.ok) return [];
      const deals = await res.json();
      return deals.filter((deal: any) => deal.isActive !== false);
    },
    enabled: !!id
  });

  // Fetch happy hour listings for this business (active only)
  const { data: businessHappyHoursRaw = [] } = useQuery<any[]>({
    queryKey: ['/api/happy-hour/business', id],
    queryFn: async () => {
      const res = await fetch(`/api/happy-hour/business/${id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id
  });
  const now = new Date();
  const businessHappyHours = businessHappyHoursRaw.filter((hh: any) => {
    if (hh.status && hh.status.toLowerCase() !== 'active') return false;
    if (hh.validUntil && new Date(hh.validUntil) < now) return false;
    return true;
  });

  // Fetch active community challenges for this business
  const { data: allActiveChallenges = [] } = useQuery<any[]>({
    queryKey: ['/api/challenges', 'ACTIVE'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges?status=ACTIVE`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id
  });
  const businessChallenges = allActiveChallenges.filter((ch: any) => Number(ch.businessId) === Number(id || '0'));

  const { data: floorPlanTables = [] } = useQuery<any[]>({
    queryKey: ['/api/floor-plan/tables', id],
    queryFn: async () => {
      const res = await fetch(`/api/floor-plan/tables/${id}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!id && business?.businessType === 'RESTAURANT',
  });
  const allTablesOccupied = floorPlanTables.length > 0 && floorPlanTables.every((t: any) => t.status !== 'available');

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

  const isFavorited = favorites.some((fav: any) => fav.id === parseInt(id || '0'));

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
      navigate('/auth');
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

  const reportBusinessMutation = useMutation({
    mutationFn: async ({ reason, description }: { reason: string; description: string }) => {
      const res = await apiRequest('POST', `/api/businesses/${businessId}/report`, { reason, description });
      if (!res.ok) throw new Error('Failed to submit report');
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t('report.submitted', 'Report submitted'), description: t('report.reviewedSoon', 'Our team will review it shortly.') });
      setShowReportDialog(false);
      setReportReason('');
      setReportDesc('');
    },
    onError: () => {
      toast({ title: t('report.error', 'Error'), description: t('report.failed', 'Failed to submit report. Please try again.'), variant: 'destructive' });
    },
  });

  // Check if current user is the owner of this business
  // Normalize types for comparison (user.businessId may be string, business.id is number)
  // Also allow ADMIN users and users with a business account association (MANAGER) for the same business
  const hasBusinessAccountAssociation = userBusinessAccounts.some(
    (acc) => Number(acc.businessId) === Number(business?.id)
  );
  const isOwner = user && business && (
    (effectiveRole === 'SUPERADMIN' || effectiveRole === 'ADMIN') ||
    (['BUSINESS', 'MANAGER'].includes(user.role || '') && Number((user as any).businessId) === Number(business.id)) ||
    hasBusinessAccountAssociation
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

  // Show inactive overlay for non-admin users when business subscription is expired/inactive
  const isAdmin = user && ['ADMIN', 'SUPERADMIN'].includes(user.role || '');
  if (business.inactive && !isAdmin) {
    const heroImage = business.imageUrl || business.logoUrl;
    return (
      <div className="min-h-screen bg-background relative overflow-hidden">
        <AppHeader showBackButton={true} />
        {heroImage && (
          <div
            className="absolute inset-0 z-0"
            style={{
              backgroundImage: `url(${heroImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              filter: 'blur(12px) brightness(0.4)',
              transform: 'scale(1.05)',
            }}
          />
        )}
        {!heroImage && <div className="absolute inset-0 z-0 bg-muted" />}
        <div className="relative z-10 flex flex-col items-center justify-center min-h-[80vh] px-4">
          <div className="bg-background/90 backdrop-blur-sm border rounded-2xl p-10 max-w-md w-full text-center shadow-2xl">
            {business.logoUrl && (
              <img
                src={business.logoUrl}
                alt={business.name}
                className="w-20 h-20 rounded-full object-cover mx-auto mb-4 border-4 border-background shadow"
              />
            )}
            <h2 className="text-2xl font-bold mb-2">{business.name}</h2>
            <p className="text-muted-foreground text-lg font-medium mt-4">This business will be back soon</p>
            <p className="text-sm text-muted-foreground mt-2">
              This business is temporarily unavailable. Check back later!
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isOnVacation = !!business?.vacationInfo?.isOnVacation;

  // Render business type-specific layout
  const renderBusinessLayout = () => {
    const defaultHeroImage = business.imageUrl || null;

    const businessData = {
      id: business.id,
      name: business.name,
      description: business.description || '',
      address: business.address || '',
      phone: business.phone || '',
      email: business.email || '',
      website: business.website || '',
      imageUrl: business.imageUrl || defaultHeroImage,
      profileImageUrl: business.logoUrl,
      logoUrl: business.logoUrl,
      rating: business.avgRating,
      priceRange: business.priceRange || 'MEDIUM',
      isPremium: premiumStatusData?.isPremium ?? business.isPremium,
      tabsEnabled: business.tabsEnabled || false,
      bookingsEnabled: business.bookingsEnabled || false,
      // Manager info
      managerName: business.managerName,
      managerBio: business.managerBio,
      managerPhotoUrl: business.managerPhotoUrl,
      // Chef info (for restaurants)
      chefName: business.chefName,
      chefBio: business.chefBio,
      chefPhotoUrl: business.chefPhotoUrl,
      // Gallery and hours
      galleryImages: business.galleryImages || [],
      operatingHours: business.operatingHours,
      // Order options — pass all flags so layouts can display service option badges
      pickupEnabled: business.pickupEnabled,
      deliveryEnabled: business.deliveryAvailable,
      deliveryAvailable: business.deliveryAvailable,
      giftsEnabled: business.giftsEnabled,
      takeoutEnabled: business.takeoutAvailable,
      takeoutAvailable: business.takeoutAvailable,
      dineInEnabled: business.dineInEnabled,
      hasTableReservation: business.hasTableReservation,
      mobileServiceAvailable: business.mobileServiceAvailable,
      hasBookingCalendar: business.hasBookingCalendar,
      keyFeatures: business.keyFeatures || [],
      cuisineCategories: business.cuisineCategories || [],
      categories: business.categories || [],
      vacationInfo: business.vacationInfo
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
          image: item.imageUrl || null,
          thumbnailUrl: item.thumbnailUrl || null,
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
      : [];

    switch (business.businessType) {
      case 'RESTAURANT':
        return (
          <RestaurantLayout
            business={businessData}
            menuItems={menuItemsForLayout}
            galleryPhotos={(business.galleryImages || []).map((url: string, i: number) => ({ url, title: `Gallery photo ${i + 1}` }))}
            deals={businessDeals.map(deal => ({
              id: deal.id,
              title: deal.title,
              description: deal.description || '',
              type: deal.isFlashSale ? 'special' : 'discount',
              validUntil: deal.validUntil ? new Date(deal.validUntil).toLocaleDateString() : 'Limited time',
              color: deal.colorTheme || 'primary',
              originalPrice: deal.originalPrice,
              dealPrice: deal.dealPrice,
              discount: deal.discount
            }))}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
            onReserveTable={isOnVacation ? undefined : () => setIsBookingOpen(true)}
            onJoinWaitlist={isOnVacation ? undefined : (allTablesOccupied ? () => setIsWaitlistOpen(true) : undefined)}
            onStartTab={isOnVacation ? undefined : () => navigate(`/start-tab/${business.id}`)}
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
            onEditTakeout={() => setIsTakeoutEditorOpen(true)}
            onEditLogo={() => setIsHeroEditorOpen(true)}
          />
        );

      case 'SHOP':
        return (
          <RetailLayout
            business={businessData}
            products={(() => {
              const menuMapped = (dbMenuItems && dbMenuItems.length > 0) ? dbMenuItems.map((item: any) => ({
                id: item.id,
                businessId: businessId,
                name: item.name,
                description: item.description || '',
                basePrice: Number(item.price) || 0,
                price: item.price?.toString() || '0',
                images: item.imageUrl ? [item.imageUrl] : [],
                image: item.imageUrl,
                thumbnailUrl: item.thumbnailUrl || null,
                category: item.categoryName || item.category || 'Products',
                productCategoryId: item.productCategoryId || null,
                inStock: item.isAvailable !== false,
                stockQuantity: item.availableQuantity || 0,
                isSpecial: item.isSpecial || false,
                isPopular: item.isPopular || false,
                tags: item.dietaryTags || []
              })) : [];
              const productsMapped = businessProducts.map((p: any) => {
                const variants = (p.variants && typeof p.variants === 'object' && !Array.isArray(p.variants)) ? p.variants : {};
                const variantImages = variants.imageUrls || [];
                const allImages = variantImages.length > 0
                  ? variantImages
                  : p.imageUrl ? [p.imageUrl] : [];
                
                const sizes = p.enableSizeOptions && p.availableSizes && Array.isArray(p.availableSizes)
                  ? p.availableSizes.map((s: any) => ({
                      name: typeof s === 'string' ? s : s.name,
                      price: typeof s === 'string' ? Number(p.price) || 0 : Number(s.price) || Number(p.price) || 0,
                      inStock: typeof s === 'string' ? true : (s.quantity || 0) > 0,
                      stockQuantity: typeof s === 'string' ? undefined : (s.quantity || 0),
                    }))
                  : undefined;

                return {
                  id: p.id,
                  businessId: businessId,
                  name: p.name,
                  description: p.description || '',
                  basePrice: Number(p.price) || 0,
                  price: p.price?.toString() || '0',
                  images: allImages,
                  image: p.imageUrl,
                  thumbnailUrl: p.thumbnailUrl || null,
                  category: p.category || 'Products',
                  productCategoryId: null,
                  inStock: p.inStock !== false,
                  stockQuantity: p.stockQuantity || 0,
                  isSpecial: p.isSpecial || false,
                  isPopular: p.isPopular || false,
                  tags: p.tags || [],
                  sizes,
                };
              });
              const merged = [...menuMapped, ...productsMapped.filter(p => !menuMapped.some(m => m.name === p.name))];
              return merged;
            })()}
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
                itemPrice: product.price?.toString() || product.basePrice?.toString(),
                itemImageUrl: product.imageUrl || product.images?.[0] || product.variants?.imageUrls?.[0] || product.image,
                businessId: parseInt(id || '0')
              });
            }}
            isWishlistPending={addToWishlistMutation.isPending}
            isOwner={!!isOwner}
            deals={businessDeals.map((deal: any) => ({
              id: deal.id,
              title: deal.title,
              description: deal.description || '',
              validUntil: deal.validUntil ? new Date(deal.validUntil).toLocaleDateString() : 'Limited time',
              color: deal.colorTheme || 'primary',
            }))}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
            tabsEnabled={businessData.tabsEnabled}
            onStartTab={isOnVacation ? undefined : () => navigate(`/start-tab/${business.id}`)}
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
            onEditLogo={() => setIsHeroEditorOpen(true)}
            onEditManager={() => setIsManagerEditorOpen(true)}
          />
        );

      case 'SERVICE':
        return (
          <ServiceLayout
            business={businessData}
            services={serviceItems}
            photoGallery={business.galleryImages || []}
            onViewCalendar={isOnVacation ? undefined : () => setIsBookingOpen(true)}
            onStartTab={isOnVacation ? undefined : () => navigate(`/start-tab/${business.id}`)}
            isOwner={!!isOwner}
            deals={businessDeals.map((deal: any) => ({
              id: deal.id,
              title: deal.title,
              description: deal.description || '',
              validUntil: deal.validUntil ? new Date(deal.validUntil).toLocaleDateString() : 'Limited time',
              color: deal.colorTheme || 'primary',
            }))}
            happyHours={businessHappyHours}
            challenges={businessChallenges}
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
            onEditLogo={() => setIsHeroEditorOpen(true)}
            onEditManager={() => setIsManagerEditorOpen(true)}
          />
        );

      default:
        return (
          <RetailLayout
            business={businessData}
            products={businessProducts.map((p: any) => ({
              id: p.id,
              businessId: businessId,
              name: p.name,
              description: p.description || '',
              basePrice: Number(p.price) || 0,
              price: p.price?.toString() || '0',
              images: p.imageUrl ? [p.imageUrl] : [],
              image: p.imageUrl,
              category: p.category || 'Products',
              productCategoryId: null,
              inStock: p.inStock !== false,
              stockQuantity: p.stockQuantity || 0,
              isSpecial: p.isSpecial || false,
              isPopular: p.isPopular || false,
              tags: p.tags || [],
            }))}
            onAddToCart={handleAddToCart}
            onAddToWishlist={(product) => {
              if (!user) { navigate('/auth'); return; }
              addToWishlistMutation.mutate({
                itemType: 'product',
                itemId: product.id,
                itemName: product.name,
                itemPrice: product.price?.toString() || product.basePrice?.toString(),
                itemImageUrl: product.images?.[0] || product.image,
                businessId: businessId,
              });
            }}
            isOwner={!!isOwner}
            deals={[]}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditPriceRange={() => setIsPriceRangeEditorOpen(true)}
            onEditLocation={() => setIsLocationEditorOpen(true)}
            onEditLogo={() => setIsHeroEditorOpen(true)}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader showBackButton={true} />

      {business && (
        <div className="container mx-auto px-4 pt-2 flex justify-end items-center gap-2">
          <SocialShare
            url={`/business/${business.id}`}
            title={business.name}
          />
          {user && (
            <button
              onClick={() => setShowReportDialog(true)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors px-2 py-1 rounded"
              title={t('report.reportBusiness', 'Report this business')}
            >
              <Flag className="w-3 h-3" />
              <span>{t('report.report', 'Report')}</span>
            </button>
          )}
        </div>
      )}

      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('report.reportBusiness', 'Report Business')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label className="text-sm font-medium">{t('report.reason', 'Reason')}</label>
              <select
                className="w-full text-sm border rounded-md px-3 py-2 bg-background mt-1"
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
              >
                <option value="">{t('report.selectReason', 'Select a reason...')}</option>
                <option value="spam">{t('report.spam', 'Spam or fake listing')}</option>
                <option value="fake">{t('report.fake', 'Fake or duplicate listing')}</option>
                <option value="inappropriate">{t('report.inappropriate', 'Inappropriate content')}</option>
                <option value="harassment">{t('report.harassment', 'Harassment or abuse')}</option>
                <option value="scam">{t('report.scam', 'Scam or fraud')}</option>
                <option value="other">{t('report.other', 'Other')}</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">{t('report.details', 'Additional details (optional)')}</label>
              <textarea
                className="w-full text-sm border rounded-md px-3 py-2 bg-background mt-1 resize-none"
                rows={3}
                placeholder={t('report.detailsPlaceholder', 'Describe the issue...')}
                value={reportDesc}
                onChange={(e) => setReportDesc(e.target.value)}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                className="px-4 py-2 text-sm border rounded-md hover:bg-muted transition-colors"
                onClick={() => setShowReportDialog(false)}
              >
                {t('common.cancel', 'Cancel')}
              </button>
              <button
                className="px-4 py-2 text-sm bg-destructive text-destructive-foreground rounded-md hover:bg-destructive/90 transition-colors disabled:opacity-50"
                disabled={!reportReason || reportBusinessMutation.isPending}
                onClick={() => reportBusinessMutation.mutate({ reason: reportReason, description: reportDesc })}
              >
                {reportBusinessMutation.isPending ? t('common.submitting', 'Submitting...') : t('report.submitReport', 'Submit Report')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {business?.vacationInfo?.isOnVacation && (
        <div className="w-full bg-amber-500 text-white px-4 py-3">
          <div className="container mx-auto flex items-center gap-3">
            <span className="text-lg">🏖️</span>
            <div className="flex-1">
              <p className="font-semibold text-sm">Temporarily Closed — On Vacation</p>
              {business.vacationInfo.vacationMessage && (
                <p className="text-xs opacity-90">{business.vacationInfo.vacationMessage}</p>
              )}
              {business.vacationInfo.returnDate && (
                <p className="text-xs opacity-90">Expected return: {new Date(business.vacationInfo.returnDate).toLocaleDateString()}</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Render business type-specific layout */}
      <SectionErrorBoundary sectionName="Business profile">
        {renderBusinessLayout()}
      </SectionErrorBoundary>

      {/* Location Selector for multi-location businesses */}
      {business && (
        <div className="container mx-auto px-4 py-4">
          <LocationSelector
            businessId={business.id}
            selectedLocationId={selectedLocationId}
            onSelectLocation={(location) => setSelectedLocationId(location?.id || null)}
            isOwner={!!isOwner}
          />
        </div>
      )}

      {/* Loyalty Program Card */}
      {business && user && !isOwner && (
        <div className="container mx-auto px-4 py-4">
          <LoyaltyCard businessId={business.id} businessName={business.name} />
        </div>
      )}

      {/* Reviews Section for all business types */}
      {business && (
        <div className="container mx-auto px-4 py-4">
          <BusinessReviewsSection 
            businessId={business.id}
            businessType={business.businessType}
            currentUserId={user?.id}
            isBusinessOwner={isOwner}
          />
        </div>
      )}

      {business?.businessType === 'RESTAURANT' && (
        <JoinWaitlist
          businessId={parseInt(id || '0')}
          businessName={business?.name || ''}
          isOpen={isWaitlistOpen}
          onClose={() => setIsWaitlistOpen(false)}
        />
      )}

      {business?.businessType === 'SERVICE' ? (
        <ServiceAppointment
          businessId={parseInt(id || '0')}
          businessName={business?.name || ''}
          isOpen={isBookingOpen}
          onClose={() => setIsBookingOpen(false)}
          allowPayment={true}
        />
      ) : business?.businessType === 'RESTAURANT' ? (
        <TableReservation
          businessId={parseInt(id || '0')}
          businessName={business?.name || ''}
          isOpen={isBookingOpen}
          onClose={() => setIsBookingOpen(false)}
          onJoinWaitlist={() => setIsWaitlistOpen(true)}
        />
      ) : (
        <Dialog open={isBookingOpen} onOpenChange={setIsBookingOpen}>
          <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-auto">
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
      )}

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
            currentProfileImage={business.logoUrl || ''}
          />

          <KeyFeaturesEditor
            open={isFeaturesEditorOpen}
            onOpenChange={setIsFeaturesEditorOpen}
            businessId={business.id}
            currentFeatures={business.keyFeatures || []}
            businessType={business.businessType}
          />

          <DeliverySettingsEditor
            open={isOrderTypesEditorOpen}
            onOpenChange={setIsOrderTypesEditorOpen}
            businessId={business.id}
            currentSettings={{
              mobileServiceAvailable: business.mobileServiceAvailable || false,
              hasBookingCalendar: business.hasBookingCalendar || false,
              giftsEnabled: business.giftsEnabled || false,
              hasTableReservation: business.hasTableReservation || false,
              acceptsOrders: business.acceptsOrders || false,
              takeoutAvailable: (business as any).takeoutAvailable || false,
              pickupEnabled: business.pickupEnabled || false,
              deliveryAvailable: business.deliveryAvailable || false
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

          <BusinessSwitchWarning
            open={showSwitchWarning}
            onOpenChange={setShowSwitchWarning}
            currentBusinessName={useCartStore.getState().getFirstBusinessName() || "another business"}
            onClearAndContinue={confirmSwitchBusiness}
            onCancel={() => {
              setShowSwitchWarning(false);
              setPendingProduct(null);
            }}
          />
        </>
      )}

      {/* Floating Cart for Shop and Service businesses */}
      {business && (business.businessType === 'SHOP' || business.businessType === 'SERVICE') && (
        <SectionErrorBoundary fallbackTitle="Cart error">
          <FloatingCartSummary
            items={cartItems}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveFromCart}
            onCheckout={handleCheckout}
            onClearCart={handleClearCart}
            businessName={business.name}
            businessId={business.id}
            onLoadSavedCart={handleLoadSavedCart}
            onExpressOrderComplete={(orderData) => {
              toast({
                title: "Express Order Placed!",
                description: `Your order #${orderData?.id || ''} will be ready for pickup soon.`
              });
            }}
          />
        </SectionErrorBoundary>
      )}

      {/* Checkout Wizard for Shop and Service businesses */}
      {business && (business.businessType === 'SHOP' || business.businessType === 'SERVICE') && (
        <SectionErrorBoundary fallbackTitle="Checkout error">
        <CheckoutWizard
          open={showCheckout}
          onClose={() => setShowCheckout(false)}
          onOrderComplete={handleOrderComplete}
          items={getCheckoutItems()}
          onUpdateItem={(itemId, change) => handleUpdateCartQuantity(itemId, change)}
          businessName={business.name}
          businessId={business.id}
          capabilities={getBusinessCapabilities()}
          locationId={selectedLocationId}
          businessLogoUrl={business.logoUrl || business.imageUrl || null}
        />
        </SectionErrorBoundary>
      )}
    </div>
  );
}