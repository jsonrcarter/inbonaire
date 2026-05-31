import { formatCategory } from "@/lib/utils/constants";
import { formatCurrency } from "@/lib/utils/currency";
import { useState, useEffect, useRef, useMemo } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useCartStore } from "@/lib/cart-store";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { DietaryFilters } from "@/components/dietary-filters";
import { PremiumTag } from "@/components/premium-tag";
import { CheckoutWizard, CheckoutItem, BusinessCapabilities } from "@/components/checkout-wizard";
import { BusinessSwitchWarning } from "@/components/business-switch-warning";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { 
  ChefHat, 
  Clock, 
  MapPin, 
  Phone, 
  Star,
  Plus,
  Minus,
  ShoppingCart,
  ShoppingBag,
  Calendar,
  Navigation,
  X as CloseIcon,
  Store,
  Gift,
  Pencil,
  Settings,
  Users,
  FileText,
  Image,
  DollarSign,
  PlusCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lock,
  Heart,
  Play,
  Check,
  CheckCircle,
  Settings2,
  Leaf,
  Ban,
  Truck,
  Package,
  Grid3X3,
  List
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordVerificationModal } from "@/components/profile-editors";
import { SpecialOfferSection } from "@/components/special-offer-section";
import { cn } from "@/lib/utils";
import { FullscreenGalleryPopup } from "@/components/fullscreen-gallery-popup";
import { SendGiftPopup } from "@/components/send-gift-popup";
import { GoogleMapsButton } from "@/components/google-maps-button";
import { ProductShareButton } from "@/components/product-share-button";
import { MenuItemForm, type MenuItemEditData } from "@/components/business/menu-item-form";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Trash2, Eye, EyeOff, Palmtree } from "lucide-react";
import { SendGiftCardModal } from "@/components/send-gift-card-modal";
import { GiftCardVisual } from "@/components/gift-card";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  categoryId?: number;
  dietary?: string[];
  popular?: boolean;
  isPopular?: boolean;
  isSeasonal?: boolean;
  isSpecial?: boolean;
  isAvailable?: boolean;
  budgetEligible?: boolean;
  itemType?: string;
  preparationTime?: number;
  calories?: number;
  spiceLevel?: string;
  allergens?: string[];
  ingredients?: string;
  sizeKidsAvailable?: boolean;
  sizeSmallAvailable?: boolean;
  sizeLargeAvailable?: boolean;
  sizeKidsPrice?: string;
  sizeSmallPrice?: string;
  sizeLargePrice?: string;
  priceKids?: string;
  priceSmall?: string;
  priceLarge?: string;
  displayPriceOption?: string;
  availableQuantity?: number | null;
  quantityMode?: 'manual' | 'neutral' | 'MANUAL' | 'NEUTRAL' | 'INFINITE';
  imageUrl?: string;
  dietaryTags?: string[];
  prepStation?: string;
  prepTimeMinutes?: number;
  thumbnailUrl?: string | null;
}

interface CartItem {
  quantity: number;
  size?: string;
  unitPrice: number;
  modifiers?: Array<{id: number; name: string; price: number; groupId: number; groupName: string}>;
  specialRequests?: string;
}

// Helper to check quantity mode (case-insensitive)
const isManualMode = (mode: string | undefined) => {
  return mode?.toUpperCase() === 'MANUAL';
};

interface GalleryPhoto {
  url: string;
  title: string;
}

interface Deal {
  id: number;
  title: string;
  description: string;
  type?: string;
  validUntil?: string;
  color?: 'primary' | 'green' | 'orange' | 'blue';
}

interface HappyHour {
  id: number;
  title: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  daysOfWeek?: string[];
  discountPercentage?: number;
  status?: string;
}

interface Challenge {
  id: number;
  title: string;
  description?: string;
  startDate?: string | Date;
  endDate?: string | Date;
  prizeDescription?: string;
  status?: string;
}

interface RestaurantLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    email?: string;
    website?: string;
    imageUrl: string;
    logoUrl?: string;
    rating?: number;
    priceRange: string;
    isPremium?: boolean;
    premiumStatus?: string;
    chefName?: string;
    chefBio?: string;
    chefPhotoUrl?: string;
    managerPhotoUrl?: string;
    cuisineCategories?: string[];
    operatingHours?: Record<string, {open: string, close: string, closed: boolean}>;
    galleryImages?: string[];
    videoEnabled?: boolean;
    videoUrl?: string;
    tabsEnabled?: boolean;
    bookingsEnabled?: boolean;
    keyFeatures?: string[];
    categories?: string[];
    vacationInfo?: {
      isOnVacation: boolean;
      returnDate?: string | null;
      vacationMessage?: string | null;
    };
  };
  menuItems?: MenuItem[];
  galleryPhotos?: GalleryPhoto[];
  deals?: Deal[];
  happyHours?: HappyHour[];
  challenges?: Challenge[];
  onReserveTable?: () => void;
  onJoinWaitlist?: () => void;
  onStartTab?: () => void;
  isOwner?: boolean;
  onEditAbout?: () => void;
  onEditContact?: () => void;
  onEditHours?: () => void;
  onEditGallery?: () => void;
  onEditChef?: () => void;
  onAddListing?: () => void;
  onEditHero?: () => void;
    onEditFeatures?: () => void;
  onEditOrderTypes?: () => void;
  onEditPriceRange?: () => void;
  onEditLocation?: () => void;
  onEditTakeout?: () => void;
  onEditLogo?: () => void;
  onEditManager?: () => void;
}

// Gallery Content Component with auto-scroll to selected photo
function GalleryContent({ photos, selectedIndex, isOpen }: { 
  photos: { url: string; title: string }[], 
  selectedIndex: number,
  isOpen: boolean 
}) {
  const { t } = useLanguage();
  const photoRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    if (isOpen && photoRefs.current[selectedIndex]) {
      setTimeout(() => {
        photoRefs.current[selectedIndex]?.scrollIntoView({ 
          behavior: 'smooth', 
          block: 'start' 
        });
      }, 100);
    }
  }, [isOpen, selectedIndex]);

  return (
    <div className="relative h-full">
      <DialogHeader className="px-6 pt-6 pb-4">
        <DialogTitle className="text-xl text-foreground font-bold">
          {t('businessProfile.gallery', 'Photo Gallery')}
        </DialogTitle>
      </DialogHeader>
      
      {/* Scrollable photos container */}
      <div className="overflow-y-auto px-6 pb-6 space-y-6 max-h-[calc(90vh-100px)]">
        {photos.map((photo, index) => (
          <div 
            key={index} 
            ref={(el) => { photoRefs.current[index] = el; }}
            className="space-y-2"
          >
            <h3 className="text-lg font-semibold">{photo.title}</h3>
            <img 
              src={photo.url} 
              alt={photo.title}
              className="w-full h-auto rounded-lg"
              data-testid={`gallery-popup-photo-${index}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function RestaurantLayout({ 
  business, 
  menuItems = [], 
  galleryPhotos = [],
  deals = [],
  happyHours = [],
  challenges = [],
  onReserveTable,
  onJoinWaitlist,
  onStartTab,
  isOwner = false,
  onEditAbout,
  onEditContact,
  onEditHours,
  onEditGallery,
  onEditChef,
  onAddListing,
  onEditHero,
  onEditFeatures,
  onEditOrderTypes,
  onEditPriceRange,
  onEditLocation,
  onEditTakeout,
  onEditLogo,
  onEditManager
}: RestaurantLayoutProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const globalCartStore = useCartStore();
  
  // Business switch warning state
  const [showBusinessSwitchWarning, setShowBusinessSwitchWarning] = useState(false);
  const [pendingCartAction, setPendingCartAction] = useState<(() => void) | null>(null);
  const [switchWarningBusinessName, setSwitchWarningBusinessName] = useState<string>("");
  
  // Wishlist mutation
  const addToWishlistMutation = useMutation({
    mutationFn: (item: { 
      itemType: string; 
      itemId: number; 
      itemName: string;
      itemPrice?: string;
      itemImageUrl?: string;
      businessId: number 
    }) => apiRequest('POST', '/api/wishlists', item),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
    }
  });

  const { data: pdfMenuData } = useQuery<any>({
    queryKey: ['/api/business', business.id, 'pdf-menu'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business.id}/pdf-menu`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!business.id,
  });

  // Review submission mutation
  const submitReviewMutation = useMutation({
    mutationFn: (review: { businessId: number; rating: number; comment: string }) => 
      apiRequest('POST', '/api/reviews', review),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', business.id, 'reviews'] });
      toast({
        title: "Review Submitted!",
        description: "Thank you for sharing your experience.",
      });
      setShowReviewForm(false);
      setReviewRating(5);
      setReviewText("");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit review. Please try again.",
        variant: "destructive"
      });
    }
  });

  const { data: businessReviews = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', business.id, 'reviews'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${business.id}/reviews`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business.id,
  });

  const reviewStats = useMemo(() => {
    const total = businessReviews.length;
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    businessReviews.forEach((r: any) => {
      const rating = Math.min(5, Math.max(1, r.rating));
      counts[rating] = (counts[rating] || 0) + 1;
      sum += rating;
    });
    const avg = total > 0 ? (sum / total) : 0;
    return { total, counts, avg };
  }, [businessReviews]);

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

  const [cart, setCart] = useState<{[key: number]: CartItem}>({});
  const [veganFilterActive, setVeganFilterActive] = useState(false);
  const [glutenFreeFilterActive, setGlutenFreeFilterActive] = useState(false);
  const [budgetFilterActive, setBudgetFilterActive] = useState(false);
  const [seasonalFilterActive, setSeasonalFilterActive] = useState(false);
  const [specialFilterActive, setSpecialFilterActive] = useState(false);
  const BUDGET_LIMIT = 14.00;
  const [isOrderPopupOpen, setIsOrderPopupOpen] = useState(false);
  const [selectedMenuItem, setSelectedMenuItem] = useState<MenuItem | null>(null);
  const [showMenuItemDetails, setShowMenuItemDetails] = useState(false);
  const [menuAllPage, setMenuAllPage] = useState(0);
  const [menuViewMode, setMenuViewMode] = useState<"grid" | "list">("grid");
  const ITEMS_PER_PAGE = 12;
  const prevFilteredCountRef = useRef(0);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [fullscreenGalleryOpen, setFullscreenGalleryOpen] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [selectedMenuItemSize, setSelectedMenuItemSize] = useState<string>("");
  const [showPasswordVerification, setShowPasswordVerification] = useState(false);
  const [showVideoPopup, setShowVideoPopup] = useState(false);
  const [selectedModifiers, setSelectedModifiers] = useState<Array<{id: number; name: string; price: number; groupId: number; groupName: string}>>([]);
  const [showGiftPopup, setShowGiftPopup] = useState(false);
  const [giftItem, setGiftItem] = useState<{name: string; price: string; imageUrl?: string; id: number; type: 'menu_item' | 'service' | 'product'} | null>(null);
  const [popupQuantity, setPopupQuantity] = useState(1);
  const [specialRequests, setSpecialRequests] = useState<string>("");

  const [editingMenuItem, setEditingMenuItem] = useState<MenuItemEditData | null>(null);
  const [showEditMenuItemDialog, setShowEditMenuItemDialog] = useState(false);
  const [deletingMenuItemId, setDeletingMenuItemId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showSendGiftCardModal, setShowSendGiftCardModal] = useState(false);
  const [selectedGiftCardItem, setSelectedGiftCardItem] = useState<MenuItem | null>(null);

  const deleteMenuItemMutation = useMutation({
    mutationFn: async (menuItemId: number) => {
      return apiRequest("DELETE", `/api/business/menu-items/${menuItemId}`);
    },
    onSuccess: () => {
      toast({ title: "Menu Item Deleted", description: "The menu item has been removed." });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items', business.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'menu-items'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete menu item.", variant: "destructive" });
    },
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: async ({ menuItemId, isAvailable }: { menuItemId: number; isAvailable: boolean }) => {
      return apiRequest("PUT", `/api/business/menu-items/${menuItemId}`, { isAvailable });
    },
    onSuccess: () => {
      toast({ title: "Availability Updated" });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items', business.id] });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'menu-items'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update availability.", variant: "destructive" });
    },
  });

  // Check for checkout query param to auto-open checkout wizard
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('checkout') === 'true' && getTotalItems() > 0) {
      setIsOrderPopupOpen(true);
      // Remove the query param from URL without refreshing
      const url = new URL(window.location.href);
      url.searchParams.delete('checkout');
      window.history.replaceState({}, '', url.pathname);
    }
  }, []);

  // Fetch modifier groups for selected menu item
  const { data: menuItemModifierGroups = [] } = useQuery<any[]>({
    queryKey: ['/api/menu-items', selectedMenuItem?.id, 'modifier-groups'],
    queryFn: async () => {
      if (!selectedMenuItem?.id) return [];
      const res = await fetch(`/api/menu-items/${selectedMenuItem.id}/modifier-groups`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedMenuItem?.id && showMenuItemDetails
  });

  const handlePasswordVerified = () => {
    setShowPasswordVerification(false);
  };

  const photoGallery = galleryPhotos.length > 0 ? galleryPhotos : (business.galleryImages || []).map((url, i) => ({ url, title: `Gallery photo ${i + 1}` }));
  
  const displayDeals = deals;
  
  const displayMenuItems = menuItems;
  
  const getDealStyles = (color: string = 'primary') => {
    switch (color) {
      case 'green': return { bg: 'bg-green-50 dark:bg-green-900/20', border: 'border-green-500', text: 'text-green-600 dark:text-green-400' };
      case 'orange': return { bg: 'bg-orange-50 dark:bg-orange-900/20', border: 'border-orange-500', text: 'text-orange-600 dark:text-orange-400' };
      case 'blue': return { bg: 'bg-blue-50 dark:bg-blue-900/20', border: 'border-blue-500', text: 'text-blue-600 dark:text-blue-400' };
      default: return { bg: 'bg-primary/10', border: 'border-primary', text: 'text-primary' };
    }
  };
  
  const getDealEmoji = (type: string = '') => {
    switch (type) {
      case 'new': return '🎉';
      case 'discount': return '🍤';
      case 'happy_hour': return '🌅';
      case 'special': return '⭐';
      default: return '📢';
    }
  };

  const updateCart = (itemId: number, change: number) => {
    setCart(prev => {
      const existingItem = prev[itemId];
      const currentQty = existingItem?.quantity || 0;
      const newQuantity = currentQty + change;
      if (newQuantity <= 0) {
        const { [itemId]: removed, ...rest } = prev;
        return rest;
      }
      return { 
        ...prev, 
        [itemId]: { 
          ...existingItem,
          quantity: newQuantity 
        } 
      };
    });
  };

  const performAddToCart = (
    itemId: number, 
    quantity: number, 
    unitPrice: number,
    size?: string, 
    modifiers?: Array<{id: number; name: string; price: number; groupId: number; groupName: string}>,
    specialReqs?: string
  ) => {
    setCart(prev => ({
      ...prev,
      [itemId]: {
        quantity,
        unitPrice,
        size,
        modifiers,
        specialRequests: specialReqs
      }
    }));
  };

  const addToCartWithDetails = (
    itemId: number, 
    quantity: number, 
    unitPrice: number,
    size?: string, 
    modifiers?: Array<{id: number; name: string; price: number; groupId: number; groupName: string}>,
    specialReqs?: string
  ) => {
    const { needsWarning, currentBusinessName } = globalCartStore.needsBusinessSwitchWarning(business.id);
    
    if (needsWarning && currentBusinessName) {
      setSwitchWarningBusinessName(currentBusinessName);
      setPendingCartAction(() => () => {
        globalCartStore.clearCart();
        performAddToCart(itemId, quantity, unitPrice, size, modifiers, specialReqs);
      });
      setShowBusinessSwitchWarning(true);
    } else {
      performAddToCart(itemId, quantity, unitPrice, size, modifiers, specialReqs);
    }
  };

  const getTotalItems = () => Object.values(cart).reduce((sum, item) => sum + item.quantity, 0);
  
  // Order creation mutation
  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const response = await apiRequest('POST', '/api/orders', orderData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
      setCart({});
    },
    onError: (error: Error) => {
      toast({
        title: "Order Failed",
        description: error.message || "Failed to submit order. Please try again.",
        variant: "destructive"
      });
    }
  });
  
  const handleOrderComplete = (orderData: any) => {
    // Submit order to backend with payment data
    createOrderMutation.mutate({
      businessId: business.id,
      items: orderData.items.map((item: any) => ({
        menuItemId: parseInt(item.id),
        quantity: item.quantity,
        price: item.price,
        name: item.name
      })),
      subtotal: orderData.subtotal,
      tipAmount: orderData.tipAmount,
      total: orderData.total,
      paymentMethod: orderData.paymentMethod,
      transactionId: orderData.transactionId,
      orderType: orderData.orderType,
      customerName: orderData.customerName,
      customerPhone: orderData.customerPhone,
      tableNumber: orderData.tableNumber,
      orderNotes: orderData.orderNotes,
      poolMembers: orderData.poolMembers,
      status: 'pending'
    });
  };

  // Helper to check dietary tags (case-insensitive)
  const hasDietaryTag = (dietary: string[] | undefined, tag: string) => {
    if (!dietary) return false;
    const lowerTag = tag.toLowerCase();
    return dietary.some(d => d.toLowerCase() === lowerTag || d.toLowerCase().replace(/_/g, '-') === lowerTag);
  };

  // Separate gift card items from regular menu items
  const giftCardMenuItems = displayMenuItems.filter(item => item.itemType === 'GIFT_CARD');
  const regularMenuItems = displayMenuItems.filter(item => item.itemType !== 'GIFT_CARD');

  // Filter menu items based on dietary preferences and special/seasonal filters
  // Restaurant Profile filters: Budget, Vegan, Gluten Free, Chef's Choice, Seasonal
  const filteredMenuItems = regularMenuItems.filter(item => {
    if (veganFilterActive && !hasDietaryTag(item.dietary, 'vegan')) {
      return false;
    }
    if (glutenFreeFilterActive && !hasDietaryTag(item.dietary, 'gluten-free') && !hasDietaryTag(item.dietary, 'gluten_free')) {
      return false;
    }
    if (budgetFilterActive) {
      const price = parseFloat(item.price || '0');
      if (price > BUDGET_LIMIT) {
        return false;
      }
    }
    if (seasonalFilterActive && !item.isSeasonal) {
      return false;
    }
    if (specialFilterActive && !item.isSpecial) {
      return false;
    }
    return true;
  });

  const STANDARD_CATEGORY_ORDER = ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];

  useEffect(() => {
    if (filteredMenuItems.length !== prevFilteredCountRef.current) {
      setMenuAllPage(0);
      prevFilteredCountRef.current = filteredMenuItems.length;
    }
  }, [filteredMenuItems.length]);
  const rawCategories = Array.from(new Set(filteredMenuItems.map(item => item.category)));
  const categories = rawCategories.sort((a, b) => {
    const idxA = STANDARD_CATEGORY_ORDER.indexOf(a);
    const idxB = STANDARD_CATEGORY_ORDER.indexOf(b);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });

  // Check if any menu items match the dietary filters (dynamic visibility)
  // Restaurant Profile filters: Budget, Vegan, Gluten Free, Chef's Choice, Seasonal
  const hasVeganItems = regularMenuItems.some(item => hasDietaryTag(item.dietary, 'vegan'));
  const hasGlutenFreeItems = regularMenuItems.some(item => hasDietaryTag(item.dietary, 'gluten-free') || hasDietaryTag(item.dietary, 'gluten_free'));
  const hasBudgetItems = regularMenuItems.some(item => parseFloat(item.price || '0') <= BUDGET_LIMIT);
  const hasSeasonalItems = regularMenuItems.some(item => item.isSeasonal);
  const hasSpecialItems = regularMenuItems.some(item => item.isSpecial);

  const ownerVerified = isOwner || Boolean(user && user.id === business.id);

  const { data: restaurantCategories = [] } = useQuery<{ id: number; name: string }[]>({
    queryKey: ['/api/business/menu-categories'],
    enabled: ownerVerified,
  });

  const openItemDetails = (item: MenuItem) => {
    setSelectedMenuItem(item);
    setShowMenuItemDetails(true);
    setSelectedMenuItemSize("");
    setSelectedModifiers([]);
    setSpecialRequests("");
    setPopupQuantity(1);
  };

  const renderMenuGridCard = (item: MenuItem) => (
    <div
      key={item.id}
      className="restaurant-item border rounded-lg overflow-hidden hover:shadow-md transition-shadow cursor-pointer aspect-[2/3]"
      onClick={() => openItemDetails(item)}
    >
      {/* Image zone — fixed 60% of card height */}
      <div className="h-[60%] flex-shrink-0 relative bg-muted overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <ChefHat className="h-8 w-8 text-muted-foreground opacity-25" />
        </div>
        <img
          src={item.thumbnailUrl || item.image}
          alt={item.name}
          className="absolute inset-0 w-full h-full object-cover"
          loading="lazy"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
        <div className="absolute top-1.5 left-1.5 flex gap-0.5 flex-wrap max-w-[90%]">
          {(item.popular || item.isPopular) && (
            <Badge className="text-[9px] px-1 py-0 bg-amber-500 hover:bg-amber-600 text-white">{t('businessProfile.popular', 'Popular')}</Badge>
          )}
          {item.isSeasonal && (
            <Badge className="text-[9px] px-1 py-0 bg-orange-500 hover:bg-orange-600 text-white">{t('businessProfile.seasonal', 'Seasonal')}</Badge>
          )}
          {item.isSpecial && (
            <Badge className="text-[9px] px-1 py-0 bg-gradient-to-r from-amber-500 to-yellow-400 text-white">Special</Badge>
          )}
        </div>
        {isManualMode(item.quantityMode) && item.availableQuantity === 0 && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge variant="destructive" className="text-xs">{t('businessProfile.soldOut', 'Sold Out')}</Badge>
          </div>
        )}
        {item.isAvailable === false && !(isManualMode(item.quantityMode) && item.availableQuantity === 0) && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge variant="secondary" className="text-xs bg-gray-700 text-white">{t('businessProfile.unavailable', 'Unavailable')}</Badge>
          </div>
        )}
      </div>
      {/* Content zone — fixed 40% of card height */}
      <div className="h-[40%] flex-shrink-0 p-2 flex flex-col overflow-hidden">
        <h3 className="font-semibold text-xs leading-tight line-clamp-1">{item.name}</h3>
        {item.dietary && item.dietary.length > 0 && (
          <div className="flex gap-0.5 mt-0.5 overflow-hidden max-h-[18px]">
            {item.dietary.slice(0, 2).map(diet => (
              <Badge key={diet} variant="outline" className="text-[9px] px-1 py-0 capitalize flex-shrink-0">{diet.replace('-', ' ')}</Badge>
            ))}
          </div>
        )}
        {(item.sizeKidsAvailable || item.sizeSmallAvailable || item.sizeLargeAvailable) && (
          <div className="flex gap-0.5 mt-0.5 overflow-hidden max-h-[18px]">
            {item.sizeKidsAvailable && <Badge variant="outline" className="text-[9px] px-1 py-0 bg-blue-50 border-blue-200 text-blue-700 flex-shrink-0">Kids</Badge>}
            {item.sizeSmallAvailable && <Badge variant="outline" className="text-[9px] px-1 py-0 bg-green-50 border-green-200 text-green-700 flex-shrink-0">S</Badge>}
            {item.sizeLargeAvailable && <Badge variant="outline" className="text-[9px] px-1 py-0 bg-purple-50 border-purple-200 text-purple-700 flex-shrink-0">L</Badge>}
          </div>
        )}
        {isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && item.availableQuantity <= 5 && item.availableQuantity > 0 && (
          <Badge variant="outline" className="text-[9px] px-1 py-0 text-orange-600 border-orange-600 flex-shrink-0 w-fit mt-0.5">{t('businessProfile.onlyLeft', 'Only')} {item.availableQuantity} {t('businessProfile.left', 'left')}</Badge>
        )}
        <div className="mt-auto flex flex-col gap-0.5">
          <span className="font-bold text-xs leading-none flex-shrink-0">{formatCurrency(item.price)}</span>
          {item.isAvailable === false ? (
            <Button size="sm" disabled variant="outline" className="h-6 text-[9px] px-1 py-0 w-full flex-shrink-0 opacity-50">{t('businessProfile.unavailable', 'Unavailable')}</Button>
          ) : isManualMode(item.quantityMode) && item.availableQuantity === 0 ? (
            <Button size="sm" disabled variant="outline" className="h-6 text-[9px] px-1 py-0 w-full flex-shrink-0">{t('businessProfile.soldOut', 'Sold Out')}</Button>
          ) : cart[item.id]?.quantity ? (
            <div className="flex items-center justify-center gap-0.5 flex-shrink-0">
              <Button size="sm" variant="outline" className="h-6 w-6 p-0" onClick={(e) => { e.stopPropagation(); updateCart(item.id, -1); }}>
                <Minus className="h-2.5 w-2.5" />
              </Button>
              <span className="w-4 text-center text-xs font-medium">{cart[item.id]?.quantity || 0}</span>
              <Button size="sm" variant="outline" className="h-6 w-6 p-0"
                onClick={(e) => { e.stopPropagation(); updateCart(item.id, 1); }}
                disabled={isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && (cart[item.id]?.quantity || 0) >= item.availableQuantity}
              >
                <Plus className="h-2.5 w-2.5" />
              </Button>
            </div>
          ) : (
            <Button size="sm" className="h-6 text-[9px] px-1 py-0 w-full flex-shrink-0" onClick={(e) => { e.stopPropagation(); openItemDetails(item); }}>
              {t('businessProfile.addToCart', 'Add')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6 relative">
      {/* Floating Place Order Button */}
      {getTotalItems() > 0 && (
        <Button 
          className="fixed bottom-[calc(var(--bottom-nav-height)+1rem)] left-4 z-50 w-16 h-16 rounded-full shadow-lg bg-primary hover:bg-primary/90 text-white"
          size="lg"
          onClick={() => setIsOrderPopupOpen(true)}
          data-testid="floating-cart-button"
          aria-label="View Cart"
        >
          <div className="flex flex-col items-center">
            <ShoppingCart className="h-6 w-6" />
            <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-xs w-6 h-6 rounded-full flex items-center justify-center">
              {getTotalItems()}
            </Badge>
          </div>
        </Button>
      )}

      {/* Hero Banner + Logo Wrapper */}
      <div className="relative pb-12 sm:pb-14 md:pb-16">
        {/* Hero Banner */}
        <div className="relative h-32 md:h-40 rounded-xl overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-orange-400 to-rose-500 flex items-center justify-center">
            <ChefHat className="h-16 w-16 text-white/20" />
          </div>
          {business.imageUrl && (
            <img
              src={business.imageUrl}
              alt={business.name}
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}

          {business.videoEnabled && business.videoUrl && (
            <Button
              variant="secondary"
              size="lg"
              className="absolute bottom-3 left-3 bg-black/80 hover:bg-black text-white border-0 shadow-lg"
              onClick={() => setShowVideoPopup(true)}
              data-testid="button-play-video"
            >
              <Play className="h-5 w-5 mr-2" />
              {t('businessProfile.watchVideo', 'Watch Video')}
            </Button>
          )}

          {ownerVerified && onEditHero && (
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
              {(business.logoUrl || business.imageUrl) && (
                <img
                  src={business.logoUrl || business.imageUrl}
                  alt={`${business.name} logo`}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
              )}
            </div>
            {ownerVerified && onEditLogo && (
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
              {business.priceRange && (
                <div className="relative group/price inline-flex items-center">
                  <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20 font-semibold">
                    <DollarSign className="h-3 w-3 mr-0.5" />
                    {business.priceRange}
                  </Badge>
                  {ownerVerified && onEditPriceRange && (
                    <Button 
                      variant="ghost" 
                      size="sm"
                      className="h-6 w-6 p-0 ml-1 opacity-0 group-hover/price:opacity-100 transition-opacity"
                      onClick={onEditPriceRange}
                      data-testid="button-edit-price-range"
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>
      </div>

      <div className="flex flex-col gap-6">
      <div className="order-5 md:order-1">
      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center">
        {(business as any).bookingsEnabled && (
          <Button 
            onClick={onReserveTable}
            className="flex items-center gap-2"
          >
            <Calendar className="h-4 w-4" />
            {t('businessProfile.makeReservation', 'Reserve Table')}
          </Button>
        )}
        {onJoinWaitlist && (
          <Button 
            onClick={onJoinWaitlist}
            variant="outline"
            className="flex items-center gap-2 border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20"
          >
            <Clock className="h-4 w-4" />
            {t('businessProfile.joinWaitlist', 'Join Waitlist')}
          </Button>
        )}
        {(business as any).tabsEnabled && onStartTab && (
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

      <div className="order-6 md:order-2">
      {/* Restaurant Description + Location & Reviews side by side */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Restaurant Description */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('businessProfile.aboutUs', 'About Our Restaurant')}</CardTitle>
              {ownerVerified && onEditAbout && (
                <Button variant="ghost" size="sm" onClick={onEditAbout} data-testid="button-edit-about">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              {business.description ? <TranslatableText text={business.description} context="business description" /> : <span className="italic">{t('businessProfile.noDescriptionYet', "This business hasn't added a description yet.")}</span>}
            </p>

            {/* Restaurant Categories */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <ChefHat className="h-4 w-4" />
                <h4 className="font-medium">{t('businessProfile.cuisineType', 'Cuisine Type')}</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                {business.cuisineCategories && business.cuisineCategories.length > 0 ? (
                  business.cuisineCategories.map((category: string, index: number) => (
                    <Badge key={index} variant="secondary">{category}</Badge>
                  ))
                ) : business.categories && business.categories.length > 0 ? (
                  business.categories.map((category: string, index: number) => (
                    <Badge key={index} variant="secondary">{formatCategory(category)}</Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">No cuisine categories set</span>
                )}
              </div>
            </div>

          </CardContent>
        </Card>

        {/* Location & Opening Hours */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('businessProfile.locationAndHours', 'Location & Opening Hours')}</CardTitle>
              {ownerVerified && onEditContact && (
                <Button variant="ghost" size="sm" onClick={onEditContact} data-testid="button-edit-contact">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div>
                <p className="text-sm font-medium">{business.address}</p>
                <p className="text-xs text-muted-foreground">Bonaire, Caribbean Netherlands</p>
              </div>
              <GoogleMapsButton 
                address={business.address}
                latitude={(business as any).latitude}
                longitude={(business as any).longitude}
                placeName={business.name}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <h4 className="font-medium">{t('businessProfile.openingHours', 'Opening Hours')}</h4>
                </div>
                {ownerVerified && onEditHours && (
                  <Button variant="ghost" size="sm" onClick={onEditHours} data-testid="button-edit-hours">
                    <Pencil className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                )}
              </div>
              {business?.vacationInfo?.isOnVacation && (
                <div className="mb-3 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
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
              <div className="space-y-1 text-sm">
                {business.operatingHours && Object.keys(business.operatingHours).length > 0 ? (
                  Object.entries(business.operatingHours).map(([day, hours]) => (
                    <div key={day} className="flex justify-between">
                      <span>{day}</span>
                      <span>{hours.closed ? 'Closed' : `${hours.open} - ${hours.close}`}</span>
                    </div>
                  ))
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>Monday - Friday</span>
                      <span>11:00 AM - 10:00 PM</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Saturday</span>
                      <span>10:00 AM - 11:00 PM</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sunday</span>
                      <span>10:00 AM - 9:00 PM</span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
      </div>

      <div className="order-2 md:order-3">
      {/* Head Chef Profile + Latest Updates & Deals side by side */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Latest Updates & Deals (first in DOM for mobile-first order) */}
        <div className="md:order-2">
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
              menuItems.length > 0 ? (
                <div>
                  <p className="text-sm font-medium mb-3">{t('businessProfile.newOnMenu', 'New on the Menu')}</p>
                  {menuItems.slice(-3).reverse().map((item: any) => (
                    <div key={`menu-new-${item.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                      {item.imageUrl && (
                        <img src={item.imageUrl} alt={item.name} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{item.name}</p>
                        {item.price != null && <p className="text-xs text-muted-foreground">{formatCurrency(item.price)}</p>}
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

        {/* Head Chef Profile */}
        <div className="md:order-1">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>{t('businessProfile.headChef', 'Meet Our Head Chef')}</CardTitle>
              {ownerVerified && onEditChef && (
                <Button variant="ghost" size="sm" onClick={onEditChef} data-testid="button-edit-chef">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex gap-4">
              {/* Chef Photo (4x6 ratio - left side) */}
              <div className="w-24 h-36 flex-shrink-0">
                {business?.chefPhotoUrl ? (
                  <img 
                    src={business.chefPhotoUrl}
                    alt="Head Chef"
                    className="w-full h-full object-cover rounded-lg"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                ) : (
                  <div className="w-full h-full rounded-lg bg-muted flex items-center justify-center">
                    <ChefHat className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
              </div>

              {/* Chef Bio (6x4 ratio - right side) */}
              <div className="flex-1">
                <h4 className="font-semibold mb-2">{business?.chefName || 'Head Chef'}</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {business?.chefBio || 'Our head chef brings passion and expertise to every dish.'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        </div>
      </div>
      </div>


      <div className="order-3 md:order-5">
      {/* Available Order Types Banner */}
      {(() => {
        const orderTypes: { icon: any; label: string; available: boolean }[] = [
          { icon: Store, label: 'Dine-In', available: (business as any).hasTableReservation === true || (business as any).dineInEnabled === true },
          { icon: Package, label: 'Takeout', available: (business as any).takeoutAvailable === true },
          { icon: ShoppingBag, label: 'Pickup', available: (business as any).pickupEnabled === true },
          { icon: Truck, label: 'Delivery', available: (business as any).deliveryAvailable === true },
          { icon: Gift, label: 'Gift', available: (business as any).giftsEnabled === true },
        ];
        const availableTypes = orderTypes.filter(t => t.available);
        
        if (availableTypes.length === 0) return null;
        
        return (
          <Card className="bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/30 border-orange-200 dark:border-orange-800">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">{t('businessProfile.orderTypes', 'Order Options')}:</span>
                  {ownerVerified && onEditOrderTypes && (
                    <Button variant="ghost" size="sm" onClick={onEditOrderTypes} className="h-6 px-2">
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  {availableTypes.map(({ icon: Icon, label }) => (
                    <div 
                      key={label}
                      className={cn(
                        "flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-gray-800 shadow-sm border",
                        label === 'Dine-In' && onReserveTable && "cursor-pointer hover:border-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/30 transition-colors"
                      )}
                      onClick={label === 'Dine-In' && onReserveTable ? onReserveTable : undefined}
                    >
                      <Icon className="h-4 w-4 text-orange-600 dark:text-orange-400" />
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

      <div className="order-8 md:order-6">
      {/* Features & Amenities Section */}
      {((business.keyFeatures && business.keyFeatures.length > 0) || (ownerVerified && onEditFeatures)) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                <CardTitle>{t('businessProfile.featuresAmenities', 'Features & Amenities')}</CardTitle>
              </div>
              {ownerVerified && onEditFeatures && (
                <Button variant="ghost" size="sm" onClick={onEditFeatures} data-testid="button-edit-features">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {business.keyFeatures && business.keyFeatures.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {business.keyFeatures.map((feature: string, index: number) => (
                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {feature}
                  </Badge>
                ))}
              </div>
            ) : ownerVerified ? (
              <p className="text-sm text-muted-foreground">No features added yet. Click Edit to add your restaurant's features and amenities.</p>
            ) : null}
          </CardContent>
        </Card>
      )}
      </div>

      <div className="order-1 md:order-7">
      {/* Special Offers Section */}
      <SpecialOfferSection
        businessId={business.id}
        businessName={business.name}
        businessType="RESTAURANT"
        isOwner={isOwner}
      />
      </div>

      <div className="order-4 md:order-8">
      {/* Gift Cards Section */}
      {(giftCardMenuItems.length > 0 || (isOwner && (business as any).giftsEnabled)) && (
        <Card className="border-violet-200 dark:border-violet-800 bg-gradient-to-br from-violet-50/50 to-pink-50/50 dark:from-violet-950/20 dark:to-pink-950/20">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-violet-600" />
                <CardTitle className="text-violet-800 dark:text-violet-300">{t('businessProfile.giftCards', 'Gift Cards')}</CardTitle>
              </div>
              {isOwner && (
                <Button size="sm" onClick={() => {
                  setEditingMenuItem(null);
                  setShowEditMenuItemDialog(true);
                }} variant="outline" className="border-violet-300">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Gift Card
                </Button>
              )}
            </div>
            <CardDescription>Send a gift card to a friend for use at this business</CardDescription>
          </CardHeader>
          <CardContent>
            {giftCardMenuItems.length === 0 && isOwner ? (
              <div className="text-center py-6 text-muted-foreground">
                <Gift className="h-10 w-10 mx-auto mb-2 opacity-20" />
                <p className="text-sm">No gift cards yet. Add a Gift Card item to let customers send gifts.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {giftCardMenuItems.map(item => (
                  <div key={item.id} className="space-y-2">
                    <div className="relative">
                      <GiftCardVisual card={{
                        id: item.id,
                        code: 'GC-XXXX-XXXX',
                        denomination: Number(item.price),
                        balance: Number(item.price),
                        status: 'ACTIVE',
                        businessName: business.name,
                        backgroundImageUrl: item.image || (business as any).imageUrl || null,
                      }} />
                      {isOwner && (
                        <div className="absolute top-2 right-2 flex gap-1">
                          <Button size="sm" variant="secondary" className="h-6 w-6 p-0 opacity-80" onClick={() => {
                            setEditingMenuItem({ id: item.id, name: item.name, description: item.description, price: Number(item.price), categoryId: item.categoryId, imageUrl: item.image, isAvailable: item.isAvailable ?? true, dietaryTags: item.dietary || [], quantityMode: item.quantityMode });
                            setShowEditMenuItemDialog(true);
                          }}>
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button size="sm" variant="secondary" className="h-6 w-6 p-0 opacity-80 text-destructive" onClick={() => { setDeletingMenuItemId(item.id); setShowDeleteConfirm(true); }}>
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                    </div>
                    <div className="flex items-center justify-between px-1">
                      <div>
                        <p className="text-sm font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.description}</p>
                      </div>
                      <span className="font-bold">${Number(item.price).toFixed(2)}</span>
                    </div>
                    {user && (
                      <Button
                        className="w-full gap-1.5 bg-violet-600 hover:bg-violet-700 text-white"
                        size="sm"
                        onClick={() => {
                          setSelectedGiftCardItem(item);
                          setShowSendGiftCardModal(true);
                        }}
                      >
                        <Gift className="h-4 w-4" />
                        Send as Gift
                      </Button>
                    )}
                    {!user && (
                      <Button className="w-full gap-1.5" size="sm" variant="outline" onClick={() => {
                        window.location.href = '/auth';
                      }}>
                        <Gift className="h-4 w-4" />
                        Sign in to Send Gift
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
      </div>

      <div className="order-4 md:order-8">
      {/* Menu Section */}
      {(regularMenuItems.length > 0 || isOwner) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="h-5 w-5" />
                <CardTitle>{t('businessProfile.ourMenu', 'Our Menu')}</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex border rounded">
                  <Button
                    variant={menuViewMode === "grid" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setMenuViewMode("grid")}
                  >
                    <Grid3X3 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={menuViewMode === "list" ? "default" : "ghost"}
                    size="sm"
                    onClick={() => setMenuViewMode("list")}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                </div>
                {pdfMenuData?.filePath && (
                  <Button size="sm" variant="outline" onClick={() => window.open(pdfMenuData.filePath, '_blank')}>
                    <FileText className="h-4 w-4 mr-1" />
                    {t('businessProfile.viewFullMenu', 'View Full Menu (PDF)')}
                  </Button>
                )}
                {ownerVerified && (
                  <Button size="sm" onClick={() => {
                    setEditingMenuItem(null);
                    setShowEditMenuItemDialog(true);
                  }} data-testid="add-menu-item-btn">
                    <Plus className="h-4 w-4 mr-1" />
                    {t('businessProfile.addItem', 'Add Item')}
                  </Button>
                )}
              </div>
            </div>
            <CardDescription>
              {t('businessProfile.menuDescription', 'Fresh, local ingredients prepared with passion')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Dietary Filters - Only show if items exist for each filter */}
            {/* Restaurant Profile filters: Budget, Vegan, Gluten Free, Chef's Choice, Seasonal */}
            {/* Dynamic visibility: filter buttons only appear if menu items have that filter applied */}
            {(hasBudgetItems || hasVeganItems || hasGlutenFreeItems || hasSeasonalItems || hasSpecialItems) && (
              <div className="mb-6">
                <DietaryFilters
                  veganActive={veganFilterActive}
                  glutenFreeActive={glutenFreeFilterActive}
                  budgetActive={budgetFilterActive}
                  budgetLimit={BUDGET_LIMIT}
                  seasonalActive={seasonalFilterActive}
                  specialActive={specialFilterActive}
                  onToggleBudget={hasBudgetItems ? () => setBudgetFilterActive(!budgetFilterActive) : undefined}
                  onToggleVegan={hasVeganItems ? () => setVeganFilterActive(!veganFilterActive) : undefined}
                  onToggleGlutenFree={hasGlutenFreeItems ? () => setGlutenFreeFilterActive(!glutenFreeFilterActive) : undefined}
                  onToggleSeasonal={hasSeasonalItems ? () => setSeasonalFilterActive(!seasonalFilterActive) : undefined}
                  onToggleSpecial={hasSpecialItems ? () => setSpecialFilterActive(!specialFilterActive) : undefined}
                />
              </div>
            )}
            <Tabs defaultValue="All" className="w-full" onValueChange={() => setMenuAllPage(0)}>
              <TabsList className="flex w-full overflow-x-auto">
                <TabsTrigger value="All" className="capitalize flex-shrink-0">
                  All
                </TabsTrigger>
                {categories.map(category => (
                  <TabsTrigger 
                    key={category} 
                    value={category}
                    className="capitalize flex-shrink-0"
                  >
                    {category}
                  </TabsTrigger>
                ))}
              </TabsList>

              <TabsContent value="All" className="mt-6">
                {(() => {
                  const totalItems = filteredMenuItems.length;
                  const totalPages = Math.max(1, Math.ceil(totalItems / ITEMS_PER_PAGE));
                  const safePage = Math.min(menuAllPage, totalPages - 1);
                  const paginatedItems = filteredMenuItems.slice(safePage * ITEMS_PER_PAGE, (safePage + 1) * ITEMS_PER_PAGE);
                  return (
                    <>
                      <div className={menuViewMode === "grid" ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2" : "grid gap-3"}>
                        {menuViewMode === "grid" ? (
                          paginatedItems.map(item => renderMenuGridCard(item))
                        ) : (
                        paginatedItems.map(item => (
                          <div 
                            key={item.id} 
                            className="restaurant-item border rounded-lg p-3 hover:shadow-md transition-shadow cursor-pointer overflow-hidden"
                            onClick={() => openItemDetails(item)}
                          >
                            <div className="flex gap-3">
                              <img 
                                src={item.thumbnailUrl || item.image}
                                alt={item.name}
                                className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                                loading="lazy"
                                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                              />
                              <div className="flex-1 min-w-0 overflow-hidden">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1 mb-1 flex-wrap">
                                      <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
                                      {(item.popular || item.isPopular) && (
                                        <Badge className="text-xs bg-amber-500 hover:bg-amber-600 text-white">{t('businessProfile.popular', 'Popular')}</Badge>
                                      )}
                                      {item.isSeasonal && (
                                        <Badge className="text-xs bg-orange-500 hover:bg-orange-600 text-white">{t('businessProfile.seasonal', 'Seasonal')}</Badge>
                                      )}
                                      {item.isSpecial && (
                                        <Badge className="text-xs bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-white">{t('businessProfile.chefsSpecial', "Chef's Special")}</Badge>
                                      )}
                                      {isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && item.availableQuantity <= 5 && item.availableQuantity > 0 && (
                                        <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">{t('businessProfile.onlyLeft', 'Only')} {item.availableQuantity} {t('businessProfile.left', 'left')}</Badge>
                                      )}
                                      {isManualMode(item.quantityMode) && item.availableQuantity === 0 && (
                                        <Badge variant="destructive" className="text-xs">{t('businessProfile.soldOut', 'Sold Out')}</Badge>
                                      )}
                                      {item.isAvailable === false && (
                                        <Badge variant="secondary" className="text-xs bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300">{t('businessProfile.unavailable', 'Unavailable')}</Badge>
                                      )}
                                    </div>
                                    <p className="text-muted-foreground text-sm mb-2 line-clamp-2">{item.description}</p>
                                    {(item.sizeKidsAvailable || item.sizeSmallAvailable || item.sizeLargeAvailable) && (
                                      <div className="flex gap-1 mb-2">
                                        {item.sizeKidsAvailable && <Badge variant="outline" className="text-xs bg-blue-50 border-blue-200 text-blue-700">Kids</Badge>}
                                        {item.sizeSmallAvailable && <Badge variant="outline" className="text-xs bg-green-50 border-green-200 text-green-700">Small</Badge>}
                                        {item.sizeLargeAvailable && <Badge variant="outline" className="text-xs bg-purple-50 border-purple-200 text-purple-700">Large</Badge>}
                                      </div>
                                    )}
                                    {item.dietary && item.dietary.length > 0 && (
                                      <div className="flex gap-1 mb-2 flex-wrap">
                                        {item.dietary.map(diet => (
                                          <Badge key={diet} variant="outline" className="text-xs capitalize">{diet.replace('-', ' ')}</Badge>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                  <div className="text-right flex-shrink-0 ml-2">
                                    <span className="text-base font-bold">{formatCurrency(item.price)}</span>
                                    <div className="flex items-center gap-1 mt-1">
                                      {item.isAvailable === false ? (
                                        <Button size="sm" disabled variant="outline" className="opacity-50">{t('businessProfile.unavailable', 'Unavailable')}</Button>
                                      ) : isManualMode(item.quantityMode) && item.availableQuantity === 0 ? (
                                        <Button size="sm" disabled variant="outline">{t('businessProfile.soldOut', 'Sold Out')}</Button>
                                      ) : cart[item.id]?.quantity ? (
                                        <div className="flex items-center gap-1">
                                          <Button size="sm" variant="outline" className="h-9 w-9 p-0" onClick={(e) => { e.stopPropagation(); updateCart(item.id, -1); }}>
                                            <Minus className="h-3 w-3" />
                                          </Button>
                                          <span className="w-5 text-center text-sm font-medium">{cart[item.id]?.quantity || 0}</span>
                                          <Button size="sm" variant="outline" className="h-9 w-9 p-0"
                                            onClick={(e) => { e.stopPropagation(); updateCart(item.id, 1); }}
                                            disabled={isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && (cart[item.id]?.quantity || 0) >= item.availableQuantity}
                                          >
                                            <Plus className="h-3 w-3" />
                                          </Button>
                                        </div>
                                      ) : (
                                        <Button size="sm" onClick={(e) => { 
                                          e.stopPropagation(); 
                                          setSelectedMenuItem(item);
                                          setSelectedMenuItemSize("");
                                          setSelectedModifiers([]);
                                          setPopupQuantity(1);
                                          setSpecialRequests("");
                                          setShowMenuItemDetails(true);
                                        }}>{t('businessProfile.addToCart', 'Add')}</Button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                            {ownerVerified && (
                              <div className="flex items-center justify-between mt-3 pt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
                                <div className="flex items-center gap-2">
                                  <Switch
                                    checked={item.isAvailable !== false}
                                    onCheckedChange={(checked) => {
                                      toggleAvailabilityMutation.mutate({ menuItemId: item.id, isAvailable: checked });
                                    }}
                                  />
                                  <span className="text-xs text-muted-foreground">
                                    {item.isAvailable !== false ? "Available" : "Unavailable"}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button size="sm" variant="outline" onClick={() => {
                                    setEditingMenuItem({
                                      id: item.id, name: item.name, description: item.description,
                                      price: Number(item.price), categoryId: item.categoryId, imageUrl: item.image,
                                      isAvailable: item.isAvailable ?? true, dietaryTags: item.dietary || [],
                                      isSeasonal: item.isSeasonal, isSpecial: item.isSpecial,
                                      sizeKidsAvailable: item.sizeKidsAvailable, sizeSmallAvailable: item.sizeSmallAvailable,
                                      sizeLargeAvailable: item.sizeLargeAvailable, budgetEligible: item.budgetEligible,
                                      itemType: item.itemType, preparationTime: item.preparationTime,
                                      calories: item.calories, spiceLevel: item.spiceLevel,
                                      allergens: item.allergens, ingredients: item.ingredients,
                                      priceKids: item.priceKids, priceSmall: item.priceSmall, priceLarge: item.priceLarge,
                                      displayPriceOption: item.displayPriceOption, prepStation: item.prepStation,
                                      prepTimeMinutes: item.prepTimeMinutes, quantityMode: item.quantityMode,
                                    });
                                    setShowEditMenuItemDialog(true);
                                  }}>
                                    <Pencil className="h-3 w-3 mr-1" />Edit
                                  </Button>
                                  <Button size="sm" variant="outline" className="text-destructive hover:text-destructive" onClick={() => {
                                    setDeletingMenuItemId(item.id);
                                    setShowDeleteConfirm(true);
                                  }}>
                                    <Trash2 className="h-3 w-3 mr-1" />Delete
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))
                        )}
                      </div>
                      {totalPages > 1 && (
                        <div className="flex items-center justify-center gap-4 mt-6">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMenuAllPage(p => Math.max(0, p - 1))}
                            disabled={menuAllPage === 0}
                          >
                            <ChevronLeft className="h-4 w-4 mr-1" />
                            Previous
                          </Button>
                          <span className="text-sm text-muted-foreground">
                            Page {menuAllPage + 1} of {totalPages}
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setMenuAllPage(p => Math.min(totalPages - 1, p + 1))}
                            disabled={menuAllPage >= totalPages - 1}
                          >
                            Next
                            <ChevronRight className="h-4 w-4 ml-1" />
                          </Button>
                        </div>
                      )}
                    </>
                  );
                })()}
              </TabsContent>

              {categories.map(category => (
                <TabsContent key={category} value={category} className="mt-6">
                  <div className={menuViewMode === "grid" ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2" : "grid gap-3"}>
                    {menuViewMode === "grid" ? (
                      filteredMenuItems
                        .filter(item => item.category === category)
                        .map(item => renderMenuGridCard(item))
                    ) : (
                    filteredMenuItems
                      .filter(item => item.category === category)
                      .map(item => (
                        <div 
                          key={item.id} 
                          className="restaurant-item border rounded-lg p-3 hover:shadow-md transition-shadow cursor-pointer overflow-hidden"
                          onClick={() => openItemDetails(item)}
                        >
                          <div className="flex gap-3">
                            <img 
                              src={item.thumbnailUrl || item.image}
                              alt={item.name}
                              className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                              loading="lazy"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                            <div className="flex-1 min-w-0 overflow-hidden">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1 mb-1 flex-wrap">
                                    <h3 className="font-semibold text-sm line-clamp-1">{item.name}</h3>
                                    {(item.popular || item.isPopular) && (
                                      <Badge className="text-xs bg-amber-500 hover:bg-amber-600 text-white">
                                        {t('businessProfile.popular', 'Popular')}
                                      </Badge>
                                    )}
                                    {item.isSeasonal && (
                                      <Badge className="text-xs bg-orange-500 hover:bg-orange-600 text-white">
                                        {t('businessProfile.seasonal', 'Seasonal')}
                                      </Badge>
                                    )}
                                    {item.isSpecial && (
                                      <Badge className="text-xs bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-white">
                                        {t('businessProfile.chefsSpecial', "Chef's Special")}
                                      </Badge>
                                    )}
                                    {isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && item.availableQuantity <= 5 && item.availableQuantity > 0 && (
                                      <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">
                                        {t('businessProfile.onlyLeft', 'Only')} {item.availableQuantity} {t('businessProfile.left', 'left')}
                                      </Badge>
                                    )}
                                    {isManualMode(item.quantityMode) && item.availableQuantity === 0 && (
                                      <Badge variant="destructive" className="text-xs">
                                        {t('businessProfile.soldOut', 'Sold Out')}
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-muted-foreground text-sm mb-2 line-clamp-2">
                                    {item.description}
                                  </p>
                                  {/* Size options */}
                                  {(item.sizeKidsAvailable || item.sizeSmallAvailable || item.sizeLargeAvailable) && (
                                    <div className="flex gap-1 mb-2">
                                      {item.sizeKidsAvailable && (
                                        <Badge variant="outline" className="text-xs bg-blue-50 border-blue-200 text-blue-700">
                                          Kids
                                        </Badge>
                                      )}
                                      {item.sizeSmallAvailable && (
                                        <Badge variant="outline" className="text-xs bg-green-50 border-green-200 text-green-700">
                                          Small
                                        </Badge>
                                      )}
                                      {item.sizeLargeAvailable && (
                                        <Badge variant="outline" className="text-xs bg-purple-50 border-purple-200 text-purple-700">
                                          Large
                                        </Badge>
                                      )}
                                    </div>
                                  )}
                                  {item.dietary && item.dietary.length > 0 && (
                                    <div className="flex gap-1 mb-2 flex-wrap">
                                      {item.dietary.map(diet => (
                                        <Badge key={diet} variant="outline" className="text-xs capitalize">
                                          {diet.replace('-', ' ')}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right flex-shrink-0 ml-2">
                                  <span className="text-base font-bold">{formatCurrency(item.price)}</span>
                                  <div className="flex items-center gap-1 mt-1">
                                    {isManualMode(item.quantityMode) && item.availableQuantity === 0 ? (
                                      <Button size="sm" disabled variant="outline">
                                        {t('businessProfile.soldOut', 'Sold Out')}
                                      </Button>
                                    ) : cart[item.id]?.quantity ? (
                                      <div className="flex items-center gap-1">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-9 w-9 p-0"
                                          onClick={(e) => { e.stopPropagation(); updateCart(item.id, -1); }}
                                        >
                                          <Minus className="h-3 w-3" />
                                        </Button>
                                        <span className="w-5 text-center text-sm font-medium">
                                          {cart[item.id]?.quantity || 0}
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          className="h-9 w-9 p-0"
                                          onClick={(e) => { e.stopPropagation(); updateCart(item.id, 1); }}
                                          disabled={isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && (cart[item.id]?.quantity || 0) >= item.availableQuantity}
                                        >
                                          <Plus className="h-3 w-3" />
                                        </Button>
                                      </div>
                                    ) : (
                                      <Button
                                        size="sm"
                                        onClick={(e) => { 
                                          e.stopPropagation(); 
                                          setSelectedMenuItem(item);
                                          setSelectedMenuItemSize("");
                                          setSelectedModifiers([]);
                                          setPopupQuantity(1);
                                          setSpecialRequests("");
                                          setShowMenuItemDetails(true);
                                        }}
                                      >
                                        {t('businessProfile.addToCart', 'Add')}
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                          {ownerVerified && (
                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-border" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={item.isAvailable !== false}
                                  onCheckedChange={(checked) => {
                                    toggleAvailabilityMutation.mutate({ menuItemId: item.id, isAvailable: checked });
                                  }}
                                />
                                <span className="text-xs text-muted-foreground">
                                  {item.isAvailable !== false ? "Available" : "Unavailable"}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingMenuItem({
                                      id: item.id,
                                      name: item.name,
                                      description: item.description,
                                      price: Number(item.price),
                                      categoryId: item.categoryId,
                                      imageUrl: item.image,
                                      isAvailable: item.isAvailable ?? true,
                                      dietaryTags: item.dietary || [],
                                      isSeasonal: item.isSeasonal,
                                      isSpecial: item.isSpecial,
                                      sizeKidsAvailable: item.sizeKidsAvailable,
                                      sizeSmallAvailable: item.sizeSmallAvailable,
                                      sizeLargeAvailable: item.sizeLargeAvailable,
                                      budgetEligible: item.budgetEligible,
                                      itemType: item.itemType,
                                      preparationTime: item.preparationTime,
                                      calories: item.calories,
                                      spiceLevel: item.spiceLevel,
                                      allergens: item.allergens,
                                      ingredients: item.ingredients,
                                      priceKids: item.priceKids,
                                      priceSmall: item.priceSmall,
                                      priceLarge: item.priceLarge,
                                      displayPriceOption: item.displayPriceOption,
                                      prepStation: item.prepStation,
                                      prepTimeMinutes: item.prepTimeMinutes,
                                      quantityMode: item.quantityMode,
                                    });
                                    setShowEditMenuItemDialog(true);
                                  }}
                                >
                                  <Pencil className="h-3 w-3 mr-1" />
                                  Edit
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="text-destructive hover:text-destructive"
                                  onClick={() => {
                                    setDeletingMenuItemId(item.id);
                                    setShowDeleteConfirm(true);
                                  }}
                                >
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  Delete
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      )}
      </div>

      <div className="order-10 md:order-10">
      {/* Photo Gallery */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{t('businessProfile.gallery', 'Photo Gallery')}</CardTitle>
              <CardDescription>
                {t('businessProfile.galleryDescription', 'See what makes our restaurant special')}
              </CardDescription>
            </div>
            {ownerVerified && onEditGallery && (
              <Button variant="ghost" size="sm" onClick={onEditGallery} data-testid="button-edit-gallery">
                <Pencil className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {photoGallery.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {photoGallery.map((photo, index) => (
                <img 
                  key={index}
                  src={photo.url}
                  alt={photo.title}
                  className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
                  onClick={() => {
                    setSelectedPhotoIndex(index);
                    setFullscreenGalleryOpen(true);
                  }}
                  data-testid={`gallery-photo-${index}`}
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
      </div>

      </div>

      {ownerVerified && (
        <Dialog open={showEditMenuItemDialog} onOpenChange={setShowEditMenuItemDialog}>
          <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingMenuItem ? t('businessProfile.editMenuItem', 'Edit Menu Item') : t('businessProfile.addMenuItem', 'Add Menu Item')}</DialogTitle>
            </DialogHeader>
            <MenuItemForm
              key={editingMenuItem ? `edit-${editingMenuItem.id}` : 'add-new'}
              businessId={business.id}
              editItem={editingMenuItem}
              categories={restaurantCategories}
              onSuccess={() => {
                setShowEditMenuItemDialog(false);
                setEditingMenuItem(null);
              }}
              onCancel={() => {
                setShowEditMenuItemDialog(false);
                setEditingMenuItem(null);
              }}
              showInventoryLink={false}
            />
          </DialogContent>
        </Dialog>
      )}

      {ownerVerified && (
        <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t('businessProfile.deleteMenuItem', 'Delete Menu Item')}</AlertDialogTitle>
              <AlertDialogDescription>
                {t('businessProfile.deleteConfirmation', 'Are you sure you want to delete this menu item? This action cannot be undone.')}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (deletingMenuItemId) {
                    deleteMenuItemMutation.mutate(deletingMenuItemId);
                  }
                  setShowDeleteConfirm(false);
                  setDeletingMenuItemId(null);
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}

      {selectedGiftCardItem && (
        <SendGiftCardModal
          isOpen={showSendGiftCardModal}
          onClose={() => { setShowSendGiftCardModal(false); setSelectedGiftCardItem(null); }}
          businessId={business.id}
          businessName={business.name}
          businessImageUrl={(business as any).imageUrl || null}
          denomination={Number(selectedGiftCardItem.price)}
          templateItemId={selectedGiftCardItem.id}
          backgroundImageUrl={selectedGiftCardItem.image || null}
        />
      )}

      {/* Menu Item Details Dialog */}
      <Dialog open={showMenuItemDetails} onOpenChange={setShowMenuItemDetails}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedMenuItem && (
            <>
              <DialogHeader className="flex flex-row items-center justify-between">
                <DialogTitle className="text-xl text-foreground font-bold">
                  {selectedMenuItem.name}
                </DialogTitle>
                <ProductShareButton
                  productName={selectedMenuItem.name}
                  businessName={business.name}
                  variant="icon"
                />
              </DialogHeader>

              <div className="flex flex-col md:flex-row gap-6">
                {/* Left Side - Image (with fade-out on right edge for md+ screens) */}
                <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                  <img 
                    src={selectedMenuItem.image} 
                    alt={selectedMenuItem.name}
                    className="w-full h-full object-cover"
                  />
                  {/* Fade-out gradient on right edge (only on md+ screens) */}
                  <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  <div className="absolute top-3 left-3 flex flex-wrap gap-1">
                    {selectedMenuItem.popular && (
                      <Badge className="text-sm px-3 py-1">
                        Popular
                      </Badge>
                    )}
                    {selectedMenuItem.isSeasonal && (
                      <Badge className="text-sm px-3 py-1 bg-orange-500 hover:bg-orange-600 text-white">
                        Seasonal
                      </Badge>
                    )}
                    {selectedMenuItem.isSpecial && (
                      <Badge className="text-sm px-3 py-1 bg-gradient-to-r from-amber-500 to-yellow-400 text-white">
                        Chef's Special
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('businessProfile.description', 'Description')}</h3>
                    <p className="text-muted-foreground"><TranslatableText text={selectedMenuItem.description} context="menu item description" /></p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('businessProfile.price', 'Price')}</h4>
                        <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                          ${(() => {
                            const basePrice = parseFloat(selectedMenuItem.price);
                            let sizePrice = basePrice;
                            if (selectedMenuItemSize === 'kids' && selectedMenuItem.sizeKidsPrice) {
                              sizePrice = parseFloat(selectedMenuItem.sizeKidsPrice);
                            } else if (selectedMenuItemSize === 'small' && selectedMenuItem.sizeSmallPrice) {
                              sizePrice = parseFloat(selectedMenuItem.sizeSmallPrice);
                            } else if (selectedMenuItemSize === 'large' && selectedMenuItem.sizeLargePrice) {
                              sizePrice = parseFloat(selectedMenuItem.sizeLargePrice);
                            } else if (selectedMenuItemSize === 'large') {
                              sizePrice = basePrice * 1.25;
                            } else if (selectedMenuItemSize === 'kids') {
                              sizePrice = basePrice * 0.7;
                            }
                            const modifierTotal = selectedModifiers.reduce((sum, m) => sum + m.price, 0);
                            return (sizePrice + modifierTotal).toFixed(2);
                          })()}
                        </p>
                        {selectedMenuItemSize && (
                          <p className="text-xs text-muted-foreground capitalize">({selectedMenuItemSize} size)</p>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-foreground">Category</h4>
                        <p className="text-sm text-muted-foreground capitalize">
                          {selectedMenuItem.category}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {selectedMenuItem.dietary && selectedMenuItem.dietary.length > 0 && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground mb-2">{t('businessProfile.dietaryInfo', 'Dietary Info')}</h4>
                          <div className="flex flex-wrap gap-2">
                            {selectedMenuItem.dietary.map(diet => {
                              const dietLower = diet.toLowerCase();
                              let icon = null;
                              let color = "text-muted-foreground";
                              
                              if (dietLower.includes('vegetarian')) {
                                icon = <Leaf className="h-3 w-3" />;
                                color = "text-green-600 border-green-600";
                              } else if (dietLower.includes('vegan')) {
                                icon = <Leaf className="h-3 w-3" />;
                                color = "text-green-700 border-green-700";
                              } else if (dietLower.includes('gluten')) {
                                icon = <Ban className="h-3 w-3" />;
                                color = "text-amber-600 border-amber-600";
                              } else if (dietLower.includes('dairy')) {
                                icon = <Ban className="h-3 w-3" />;
                                color = "text-blue-600 border-blue-600";
                              } else if (dietLower.includes('nut')) {
                                icon = <Ban className="h-3 w-3" />;
                                color = "text-orange-600 border-orange-600";
                              } else if (dietLower.includes('halal') || dietLower.includes('kosher')) {
                                icon = <Check className="h-3 w-3" />;
                                color = "text-purple-600 border-purple-600";
                              }
                              
                              return (
                                <Badge key={diet} variant="outline" className={`text-xs capitalize flex items-center gap-1 ${color}`}>
                                  {icon}
                                  {diet}
                                </Badge>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Size Selection - Only show when item has size options defined (kids/small/large) */}
                  {(() => {
                    // Check how many additional size options are available
                    const additionalSizes: {value: string; label: string}[] = [];
                    if (selectedMenuItem.sizeKidsAvailable) additionalSizes.push({value: 'kids', label: 'Kids'});
                    if (selectedMenuItem.sizeSmallAvailable) additionalSizes.push({value: 'small', label: 'Small'});
                    if (selectedMenuItem.sizeLargeAvailable) additionalSizes.push({value: 'large', label: 'Large'});
                    
                    // If no size options are defined, don't show the selector - item only comes in regular size
                    if (additionalSizes.length === 0) return null;
                    
                    // When sizes exist, always include "Regular" as the base/default option
                    // This gives customers a choice: Regular, Kids, Small, Large (as applicable)
                    const allSizes = [{value: 'regular', label: 'Regular'}, ...additionalSizes];
                    
                    return (
                      <div className="space-y-2 pt-4 border-t">
                        <Label className="text-base font-medium">
                          {t('businessProfile.selectSize', 'Select Size')} <span className="text-red-500">*</span>
                        </Label>
                        <Select value={selectedMenuItemSize} onValueChange={setSelectedMenuItemSize}>
                          <SelectTrigger data-testid="select-menu-item-size">
                            <SelectValue placeholder="Choose a size..." />
                          </SelectTrigger>
                          <SelectContent>
                            {allSizes.map(size => (
                              <SelectItem key={size.value} value={size.value}>{size.label}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          Please select a size to continue
                        </p>
                      </div>
                    );
                  })()}

                  {/* Modifier Groups Selection */}
                  {menuItemModifierGroups.length > 0 && (
                    <div className="space-y-3 pt-4 border-t">
                      <Label className="text-base font-medium flex items-center gap-2">
                        <Settings2 className="h-4 w-4 text-muted-foreground" />
                        {t('businessProfile.customizeOrder', 'Customize Your Order')}
                      </Label>
                      <div className="space-y-4">
                        {menuItemModifierGroups.map((group: any) => (
                          <div key={group.id} className="border rounded-lg p-3 bg-muted/20">
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-medium text-sm">{group.name}</span>
                              {group.isRequired && (
                                <Badge variant="destructive" className="text-xs">Required</Badge>
                              )}
                              {!group.isRequired && (
                                <Badge variant="secondary" className="text-xs">Optional</Badge>
                              )}
                            </div>
                            {group.description && (
                              <p className="text-xs text-muted-foreground mb-2">{group.description}</p>
                            )}
                            <div className="space-y-2">
                              {(group.modifiers || []).filter((m: any) => m.isActive !== false).map((modifier: any) => {
                                const isSelected = selectedModifiers.some(m => m.id === modifier.id);
                                const priceAdjustment = parseFloat(modifier.price || modifier.priceAdjustment || '0');
                                
                                const handleModifierToggle = () => {
                                  if (group.selectionType === 'single') {
                                    setSelectedModifiers(prev => {
                                      const withoutGroup = prev.filter(m => m.groupId !== group.id);
                                      if (isSelected) {
                                        return withoutGroup;
                                      }
                                      return [...withoutGroup, {
                                        id: modifier.id,
                                        name: modifier.name,
                                        price: priceAdjustment,
                                        groupId: group.id,
                                        groupName: group.name
                                      }];
                                    });
                                  } else {
                                    setSelectedModifiers(prev => {
                                      if (isSelected) {
                                        return prev.filter(m => m.id !== modifier.id);
                                      }
                                      const groupSelections = prev.filter(m => m.groupId === group.id).length;
                                      if (group.maxSelections && groupSelections >= group.maxSelections) {
                                        toast({ 
                                          title: "Maximum selections reached", 
                                          description: `You can only select ${group.maxSelections} options from ${group.name}`,
                                          variant: "destructive"
                                        });
                                        return prev;
                                      }
                                      return [...prev, {
                                        id: modifier.id,
                                        name: modifier.name,
                                        price: priceAdjustment,
                                        groupId: group.id,
                                        groupName: group.name
                                      }];
                                    });
                                  }
                                };

                                return (
                                  <div 
                                    key={modifier.id}
                                    onClick={handleModifierToggle}
                                    className={`flex items-center justify-between p-2 rounded cursor-pointer transition-colors ${
                                      isSelected 
                                        ? 'bg-primary/20 border border-primary' 
                                        : 'bg-background hover:bg-muted/50 border border-transparent'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <div className={`w-4 h-4 rounded ${group.selectionType === 'single' ? 'rounded-full' : ''} border-2 flex items-center justify-center ${
                                        isSelected ? 'border-primary bg-primary' : 'border-muted-foreground'
                                      }`}>
                                        {isSelected && (
                                          <Check className="h-3 w-3 text-white" />
                                        )}
                                      </div>
                                      <span className="text-sm">{modifier.name}</span>
                                    </div>
                                    {priceAdjustment > 0 && (
                                      <span className="text-sm text-primary font-medium">
                                        +{formatCurrency(priceAdjustment)}
                                      </span>
                                    )}
                                    {priceAdjustment < 0 && (
                                      <span className="text-sm text-green-600 font-medium">
                                        -{formatCurrency(Math.abs(priceAdjustment))}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>
                      
                      {/* Show selected modifiers summary */}
                      {selectedModifiers.length > 0 && (
                        <div className="flex flex-wrap gap-1 pt-2">
                          {selectedModifiers.map(m => (
                            <Badge key={m.id} variant="outline" className="text-xs">
                              {m.name} {m.price > 0 && `+${formatCurrency(m.price)}`}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Special Requests Text Box */}
                  <div className="space-y-2 pt-4 border-t">
                    <Label className="text-base font-medium">
                      Special Requests <span className="text-muted-foreground text-sm font-normal">(optional)</span>
                    </Label>
                    <Textarea
                      value={specialRequests}
                      onChange={(e) => setSpecialRequests(e.target.value)}
                      placeholder="Any special instructions? (e.g., no onions, extra spicy, allergies...)"
                      className="resize-none"
                      rows={2}
                      data-testid="special-requests-input"
                    />
                    <p className="text-xs text-muted-foreground">
                      Let us know about any dietary needs or preferences
                    </p>
                  </div>

                  <div className="flex items-center gap-3 pt-4">
                    <div className="flex items-center gap-2">
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => setPopupQuantity(Math.max(1, popupQuantity - 1))}
                        disabled={popupQuantity <= 1}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">
                        {popupQuantity}
                      </span>
                      <Button 
                        variant="outline"
                        size="sm"
                        onClick={() => setPopupQuantity(popupQuantity + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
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
                        const sizeCount = [selectedMenuItem.sizeKidsAvailable, selectedMenuItem.sizeSmallAvailable, selectedMenuItem.sizeLargeAvailable].filter(Boolean).length;
                        if (sizeCount > 0 && !selectedMenuItemSize) {
                          toast({
                            title: "Size Required",
                            description: "Please select a size before adding to cart",
                            variant: "destructive"
                          });
                          return;
                        }
                        // Validate required modifier groups
                        const requiredGroups = menuItemModifierGroups.filter((g: any) => g.isRequired);
                        for (const group of requiredGroups) {
                          const hasSelection = selectedModifiers.some(m => m.groupId === group.id);
                          if (!hasSelection) {
                            toast({
                              title: "Selection Required",
                              description: `Please select an option from "${group.name}"`,
                              variant: "destructive"
                            });
                            return;
                          }
                        }
                        // Calculate the unit price including size and modifiers
                        const basePrice = parseFloat(selectedMenuItem.price);
                        let sizePrice = basePrice;
                        if (selectedMenuItemSize === 'kids' && selectedMenuItem.sizeKidsPrice) {
                          sizePrice = parseFloat(selectedMenuItem.sizeKidsPrice);
                        } else if (selectedMenuItemSize === 'small' && selectedMenuItem.sizeSmallPrice) {
                          sizePrice = parseFloat(selectedMenuItem.sizeSmallPrice);
                        } else if (selectedMenuItemSize === 'large' && selectedMenuItem.sizeLargePrice) {
                          sizePrice = parseFloat(selectedMenuItem.sizeLargePrice);
                        } else if (selectedMenuItemSize === 'large') {
                          sizePrice = basePrice * 1.25;
                        } else if (selectedMenuItemSize === 'kids') {
                          sizePrice = basePrice * 0.7;
                        }
                        const modifierTotal = selectedModifiers.reduce((sum, m) => sum + m.price, 0);
                        const unitPrice = sizePrice + modifierTotal;
                        
                        // Add to cart with all details (modifiers, size, special requests, and calculated price)
                        addToCartWithDetails(
                          selectedMenuItem.id, 
                          popupQuantity, 
                          unitPrice,
                          selectedMenuItemSize || undefined, 
                          selectedModifiers.length > 0 ? selectedModifiers : undefined,
                          specialRequests.trim() || undefined
                        );
                        setShowMenuItemDetails(false);
                        setSelectedModifiers([]);
                        setSpecialRequests("");
                      }}
                      disabled={(() => {
                        const sizeCount = [selectedMenuItem.sizeKidsAvailable, selectedMenuItem.sizeSmallAvailable, selectedMenuItem.sizeLargeAvailable].filter(Boolean).length;
                        return sizeCount > 0 && !selectedMenuItemSize;
                      })()}
                      data-testid="button-add-menu-item-to-cart"
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      {!user ? 'Sign In to Order' : 'Add to Cart'}
                    </Button>
                  </div>

                  {/* Wishlist and Gift Actions */}
                  <div className="flex items-center gap-2 pt-3 border-t mt-3">
                    <Button 
                      variant="outline"
                      className="flex-1"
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
                          itemType: 'menu_item',
                          itemId: selectedMenuItem.id,
                          itemName: selectedMenuItem.name,
                          itemPrice: selectedMenuItem.price,
                          itemImageUrl: selectedMenuItem.image,
                          businessId: business.id
                        }, {
                          onSuccess: () => {
                            toast({
                              title: "Added to Wishlist",
                              description: `${selectedMenuItem.name} has been added to your wishlist`
                            });
                          },
                          onError: (error: any) => {
                            const message = error?.message || '';
                            if (message.includes('already') || message.includes('duplicate')) {
                              toast({
                                title: "Already in Wishlist",
                                description: `${selectedMenuItem.name} is already in your wishlist`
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
                    >
                      <Heart className="h-4 w-4 mr-2" />
                      {t('businessProfile.addToWishlist', 'Add to Wishlist')}
                    </Button>
                    <Button 
                      variant="outline"
                      className="flex-1"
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
                          name: selectedMenuItem.name,
                          price: selectedMenuItem.price,
                          imageUrl: selectedMenuItem.image,
                          id: selectedMenuItem.id,
                          type: 'menu_item'
                        });
                        setShowGiftPopup(true);
                      }}
                    >
                      <Gift className="h-4 w-4 mr-2" />
                      {t('businessProfile.sendAsGift', 'Send as Gift')}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Photo Gallery Popup */}
      <Dialog open={showPhotoGallery} onOpenChange={setShowPhotoGallery}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-hidden bg-background text-foreground border p-0">
          <GalleryContent 
            photos={photoGallery} 
            selectedIndex={selectedPhotoIndex}
            isOpen={showPhotoGallery}
          />
        </DialogContent>
      </Dialog>

      {/* Video Popup Dialog */}
      <Dialog open={showVideoPopup} onOpenChange={setShowVideoPopup}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-hidden bg-background text-foreground border p-0">
          <DialogHeader className="px-6 pt-6 pb-4">
            <DialogTitle className="text-xl font-bold">
              {business.name} - Video
            </DialogTitle>
          </DialogHeader>
          <div className="px-6 pb-6">
            {business.videoUrl ? (
              <div className="aspect-video w-full rounded-lg overflow-hidden bg-black">
                <video 
                  src={business.videoUrl} 
                  controls 
                  autoPlay
                  className="w-full h-full object-contain"
                >
                  Your browser does not support video playback.
                </video>
              </div>
            ) : (
              <div className="aspect-video w-full rounded-lg bg-muted flex items-center justify-center">
                <p className="text-muted-foreground">No video available</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Write Review Dialog */}
      <Dialog open={showReviewForm} onOpenChange={setShowReviewForm}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-2xl bg-background text-foreground border">
          <DialogHeader>
            <DialogTitle className="text-xl text-foreground font-bold">
              {t('businessProfile.writeReview', 'Write a Review')} - {business.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Star Rating */}
            <div>
              <label className="text-sm font-medium mb-2 block">{t('businessProfile.rating', 'Rating')}</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="focus:outline-none transition-transform hover:scale-110"
                    data-testid={`star-rating-${star}`}
                  >
                    <Star 
                      className={`h-8 w-8 ${
                        star <= reviewRating 
                          ? "fill-yellow-400 text-yellow-400" 
                          : "text-gray-300"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Review Text */}
            <div>
              <label className="text-sm font-medium mb-2 block">{t('businessProfile.yourReview', 'Your Review')}</label>
              <Textarea
                placeholder="Share your experience at this restaurant..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                rows={5}
                className="resize-none"
                data-testid="input-review-text"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowReviewForm(false);
                  setReviewRating(5);
                  setReviewText("");
                }}
                data-testid="button-cancel-review"
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={() => {
                  if (!user) {
                    toast({
                      title: "Sign In Required",
                      description: "Please sign in to submit a review",
                      variant: "destructive"
                    });
                    return;
                  }
                  if (reviewText.trim()) {
                    submitReviewMutation.mutate({
                      businessId: business.id,
                      rating: reviewRating,
                      comment: reviewText.trim()
                    });
                  } else {
                    toast({
                      title: "Please write a review",
                      description: "Your review text cannot be empty.",
                      variant: "destructive"
                    });
                  }
                }}
                disabled={!reviewText.trim() || submitReviewMutation.isPending}
                data-testid="button-submit-review"
              >
                {submitReviewMutation.isPending ? t('common.submitting', 'Submitting...') : t('businessProfile.submitReview', 'Submit Review')}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Checkout Wizard with 4-Tab Structure */}
      <SectionErrorBoundary fallbackTitle="Checkout error">
      <CheckoutWizard
        open={isOrderPopupOpen}
        onClose={() => setIsOrderPopupOpen(false)}
        onOrderComplete={handleOrderComplete}
        items={Object.entries(cart).map(([id, cartItem]) => {
          const item = menuItems.find(m => m.id === Number(id));
          if (!item) return null;
          const notesParts: string[] = [];
          if (cartItem.size) notesParts.push(`Size: ${cartItem.size}`);
          if (cartItem.modifiers && cartItem.modifiers.length > 0) {
            notesParts.push(`Customizations: ${cartItem.modifiers.map(m => m.name).join(', ')}`);
          }
          if (cartItem.specialRequests) notesParts.push(`Special requests: ${cartItem.specialRequests}`);
          return {
            id: String(id),
            name: item.name,
            price: cartItem.unitPrice,
            quantity: cartItem.quantity,
            taxCategory: (item as any).taxCategory ?? 'TAXABLE',
            note: notesParts.length > 0 ? notesParts.join(' | ') : undefined
          };
        }).filter(Boolean) as CheckoutItem[]}
        onUpdateItem={(itemId, change) => updateCart(Number(itemId), change)}
        businessName={business.name}
        businessId={business.id}
        capabilities={{
          businessType: 'RESTAURANT',
          enableDineIn: (business as any).dineInEnabled ?? (business as any).acceptsOrders ?? true,
          enableTakeout: (business as any).takeoutEnabled ?? (business as any).acceptsOrders ?? true,
          enableGifts: (business as any).giftsEnabled ?? true,
          onlineOrderingEnabled: (business as any).acceptsOrders ?? (business as any).onlineOrderingEnabled ?? true,
          bookingFee: (business as any).bookingFee ?? 0,
          taxRateEnabled: (business as any).taxRateEnabled ?? false,
          taxRate: (business as any).taxRate ?? null,
          taxLabel: (business as any).taxLabel ?? null,
          taxInclusive: (business as any).taxInclusive ?? false,
        }}
        isBusinessPOS={false}
        userWalletBalance={typeof user?.walletBalance === 'string' ? parseFloat(user.walletBalance) : (user?.walletBalance ?? 0)}
      />
      </SectionErrorBoundary>

      {/* Password Verification Modal for Quick Edit */}
      <PasswordVerificationModal
        open={showPasswordVerification}
        onOpenChange={setShowPasswordVerification}
        onVerified={handlePasswordVerified}
        title="Verify Password to Edit Profile"
      />

      {/* Send Gift Popup */}
      <FullscreenGalleryPopup
        isOpen={fullscreenGalleryOpen}
        onClose={() => setFullscreenGalleryOpen(false)}
        photos={photoGallery.map(p => p.url)}
        initialIndex={selectedPhotoIndex}
      />

      <SendGiftPopup
        open={showGiftPopup}
        onOpenChange={setShowGiftPopup}
        item={giftItem ? {
          ...giftItem,
          quantity: popupQuantity,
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
    </div>
  );
}