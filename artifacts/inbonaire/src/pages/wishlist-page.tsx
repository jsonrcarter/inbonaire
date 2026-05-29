import { useQuery, useMutation } from "@tanstack/react-query";
import { useEffect } from "react";
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { AppHeader } from "@/components/app-header";
import { PaginatedGrid } from "@/components/paginated-grid";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Heart, ShoppingCart, Loader2, Store } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useLocation } from "wouter";
import { useCartStore } from "@/lib/cart-store";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatCurrency } from "@/lib/utils/formatting";
import { cn } from "@/lib/utils";

interface WishlistItem {
  id: number;
  userId: number;
  businessId: number | null;
  itemType: string;
  itemId: number;
  itemName: string;
  itemPrice: number | null;
  itemImageUrl: string | null;
  notes: string | null;
  isPublic: boolean;
  createdAt: string;
  business?: {
    id: number;
    name: string;
    imageUrl?: string;
  };
}

export default function WishlistPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const { addItem } = useCartStore();

  useDocumentMeta({
    title: 'My Wishlist',
    description: 'Your saved items and favourite products from local businesses in Bonaire. Keep track of things you love on inBonaire.',
    ogUrl: 'https://inbonaire.com/wishlist',
    canonicalUrl: 'https://inbonaire.com/wishlist',
  });

  const isInBonaire = !!(user && (user.email === 'info@inbonaire.com' || user.username === 'inBonaire'));

  useEffect(() => {
    if (isInBonaire) {
      navigate('/profile', { replace: true });
    }
  }, [isInBonaire, navigate]);

  const { data: wishlistItems = [], isLoading } = useQuery<WishlistItem[]>({
    queryKey: ["/api/wishlists"],
    queryFn: async () => {
      const res = await fetch("/api/wishlists", { credentials: "include" });
      if (!res.ok) {
        if (res.status === 401) return [];
        throw new Error("Failed to fetch wishlist");
      }
      return res.json();
    },
    enabled: !!user,
  });

  const removeFromWishlistMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const res = await apiRequest("DELETE", `/api/wishlists/${itemId}`);
      if (!res.ok) throw new Error("Failed to remove from wishlist");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wishlists"] });
      toast({
        title: t("wishlist.removed") || "Removed from wishlist",
        description: t("wishlist.removedDesc") || "Item has been removed from your wishlist",
      });
    },
    onError: () => {
      toast({
        title: t("common.error") || "Error",
        description: t("wishlist.removeError") || "Failed to remove item from wishlist",
        variant: "destructive",
      });
    },
  });

  const handleAddToCart = (item: WishlistItem) => {
    if (!item.businessId) {
      toast({
        title: t("common.error") || "Error",
        description: t("wishlist.noBusinessError") || "Cannot add item without business information",
        variant: "destructive",
      });
      return;
    }

    addItem({
      menuItemId: item.itemId,
      name: item.itemName,
      price: item.itemPrice || 0,
      quantity: 1,
      businessId: item.businessId,
      businessName: item.business?.name || 'Shop',
      imageUrl: item.itemImageUrl || undefined,
    });

    toast({
      title: t("cart.added") || "Added to cart",
      description: `${item.itemName} ${t("cart.addedDesc") || "has been added to your cart"}`,
    });
  };

  const handleRemoveFromWishlist = (itemId: number) => {
    removeFromWishlistMutation.mutate(itemId);
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-background text-foreground pb-nav-safe">
        <AppHeader />
        <div className="container mx-auto px-4 py-12 text-center">
          <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-bold mb-2">{t("wishlist.signInRequired") || "Sign in to view your wishlist"}</h2>
          <p className="text-muted-foreground mb-6">{t("wishlist.signInDesc") || "Save your favorite items and access them anytime"}</p>
          <Button onClick={() => navigate("/auth")}>
            {t("auth.signIn") || "Sign In"}
          </Button>
        </div>
      </div>
    );
  }

  const renderWishlistItem = (item: WishlistItem) => (
    <Card key={item.id} className="overflow-hidden hover:shadow-md transition-shadow">
      <div className="relative">
        {item.itemImageUrl ? (
          <img
            src={item.itemImageUrl}
            alt={item.itemName}
            className="w-full h-48 object-cover"
          />
        ) : (
          <div className="w-full h-48 bg-muted flex items-center justify-center">
            <Store className="h-12 w-12 text-muted-foreground" />
          </div>
        )}
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "absolute top-2 right-2 bg-white/80 hover:bg-white rounded-full",
            removeFromWishlistMutation.isPending && "opacity-50"
          )}
          onClick={() => handleRemoveFromWishlist(item.id)}
          disabled={removeFromWishlistMutation.isPending}
        >
          <Heart className="h-5 w-5 fill-red-500 text-red-500" />
        </Button>
        {item.itemType && (
          <Badge className="absolute top-2 left-2 text-xs" variant="secondary">
            {item.itemType}
          </Badge>
        )}
      </div>

      <CardContent className="p-4">
        <h3 className="font-semibold text-base truncate mb-1">{item.itemName}</h3>
        
        {item.business?.name && (
          <p className="text-sm text-muted-foreground truncate mb-2">
            {item.business.name}
          </p>
        )}

        <div className="flex items-center justify-between">
          <span className="font-bold text-primary">
            {item.itemPrice ? formatCurrency(item.itemPrice) : t("common.priceUnavailable") || "Price unavailable"}
          </span>
        </div>

        <Button
          className="w-full mt-3"
          size="sm"
          onClick={() => handleAddToCart(item)}
          disabled={!item.businessId}
        >
          <ShoppingCart className="h-4 w-4 mr-2" />
          {t("cart.addToCart") || "Add to Cart"}
        </Button>
      </CardContent>
    </Card>
  );

  const handleStartShopping = () => {
    if (wishlistItems.length === 0) {
      navigate("/food");
      return;
    }

    // Count item types
    const typeCounts: Record<string, number> = {};
    wishlistItems.forEach(item => {
      const type = item.itemType?.toLowerCase();
      if (type) {
        typeCounts[type] = (typeCounts[type] || 0) + 1;
      }
    });

    // Find most common type
    let mostCommonType = "";
    let maxCount = 0;
    for (const [type, count] of Object.entries(typeCounts)) {
      if (count > maxCount) {
        maxCount = count;
        mostCommonType = type;
      }
    }

    // Route based on type
    switch (mostCommonType) {
      case 'food':
      case 'restaurant':
        navigate("/food");
        break;
      case 'service':
      case 'rental':
      case 'booking':
        navigate("/services");
        break;
      case 'event':
      case 'tour':
        navigate("/events");
        break;
      case 'shopping':
      case 'shop':
      case 'retail':
      case 'product':
        navigate("/shopping");
        break;
      default:
        navigate("/food");
    }
  };

  const emptyState = (
    <div className="text-center py-12">
      <Heart className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
      <h3 className="text-lg font-medium mb-2">{t("wishlist.empty") || "Your wishlist is empty"}</h3>
      <p className="text-muted-foreground mb-6">
        {t("wishlist.emptyDesc") || "Save items you love by tapping the heart icon"}
      </p>
      <Button onClick={handleStartShopping}>
        {t("wishlist.startShopping") || "Start Shopping"}
      </Button>
    </div>
  );

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        <div className="mt-4 mb-6">
          <h1 className="text-2xl font-bold">{t("wishlist.title") || "My Wishlist"}</h1>
          <p className="text-muted-foreground">
            {wishlistItems.length} {wishlistItems.length === 1 
              ? (t("wishlist.item") || "item") 
              : (t("wishlist.items") || "items")} {t("wishlist.saved") || "saved"}
          </p>
        </div>

        <PaginatedGrid
          items={wishlistItems}
          renderItem={renderWishlistItem}
          itemsPerPage={12}
          emptyMessage={emptyState}
          isLoading={isLoading}
          loadingSkeleton={
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: 6 }).map((_, i) => (
                <Card key={i} className="overflow-hidden">
                  <div className="w-full h-48 bg-muted animate-pulse" />
                  <CardContent className="p-4">
                    <div className="h-5 bg-muted animate-pulse rounded mb-2" />
                    <div className="h-4 bg-muted animate-pulse rounded w-2/3 mb-3" />
                    <div className="h-8 bg-muted animate-pulse rounded" />
                  </CardContent>
                </Card>
              ))}
            </div>
          }
        />
      </div>
    </div>
  );
}
