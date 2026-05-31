import React, { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCartStore } from "@/lib/cart-store";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PremiumTag } from "@/components/premium-tag";
import { BusinessSwitchWarning } from "@/components/business-switch-warning";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { SpecialOfferSection } from "@/components/special-offer-section";
import { SendGiftPopup } from "@/components/send-gift-popup";
import { ServiceAppointment, ScheduleResult } from "@/components/service-appointment";
import { formatCurrency } from "@/lib/utils/currency";
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Phone, 
  Star,
  User,
  Heart,
  CheckCircle,
  DollarSign,
  ChevronLeft,
  ChevronRight,
  ShoppingCart,
  Gift,
  Wrench,
  Pencil,
  Plus,
  Minus,
  Settings,
  Users,
  FileText,
  Image,
  PlusCircle,
  Globe,
  ChevronDown,
  Lock,
  Mail,
  ExternalLink,
  Sparkles,
  Navigation,
  Store,
  Grid3X3,
  List,
  Palmtree
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordVerificationModal } from "@/components/profile-editors";

interface ServiceItem {
  id: number;
  name: string;
  description: string;
  fullDescription?: string;
  price: string;
  duration: string;
  category: string;
  imageUrl?: string;
  staff?: string[];
  popular?: boolean;
  isAvailable?: boolean;
  requirements?: string;
  benefits?: string[];
  photos?: string[]; // For rental listings - max 7 photos
}

interface NewProduct {
  id: number;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
}

interface ServiceLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    email?: string;
    website?: string;
    imageUrl: string;
    profileImageUrl?: string;
    logoUrl?: string;
    rating?: number;
    priceRange: string;
    isPremium?: boolean;
    premiumStatus?: string;
    tabsEnabled?: boolean;
    bookingsEnabled?: boolean;
    latitude?: number;
    longitude?: number;
    keyFeatures?: string[];
    managerName?: string;
    managerBio?: string;
    managerPhotoUrl?: string;
    vacationInfo?: {
      isOnVacation: boolean;
      returnDate?: string | null;
      vacationMessage?: string | null;
    };
  };
  services?: ServiceItem[];
  newProducts?: NewProduct[];
  photoGallery?: string[];
  onViewCalendar?: () => void;
  onStartTab?: () => void;
  isOwner?: boolean;
  onEditAbout?: () => void;
  onEditContact?: () => void;
  onEditHours?: () => void;
  onEditGallery?: () => void;
  onAddListing?: () => void;
  onEditHero?: () => void;
  onEditFeatures?: () => void;
  onEditOrderTypes?: () => void;
  onEditPriceRange?: () => void;
  onEditLocation?: () => void;
  onEditLogo?: () => void;
  onEditManager?: () => void;
  deals?: Array<{ id: number; title: string; description?: string; validUntil?: string; color?: string }>;
  happyHours?: Array<{ id: number; title: string; description?: string; startTime?: string; endTime?: string; discountPercentage?: number }>;
  challenges?: Array<{ id: number; title: string; description?: string; endDate?: string | Date; prizeDescription?: string }>;
}

export function ServiceLayout({ 
  business, 
  services = [],
  newProducts = [],
  photoGallery = [],
  onViewCalendar,
  onStartTab,
  isOwner = false,
  onEditAbout,
  onEditContact,
  onEditHours,
  onEditGallery,
  onAddListing,
  onEditHero,
  onEditFeatures,
  onEditOrderTypes,
  onEditPriceRange,
  onEditLocation,
  onEditLogo,
  onEditManager,
  deals = [],
  happyHours = [],
  challenges = []
}: ServiceLayoutProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();
  const cartStore = useCartStore();
  
  // Query for favorite status from favorites list
  const { data: favorites = [] } = useQuery<any[]>({
    queryKey: ['/api/favorites'],
    enabled: !!user,
  });
  const isFavorite = favorites.some((fav: any) => fav.id === business.id);
  
  // Toggle favorite mutation
  const toggleFavoriteMutation = useMutation({
    mutationFn: async (currentlyFavorite: boolean) => {
      if (currentlyFavorite) {
        await apiRequest('DELETE', `/api/favorites/${business.id}`);
      } else {
        await apiRequest('POST', '/api/favorites', { businessId: business.id });
      }
      return !currentlyFavorite;
    },
    onSuccess: (nowFavorite: boolean) => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', business.id] });
      toast({
        title: nowFavorite ? "Added to Favorites" : "Removed from Favorites",
        description: nowFavorite 
          ? `${business.name} has been added to your favorites`
          : `${business.name} has been removed from your favorites`,
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update favorites. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleToggleFavorite = () => {
    if (!user) {
      toast({
        title: "Sign in Required",
        description: "Please sign in to save favorites",
        variant: "destructive"
      });
      return;
    }
    toggleFavoriteMutation.mutate(isFavorite);
  };
  
  const [showServiceDetails, setShowServiceDetails] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [serviceViewMode, setServiceViewMode] = useState<"grid" | "list">("grid");
  const [selectedProduct, setSelectedProduct] = useState<NewProduct | null>(null);
  const [showProductDetails, setShowProductDetails] = useState(false);
  const [serviceQuantity, setServiceQuantity] = useState(1);
  const [showGiftPopup, setShowGiftPopup] = useState(false);
  const [giftItem, setGiftItem] = useState<{name: string; price: string; imageUrl?: string; id: number; type: 'service' | 'product'} | null>(null);
  const [showScheduleWizard, setShowScheduleWizard] = useState(false);
  const [scheduleServiceId, setScheduleServiceId] = useState<number | undefined>(undefined);
  const [scheduleDealPrice, setScheduleDealPrice] = useState<number | undefined>(undefined);
  const [scheduleDealName, setScheduleDealName] = useState<string | undefined>(undefined);
  const [showRentalBooking, setShowRentalBooking] = useState(false);
  const [selectedRental, setSelectedRental] = useState<any>(null);
  const [rentalStartDate, setRentalStartDate] = useState("");
  const [rentalEndDate, setRentalEndDate] = useState("");
  const [rentalNotes, setRentalNotes] = useState("");

  const { data: rentalListings = [] } = useQuery<any[]>({
    queryKey: ["/api/rental-listings", { businessId: business.id }],
    queryFn: async () => {
      const res = await fetch(`/api/rental-listings?businessId=${business.id}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!business.id,
  });

  const { data: bookings = [] } = useQuery<any[]>({
    queryKey: ["/api/rental-listings", selectedRental?.id, "booked-dates"],
    queryFn: async () => {
      const res = await fetch(`/api/rental-listings/${selectedRental!.id}/booked-dates`);
      if (!res.ok) throw new Error("Failed to fetch booked dates");
      return res.json();
    },
    enabled: !!selectedRental?.id,
  });

  const bookedDates = bookings
    .map(b => ({
      start: new Date(b.startDate),
      end: new Date(b.endDate)
    }));

  const isDateBooked = (date: Date) => {
    return bookedDates.some(range => date >= range.start && date <= range.end);
  };

  const createRentalBookingMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/rental-bookings", data);
    },
    onSuccess: () => {
      toast({ title: "Rental Booked!", description: "Your rental request has been submitted. The business will confirm shortly." });
      setShowRentalBooking(false);
      setSelectedRental(null);
      setRentalStartDate("");
      setRentalEndDate("");
      setRentalNotes("");
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId: business.id }] });
      queryClient.invalidateQueries({ queryKey: ["/api/rental-bookings"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to book rental. Please try again.", variant: "destructive" });
    },
  });
  
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkAvailabilityId = params.get('checkAvailability');
    const dealPriceParam = params.get('dealPrice');
    const dealNameParam = params.get('dealName');
    
    if (checkAvailabilityId) {
      const price = dealPriceParam ? Number(dealPriceParam) : undefined;
      const name = dealNameParam ? decodeURIComponent(dealNameParam) : undefined;
      setScheduleDealPrice(price);
      setScheduleDealName(name);
      setScheduleServiceId(undefined);
      setShowScheduleWizard(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Business switch warning state
  const [showBusinessSwitchWarning, setShowBusinessSwitchWarning] = useState(false);
  const [pendingCartAction, setPendingCartAction] = useState<(() => void) | null>(null);
  const [switchWarningBusinessName, setSwitchWarningBusinessName] = useState<string>("");
  
  const handleAddToCartWithWarning = (addItemFn: () => void) => {
    const { needsWarning, currentBusinessName } = cartStore.needsBusinessSwitchWarning(business.id);
    
    if (needsWarning && currentBusinessName) {
      setSwitchWarningBusinessName(currentBusinessName);
      setPendingCartAction(() => () => {
        cartStore.clearCart();
        addItemFn();
      });
      setShowBusinessSwitchWarning(true);
    } else {
      addItemFn();
    }
  };
  
  // Wishlist mutation
  const addToWishlistMutation = useMutation({
    mutationFn: (item: { itemType: string; itemId: number; itemName: string; itemPrice?: string; itemImageUrl?: string; businessId: number }) => 
      apiRequest('POST', '/api/wishlists', item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
    }
  });
  
  // Rename categories
  const getCategoryDisplayName = (category: string) => {
    const categoryMap: Record<string, string> = {
      'massage': 'Primary Services',
      'skincare': 'Secondary Services',
      'packages': 'Deals'
    };
    return categoryMap[category.toLowerCase()] || category;
  };

  const categories = Array.from(new Set(services.map(service => service.category)));

  const handleBookNow = (service: ServiceItem) => {
    if (!user) {
      toast({
        title: "Sign In Required",
        description: "Please sign in to add items to your cart",
        variant: "destructive"
      });
      return;
    }
    handleAddToCartWithWarning(() => {
      cartStore.addItem({
        menuItemId: service.id,
        name: service.name,
        price: parseFloat(service.price || "0"),
        quantity: 1,
        businessId: business.id,
        businessName: business.name,
      });
      toast({
        title: "Added to cart",
        description: `${service.name} has been added to your cart`,
      });
    });
  };

  const handleViewDetails = (service: ServiceItem) => {
    setSelectedService(service);
    setServiceQuantity(1);
    setShowServiceDetails(true);
  };

  const handleWishlistAdd = (service: ServiceItem) => {
    if (!user) {
      toast({
        title: "Sign in Required",
        description: "Please sign in to add items to your wishlist",
        variant: "destructive"
      });
      return;
    }
    addToWishlistMutation.mutate({
      itemType: 'service',
      itemId: service.id,
      itemName: service.name,
      itemPrice: service.price,
      itemImageUrl: service.imageUrl,
      businessId: business.id
    }, {
      onSuccess: () => {
        toast({
          title: "Added to Wishlist",
          description: `${service.name} has been added to your wishlist`
        });
      },
      onError: (error: any) => {
        const message = error?.message || '';
        if (message.includes('already') || message.includes('duplicate')) {
          toast({
            title: "Already in Wishlist",
            description: `${service.name} is already in your wishlist`
          });
        } else {
          toast({
            title: "Error",
            description: "Failed to add item to wishlist. Please try again.",
            variant: "destructive"
          });
        }
      }
    });
  };

  // Use real products data only (no mock fallbacks)
  const displayProducts = newProducts;

  const displayGallery = photoGallery.length > 0 ? photoGallery : (business as any).galleryImages || [];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Banner + Logo Wrapper */}
      <div className="relative pb-12 sm:pb-14 md:pb-16">
        {/* Hero Banner */}
        <div className="relative h-32 md:h-40 rounded-xl overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Store className="h-16 w-16 text-white/20" />
          </div>
          {business.imageUrl && (
            <img
              src={business.imageUrl}
              alt={business.name}
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}

          {isOwner && onEditHero && (
            <Button
              variant="secondary"
              size="sm"
              className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
              onClick={onEditHero}
              data-testid="button-edit-hero"
            >
              <Pencil className="h-4 w-4 mr-1" />
              {t('businessProfile.editImages', 'Edit Images')}
            </Button>
          )}

          <Button
            variant="ghost"
            size="icon"
            className="absolute bottom-3 right-3 h-10 w-10 rounded-full bg-white/90 backdrop-blur-sm shadow-lg hover:bg-white"
            onClick={handleToggleFavorite}
            disabled={toggleFavoriteMutation.isPending}
          >
            <Heart
              className={`h-5 w-5 ${isFavorite ? 'fill-red-500 text-red-500' : 'text-gray-600'}`}
            />
          </Button>
        </div>

        {/* Logo — centered on the hero's bottom edge, overlapping the banner */}
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2">
          <div className="relative group/logo flex-shrink-0">
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 md:w-32 md:h-32 rounded-full border-[3px] border-white dark:border-gray-800 ring-2 ring-black/10 dark:ring-white/20 overflow-hidden shadow-xl bg-background">
              <div className="absolute inset-0 flex items-center justify-center">
                <Store className="w-10 h-10 sm:w-12 sm:h-12 text-muted-foreground opacity-20" />
              </div>
              {business.profileImageUrl && (
                <img
                  src={business.profileImageUrl}
                  alt={`${business.name} profile`}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
              )}
            </div>
            {isOwner && onEditLogo && (
              <Button
                variant="secondary"
                size="sm"
                className="absolute -bottom-1 -right-1 h-8 w-8 p-0 rounded-full shadow-lg opacity-0 group-hover/logo:opacity-100 transition-opacity"
                onClick={onEditLogo}
                data-testid="button-edit-logo"
              >
                <Pencil className="h-3 w-3" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Business Name */}
      <div className="flex justify-center">
        <div className="text-center">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <h1 className="text-2xl md:text-3xl font-bold">{business.name}</h1>
              <PremiumTag isPremium={business.isPremium || false} size="lg" />
            </div>
          </div>
      </div>
        {/* Feature Badges */}
        <div className="flex items-center justify-center gap-2 mt-2">
          {business.bookingsEnabled && (
            <Badge variant="outline" className="text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-900/20">
              <Calendar className="h-3 w-3 mr-1" />
              {t('businessProfile.bookAppointment', 'Appointments')}
            </Badge>
          )}
          {business.tabsEnabled && (
            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
              <Users className="h-3 w-3 mr-1" />
              {t('businessProfile.openTab', 'Open Tab')}
            </Badge>
          )}
        </div>

      {/* Flex container for mobile reordering */}
      <div className="flex flex-col gap-6">

      {/* Action Buttons */}
      <div className="order-6 md:order-1">
      <div className="flex flex-wrap gap-3 justify-center">
        {business.bookingsEnabled && (
          <Button 
            onClick={onViewCalendar}
            className="flex items-center gap-2"
          >
            <Calendar className="h-4 w-4" />
            {t('businessProfile.viewAvailability', 'View Availability')}
          </Button>
        )}
        {business.tabsEnabled && onStartTab && (
          <Button 
            onClick={onStartTab}
            variant="outline"
            className="flex items-center gap-2 border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
          >
            <Users className="h-4 w-4" />
            {t('businessProfile.startTab', 'Start Tab')}
          </Button>
        )}
      </div>
      </div>

      {/* About Us and Business Hours Cards */}
      <div className="order-7 md:order-2">
      <div className="grid md:grid-cols-2 gap-6">
        {/* About Us (merged with Features & Highlights) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('businessProfile.aboutUs', 'About Us')}</CardTitle>
              <div className="flex gap-1">
                {isOwner && onEditFeatures && (
                  <Button variant="ghost" size="sm" onClick={onEditFeatures} data-testid="button-edit-features">
                    <Sparkles className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Features</span>
                  </Button>
                )}
                {isOwner && onEditAbout && (
                  <Button variant="ghost" size="sm" onClick={onEditAbout} data-testid="button-edit-about">
                    <Pencil className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              {business.description ? <TranslatableText text={business.description} context="business description" /> : <span className="italic">{t('businessProfile.noDescriptionYet', "This business hasn't added a description yet.")}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {business.keyFeatures && business.keyFeatures.length > 0 ? (
                business.keyFeatures.map((feature: string, index: number) => (
                  <Badge key={index} variant="secondary" className="px-3 py-1">
                    {feature}
                  </Badge>
                ))
              ) : isOwner && onEditFeatures ? (
                <p className="text-sm text-muted-foreground">No features added yet. Click "Features" above to highlight what makes your service special.</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        {/* Business Hours */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <CardTitle>{t('businessProfile.openingHours', 'Business Hours')}</CardTitle>
              </div>
              {isOwner && onEditHours && (
                <Button variant="ghost" size="sm" onClick={onEditHours} data-testid="button-edit-hours">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {business?.vacationInfo?.isOnVacation && (
              <div className="mb-4 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                <div className="flex items-start gap-3">
                  <Palmtree className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                      {t('business.detail.onVacation', 'Currently on vacation')}
                    </p>
                    {business.vacationInfo.returnDate && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                        {t('business.detail.returnsOn', 'Expected return')}: {new Date(business.vacationInfo.returnDate).toLocaleDateString()}
                      </p>
                    )}
                    {business.vacationInfo.vacationMessage && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 italic">
                        "{business.vacationInfo.vacationMessage}"
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
            <div className="space-y-2 text-sm">
              {(business as any).operatingHours ? (
                Object.entries((business as any).operatingHours).map(([day, hours]: [string, any]) => (
                  <div key={day} className="flex justify-between capitalize">
                    <span>{day}</span>
                    <span>{hours.closed ? t('businessProfile.closed', 'Closed') : `${hours.open} - ${hours.close}`}</span>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground italic">
                  {t('businessProfile.hoursNotAvailable', 'Hours not available')}
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
      </div>

      {/* Manager/Owner + Location & Contact - Side by side on tablet/desktop */}
      <div className="order-8 md:order-3">
      <div className="grid md:grid-cols-2 gap-6">
      {/* Manager/Owner - Left side on desktop */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <User className="h-5 w-5" />
              <CardTitle>{t('businessProfile.businessManager', 'Meet Our Manager')}</CardTitle>
            </div>
            {isOwner && onEditManager && (
              <Button variant="ghost" size="sm" onClick={onEditManager} data-testid="button-edit-manager">
                <Pencil className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="w-24 h-36 flex-shrink-0 bg-muted rounded-lg overflow-hidden flex items-center justify-center">
              {business.managerPhotoUrl ? (
                <img 
                  src={business.managerPhotoUrl}
                  alt="Manager"
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="h-10 w-10 text-muted-foreground opacity-20" />
              )}
            </div>
            <div className="flex-1">
              <h4 className="font-semibold mb-2">{business.managerName || t('businessProfile.businessManager', 'Service Manager')}</h4>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {business.managerBio ? <TranslatableText text={business.managerBio} context="staff member bio" /> : t('businessProfile.defaultManagerBio', "Our experienced manager leads our dedicated team in providing exceptional service to every client. With years of industry experience, they ensure the highest standards of professionalism and customer satisfaction.")}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Location & Contact Info - Right side on desktop */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              <CardTitle>{t('businessProfile.locationAndContact', 'Location & Contact')}</CardTitle>
            </div>
            <div className="flex gap-1">
              {isOwner && onEditLocation && (
                <Button variant="ghost" size="sm" onClick={onEditLocation} data-testid="button-edit-location">
                  <MapPin className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Location</span>
                </Button>
              )}
              {isOwner && onEditContact && (
                <Button variant="ghost" size="sm" onClick={onEditContact} data-testid="button-edit-contact">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Contact</span>
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
            <div>
              <p className="text-sm font-medium">{business.address}</p>
              {business.address && <p className="text-xs text-muted-foreground">Bonaire, Caribbean Netherlands</p>}
            </div>
            {business.latitude && business.longitude ? (
              <a 
                href={`https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium"
              >
                <Navigation className="h-4 w-4" />
                {t('businessProfile.getDirections', 'Get Directions')}
              </a>
            ) : (
              <div className="text-xs text-muted-foreground italic">
                {t('businessProfile.locationNotAvailable', 'Location not available')}
              </div>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {business.phone && (
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm">{business.phone}</span>
            </div>
            )}
            {business.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <a href={`mailto:${business.email}`} className="text-sm text-primary hover:underline">
                  {business.email}
                </a>
              </div>
            )}
            {business.website && (
              <div className="flex items-center gap-3">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <a href={business.website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1">
                  {business.website.replace(/^https?:\/\//, '')}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
      </div>
      </div>

      {/* Special Offers Section */}
      <div className="order-1 md:order-5">
      <SpecialOfferSection
        businessId={business.id}
        businessName={business.name}
        businessType="SERVICE"
        isOwner={isOwner}
        onCheckAvailability={(deal) => {
          const dealPrice = deal.dealPrice ? Number(deal.dealPrice) : undefined;
          setScheduleDealPrice(dealPrice);
          setScheduleDealName(deal.title);
          setScheduleServiceId(undefined);
          setShowScheduleWizard(true);
        }}
      />
      </div>

      {/* Latest Updates & Deals */}
      <div className="order-2 md:order-6">
      <Card>
        <CardHeader>
          <CardTitle>{t('businessProfile.latestUpdates', 'Latest Updates & Deals')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {business?.vacationInfo?.isOnVacation && (
            <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
              <div className="flex items-start gap-3">
                <Palmtree className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="font-semibold text-amber-800 dark:text-amber-200 text-sm">
                    {t('business.detail.onVacation', 'Currently on vacation')}
                  </p>
                  {business.vacationInfo.returnDate && (
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                      {t('business.detail.returnsOn', 'Expected return')}: {new Date(business.vacationInfo.returnDate).toLocaleDateString()}
                    </p>
                  )}
                  {business.vacationInfo.vacationMessage && (
                    <p className="text-xs text-amber-600 dark:text-amber-400 mt-1 italic">
                      "{business.vacationInfo.vacationMessage}"
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
          {deals.length === 0 && happyHours.length === 0 && challenges.length === 0 ? (
            services.length > 0 ? (
              <div>
                <p className="text-sm font-medium mb-3">{t('businessProfile.featuredServices', 'Featured Services')}</p>
                {services.slice(0, 3).map((svc) => (
                  <div key={`svc-new-${svc.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                    {svc.imageUrl && (
                      <img src={svc.imageUrl} alt={svc.name} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{svc.name}</p>
                      {svc.price && <p className="text-xs text-muted-foreground">{formatCurrency(svc.price)}</p>}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                {t('businessProfile.noActivePromotions', 'No active promotions right now')}
              </p>
            )
          ) : (
            <>
              {deals.map((deal) => (
                <div key={`deal-${deal.id}`} className={`p-3 rounded-lg border-l-4 ${
                  deal.color === 'green' ? 'bg-green-50 dark:bg-green-900/20 border-green-500' :
                  deal.color === 'orange' ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-500' :
                  deal.color === 'blue' ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-500' :
                  'bg-primary/10 border-primary'
                }`}>
                  <h4 className="font-medium text-sm mb-1">🎉 {deal.title}</h4>
                  {deal.description && <p className="text-xs text-muted-foreground">{deal.description}</p>}
                  {deal.validUntil && (
                    <p className={`text-xs font-medium mt-1 ${
                      deal.color === 'green' ? 'text-green-600' :
                      deal.color === 'orange' ? 'text-orange-600' :
                      deal.color === 'blue' ? 'text-blue-600' :
                      'text-primary'
                    }`}>{deal.validUntil}</p>
                  )}
                </div>
              ))}
              {happyHours.map((hh) => (
                <div key={`hh-${hh.id}`} className="p-3 bg-orange-50 dark:bg-orange-900/20 rounded-lg border-l-4 border-orange-500">
                  <h4 className="font-medium text-sm mb-1">🌅 {hh.title}</h4>
                  {hh.description && <p className="text-xs text-muted-foreground">{hh.description}</p>}
                  {(hh.startTime || hh.endTime) && (
                    <p className="text-xs text-orange-600 font-medium mt-1">
                      {hh.startTime && hh.endTime ? `${hh.startTime} - ${hh.endTime}` : hh.startTime || hh.endTime}
                      {hh.discountPercentage ? ` · ${hh.discountPercentage}% off` : ''}
                    </p>
                  )}
                </div>
              ))}
              {challenges.map((ch) => (
                <div key={`ch-${ch.id}`} className="p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg border-l-4 border-blue-500">
                  <h4 className="font-medium text-sm mb-1">🏆 {ch.title}</h4>
                  {ch.description && <p className="text-xs text-muted-foreground">{ch.description}</p>}
                  {ch.endDate && (
                    <p className="text-xs text-blue-600 font-medium mt-1">
                      {t('businessProfile.challengeEnds', 'Ends')} {new Date(ch.endDate).toLocaleDateString()}
                      {ch.prizeDescription ? ` · ${ch.prizeDescription}` : ''}
                    </p>
                  )}
                </div>
              ))}
            </>
          )}
        </CardContent>
      </Card>
      </div>

      {/* New Products/Services Card */}
      <div className="order-5 md:order-7">
      {displayProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t('businessProfile.newProductsServices', 'New Products & Services')}</CardTitle>
            <CardDescription>
              {t('businessProfile.latestOfferings', 'Check out our latest offerings')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Horizontal Scroll Container - Max 4 visible items, 60% smaller thumbnails */}
            <div className="overflow-x-auto pb-2 max-w-[556px]">
              <div className="flex gap-3 w-max">
                {displayProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex-shrink-0 w-32 cursor-pointer hover:scale-105 transition-transform"
                    onClick={() => {
                      setSelectedProduct(product);
                      setShowProductDetails(true);
                    }}
                    data-testid={`product-card-${product.id}`}
                  >
                    <div className="w-32 h-32 rounded-lg overflow-hidden mb-2">
                      <img 
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h4 className="font-medium text-xs mb-1 line-clamp-1">{product.name}</h4>
                    <p className="text-[10px] text-muted-foreground mb-2 line-clamp-2">{product.description}</p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-primary text-xs">{formatCurrency(product.price)}</span>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="h-6 px-2 text-[10px]"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProduct(product);
                          setShowProductDetails(true);
                        }}
                      >
                        <ShoppingCart className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
      </div>

      {/* Available Order Types Banner */}
      <div className="order-3 md:order-8">
      {(() => {
        const orderTypes: { icon: any; label: string; available: boolean }[] = [
          { icon: Calendar, label: 'Booking', available: (business as any).hasBookingCalendar === true },
          { icon: Wrench, label: 'Mobile Service', available: (business as any).mobileServiceAvailable === true },
          { icon: Gift, label: 'Gift', available: (business as any).giftsEnabled === true },
        ];
        const availableTypes = orderTypes.filter(t => t.available);
        
        if (availableTypes.length === 0) return null;
        
        return (
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-800">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">{t('businessProfile.serviceOptions', 'Service Options')}:</span>
                  {isOwner && onEditOrderTypes && (
                    <Button variant="ghost" size="sm" onClick={onEditOrderTypes} className="h-6 px-2">
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {availableTypes.map(({ icon: Icon, label }) => (
                    <div 
                      key={label}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-gray-800 shadow-sm border"
                    >
                      <Icon className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                      <span className="text-sm font-medium">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })()}
      </div>

      {/* Services Section */}
      <div className="order-4 md:order-9">
      {(services.length > 0 || isOwner) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                <CardTitle>{t('businessProfile.servicesSection', 'Our Services')}</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex border rounded">
                  <Button
                    variant={serviceViewMode === "grid" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setServiceViewMode("grid")}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={serviceViewMode === "list" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setServiceViewMode("list")}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
                {isOwner && onAddListing && (
                  <Button size="sm" onClick={onAddListing} data-testid="add-service-btn">
                    <Plus className="h-4 w-4 mr-1" />
                    {t('businessProfile.addService', 'Add Service')}
                  </Button>
                )}
              </div>
            </div>
            <CardDescription>
              {t('businessProfile.servicesDescription', 'Professional services tailored to your needs')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length > 1 ? (
              <Tabs defaultValue={categories[0]} className="w-full">
                <TabsList className="flex w-full overflow-x-auto justify-start h-auto flex-wrap gap-1 bg-muted/50 p-1 rounded-lg">
                  {categories.map(category => (
                    <TabsTrigger 
                      key={category} 
                      value={category}
                      className="capitalize shrink-0"
                      data-testid={`tab-${category}`}
                    >
                      {getCategoryDisplayName(category)}
                    </TabsTrigger>
                  ))}
                </TabsList>
                
                {categories.map(category => (
                  <TabsContent key={category} value={category} className="mt-6">
                    <div className={serviceViewMode === "grid" ? "grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3" : "grid gap-3"}>
                      {services
                        .filter(service => service.category === category)
                        .map(service => (
                          <ServiceCard 
                            key={service.id}
                            service={service}
                            onBook={() => handleBookNow(service)}
                            onViewDetails={() => handleViewDetails(service)}
                            viewMode={serviceViewMode}
                          />
                        ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <div className={serviceViewMode === "grid" ? "grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-3" : "grid gap-3"}>
                {services.map(service => (
                  <ServiceCard 
                    key={service.id}
                    service={service}
                    onBook={() => handleBookNow(service)}
                    onViewDetails={() => handleViewDetails(service)}
                    viewMode={serviceViewMode}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
      </div>

      {/* Rental Listings Section */}
      <div className="order-10 md:order-10">
      {rentalListings.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              <CardTitle>{t('businessProfile.rentalItems', 'Available Rentals')}</CardTitle>
            </div>
            <CardDescription>
              {t('businessProfile.browseRentals', 'Browse and book rental items')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              {rentalListings.map((rental: any) => (
                <div
                  key={rental.id}
                  className="border rounded-lg p-4 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <h4 className="font-semibold">{rental.name}</h4>
                      <p className="text-xs text-muted-foreground">
                        {rental.category?.replace(/_/g, " ")}
                      </p>
                    </div>
                    <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
                      {rental.availableQuantity} available
                    </Badge>
                  </div>
                  {rental.description && (
                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{rental.description}</p>
                  )}
                  <div className="flex items-baseline gap-3 mb-3">
                    <span className="text-lg font-bold text-primary">{formatCurrency(rental.dailyRate)}/day</span>
                    {rental.weeklyRate && (
                      <span className="text-sm text-muted-foreground">{formatCurrency(rental.weeklyRate)}/week</span>
                    )}
                    {rental.monthlyRate && (
                      <span className="text-sm text-muted-foreground">{formatCurrency(rental.monthlyRate)}/mo</span>
                    )}
                  </div>
                  {rental.features && rental.features.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {rental.features.slice(0, 5).map((f: string) => (
                        <Badge key={f} variant="secondary" className="text-xs">{f}</Badge>
                      ))}
                      {rental.features.length > 5 && (
                        <Badge variant="secondary" className="text-xs">+{rental.features.length - 5}</Badge>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
                    {rental.minRentalDays > 1 && <span>Min: {rental.minRentalDays} days</span>}
                    {rental.requiresDeposit && rental.depositAmount && (
                      <span>Deposit: {formatCurrency(rental.depositAmount)}</span>
                    )}
                    {rental.insuranceIncluded && <span>Insurance included</span>}
                  </div>
                  <Button
                    className="w-full"
                    onClick={() => {
                      if (!user) {
                        toast({ title: "Sign in Required", description: "Please sign in to book rentals", variant: "destructive" });
                        return;
                      }
                      setSelectedRental(rental);
                      setShowRentalBooking(true);
                    }}
                  >
                    <Calendar className="h-4 w-4 mr-2" />
                    {t('businessProfile.bookNow', 'Book This Rental')}
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rental Booking Dialog */}
      <Dialog open={showRentalBooking} onOpenChange={setShowRentalBooking}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('businessProfile.bookRental', 'Book Rental')}</DialogTitle>
          </DialogHeader>
          {selectedRental && (
            <div className="space-y-4">
              <div className="p-3 bg-muted/50 rounded-lg">
                <h4 className="font-semibold">{selectedRental.name}</h4>
                <p className="text-sm text-muted-foreground">{formatCurrency(selectedRental.dailyRate)}/day</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label>Start Date</Label>
                  <Input
                    type="date"
                    value={rentalStartDate}
                    onChange={(e) => setRentalStartDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className={isDateBooked(new Date(rentalStartDate)) ? "border-destructive" : ""}
                  />
                  {rentalStartDate && isDateBooked(new Date(rentalStartDate)) && (
                    <span className="text-[10px] text-destructive font-medium">This date is already booked</span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label>End Date</Label>
                  <Input
                    type="date"
                    value={rentalEndDate}
                    onChange={(e) => setRentalEndDate(e.target.value)}
                    min={rentalStartDate || new Date().toISOString().split('T')[0]}
                    className={isDateBooked(new Date(rentalEndDate)) ? "border-destructive" : ""}
                  />
                  {rentalEndDate && isDateBooked(new Date(rentalEndDate)) && (
                    <span className="text-[10px] text-destructive font-medium">This date is already booked</span>
                  )}
                </div>
              </div>
              {rentalStartDate && rentalEndDate && (
                <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg text-sm">
                  <div className="flex justify-between">
                    <span>Duration:</span>
                    <span className="font-medium">
                      {Math.ceil((new Date(rentalEndDate).getTime() - new Date(rentalStartDate).getTime()) / (1000 * 60 * 60 * 24))} days
                    </span>
                  </div>
                  <div className="flex justify-between mt-1">
                    <span>Estimated Total:</span>
                    <span className="font-bold text-primary">
                      {formatCurrency(Math.ceil((new Date(rentalEndDate).getTime() - new Date(rentalStartDate).getTime()) / (1000 * 60 * 60 * 24)) * Number(selectedRental.dailyRate))}
                    </span>
                  </div>
                  {selectedRental.requiresDeposit && selectedRental.depositAmount && (
                    <div className="flex justify-between mt-1 text-muted-foreground">
                      <span>+ Security Deposit:</span>
                      <span>{formatCurrency(selectedRental.depositAmount)}</span>
                    </div>
                  )}
                </div>
              )}
              <div>
                <Label>Notes (optional)</Label>
                <Input
                  placeholder="Any special requests..."
                  value={rentalNotes}
                  onChange={(e) => setRentalNotes(e.target.value)}
                />
              </div>
              {selectedRental.rules && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg">
                  <p className="text-xs font-medium mb-1">Rental Terms:</p>
                  <p className="text-xs text-muted-foreground">{selectedRental.rules}</p>
                </div>
              )}
              <Button
                className="w-full"
                disabled={!rentalStartDate || !rentalEndDate || isDateBooked(new Date(rentalStartDate)) || isDateBooked(new Date(rentalEndDate)) || createRentalBookingMutation.isPending || (rentalStartDate && rentalEndDate ? Math.ceil((new Date(rentalEndDate).getTime() - new Date(rentalStartDate).getTime()) / (1000 * 60 * 60 * 24)) < (selectedRental?.minRentalDays || 1) : false)}
                onClick={() => {
                  const days = Math.ceil((new Date(rentalEndDate).getTime() - new Date(rentalStartDate).getTime()) / (1000 * 60 * 60 * 24));
                  createRentalBookingMutation.mutate({
                    rentalListingId: selectedRental.id,
                    businessId: business.id,
                    userId: user?.id,
                    startDate: new Date(rentalStartDate).toISOString(),
                    endDate: new Date(rentalEndDate).toISOString(),
                    totalAmount: (days * Number(selectedRental.dailyRate)).toFixed(2),
                    depositAmount: selectedRental.requiresDeposit ? selectedRental.depositAmount : null,
                    notes: rentalNotes || null,
                    pickupLocation: selectedRental.location || business.address,
                    returnLocation: selectedRental.location || business.address,
                  });
                }}
              >
                {createRentalBookingMutation.isPending ? t('common.submitting', 'Booking...') : t('businessProfile.confirmBooking', 'Confirm Booking')}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      </div>

      {/* Photo Gallery */}
      <div className="order-11 md:order-11">
      {(displayGallery.length > 0 || (isOwner && onEditGallery)) && (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{t('businessProfile.gallery', 'Photo Gallery')}</CardTitle>
              <CardDescription>
                {t('businessProfile.galleryDescription', 'See our facility and services')}
              </CardDescription>
            </div>
            {isOwner && onEditGallery && (
              <Button variant="ghost" size="sm" onClick={onEditGallery} data-testid="button-edit-gallery">
                <Pencil className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {displayGallery.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {displayGallery.map((photoUrl: string, index: number) => (
              <img 
                key={index}
                src={photoUrl}
                alt={`Gallery ${index + 1}`}
                className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
                data-testid={`gallery-image-${index}`}
              />
            ))}
          </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground border-2 border-dashed rounded-lg">
              <Image className="h-12 w-12 mb-4 opacity-20" />
              <p>{t('businessProfile.noPhotos', 'No photos yet')}</p>
            </div>
          )}
        </CardContent>
      </Card>
      )}

      {services.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">{t('businessProfile.noServicesYet', 'No Services Yet')}</h3>
            <p className="text-muted-foreground mb-4">
              This business is still setting up their service offerings
            </p>
            {isOwner && (
              <p className="text-sm text-primary">
                Add services from the My Business dashboard to start accepting bookings
              </p>
            )}
          </CardContent>
        </Card>
      )}
      </div>

      </div>
      {/* End of flex container for mobile reordering */}

      {/* Service Details Dialog - Large Popup Similar to Community Challenges */}
      <Dialog open={showServiceDetails} onOpenChange={setShowServiceDetails}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedService && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl text-foreground font-bold">
                  {selectedService.name}
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-col md:flex-row gap-6">
                {/* Left Side - Image (with fade-out on right edge for md+ screens) */}
                {selectedService.imageUrl && (
                  <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                    <img 
                      src={selectedService.imageUrl} 
                      alt={selectedService.name}
                      className="w-full h-full object-cover"
                    />
                    {/* Fade-out gradient on right edge (only on md+ screens) */}
                    <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  </div>
                )}

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  {/* Full Description */}
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.about', 'About This Service')}</h3>
                    <p className="text-muted-foreground">
                      <TranslatableText text={selectedService.fullDescription || selectedService.description} context="service description" />
                    </p>
                  </div>

                  {/* Photo Gallery - Only for Rental Services (max 7 photos) */}
                  {selectedService.photos && selectedService.photos.length > 0 && 
                   selectedService.category.toLowerCase().includes('rental') && (
                    <div>
                      <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.gallery', 'Photo Gallery')}</h3>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {selectedService.photos.slice(0, 7).map((photo, index) => (
                          <img 
                            key={index}
                            src={photo}
                            alt={`${selectedService.name} photo ${index + 1}`}
                            className="w-full h-24 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                {/* Service Details Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm text-foreground">Duration</h4>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {selectedService.duration}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm text-foreground">Price</h4>
                      <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-1">
                        <DollarSign className="h-4 w-4" />
                        {formatCurrency(selectedService.price)}
                      </p>
                    </div>
                    {selectedService.staff && selectedService.staff.length > 0 && (
                      <div>
                        <h4 className="font-medium text-sm text-foreground">Staff</h4>
                        <div className="flex gap-1 flex-wrap">
                          {selectedService.staff.map(staffMember => (
                            <Badge key={staffMember} variant="outline" className="text-xs">
                              {staffMember}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Benefits */}
                {selectedService.benefits && selectedService.benefits.length > 0 && (
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.benefits', 'Benefits')}</h3>
                    <ul className="space-y-1">
                      {selectedService.benefits.map((benefit, index) => (
                        <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                          <span className="text-green-500 mt-1">✓</span>
                          {benefit}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                  {/* Requirements */}
                  {selectedService.requirements && (
                    <div>
                      <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.requirements', 'Requirements')}</h3>
                      <p className="text-sm text-muted-foreground">{selectedService.requirements}</p>
                    </div>
                  )}

                  {/* Quantity Selector */}
                  <div className="flex items-center gap-3 pt-4 border-t">
                    <span className="text-sm font-medium">{t('businessProfile.quantity', 'Quantity')}:</span>
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => setServiceQuantity(Math.max(1, serviceQuantity - 1))}
                        disabled={serviceQuantity <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">
                        {serviceQuantity}
                      </span>
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => setServiceQuantity(serviceQuantity + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="ml-auto text-lg font-bold text-green-600 dark:text-green-400">
                      {formatCurrency(parseFloat(selectedService.price) * serviceQuantity)}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-3">
                    <Button 
                      className="flex-1"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: "Sign In Required",
                            description: "Please sign in to add items to your cart",
                            variant: "destructive"
                          });
                          return;
                        }
                        setScheduleServiceId(selectedService.id);
                        setShowServiceDetails(false);
                        setShowScheduleWizard(true);
                      }}
                      data-testid="service-add-to-cart-button"
                    >
                      <Calendar className="h-4 w-4 mr-2" />
                      {t('businessProfile.scheduleAndAdd', 'Schedule & Add to Cart')}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10"
                      onClick={() => {
                        handleWishlistAdd(selectedService);
                      }}
                      disabled={addToWishlistMutation.isPending}
                      data-testid="button-add-service-to-wishlist"
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="outline"
                      size="icon"
                      className="h-10 w-10"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: "Sign In Required",
                            description: "Please sign in to send gifts",
                            variant: "destructive"
                          });
                          return;
                        }
                        setGiftItem({
                          name: selectedService.name,
                          price: selectedService.price,
                          imageUrl: selectedService.imageUrl,
                          id: selectedService.id,
                          type: 'service'
                        });
                        setShowGiftPopup(true);
                      }}
                      data-testid="button-send-service-as-gift"
                    >
                      <Gift className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Product Details Dialog */}
      <Dialog open={showProductDetails} onOpenChange={setShowProductDetails}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedProduct && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl text-foreground font-bold">
                  {selectedProduct.name}
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-col md:flex-row gap-6">
                {/* Left Side - Image (with fade-out on right edge for md+ screens) */}
                <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                  <img 
                    src={selectedProduct.imageUrl} 
                    alt={selectedProduct.name}
                    className="w-full h-full object-cover"
                  />
                  {/* Fade-out gradient on right edge (only on md+ screens) */}
                  <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  <div className="absolute top-3 left-3">
                    <Badge className="text-sm px-3 py-1">{t('businessProfile.new', 'New Product')}</Badge>
                  </div>
                </div>

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  {/* Product Description */}
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.about', 'About This Product')}</h3>
                    <p className="text-muted-foreground"><TranslatableText text={selectedProduct.description} context="product description" /></p>
                  </div>

                  {/* Product Details */}
                  <div className="p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-sm text-foreground mb-1">{t('businessProfile.price', 'Price')}</h4>
                        <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                          {formatCurrency(selectedProduct.price)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2 pt-4 border-t">
                    <Button 
                      className="flex-1"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: "Sign In Required",
                            description: "Please sign in to add items to your cart",
                            variant: "destructive"
                          });
                          return;
                        }
                        handleAddToCartWithWarning(() => {
                          cartStore.addItem({
                            menuItemId: selectedProduct.id,
                            name: selectedProduct.name,
                            price: parseFloat(selectedProduct.price),
                            quantity: 1,
                            businessId: business.id,
                            businessName: business.name,
                            imageUrl: selectedProduct.imageUrl,
                          });
                          setShowProductDetails(false);
                        });
                      }}
                      data-testid="product-add-to-cart"
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      {t('businessProfile.addToCart', 'Add to Cart')}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10"
                      onClick={() => {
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
                          itemId: selectedProduct.id,
                          itemName: selectedProduct.name,
                          itemPrice: selectedProduct.price,
                          itemImageUrl: selectedProduct.imageUrl,
                          businessId: business.id
                        }, {
                          onSuccess: () => {
                            toast({
                              title: "Added to Wishlist",
                              description: `${selectedProduct.name} has been added to your wishlist`
                            });
                          },
                          onError: (error: any) => {
                            const message = error?.message || '';
                            if (message.includes('already') || message.includes('duplicate')) {
                              toast({
                                title: "Already in Wishlist",
                                description: `${selectedProduct.name} is already in your wishlist`
                              });
                            } else {
                              toast({
                                title: "Error",
                                description: "Failed to add item to wishlist. Please try again.",
                                variant: "destructive"
                              });
                            }
                          }
                        });
                      }}
                      disabled={addToWishlistMutation.isPending}
                      data-testid="button-add-product-to-wishlist"
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                    <Button 
                      variant="outline"
                      size="icon"
                      className="h-10 w-10"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: "Sign In Required",
                            description: "Please sign in to send gifts",
                            variant: "destructive"
                          });
                          return;
                        }
                        setGiftItem({
                          name: selectedProduct.name,
                          price: selectedProduct.price,
                          imageUrl: selectedProduct.imageUrl,
                          id: selectedProduct.id,
                          type: 'product'
                        });
                        setShowGiftPopup(true);
                      }}
                      data-testid="button-send-product-as-gift"
                    >
                      <Gift className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Send Gift Popup */}
      <SendGiftPopup
        open={showGiftPopup}
        onOpenChange={setShowGiftPopup}
        item={giftItem ? {
          ...giftItem,
          quantity: serviceQuantity,
          businessId: business.id,
          businessName: business.name
        } : null}
      />

      {/* Business Switch Warning Dialog */}
      <BusinessSwitchWarning
        open={showBusinessSwitchWarning}
        onOpenChange={setShowBusinessSwitchWarning}
        currentBusinessName={switchWarningBusinessName}
        onClearAndContinue={() => {
          if (pendingCartAction) {
            pendingCartAction();
          }
          setShowBusinessSwitchWarning(false);
          setPendingCartAction(null);
        }}
        onCancel={() => {
          setShowBusinessSwitchWarning(false);
          setPendingCartAction(null);
        }}
      />

      <SectionErrorBoundary fallbackTitle="Scheduling error">
        <ServiceAppointment
          businessId={business.id}
          businessName={business.name}
          isOpen={showScheduleWizard}
          onClose={() => {
            setShowScheduleWizard(false);
            setScheduleServiceId(undefined);
            setScheduleDealPrice(undefined);
            setScheduleDealName(undefined);
          }}
          mode="schedule"
          preselectedServiceId={scheduleServiceId}
          onScheduleComplete={(result: ScheduleResult) => {
            const finalPrice = scheduleDealPrice !== undefined ? scheduleDealPrice : result.price;
            const finalName = scheduleDealName ? `${result.serviceName} (${scheduleDealName})` : result.serviceName;
            handleAddToCartWithWarning(() => {
              cartStore.addItem({
                menuItemId: result.serviceId,
                name: finalName,
                price: finalPrice,
                quantity: 1,
                businessId: business.id,
                businessName: business.name,
                imageUrl: selectedService?.imageUrl,
                notes: scheduleDealName ? `Special Offer: ${scheduleDealName}` : undefined,
                appointment: {
                  date: result.date,
                  time: result.time,
                  staffId: result.staffId,
                  staffName: result.staffName,
                  duration: result.duration,
                  serviceId: result.serviceId,
                },
              });
            });
          }}
        />
      </SectionErrorBoundary>
    </div>
  );
}

interface ServiceCardProps {
  service: ServiceItem;
  onBook: () => void;
  onViewDetails: () => void;
  viewMode?: "grid" | "list";
}

function ServiceCard({ service, onBook, onViewDetails, viewMode = "list" }: ServiceCardProps) {
  const { t } = useLanguage();

  if (viewMode === "grid") {
    return (
      <div
        className="service-item border rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer flex flex-col"
        onClick={onViewDetails}
        data-testid={`service-card-${service.id}`}
      >
        <div className="aspect-[4/3] relative bg-muted">
          {service.imageUrl ? (
            <img
              src={service.imageUrl}
              alt={service.name}
              className="w-full h-full object-cover"
              loading="lazy"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Wrench className="h-10 w-10 text-muted-foreground/40" />
            </div>
          )}
          {service.popular && (
            <Badge variant="secondary" className="absolute top-2 left-2 text-xs">
              {t('businessProfile.popular', 'Popular')}
            </Badge>
          )}
          {service.isAvailable === false && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <Badge variant="secondary" className="text-xs bg-gray-700 text-white">{t('businessProfile.unavailable', 'Unavailable')}</Badge>
            </div>
          )}
        </div>
        <div className="p-3 flex flex-col flex-1">
          <h3 className="font-semibold text-sm mb-1 line-clamp-2">{service.name}</h3>
          <p className="text-muted-foreground text-xs mb-2 line-clamp-2">{service.description}</p>
          <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <span>{service.duration}</span>
            </div>
          </div>
          <div className="mt-auto flex items-center justify-between">
            <span className="font-bold text-lg">{formatCurrency(service.price)}</span>
            <Button
              size="icon"
              className="h-8 w-8 shrink-0"
              disabled={service.isAvailable === false}
              onClick={(e) => {
                e.stopPropagation();
                onBook();
              }}
              data-testid={`service-add-cart-${service.id}`}
            >
              <ShoppingCart className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className="service-item border rounded-lg p-3 hover:shadow-md transition-shadow cursor-pointer overflow-hidden"
      onClick={onViewDetails}
      data-testid={`service-card-${service.id}`}
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-3">
          {service.imageUrl && (
            <img
              src={service.imageUrl}
              alt={service.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg object-cover flex-shrink-0"
            />
          )}
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <h3 className="font-semibold text-sm line-clamp-1">{service.name}</h3>
              {service.popular && (
                <Badge variant="secondary" className="text-xs flex-shrink-0">
                  {t('businessProfile.popular', 'Popular')}
                </Badge>
              )}
              {service.isAvailable === false && (
                <Badge variant="secondary" className="text-xs flex-shrink-0 bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300">{t('businessProfile.unavailable', 'Unavailable')}</Badge>
              )}
            </div>
            <p className="text-muted-foreground text-xs mb-2 line-clamp-2">
              {service.description}
            </p>
            
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                <span>{service.duration}</span>
              </div>
            </div>

            {service.staff && service.staff.length > 0 && (
              <div className="flex items-center gap-2 mt-1">
                <User className="h-4 w-4" />
                <div className="flex gap-1 flex-wrap">
                  {service.staff.map(staffMember => (
                    <Badge key={staffMember} variant="outline" className="text-xs">
                      {staffMember}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-1 border-t">
          <span className="text-base font-bold">{formatCurrency(service.price)}</span>
          <Button 
            size="icon"
            className="h-8 w-8 shrink-0"
            disabled={service.isAvailable === false}
            onClick={(e) => {
              e.stopPropagation();
              onBook();
            }}
            data-testid={`service-add-cart-${service.id}`}
          >
            <ShoppingCart className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
