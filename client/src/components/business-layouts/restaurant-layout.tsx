import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useCartStore } from "@/lib/cart-store";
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
  Globe,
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
  Lock,
  Heart,
  Play,
  Check,
  CheckCircle,
  Settings2,
  Leaf,
  Ban,
  Facebook,
  Instagram,
  ExternalLink
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordVerificationModal } from "@/components/profile-editors";
import { SpecialOfferSection } from "@/components/special-offer-section";
import { FullscreenGalleryPopup } from "@/components/fullscreen-gallery-popup";
import { SendGiftPopup } from "@/components/send-gift-popup";
import { GoogleMapsButton } from "@/components/google-maps-button";
import { ProductShareButton } from "@/components/product-share-button";
import { MenuItemUploadForm } from "@/components/business/menu-item-upload-form";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Switch } from "@/components/ui/switch";
import { Trash2, Eye, EyeOff } from "lucide-react";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  dietary?: string[];
  popular?: boolean;
  isPopular?: boolean;
  isSeasonal?: boolean;
  isSpecial?: boolean;
  sizeKidsAvailable?: boolean;
  sizeSmallAvailable?: boolean;
  sizeLargeAvailable?: boolean;
  sizeKidsPrice?: string;
  sizeSmallPrice?: string;
  sizeLargePrice?: string;
  availableQuantity?: number | null;
  quantityMode?: 'manual' | 'neutral' | 'MANUAL' | 'NEUTRAL';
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
    cuisineCategories?: string[];
    operatingHours?: Record<string, {open: string, close: string, closed: boolean}>;
    galleryImages?: string[];
    videoEnabled?: boolean;
    videoUrl?: string;
    tabsEnabled?: boolean;
    bookingsEnabled?: boolean;
  };
  menuItems?: MenuItem[];
  galleryPhotos?: GalleryPhoto[];
  deals?: Deal[];
  onReserveTable?: () => void;
  onStartTab?: () => void;
  onOrderItem?: (item: MenuItem, quantity: number) => void;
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
  onEditSocialMedia?: () => void;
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
          Photo Gallery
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
  onReserveTable,
  onStartTab,
  onOrderItem,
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
  onEditSocialMedia,
  onEditTakeout,
  onEditLogo,
  onEditManager
}: RestaurantLayoutProps) {
  const { user } = useAuth();
  const { toast } = useToast();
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

  // Review submission mutation
  const submitReviewMutation = useMutation({
    mutationFn: (review: { businessId: number; rating: number; comment: string }) => 
      apiRequest('POST', '/api/reviews', review),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/reviews', business.id] });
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

  // Query for favorite status using react-query
  const { data: favoriteData } = useQuery<{ isFavorite: boolean }>({
    queryKey: ['/api/businesses', business.id],
    enabled: !!user && !!business.id,
    select: (data: any) => ({ isFavorite: data?.isFavorite ?? false })
  });
  const isFavorite = favoriteData?.isFavorite ?? false;
  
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

  const [editingMenuItem, setEditingMenuItem] = useState<any | null>(null);
  const [showEditMenuItemDialog, setShowEditMenuItemDialog] = useState(false);
  const [deletingMenuItemId, setDeletingMenuItemId] = useState<number | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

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

  const defaultPhotos: GalleryPhoto[] = [
    { url: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=800&h=600&fit=crop&auto=format&q=80", title: "Restaurant Interior" },
    { url: "https://images.unsplash.com/photo-1478145046317-39f10e56b5e9?w=800&h=600&fit=crop&auto=format&q=80", title: "Signature Dish" },
    { url: "https://images.unsplash.com/photo-1484980972926-edee96e0960d?w=800&h=600&fit=crop&auto=format&q=80", title: "Fresh Ingredients" },
    { url: "https://images.unsplash.com/photo-1551632436-cbf8dd35adfa?w=800&h=600&fit=crop&auto=format&q=80", title: "Chef Preparing Food" },
    { url: "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?w=800&h=600&fit=crop&auto=format&q=80", title: "Restaurant Atmosphere" },
    { url: "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800&h=600&fit=crop&auto=format&q=80", title: "Outdoor Seating" }
  ];
  
  const photoGallery = galleryPhotos.length > 0 ? galleryPhotos : defaultPhotos;
  
  const defaultDeals: Deal[] = [
    { id: 1, title: "New Menu Launch", description: "Try our new seasonal menu featuring fresh lobster and local catch specials!", type: "new", validUntil: "Available now", color: "primary" },
    { id: 2, title: "Seafood Special", description: "20% off all seafood dishes every Tuesday. Fresh catch of the day included!", type: "discount", validUntil: "Every Tuesday", color: "green" },
    { id: 3, title: "Happy Hour", description: "Sunset cocktails and appetizers at 30% off. Perfect for watching the Caribbean sunset!", type: "happy_hour", validUntil: "5:00 PM - 7:00 PM daily", color: "orange" }
  ];
  
  const displayDeals = deals.length > 0 ? deals : defaultDeals;
  
  const defaultMenuItems: MenuItem[] = [
    { id: 1, name: "Grilled Caribbean Lobster", description: "Fresh local lobster grilled with garlic butter, served with seasonal vegetables and rice", price: "45.00", category: "Seafood", image: "https://images.unsplash.com/photo-1559737558-2f5a35f4523b?w=400&h=300&fit=crop", dietary: ["gluten-free"], isSeasonal: true },
    { id: 2, name: "Coconut Shrimp", description: "Crispy coconut-crusted shrimp with mango dipping sauce and fresh greens", price: "18.50", category: "Appetizers", image: "https://images.unsplash.com/photo-1565680018093-ebb6b9e6e9b0?w=400&h=300&fit=crop", dietary: [], popular: true },
    { id: 3, name: "Island Garden Salad", description: "Fresh mixed greens with tropical fruits, avocado, and passion fruit vinaigrette", price: "14.00", category: "Salads", image: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=400&h=300&fit=crop", dietary: ["vegan", "gluten-free"] },
    { id: 4, name: "Catch of the Day", description: "Fresh local fish prepared your way - grilled, pan-seared, or blackened with Caribbean spices", price: "32.00", category: "Seafood", image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=400&h=300&fit=crop", dietary: ["gluten-free"], isSpecial: true },
    { id: 5, name: "Jerk Chicken", description: "Traditional Caribbean jerk-spiced chicken with plantains and rice & peas", price: "24.00", category: "Main Course", image: "https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?w=400&h=300&fit=crop", dietary: ["gluten-free"] },
    { id: 6, name: "Tropical Fruit Plate", description: "Assortment of fresh local fruits with coconut cream and honey drizzle", price: "12.00", category: "Desserts", image: "https://images.unsplash.com/photo-1490474418585-ba9bad8fd0ea?w=400&h=300&fit=crop", dietary: ["vegan", "gluten-free"] }
  ];
  
  const displayMenuItems = menuItems.length > 0 ? menuItems : defaultMenuItems;
  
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

  // Filter menu items based on dietary preferences and special/seasonal filters
  // Restaurant Profile filters: Budget, Vegan, Gluten Free, Chef's Choice, Seasonal
  const filteredMenuItems = displayMenuItems.filter(item => {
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

  const categories = Array.from(new Set(filteredMenuItems.map(item => item.category)));

  // Check if any menu items match the dietary filters (dynamic visibility)
  // Restaurant Profile filters: Budget, Vegan, Gluten Free, Chef's Choice, Seasonal
  const hasVeganItems = displayMenuItems.some(item => hasDietaryTag(item.dietary, 'vegan'));
  const hasGlutenFreeItems = displayMenuItems.some(item => hasDietaryTag(item.dietary, 'gluten-free') || hasDietaryTag(item.dietary, 'gluten_free'));
  const hasBudgetItems = displayMenuItems.some(item => parseFloat(item.price || '0') <= BUDGET_LIMIT);
  const hasSeasonalItems = displayMenuItems.some(item => item.isSeasonal);
  const hasSpecialItems = displayMenuItems.some(item => item.isSpecial);

  const ownerVerified = isOwner || Boolean(user && user.id === business.id);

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

      {/* Hero Section with Profile Photo */}
      <div className="relative h-64 md:h-80 rounded-xl overflow-hidden group">
        <img 
          src={business.imageUrl || "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&h=600&fit=crop&auto=format&q=80"}
          alt={business.name}
          className="w-full h-full object-cover"
        />
        
        {/* Video Play Button - When video is enabled */}
        {business.videoEnabled && business.videoUrl && (
          <Button 
            variant="secondary" 
            size="lg" 
            className="absolute bottom-3 left-3 bg-black/80 hover:bg-black text-white border-0 shadow-lg"
            onClick={() => setShowVideoPopup(true)}
            data-testid="button-play-video"
          >
            <Play className="h-5 w-5 mr-2" />
            Watch Video
          </Button>
        )}
        
        {/* Edit Hero Button - Owner Only */}
        {ownerVerified && onEditHero && (
          <Button 
            variant="secondary" 
            size="sm" 
            className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
            onClick={onEditHero}
            data-testid="button-edit-hero"
          >
            <Pencil className="h-4 w-4 mr-1" />
            Edit Images
          </Button>
        )}

        {/* Profile Photo Thumbnail - Centered */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="relative group/logo">
            <div className="w-24 h-24 rounded-full border-4 border-white overflow-hidden shadow-lg">
              <img 
                src={business.logoUrl || business.imageUrl || "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=200&h=200&fit=crop&auto=format&q=80"}
                alt={`${business.name} logo`}
                className="w-full h-full object-cover"
              />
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

        {/* Favorite Heart Button */}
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

      {/* Business Name - Below Banner */}
      <div className="text-center py-4">
        <div className="flex items-center justify-center gap-2">
          <h1 className="text-3xl font-bold">{business.name}</h1>
          <PremiumTag isPremium={business.isPremium || false} size="lg" />
          {/* Price Range Badge */}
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
        {/* Feature Badges */}
        <div className="flex items-center justify-center gap-2 mt-2">
          {(business as any).bookingsEnabled && (
            <Badge variant="outline" className="text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-900/20">
              <Calendar className="h-3 w-3 mr-1" />
              Reservations
            </Badge>
          )}
          {(business as any).tabsEnabled && (
            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
              <Users className="h-3 w-3 mr-1" />
              Open Tab
            </Badge>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center">
        {(business as any).bookingsEnabled && (
          <Button 
            onClick={onReserveTable}
            className="flex items-center gap-2"
          >
            <Calendar className="h-4 w-4" />
            Reserve Table
          </Button>
        )}
        {(business as any).tabsEnabled && onStartTab && (
          <Button 
            onClick={onStartTab}
            variant="outline"
            className="flex items-center gap-2 border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
          >
            <Users className="h-4 w-4" />
            Start Tab
          </Button>
        )}
      </div>

      {/* Location & Social Media Quick Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Location Card */}
        <Card className="bg-muted/30">
          <CardContent className="py-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <MapPin className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <h4 className="font-medium text-sm mb-1">Location</h4>
                  <p className="text-sm text-muted-foreground">{business.address || "Address not set"}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">Bonaire, Caribbean Netherlands</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <GoogleMapsButton 
                  address={business.address}
                  latitude={(business as any).latitude}
                  longitude={(business as any).longitude}
                  placeName={business.name}
                  size="sm"
                />
                {ownerVerified && onEditLocation && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={onEditLocation}
                    data-testid="button-edit-location"
                  >
                    <Pencil className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Social Media Card */}
        <Card className="bg-muted/30">
          <CardContent className="py-4">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="p-2 bg-blue-500/10 rounded-lg">
                  <Globe className="h-5 w-5 text-blue-500" />
                </div>
                <div className="flex-1">
                  <h4 className="font-medium text-sm mb-2">Connect With Us</h4>
                  <div className="flex flex-wrap gap-2">
                    {(business as any).facebookUrl && (
                      <a 
                        href={(business as any).facebookUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-600 rounded-full text-xs font-medium transition-colors"
                      >
                        <Facebook className="h-3.5 w-3.5" />
                        Facebook
                      </a>
                    )}
                    {(business as any).instagramUrl && (
                      <a 
                        href={(business as any).instagramUrl} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-pink-600/10 hover:bg-pink-600/20 text-pink-600 rounded-full text-xs font-medium transition-colors"
                      >
                        <Instagram className="h-3.5 w-3.5" />
                        Instagram
                      </a>
                    )}
                    {business.website && (
                      <a 
                        href={business.website} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-600/10 hover:bg-gray-600/20 text-gray-600 dark:text-gray-300 rounded-full text-xs font-medium transition-colors"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Website
                      </a>
                    )}
                    {!(business as any).facebookUrl && !(business as any).instagramUrl && !business.website && (
                      <span className="text-sm text-muted-foreground">No social links added</span>
                    )}
                  </div>
                </div>
              </div>
              {ownerVerified && onEditSocialMedia && (
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={onEditSocialMedia}
                  data-testid="button-edit-social-media"
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Desktop Layout: All 4 cards in 2x2 grid */}
      <div className="hidden lg:block space-y-6">
        <div className="grid grid-cols-2 gap-6">
          {/* Card 1: Restaurant Description (Left) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>About Our Restaurant</CardTitle>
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
                {business.description || "Experience authentic Caribbean cuisine with a modern twist. Our chefs use only the freshest local ingredients, sourced from Bonaire's finest suppliers. Every dish tells a story of our island's rich culinary heritage, prepared with passion and served with pride."}
              </p>

              {/* Opening Hours */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <h4 className="font-medium">Opening Hours</h4>
                  </div>
                  {ownerVerified && onEditHours && (
                    <Button variant="ghost" size="sm" onClick={onEditHours} data-testid="button-edit-hours">
                      <Pencil className="h-4 w-4 mr-1" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                  )}
                </div>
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

          {/* Card 2: Location & Reviews - Combined (Right) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Location & Reviews</CardTitle>
                  <CardDescription>What our guests are saying</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  {user && (
                    <Button 
                      size="sm" 
                      onClick={() => setShowReviewForm(true)}
                      data-testid="button-write-review-desktop"
                    >
                      <Star className="h-4 w-4 mr-2" />
                      Write a Review
                    </Button>
                  )}
                  {ownerVerified && onEditContact && (
                    <Button variant="ghost" size="sm" onClick={onEditContact} data-testid="button-edit-contact">
                      <Pencil className="h-4 w-4 mr-1" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Location Info */}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div>
                  <p className="text-sm font-medium">{business.address}</p>
                  <p className="text-xs text-muted-foreground">Bonaire, Caribbean Netherlands</p>
                </div>
                <GoogleMapsButton 
                  address={business.address}
                  latitude={business.latitude}
                  longitude={business.longitude}
                  placeName={business.name}
                />
              </div>

              {/* Rating Summary with 1-5 Star Breakdown */}
              <div className="flex gap-6 p-4 bg-muted/30 rounded-lg">
                {/* Overall Rating */}
                <div className="text-center pr-6 border-r border-border">
                  <div className="text-4xl font-bold text-primary">4.7</div>
                  <div className="flex justify-center my-1">
                    {[1,2,3,4,5].map(star => (
                      <Star key={star} className={`h-4 w-4 ${star <= 4 ? 'fill-yellow-400 text-yellow-400' : 'fill-yellow-400/50 text-yellow-400/50'}`} />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground">3 reviews</p>
                </div>
                
                {/* Star Breakdown Bars */}
                <div className="flex-1 space-y-1">
                  {[5, 4, 3, 2, 1].map(stars => {
                    const counts: Record<number, number> = { 5: 2, 4: 1, 3: 0, 2: 0, 1: 0 };
                    const percentage = (counts[stars] / 3) * 100;
                    return (
                      <div key={stars} className="flex items-center gap-2">
                        <span className="text-xs w-3">{stars}</span>
                        <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-yellow-400 rounded-full transition-all"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground w-4">{counts[stars]}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Full Customer Reviews */}
              <div className="space-y-4">
                <div className="border-b pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">MK</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">Maria K.</span>
                        <div className="flex">
                          {[1,2,3,4,5].map(star => (
                            <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">2 days ago</p>
                      <p className="text-sm">Amazing seafood and great atmosphere! The lobster special was incredible and the service was outstanding. Highly recommend for a special dinner.</p>
                    </div>
                  </div>
                </div>

                <div className="border-b pb-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">JD</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">John D.</span>
                        <div className="flex">
                          {[1,2,3,4].map(star => (
                            <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          ))}
                          <Star className="h-4 w-4 text-gray-300" />
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">1 week ago</p>
                      <p className="text-sm">Good food and nice location. The paella was delicious but took a bit longer than expected. Overall a pleasant experience.</p>
                    </div>
                  </div>
                </div>

                <div className="pb-2">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">SL</span>
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium">Sarah L.</span>
                        <div className="flex">
                          {[1,2,3,4,5].map(star => (
                            <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                          ))}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground mb-1">2 weeks ago</p>
                      <p className="text-sm">Perfect for a romantic dinner! The sunset view from the terrace is breathtaking and the fresh catch of the day was perfectly prepared. Will definitely return!</p>
                    </div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 gap-6">
          {/* Card 3: Head Chef Profile (Left) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Meet Our Head Chef</CardTitle>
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
                  <img 
                    src="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=200&h=300&fit=crop&auto=format&q=80"
                    alt="Head Chef"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>

                {/* Chef Bio (6x4 ratio - right side) */}
                <div className="flex-1">
                  <h4 className="font-semibold mb-2">Chef Carlos Rodriguez</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    With over 15 years of culinary experience across the Caribbean, Chef Carlos brings authentic flavors and innovative techniques to every dish. Trained in Michelin-starred kitchens in Europe, he returned to his Caribbean roots to celebrate local ingredients and traditions.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Meet Our Manager (Right) - similar to Chef but for Manager */}
          {((business as any).managerName || (ownerVerified && onEditManager)) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Meet Our Manager</CardTitle>
                  {ownerVerified && onEditManager && (
                    <Button variant="ghost" size="sm" onClick={onEditManager} data-testid="button-edit-manager">
                      <Pencil className="h-4 w-4 mr-1" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4">
                  <div className="w-24 h-36 flex-shrink-0">
                    <img 
                      src={(business as any).managerPhotoUrl || "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"}
                      alt="Restaurant Manager"
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold mb-2">{(business as any).managerName || "Restaurant Manager"}</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {(business as any).managerBio || "Our experienced manager ensures every guest receives exceptional service. With a passion for hospitality and attention to detail, they lead our team to create memorable dining experiences."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Extra Row for Updates if Manager is shown */}
        <div className="grid grid-cols-2 gap-6">
          {/* Card 5: Latest Updates & Promos (spans full if no manager, else left) */}
          <Card className={!((business as any).managerName || (ownerVerified && onEditManager)) ? "col-span-2" : ""}>
            <CardHeader>
              <CardTitle>Latest Updates & Deals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-primary/10 rounded-lg border-l-4 border-primary">
                <h4 className="font-medium text-sm mb-1">🎉 New Menu Launch</h4>
                <p className="text-xs text-muted-foreground">Try our new seasonal menu featuring fresh lobster and local catch specials!</p>
                <p className="text-xs text-primary font-medium mt-1">Available now</p>
              </div>

              <div className="p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                <h4 className="font-medium text-sm mb-1">🍤 Seafood Special</h4>
                <p className="text-xs text-muted-foreground">20% off all seafood dishes every Tuesday. Fresh catch of the day included!</p>
                <p className="text-xs text-green-600 font-medium mt-1">Every Tuesday</p>
              </div>

              <div className="p-3 bg-orange-50 rounded-lg border-l-4 border-orange-500">
                <h4 className="font-medium text-sm mb-1">🌅 Happy Hour</h4>
                <p className="text-xs text-muted-foreground">Sunset cocktails and appetizers at 30% off. Perfect for watching the Caribbean sunset!</p>
                <p className="text-xs text-orange-600 font-medium mt-1">5:00 PM - 7:00 PM daily</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mobile/Tablet Layout: Only Cards 1 & 4 visible before menu */}
      <div className="lg:hidden space-y-6">
        {/* Card 1: Restaurant Description */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>About Our Restaurant</CardTitle>
              {ownerVerified && onEditAbout && (
                <Button variant="ghost" size="sm" onClick={onEditAbout} data-testid="button-edit-about-mobile">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              {business.description || "Experience authentic Caribbean cuisine with a modern twist. Our chefs use only the freshest local ingredients, sourced from Bonaire's finest suppliers. Every dish tells a story of our island's rich culinary heritage, prepared with passion and served with pride."}
            </p>

            {/* Restaurant Categories */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <ChefHat className="h-4 w-4" />
                <h4 className="font-medium">Cuisine Type</h4>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">Caribbean</Badge>
                <Badge variant="secondary">Seafood</Badge>
                <Badge variant="secondary">Local Cuisine</Badge>
                <Badge variant="secondary">Fine Dining</Badge>
              </div>
            </div>

            {/* Opening Hours */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  <h4 className="font-medium">Opening Hours</h4>
                </div>
                {ownerVerified && onEditHours && (
                  <Button variant="ghost" size="sm" onClick={onEditHours} data-testid="button-edit-hours-mobile">
                    <Pencil className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                )}
              </div>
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

        {/* Card 4: Latest Updates & Promos */}
        <Card>
          <CardHeader>
            <CardTitle>Latest Updates & Deals</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-3 bg-primary/10 rounded-lg border-l-4 border-primary">
              <h4 className="font-medium text-sm mb-1">🎉 New Menu Launch</h4>
              <p className="text-xs text-muted-foreground">Try our new seasonal menu featuring fresh lobster and local catch specials!</p>
              <p className="text-xs text-primary font-medium mt-1">Available now</p>
            </div>

            <div className="p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
              <h4 className="font-medium text-sm mb-1">🍤 Seafood Special</h4>
              <p className="text-xs text-muted-foreground">20% off all seafood dishes every Tuesday. Fresh catch of the day included!</p>
              <p className="text-xs text-green-600 font-medium mt-1">Every Tuesday</p>
            </div>

            <div className="p-3 bg-orange-50 rounded-lg border-l-4 border-orange-500">
              <h4 className="font-medium text-sm mb-1">🌅 Happy Hour</h4>
              <p className="text-xs text-muted-foreground">Sunset cocktails and appetizers at 30% off. Perfect for watching the Caribbean sunset!</p>
              <p className="text-xs text-orange-600 font-medium mt-1">5:00 PM - 7:00 PM daily</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Available Order Types Banner */}
      {(() => {
        const orderTypes: { icon: any; label: string; available: boolean }[] = [
          { icon: Store, label: 'Dine-In', available: (business as any).hasTableReservation === true || (business as any).dineInEnabled === true },
          { icon: ShoppingBag, label: 'Takeout', available: (business as any).takeoutEnabled === true || (business as any).acceptsOrders === true },
          { icon: Gift, label: 'Gift', available: (business as any).giftsEnabled === true },
        ];
        const availableTypes = orderTypes.filter(t => t.available);
        
        if (availableTypes.length === 0) return null;
        
        return (
          <Card className="bg-gradient-to-r from-orange-50 to-amber-50 dark:from-orange-950/30 dark:to-amber-950/30 border-orange-200 dark:border-orange-800">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Order Options:</span>
                  {ownerVerified && onEditOrderTypes && (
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

      {/* Features & Amenities Section */}
      {(((business as any).features && (business as any).features.length > 0) || (ownerVerified && onEditFeatures)) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                <CardTitle>Features & Amenities</CardTitle>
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
            {(business as any).features && (business as any).features.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {(business as any).features.map((feature: string, index: number) => (
                  <Badge key={index} variant="secondary" className="flex items-center gap-1">
                    <CheckCircle className="h-3 w-3 text-green-500" />
                    {feature}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No features added yet.</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Special Offers Section */}
      <SpecialOfferSection
        businessId={business.id}
        businessType="RESTAURANT"
        isOwner={isOwner}
      />

      {/* Menu Section */}
      {(displayMenuItems.length > 0 || isOwner) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="h-5 w-5" />
                <CardTitle>Our Menu</CardTitle>
              </div>
              {ownerVerified && onAddListing && (
                <Button size="sm" onClick={onAddListing} data-testid="add-menu-item-btn">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Item
                </Button>
              )}
            </div>
            <CardDescription>
              Fresh, local ingredients prepared with passion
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
            <Tabs defaultValue={categories[0] || "all"} className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                {categories.map(category => (
                  <TabsTrigger 
                    key={category} 
                    value={category}
                    className="capitalize"
                  >
                    {category}
                  </TabsTrigger>
                ))}
              </TabsList>

              {categories.map(category => (
                <TabsContent key={category} value={category} className="mt-6">
                  <div className="grid gap-4">
                    {filteredMenuItems
                      .filter(item => item.category === category)
                      .map(item => (
                        <div 
                          key={item.id} 
                          className="restaurant-item border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
                          onClick={() => {
                            setSelectedMenuItem(item);
                            setShowMenuItemDetails(true);
                            setSelectedMenuItemSize("");
                            setSelectedModifiers([]);
                            setSpecialRequests("");
                            setPopupQuantity(1);
                          }}
                        >
                          <div className="flex gap-4">
                            <img 
                              src={item.image}
                              alt={item.name}
                              className="w-24 h-24 rounded-lg object-cover flex-shrink-0"
                              loading="lazy"
                              onError={(e) => {
                                const target = e.target as HTMLImageElement;
                                target.src = 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=400&fit=crop&auto=format&q=80';
                              }}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between">
                                <div className="flex-1">
                                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                                    <h3 className="font-semibold text-lg">{item.name}</h3>
                                    {(item.popular || item.isPopular) && (
                                      <Badge className="text-xs bg-amber-500 hover:bg-amber-600 text-white">
                                        Popular
                                      </Badge>
                                    )}
                                    {item.isSeasonal && (
                                      <Badge className="text-xs bg-orange-500 hover:bg-orange-600 text-white">
                                        Seasonal
                                      </Badge>
                                    )}
                                    {item.isSpecial && (
                                      <Badge className="text-xs bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-600 hover:to-yellow-500 text-white">
                                        Chef's Special
                                      </Badge>
                                    )}
                                    {isManualMode(item.quantityMode) && item.availableQuantity !== null && item.availableQuantity !== undefined && item.availableQuantity <= 5 && item.availableQuantity > 0 && (
                                      <Badge variant="outline" className="text-xs text-orange-600 border-orange-600">
                                        Only {item.availableQuantity} left
                                      </Badge>
                                    )}
                                    {isManualMode(item.quantityMode) && item.availableQuantity === 0 && (
                                      <Badge variant="destructive" className="text-xs">
                                        Sold Out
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
                                <div className="text-right flex-shrink-0 ml-4">
                                  <span className="text-xl font-bold">${item.price}</span>
                                  <div className="flex items-center gap-2 mt-2">
                                    {isManualMode(item.quantityMode) && item.availableQuantity === 0 ? (
                                      <Button size="sm" disabled variant="outline">
                                        Sold Out
                                      </Button>
                                    ) : cart[item.id]?.quantity ? (
                                      <div className="flex items-center gap-2">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={(e) => { e.stopPropagation(); updateCart(item.id, -1); }}
                                        >
                                          <Minus className="h-3 w-3" />
                                        </Button>
                                        <span className="w-8 text-center text-sm font-medium">
                                          {cart[item.id]?.quantity || 0}
                                        </span>
                                        <Button
                                          size="sm"
                                          variant="outline"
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
                                          // Open popup instead of adding directly to cart
                                          setSelectedMenuItem(item);
                                          setSelectedMenuItemSize("");
                                          setSelectedModifiers([]);
                                          setPopupQuantity(1);
                                          setSpecialRequests("");
                                          setShowMenuItemDetails(true);
                                        }}
                                      >
                                        Add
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
                                  checked={(item as any).isAvailable !== false}
                                  onCheckedChange={(checked) => {
                                    toggleAvailabilityMutation.mutate({ menuItemId: item.id, isAvailable: checked });
                                  }}
                                />
                                <span className="text-xs text-muted-foreground">
                                  {(item as any).isAvailable !== false ? "Available" : "Unavailable"}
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
                                      category: item.category,
                                      imageUrl: item.image,
                                      isAvailable: (item as any).isAvailable ?? true,
                                      dietaryTags: item.dietary || [],
                                      isSeasonal: item.isSeasonal,
                                      isSpecial: item.isSpecial,
                                      sizeKidsAvailable: item.sizeKidsAvailable,
                                      sizeSmallAvailable: item.sizeSmallAvailable,
                                      sizeLargeAvailable: item.sizeLargeAvailable,
                                      budgetEligible: (item as any).budgetEligible,
                                      itemType: (item as any).itemType,
                                      preparationTime: (item as any).preparationTime,
                                      calories: (item as any).calories,
                                      spiceLevel: (item as any).spiceLevel,
                                      allergens: (item as any).allergens,
                                      ingredients: (item as any).ingredients,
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
                      ))}
                  </div>
                </TabsContent>
              ))}
            </Tabs>
          </CardContent>
        </Card>
      )}

      {ownerVerified && (
        <Dialog open={showEditMenuItemDialog} onOpenChange={setShowEditMenuItemDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Menu Item</DialogTitle>
            </DialogHeader>
            <MenuItemUploadForm
              businessId={business.id}
              editItem={editingMenuItem}
              onSuccess={() => {
                setShowEditMenuItemDialog(false);
                setEditingMenuItem(null);
              }}
            />
          </DialogContent>
        </Dialog>
      )}

      {ownerVerified && (
        <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Menu Item</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete this menu item? This action cannot be undone.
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

      {/* Chef & Manager Cards */}
      <div className="hidden lg:block space-y-6">
        <div className="grid grid-cols-2 gap-6">
          {/* Card 3: Head Chef Profile (Left) */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Meet Our Head Chef</CardTitle>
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
                  <img 
                    src="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=200&h=300&fit=crop&auto=format&q=80"
                    alt="Head Chef"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>

                {/* Chef Bio (6x4 ratio - right side) */}
                <div className="flex-1">
                  <h4 className="font-semibold mb-2">Chef Carlos Rodriguez</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    With over 15 years of culinary experience across the Caribbean, Chef Carlos brings authentic flavors and innovative techniques to every dish. Trained in Michelin-starred kitchens in Europe, he returned to his Caribbean roots to celebrate local ingredients and traditions.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Meet Our Manager (Right) - similar to Chef but for Manager */}
          {((business as any).managerName || (ownerVerified && onEditManager)) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Meet Our Manager</CardTitle>
                  {ownerVerified && onEditManager && (
                    <Button variant="ghost" size="sm" onClick={onEditManager} data-testid="button-edit-manager">
                      <Pencil className="h-4 w-4 mr-1" />
                      <span className="hidden sm:inline">Edit</span>
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4">
                  <div className="w-24 h-36 flex-shrink-0">
                    <img 
                      src={(business as any).managerPhotoUrl || "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"}
                      alt="Restaurant Manager"
                      className="w-full h-full object-cover rounded-lg"
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold mb-2">{(business as any).managerName || "Restaurant Manager"}</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {(business as any).managerBio || "Our experienced manager ensures every guest receives exceptional service. With a passion for hospitality and attention to detail, they lead our team to create memorable dining experiences."}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Extra Row for Updates if Manager is shown */}
        <div className="grid grid-cols-2 gap-6">
          {/* Card 5: Latest Updates & Promos (spans full if no manager, else left) */}
          <Card className={!((business as any).managerName || (ownerVerified && onEditManager)) ? "col-span-2" : ""}>
            <CardHeader>
              <CardTitle>Latest Updates & Deals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 bg-primary/10 rounded-lg border-l-4 border-primary">
                <h4 className="font-medium text-sm mb-1">🎉 New Menu Launch</h4>
                <p className="text-xs text-muted-foreground">Try our new seasonal menu featuring fresh lobster and local catch specials!</p>
                <p className="text-xs text-primary font-medium mt-1">Available now</p>
              </div>

              <div className="p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                <h4 className="font-medium text-sm mb-1">🍤 Seafood Special</h4>
                <p className="text-xs text-muted-foreground">20% off all seafood dishes every Tuesday. Fresh catch of the day included!</p>
                <p className="text-xs text-green-600 font-medium mt-1">Every Tuesday</p>
              </div>

              <div className="p-3 bg-orange-50 rounded-lg border-l-4 border-orange-500">
                <h4 className="font-medium text-sm mb-1">🌅 Happy Hour</h4>
                <p className="text-xs text-muted-foreground">Sunset cocktails and appetizers at 30% off. Perfect for watching the Caribbean sunset!</p>
                <p className="text-xs text-orange-600 font-medium mt-1">5:00 PM - 7:00 PM daily</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Mobile/Tablet Chef/Manager Cards */}
      <div className="lg:hidden space-y-6">
        {/* Card 3: Head Chef Profile (Mobile) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Meet Our Head Chef</CardTitle>
              {ownerVerified && onEditChef && (
                <Button variant="ghost" size="sm" onClick={onEditChef} data-testid="button-edit-chef-mobile">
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
                <img 
                  src="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=200&h=300&fit=crop&auto=format&q=80"
                  alt="Head Chef"
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>

              {/* Chef Bio (6x4 ratio - right side) */}
              <div className="flex-1">
                <h4 className="font-semibold mb-2">Chef Carlos Rodriguez</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  With over 15 years of culinary experience across the Caribbean, Chef Carlos brings authentic flavors and innovative techniques to every dish. Trained in Michelin-starred kitchens in Europe, he returned to his Caribbean roots to celebrate local ingredients and traditions.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Meet Our Manager (Mobile) */}
        {((business as any).managerName || (ownerVerified && onEditManager)) && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Meet Our Manager</CardTitle>
                {ownerVerified && onEditManager && (
                  <Button variant="ghost" size="sm" onClick={onEditManager} data-testid="button-edit-manager-mobile">
                    <Pencil className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <div className="w-24 h-36 flex-shrink-0">
                  <img 
                    src={(business as any).managerPhotoUrl || "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"}
                    alt="Restaurant Manager"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold mb-2">{(business as any).managerName || "Restaurant Manager"}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {(business as any).managerBio || "Our experienced manager ensures every guest receives exceptional service. With a passion for hospitality and attention to detail, they lead our team to create memorable dining experiences."}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Photo Gallery */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Photo Gallery</CardTitle>
              <CardDescription>
                See what makes our restaurant special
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
        </CardContent>
      </Card>

      {/* Mobile/Tablet Cards - Cards 2 & 3 appear here on smaller screens */}
      <div className="lg:hidden space-y-6">
        {/* Card 2: Location & Reviews (Mobile) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Location & Reviews</CardTitle>
              {ownerVerified && onEditContact && (
                <Button variant="ghost" size="sm" onClick={onEditContact} data-testid="button-edit-contact-mobile">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Location Info */}
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
              <div>
                <p className="text-sm font-medium">{business.address}</p>
                <p className="text-xs text-muted-foreground">Bonaire, Caribbean Netherlands</p>
              </div>
              <Button size="sm" variant="outline">
                <MapPin className="h-4 w-4 mr-1" />
                View Map
              </Button>
            </div>

            {/* Top 3 Reviews */}
            <div className="space-y-3">
              <h4 className="text-sm font-medium">Recent Reviews</h4>

              <div className="space-y-2">
                <div className="p-2 bg-muted/30 rounded">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <span className="text-xs font-medium">Maria K.</span>
                  </div>
                  <p className="text-xs text-muted-foreground">"Amazing seafood and great atmosphere!"</p>
                </div>

                <div className="p-2 bg-muted/30 rounded">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                    <span className="text-xs font-medium">John D.</span>
                  </div>
                  <p className="text-xs text-muted-foreground">"Perfect for a romantic dinner!"</p>
                </div>

                <div className="p-2 bg-muted/30 rounded">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="flex">
                      {[1,2,3,4].map(star => (
                        <Star key={star} className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                      ))}
                      <Star className="h-3 w-3 text-gray-300" />
                    </div>
                    <span className="text-xs font-medium">Sarah L.</span>
                  </div>
                  <p className="text-xs text-muted-foreground">"Good food, nice location."</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Head Chef Profile (Mobile) */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Meet Our Head Chef</CardTitle>
              {ownerVerified && onEditChef && (
                <Button variant="ghost" size="sm" onClick={onEditChef} data-testid="button-edit-chef-mobile">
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
                <img 
                  src="https://images.unsplash.com/photo-1583394838336-acd977736f90?w=200&h=300&fit=crop&auto=format&q=80"
                  alt="Head Chef"
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>

              {/* Chef Bio (6x4 ratio - right side) */}
              <div className="flex-1">
                <h4 className="font-semibold mb-2">Chef Carlos Rodriguez</h4>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  With over 15 years of culinary experience across the Caribbean, Chef Carlos brings authentic flavors and innovative techniques to every dish. Trained in Michelin-starred kitchens in Europe, he returned to his Caribbean roots to celebrate local ingredients and traditions.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Meet Our Manager (Mobile) */}
        {((business as any).managerName || (ownerVerified && onEditManager)) && (
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Meet Our Manager</CardTitle>
                {ownerVerified && onEditManager && (
                  <Button variant="ghost" size="sm" onClick={onEditManager} data-testid="button-edit-manager-mobile">
                    <Pencil className="h-4 w-4 mr-1" />
                    <span className="hidden sm:inline">Edit</span>
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <div className="w-24 h-36 flex-shrink-0">
                  <img 
                    src={(business as any).managerPhotoUrl || "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"}
                    alt="Restaurant Manager"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
                <div className="flex-1">
                  <h4 className="font-semibold mb-2">{(business as any).managerName || "Restaurant Manager"}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {(business as any).managerBio || "Our experienced manager ensures every guest receives exceptional service. With a passion for hospitality and attention to detail, they lead our team to create memorable dining experiences."}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Customer Reviews - Mobile Only (hidden on tablet/desktop as it's combined in Location & Reviews) */}
      <Card className="md:hidden">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Customer Reviews</CardTitle>
              <CardDescription>
                What our guests are saying
              </CardDescription>
            </div>
            {user && (
              <Button 
                size="sm" 
                onClick={() => setShowReviewForm(true)}
                data-testid="button-write-review"
              >
                <Star className="h-4 w-4 mr-2" />
                Write a Review
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">MK</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">Maria K.</span>
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">2 days ago</p>
                  <p className="text-sm">Amazing seafood and great atmosphere! The lobster special was incredible and the service was outstanding. Highly recommend for a special dinner.</p>
                </div>
              </div>
            </div>

            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">JD</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">John D.</span>
                    <div className="flex">
                      {[1,2,3,4].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                      <Star className="h-4 w-4 text-gray-300" />
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">1 week ago</p>
                  <p className="text-sm">Good food and nice location. The paella was delicious but took a bit longer than expected. Overall a pleasant experience.</p>
                </div>
              </div>
            </div>

            <div className="border-b pb-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-primary">SL</span>
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium">Sarah L.</span>
                    <div className="flex">
                      {[1,2,3,4,5].map(star => (
                        <Star key={star} className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground mb-1">2 weeks ago</p>
                  <p className="text-sm">Perfect for a romantic dinner! The sunset view from the terrace is breathtaking and the fresh catch of the day was perfectly prepared. Will definitely return!</p>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Menu Item Details Dialog */}
      <Dialog open={showMenuItemDetails} onOpenChange={setShowMenuItemDetails}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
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
                    <h3 className="font-semibold mb-2 text-foreground">Description</h3>
                    <p className="text-muted-foreground">{selectedMenuItem.description}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">Price</h4>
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
                          <h4 className="font-medium text-sm text-foreground mb-2">Dietary Info</h4>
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
                          Select Size <span className="text-red-500">*</span>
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
                        Customize Your Order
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
                                        +${priceAdjustment.toFixed(2)}
                                      </span>
                                    )}
                                    {priceAdjustment < 0 && (
                                      <span className="text-sm text-green-600 font-medium">
                                        -${Math.abs(priceAdjustment).toFixed(2)}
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
                              {m.name} {m.price > 0 && `+$${m.price.toFixed(2)}`}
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
                      Add to Wishlist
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
                      Send as Gift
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
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden bg-background text-foreground border p-0">
          <GalleryContent 
            photos={photoGallery} 
            selectedIndex={selectedPhotoIndex}
            isOpen={showPhotoGallery}
          />
        </DialogContent>
      </Dialog>

      {/* Video Popup Dialog */}
      <Dialog open={showVideoPopup} onOpenChange={setShowVideoPopup}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden bg-background text-foreground border p-0">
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
        <DialogContent className="max-w-2xl bg-background text-foreground border">
          <DialogHeader>
            <DialogTitle className="text-xl text-foreground font-bold">
              Write a Review for {business.name}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            {/* Star Rating */}
            <div>
              <label className="text-sm font-medium mb-2 block">Rating</label>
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
              <label className="text-sm font-medium mb-2 block">Your Review</label>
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
                {submitReviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Checkout Wizard with 4-Tab Structure */}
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
        }}
        isBusinessPOS={false}
        userWalletBalance={typeof user?.walletBalance === 'string' ? parseFloat(user.walletBalance) : (user?.walletBalance ?? 0)}
      />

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