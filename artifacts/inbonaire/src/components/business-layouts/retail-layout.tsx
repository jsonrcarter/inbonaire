import React, { useState, useEffect } from "react";
import { formatCurrency } from "@/lib/utils/currency";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCartStore } from "@/lib/cart-store";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { BusinessSwitchWarning } from "@/components/business-switch-warning";
import { 
  Package, 
  Search, 
  Filter, 
  Grid3X3, 
  List,
  Heart,
  Star,
  ShoppingCart,
  Plus,
  Eye,
  MapPin,
  Clock,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Settings,
  FileText,
  Image,
  DollarSign,
  PlusCircle,
  Phone,
  Globe,
  ChevronDown,
  Lock,
  Mail,
  User,
  Users,
  Store,
  ShoppingBag,
  Gift,
  X,
  Trash2,
  ShieldAlert,
  Sparkles,
  Palmtree
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordVerificationModal } from "@/components/profile-editors";
import { ProductDetailsPopup } from "@/components/product-details-popup";
import { FullscreenGalleryPopup } from "@/components/fullscreen-gallery-popup";
import { PremiumTag } from "@/components/premium-tag";
import { SpecialOfferSection } from "@/components/special-offer-section";
import { GoogleMapsButton } from "@/components/google-maps-button";
import { LowStockBadge } from "@/components/low-stock-badge";
import { SortOptionsDropdown, SortOption, applySorting } from "@/components/sort-options";

interface ProductCategory {
  id: number;
  businessId: number;
  name: string;
  displayOrder: number;
  isAgeRestricted: boolean;
  minimumAge: number;
  createdAt: string;
  updatedAt: string;
}

interface Product {
  id: number;
  businessId: number;
  name: string;
  description: string;
  basePrice: number;
  images: string[];
  imageUrl?: string | null;
  thumbnailUrl?: string | null;
  category: string;
  productCategoryId?: number | null;
  inStock: boolean;
  stockQuantity: number;
  rating?: number;
  reviewCount?: number;
  sizes?: { name: string; price: number; inStock: boolean }[];
  tags?: string[];
  sku?: string;
  weight?: string;
  dimensions?: string;
  specifications?: { [key: string]: string };
  isSpecial?: boolean;
  isPopular?: boolean;
  price?: string;
  image?: string;
  variants?: { imageUrls?: string[] };
}

interface RetailLayoutProps {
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
    priceRange?: string;
    isPremium?: boolean;
    latitude?: number;
    longitude?: number;
    operatingHours?: Record<string, { open: string; close: string; closed?: boolean }>;
    managerName?: string;
    managerBio?: string;
    managerPhotoUrl?: string;
    galleryImages?: string[];
    dineInEnabled?: boolean;
    takeoutEnabled?: boolean;
    deliveryEnabled?: boolean;
    giftsEnabled?: boolean;
    pickupEnabled?: boolean;
    keyFeatures?: string[];
    vacationInfo?: {
      isOnVacation: boolean;
      returnDate?: string | null;
      vacationMessage?: string | null;
    };
  };
  products?: Product[];
  onAddToCart?: (product: Product) => void;
  onAddToWishlist?: (product: Product) => void;
  isWishlistPending?: boolean;
  isOwner?: boolean;
  onEditAbout?: () => void;
  onEditContact?: () => void;
  onEditHours?: () => void;
  onEditGallery?: () => void;
  onAddListing?: () => void;
  onEditHero?: () => void;
  onEditOrderTypes?: () => void;
  onEditPriceRange?: () => void;
  onEditLocation?: () => void;
  onEditLogo?: () => void;
  onEditManager?: () => void;
  onEditFeatures?: () => void;
  tabsEnabled?: boolean;
  onStartTab?: () => void;
  deals?: Array<{ id: number; title: string; description?: string; validUntil?: string; color?: string }>;
  happyHours?: Array<{ id: number; title: string; description?: string; startTime?: string; endTime?: string; discountPercentage?: number }>;
  challenges?: Array<{ id: number; title: string; description?: string; endDate?: string | Date; prizeDescription?: string }>;
}

export function RetailLayout({ 
  business, 
  products = [],
  onAddToCart,
  onAddToWishlist,
  isWishlistPending = false,
  isOwner = false,
  onEditAbout,
  onEditContact,
  onEditHours,
  onEditGallery,
  onAddListing,
  onEditHero,
  onEditOrderTypes,
  onEditPriceRange,
  onEditLocation,
  onEditLogo,
  onEditManager,
  onEditFeatures,
  tabsEnabled,
  onStartTab,
  deals = [],
  happyHours = [],
  challenges = []
}: RetailLayoutProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const cartStore = useCartStore();
  const [searchTerm, setSearchTerm] = useState("");
  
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

  // Query for product categories (max 4 per business)
  const { data: productCategories = [] } = useQuery<ProductCategory[]>({
    queryKey: ['/api/business', business.id, 'product-categories'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business.id}/product-categories`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business.id
  });

  // Category inline editing state
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");

  // Create category mutation
  const createCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest('POST', `/api/business/${business.id}/product-categories`, { name });
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'product-categories'] });
      setIsAddingCategory(false);
      setNewCategoryName("");
      toast({ title: "Category created", description: "New product category added successfully" });
    },
    onError: (error: any) => {
      const message = error?.message || "Failed to create category";
      toast({ title: "Error", description: message, variant: "destructive" });
    }
  });

  // Update category mutation
  const updateCategoryMutation = useMutation({
    mutationFn: async (data: { id: number; name?: string; isAgeRestricted?: boolean; minimumAge?: number }) => {
      const { id, ...payload } = data;
      const res = await apiRequest('PUT', `/api/business/${business.id}/product-categories/${id}`, payload);
      return res;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'product-categories'] });
      setEditingCategoryId(null);
      setEditingCategoryName("");
      toast({ title: "Category updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update category", variant: "destructive" });
    }
  });

  // Delete category mutation
  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/business/${business.id}/product-categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'product-categories'] });
      if (selectedCategory !== "all") setSelectedCategory("all");
      toast({ title: "Category deleted", description: "Category removed and products unassigned" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete category", variant: "destructive" });
    }
  });

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isProductPopupOpen, setIsProductPopupOpen] = useState(false);
  const [showPhotoGallery, setShowPhotoGallery] = useState(false);
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const productsPerPage = 12;
  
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

  // Build categories array from product categories API
  // "all" always first, then custom categories from database
  const categories = productCategories;
  
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.description.toLowerCase().includes(searchTerm.toLowerCase());
    // Support both legacy category field and new productCategoryId
    let matchesCategory = selectedCategory === "all";
    if (!matchesCategory && selectedCategory.startsWith("cat_")) {
      const categoryId = parseInt(selectedCategory.replace("cat_", ""));
      matchesCategory = product.productCategoryId === categoryId;
    } else if (!matchesCategory) {
      matchesCategory = product.category === selectedCategory;
    }
    return matchesSearch && matchesCategory;
  });

  // Reset pagination when filters change
  useEffect(() => {
    setCurrentPage(0);
  }, [searchTerm, selectedCategory]);

  // Pagination logic
  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  
  // Clamp currentPage if it exceeds totalPages
  const clampedPage = Math.min(currentPage, Math.max(0, totalPages - 1));
  const paginatedProducts = filteredProducts.slice(
    clampedPage * productsPerPage,
    (clampedPage + 1) * productsPerPage
  );

  // Update currentPage if it was clamped
  useEffect(() => {
    if (clampedPage !== currentPage && totalPages > 0) {
      setCurrentPage(clampedPage);
    }
  }, [clampedPage, currentPage, totalPages]);

  const handleNextPage = () => {
    if (currentPage < totalPages - 1) {
      setCurrentPage(currentPage + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 0) {
      setCurrentPage(currentPage - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Open Google Maps with business location
  const handleViewOnMaps = () => {
    if (!business.latitude || !business.longitude) {
      toast({
        title: t('businessProfile.locationNotAvailable', 'Location not available'),
        description: t('businessProfile.missingCoordinates', 'Business coordinates are not set.'),
        variant: "destructive"
      });
      return;
    }
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${business.latitude},${business.longitude}`;
    window.open(mapsUrl, '_blank');
  };

  // Use real new products data (is_special or recent)
  const displayNewProducts = products.filter(p => p.isSpecial || p.isPopular).slice(0, 8);

  const handleProductClick = (product: Product) => {
    setSelectedProduct(product);
    setIsProductPopupOpen(true);
  };

  const handleAddToCart = (productId: number, size?: string, quantity?: number, giftRecipient?: number) => {
    const product = products.find(p => p.id === productId);
    if (product && onAddToCart) {
      handleAddToCartWithWarning(() => {
        const legacyProduct = {
          ...product,
          price: product.price || product.basePrice.toString(),
          image: product.image || product.images?.[0] || ""
        };
        onAddToCart(legacyProduct);
      });
    }
  };

  const getDisplayPrice = (product: Product) => {
    return product.price || `${product.basePrice || 0}`;
  };

  const getDisplayImage = (product: Product, preferThumbnail = false) => {
    if (preferThumbnail && product.thumbnailUrl) return product.thumbnailUrl;
    return product.imageUrl || product.image || product.images?.[0] || product.variants?.imageUrls?.[0] || '';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Banner + Logo Wrapper */}
      <div className="relative pb-12 sm:pb-14 md:pb-16">
        {/* Hero Banner */}
        <div className="relative h-32 md:h-40 rounded-xl overflow-hidden group">
          <div className="absolute inset-0 bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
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

      {/* Mobile-Responsive Sections Container */}
      <div className="flex flex-col">
        {/* Special Offers Section - Order 1 on mobile */}
        <div className="order-1 sm:order-2">
          <SpecialOfferSection
            businessId={business.id}
            businessName={business.name}
            businessType="SHOP"
            isOwner={isOwner}
          />
        </div>

        {/* Latest Updates & Deals - Order 2 on mobile (between Special Offers and Products) */}
        <div className="order-2 sm:order-8 mt-6">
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
                products.length > 0 ? (
                  <div>
                    <p className="text-sm font-medium mb-3">{t('businessProfile.recentlyAdded', 'Recently Added')}</p>
                    {products.slice(-3).reverse().map((prod) => (
                      <div key={`prod-new-${prod.id}`} className="flex items-center gap-3 p-2 rounded-lg hover:bg-muted/50 transition-colors">
                        {(prod.thumbnailUrl || prod.imageUrl || prod.images?.[0]) && (
                          <img src={prod.thumbnailUrl || prod.imageUrl || prod.images?.[0]} alt={prod.name} className="w-10 h-10 rounded-md object-cover flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{prod.name}</p>
                          <p className="text-xs text-muted-foreground">{formatCurrency(prod.basePrice || prod.price || 0)}</p>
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

        {/* New Products Card - Order 3 on mobile */}
        {displayNewProducts.length > 0 && (
          <div className="order-4 sm:order-3 mt-6">
            <Card>
              <CardHeader>
                <CardTitle>{t('businessProfile.ourProducts', 'New Products')}</CardTitle>
                <CardDescription>
                  {t('businessProfile.latestArrivals', 'Check out our latest arrivals')}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {/* Horizontal Scroll Container - 50% smaller thumbnails */}
                <div className="overflow-x-auto pb-2">
                  <div className="flex gap-3 w-max">
                    {displayNewProducts.map((product) => (
                      <div
                        key={product.id}
                        className="flex-shrink-0 w-40 cursor-pointer hover:scale-105 transition-transform"
                      >
                        <div className="w-40 h-40 rounded-lg overflow-hidden mb-2">
                          <img 
                            src={getDisplayImage(product, true)}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <h4 className="font-medium text-sm mb-1 line-clamp-1">{product.name}</h4>
                        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{product.description}</p>
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-bold text-primary text-sm">{formatCurrency(getDisplayPrice(product))}</span>
                          <Button 
                            size="sm" 
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            onClick={() => {
                              if (onAddToCart) {
                                handleAddToCartWithWarning(() => {
                                  const legacyProduct = {
                                    ...product,
                                    price: product.price || product.basePrice.toString(),
                                    image: product.image || product.images?.[0] || ""
                                  };
                                  onAddToCart(legacyProduct);
                                });
                              }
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
          </div>
        )}

        {/* Search Bar - Order 3 on mobile */}
        <div className="order-5 sm:order-4 mt-6">
          <Card>
            <CardContent className="p-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input
                  placeholder="Search for items"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 h-12 text-base"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Products Section with Filters - Order 4 on mobile */}
        <div className="order-6 sm:order-5 mt-6">
          <div className="space-y-4">
            {/* Category Tabs */}
            <div className="flex justify-center items-center w-full">
              <div className="flex border rounded-lg overflow-hidden bg-background">
                {/* All Products tab (always visible) */}
                <button
                  onClick={() => setSelectedCategory("all")}
                  type="button"
                  className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    selectedCategory === "all" 
                    ? "bg-yellow-500 text-white" 
                    : "bg-white text-gray-700 hover:bg-yellow-50"
                  }`}
                >
                  {t('businessProfile.allProducts', 'All Products')}
                </button>
                
                {/* Custom category tabs */}
                {categories.map((cat) => (
                  <div key={cat.id} className="flex items-center border-l">
                    {editingCategoryId === cat.id ? (
                      <div className="flex items-center gap-1 p-1 bg-white">
                        <Input
                          value={editingCategoryName}
                          onChange={(e) => setEditingCategoryName(e.target.value)}
                          className="h-8 w-28 text-sm"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              updateCategoryMutation.mutate({ id: cat.id, name: editingCategoryName });
                            } else if (e.key === 'Escape') {
                              setEditingCategoryId(null);
                            }
                          }}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => updateCategoryMutation.mutate({ id: cat.id, name: editingCategoryName })}
                          disabled={updateCategoryMutation.isPending}
                        >
                          <CheckCircle className="h-4 w-4 text-green-600" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={() => setEditingCategoryId(null)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center">
                        <button
                          onClick={() => setSelectedCategory(`cat_${cat.id}`)}
                          type="button"
                          className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-1 ${
                            selectedCategory === `cat_${cat.id}`
                            ? "bg-yellow-500 text-white"
                            : "bg-white text-gray-700 hover:bg-yellow-50"
                          }`}
                        >
                          {cat.name}
                          {cat.isAgeRestricted && (
                            <ShieldAlert className="h-3 w-3 text-amber-500" />
                          )}
                        </button>
                        {isOwner && (
                          <div className="flex items-center pr-1 bg-white border-l">
                            <Button
                              variant="ghost"
                              size="sm"
                              className={`h-8 w-8 p-0 ${cat.isAgeRestricted ? 'text-amber-500' : 'text-muted-foreground hover:text-amber-500'}`}
                              title={cat.isAgeRestricted ? `Age restricted (${cat.minimumAge || 18}+) - click to remove` : 'Mark as age-restricted category'}
                              onClick={() => updateCategoryMutation.mutate({ 
                                id: cat.id, 
                                isAgeRestricted: !cat.isAgeRestricted,
                                minimumAge: cat.minimumAge || 18
                              })}
                            >
                              <ShieldAlert className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 hover:text-yellow-600"
                              onClick={() => {
                                setEditingCategoryId(cat.id);
                                setEditingCategoryName(cat.name);
                              }}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 text-red-500 hover:text-red-700"
                              onClick={() => deleteCategoryMutation.mutate(cat.id)}
                              disabled={deleteCategoryMutation.isPending}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Add new category button (owner only, max 4) */}
              {isOwner && categories.length < 4 && (
                <div className="ml-2">
                  {isAddingCategory ? (
                    <div className="flex items-center gap-1 bg-background p-1 border rounded-lg">
                      <Input
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        placeholder="Name"
                        className="h-8 w-28 text-sm"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newCategoryName.trim()) {
                            createCategoryMutation.mutate(newCategoryName.trim());
                          } else if (e.key === 'Escape') {
                            setIsAddingCategory(false);
                            setNewCategoryName("");
                          }
                        }}
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => {
                          if (newCategoryName.trim()) {
                            createCategoryMutation.mutate(newCategoryName.trim());
                          }
                        }}
                        disabled={createCategoryMutation.isPending || !newCategoryName.trim()}
                      >
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => setIsAddingCategory(false)}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsAddingCategory(true)}
                      className="h-10 px-3 bg-white"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      {t('businessProfile.addCategory', 'Add Category')}
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center justify-between">
              <div className="flex border rounded">
                <Button
                  variant={viewMode === "grid" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("grid")}
                >
                  <Grid3X3 className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("list")}
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
              {isOwner && onAddListing && (
                <Button size="sm" onClick={onAddListing} data-testid="add-product-btn">
                  <Plus className="h-4 w-4 mr-1" />
                  {t('businessProfile.addProduct', 'Add Product')}
                </Button>
              )}
            </div>
            
            <div className="flex items-center">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Package className="h-5 w-5" />
                {filteredProducts.length} {filteredProducts.length === 1 ? 'Product' : 'Products'}
              </h2>
            </div>

            {viewMode === "grid" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-2">
                {paginatedProducts.map(product => (
                  <Card key={product.id} className="retail-item overflow-hidden cursor-pointer aspect-[2/3]" onClick={() => handleProductClick(product)}>
                    {/* Image zone — fixed 60% of card height */}
                    {(() => {
                      const isOutOfStock = !product.inStock || product.stockQuantity === 0;
                      return (
                        <>
                    <div className="h-[60%] flex-shrink-0 relative bg-muted overflow-hidden">
                      <div className="absolute inset-0 flex items-center justify-center">
                        <ShoppingBag className="h-8 w-8 text-muted-foreground opacity-25" />
                      </div>
                      <img
                        src={getDisplayImage(product, true)}
                        alt={product.name}
                        className="absolute inset-0 w-full h-full object-cover transition-transform hover:scale-105"
                        loading="lazy"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                      {isOutOfStock && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                          <Badge variant="destructive" className="text-[10px] px-1">{t('businessProfile.outOfStock', 'Out of Stock')}</Badge>
                        </div>
                      )}
                      <div className="absolute top-1 right-1 flex gap-1">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="opacity-80 hover:opacity-100 h-6 w-6 p-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAddToWishlist?.(product);
                          }}
                        >
                          <Heart className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    {/* Content zone — fixed 40% of card height */}
                    <CardContent className="h-[40%] flex-shrink-0 p-2 flex flex-col overflow-hidden">
                      <h3 className="font-medium text-xs line-clamp-1 min-w-0">{product.name}</h3>
                      <div className="mt-auto flex items-center justify-between gap-1 min-w-0 overflow-hidden">
                        <div className="flex items-center gap-0.5 min-w-0 overflow-hidden">
                          <span className="font-bold text-xs leading-tight flex-shrink-0">{formatCurrency(getDisplayPrice(product))}</span>
                          {product.rating && (
                            <div className="flex items-center gap-0.5 shrink-0">
                              <Star className="h-2.5 w-2.5 fill-yellow-400 text-yellow-400" />
                              <span className="text-[10px]">{product.rating}</span>
                            </div>
                          )}
                        </div>
                        <Button
                          size="icon"
                          className="h-7 w-7 shrink-0"
                          disabled={isOutOfStock}
                          aria-label={t('businessProfile.addToCart', 'Add to Cart')}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAddToCart(product.id);
                          }}
                        >
                          <ShoppingCart className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <div className="overflow-hidden flex-shrink-0">
                        {(product.inStock && product.stockQuantity !== 0) ? (
                          product.stockQuantity <= 5 ? (
                            <LowStockBadge stock={product.stockQuantity} threshold={5} />
                          ) : (
                            <p className="text-[10px] text-green-600">{t('businessProfile.inStock', 'In Stock')}</p>
                          )
                        ) : null}
                      </div>
                    </CardContent>
                        </>
                      );
                    })()}
                  </Card>
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {paginatedProducts.map(product => (
                  <Card key={product.id} className="retail-item cursor-pointer hover:shadow-md transition-shadow overflow-hidden" onClick={() => handleProductClick(product)}>
                    <CardContent className="p-3">
                      {(() => {
                        const isOutOfStock = !product.inStock || product.stockQuantity === 0;
                        return (
                      <div className="flex gap-3">
                        <div className="w-20 h-20 relative flex-shrink-0">
                          <img 
                            src={getDisplayImage(product, true)}
                            alt={product.name}
                            className="w-full h-full object-cover rounded transition-transform hover:scale-105"
                            loading="lazy"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          {isOutOfStock && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded">
                              <Badge variant="destructive" className="text-[10px] px-1">{t('businessProfile.outOfStock', 'Out of Stock')}</Badge>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 overflow-hidden">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h3 className="font-medium text-sm mb-0.5 line-clamp-1">{product.name}</h3>
                              <p className="text-xs text-muted-foreground mb-1 line-clamp-2">
                                {product.description}
                              </p>
                              {product.tags && (
                                <div className="flex gap-1 mb-1 flex-wrap">
                                  {product.tags.slice(0, 2).map(tag => (
                                    <Badge key={tag} variant="outline" className="text-[10px]">
                                      {tag}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-bold text-base">{formatCurrency(getDisplayPrice(product))}</span>
                                {product.rating && (
                                  <div className="flex items-center gap-0.5">
                                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                                    <span className="text-xs">{product.rating}</span>
                                  </div>
                                )}
                                {(!product.inStock || product.stockQuantity === 0) ? (
                                  <Badge variant="destructive" className="text-[10px]">
                                    {t('businessProfile.outOfStock', 'Out of Stock')}
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-green-600 text-[10px]">
                                    {t('businessProfile.inStock', 'In Stock')}
                                  </Badge>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col gap-1 ml-2 flex-shrink-0">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onAddToWishlist?.(product);
                                }}
                              >
                                <Heart className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProductClick(product);
                                }}
                              >
                                <Eye className="h-4 w-4 mr-1" />
                                {t('businessProfile.viewDetails', 'View')}
                              </Button>
                              <Button
                                size="sm"
                                disabled={isOutOfStock}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleAddToCart(product.id);
                                }}
                              >
                                <ShoppingCart className="h-4 w-4 mr-1" />
                                {t('businessProfile.addToCart', 'Add')}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                        );
                      })()}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {filteredProducts.length === 0 && (
              <Card>
                <CardContent className="p-8 text-center">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-medium mb-2">{t('businessProfile.noProductsFound', 'No products found')}</h3>
                  <p className="text-muted-foreground">
                    {searchTerm || selectedCategory !== "all" 
                      ? "Try adjusting your search or filter criteria"
                      : "This business hasn't added any products yet"
                    }
                  </p>
                </CardContent>
              </Card>
            )}

            {/* Pagination Controls */}
            {totalPages > 1 && filteredProducts.length > 0 && (
              <div className="flex items-center justify-center gap-4 mt-6">
                <Button
                  variant="outline"
                  onClick={handlePrevPage}
                  disabled={clampedPage === 0}
                  className="flex items-center gap-2"
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t('common.previous', 'Previous')}
                </Button>
                
                <span className="text-sm text-muted-foreground">
                  Page {clampedPage + 1} of {totalPages}
                </span>
                
                <Button
                  variant="outline"
                  onClick={handleNextPage}
                  disabled={clampedPage >= totalPages - 1}
                  className="flex items-center gap-2"
                >
                  {t('common.next', 'Next')}
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* About Us and Business Hours Cards */}
        <div className="order-3 sm:order-1 mt-6 sm:mt-0">
          <div className="grid md:grid-cols-2 gap-6">
        {/* About Us */}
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
            
            {/* Order Options inside About Us */}
            {(() => {
              const orderTypes: { icon: any; label: string; available: boolean }[] = [
                { icon: Store, label: 'In-Store', available: business.dineInEnabled === true },
                { icon: ShoppingBag, label: 'Pickup', available: business.pickupEnabled === true || business.takeoutEnabled === true },
                { icon: Package, label: 'Delivery', available: business.deliveryEnabled === true },
                { icon: Gift, label: 'Gift', available: business.giftsEnabled === true },
              ];
              const availableTypes = orderTypes.filter(t => t.available);
              
              if (availableTypes.length === 0 && !isOwner) return null;
              
              return (
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-muted-foreground">{t('businessProfile.orderTypes', 'Order Options')}:</span>
                    {isOwner && onEditOrderTypes && (
                      <Button variant="ghost" size="sm" onClick={onEditOrderTypes} className="h-6 px-2" data-testid="button-edit-order-types">
                        <Pencil className="h-3 w-3" />
                      </Button>
                    )}
                    <div className="flex flex-wrap items-center gap-2 ml-auto">
                      {availableTypes.length > 0 ? (
                        availableTypes.map(({ icon: Icon, label }) => (
                          <div 
                            key={label}
                            className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-white dark:bg-gray-800 shadow-sm border text-xs"
                          >
                            <Icon className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                            <span className="font-medium">{label}</span>
                          </div>
                        ))
                      ) : (
                        <span className="text-sm text-muted-foreground">No order options configured</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
            
            <div className="space-y-2">
              {business.keyFeatures && business.keyFeatures.length > 0 ? (
                business.keyFeatures.map((feature: string, index: number) => (
                  <div key={index} className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm">{feature}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  {isOwner && onEditFeatures
                    ? "No features added yet. Add your shop's key features to attract customers."
                    : "No key features listed yet."}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Business Hours & Contact Info */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <CardTitle>{t('businessProfile.openingHours', 'Opening Hours')}</CardTitle>
              </div>
              {isOwner && onEditHours && (
                <Button variant="ghost" size="sm" onClick={onEditHours} data-testid="button-edit-hours">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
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
            <div className="space-y-2 text-sm">
              {business.operatingHours && Object.keys(business.operatingHours).length > 0 ? (
                Object.entries(business.operatingHours).map(([day, hours]: [string, any]) => (
                  <div key={day} className="flex justify-between">
                    <span>{day}</span>
                    <span>{hours.closed ? 'Closed' : `${hours.open} - ${hours.close}`}</span>
                  </div>
                ))
              ) : (
                <>
                  <div className="flex justify-between">
                    <span>Monday - Friday</span>
                    <span>9:00 AM - 7:00 PM</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Saturday</span>
                    <span>9:00 AM - 5:00 PM</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Sunday</span>
                    <span>10:00 AM - 4:00 PM</span>
                  </div>
                </>
              )}
            </div>
            
            {/* Contact Info Section */}
            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm font-medium">{t('businessProfile.contactInfo', 'Contact')}</span>
                </div>
                {isOwner && onEditContact && (
                  <Button variant="ghost" size="sm" onClick={onEditContact} className="h-6 px-2" data-testid="button-edit-contact">
                    <Pencil className="h-3 w-3" />
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                {business.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-sm">{business.phone}</span>
                </div>
                )}
                
                {/* Location Display under Phone */}
                <div className="flex items-start gap-2 pt-1 border-t border-dashed mt-2 pt-2">
                  <MapPin className="h-4 w-4 text-muted-foreground mt-0.5" />
                  <div className="flex-1">
                    <p className="text-sm">{business.address || "Kralendijk, Bonaire"}</p>
                    <Button 
                      variant="link" 
                      className="h-auto p-0 text-xs text-primary"
                      onClick={handleViewOnMaps}
                    >
                      {t('businessProfile.getDirections', 'View on Maps')}
                    </Button>
                  </div>
                  {isOwner && onEditLocation && (
                    <Button variant="ghost" size="sm" onClick={onEditLocation} className="h-6 px-2" data-testid="button-edit-location">
                      <Pencil className="h-3 w-3" />
                    </Button>
                  )}
                </div>

                {business.email && (
                  <div className="flex items-center gap-2 pt-2 border-t border-dashed mt-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    <a href={`mailto:${business.email}`} className="text-sm text-primary hover:underline">
                      {business.email}
                    </a>
                  </div>
                )}
                {business.website && (
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-muted-foreground" />
                    <a href={business.website} target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline">
                      {business.website}
                    </a>
                  </div>
                )}
                {tabsEnabled && onStartTab && (
                  <div className="pt-2 border-t border-dashed mt-2">
                    <Button
                      onClick={onStartTab}
                      variant="outline"
                      className="w-full flex items-center gap-2 border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
                    >
                      <Users className="h-4 w-4" />
                      {t('businessProfile.startTab', 'Start Tab')}
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
          </div>
        </div>

        {/* Manager/Staff Section - Order 6 on mobile */}
        <div className="order-7 sm:order-6 mt-6">
          {(business.managerName || (isOwner && onEditManager)) && (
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
                  <div className="w-24 h-36 flex-shrink-0">
                    <img 
                      src={business.managerPhotoUrl || ''}
                      alt={t('businessProfile.businessManager', 'Store Manager')}
                      className="w-full h-full object-cover rounded-lg"
                      onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                    />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold mb-2">{business.managerName || "Store Manager"}</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {business.managerBio
                        ? <TranslatableText text={business.managerBio} context="staff member bio" />
                        : <span className="italic text-muted-foreground">{isOwner ? t('businessProfile.addManagerBioPrompt', 'Add a bio for your manager to personalize your profile.') : t('businessProfile.noManagerBio', 'No bio available.')}</span>
                      }
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Photo Gallery - Order 7 on mobile */}
        <div className="order-8 sm:order-7 mt-6">
          {((business.galleryImages && business.galleryImages.length > 0) || (isOwner && onEditGallery)) && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Image className="h-5 w-5" />
                    <CardTitle>{t('businessProfile.gallery', 'Photo Gallery')}</CardTitle>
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
                {business.galleryImages && business.galleryImages.length > 0 ? (
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                    {business.galleryImages.map((imageUrl, index) => (
                      <img 
                        key={index}
                        src={imageUrl}
                        alt={`Gallery photo ${index + 1}`}
                        className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
                        data-testid={`gallery-photo-${index}`}
                        onClick={() => {
                          setSelectedPhotoIndex(index);
                          setShowPhotoGallery(true);
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No gallery photos added yet.</p>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Product Details Popup */}
      <FullscreenGalleryPopup
        isOpen={showPhotoGallery}
        onClose={() => setShowPhotoGallery(false)}
        photos={business.galleryImages || []}
        initialIndex={selectedPhotoIndex}
      />

      <ProductDetailsPopup
        isOpen={isProductPopupOpen}
        onClose={() => setIsProductPopupOpen(false)}
        product={selectedProduct}
        onAddToCart={handleAddToCart}
        onAddToWishlist={onAddToWishlist}
        isWishlistPending={isWishlistPending}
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