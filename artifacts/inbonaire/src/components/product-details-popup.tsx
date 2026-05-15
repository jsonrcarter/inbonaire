import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { 
  ShoppingCart, 
  Plus, 
  Minus, 
  Gift,
  Heart,
  Star,
  Package,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  AlertTriangle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useFriends } from "@/hooks/use-friends";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { ProductQnA } from "@/components/product-qna";
import { ProductShareButton } from "@/components/product-share-button";

interface ProductSize {
  name: string;
  price: number;
  inStock: boolean;
  stockQuantity?: number;
}

interface Product {
  id: number;
  businessId: number;
  name: string;
  description: string;
  basePrice: number;
  images: string[];
  imageUrl?: string | null;
  category: string;
  inStock: boolean;
  stockQuantity: number;
  rating?: number;
  reviewCount?: number;
  sizes?: ProductSize[];
  tags?: string[];
  sku?: string;
  weight?: string;
  dimensions?: string;
  specifications?: { [key: string]: string };
  price?: string;
  variants?: { imageUrls?: string[] };
}

interface ProductDetailsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onAddToCart?: (productId: number, size?: string, quantity?: number, giftRecipient?: number) => void;
  onAddToWishlist?: (product: Product) => void;
  isWishlistPending?: boolean;
}

const LOW_STOCK_THRESHOLD = 5;

function getStockStatus(size: ProductSize) {
  if (!size.inStock || (size.stockQuantity !== undefined && size.stockQuantity <= 0)) {
    return { label: "Out of Stock", color: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400", icon: X };
  }
  if (size.stockQuantity !== undefined && size.stockQuantity <= LOW_STOCK_THRESHOLD) {
    return { label: `Only ${size.stockQuantity} left`, color: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400", icon: AlertTriangle };
  }
  return { label: "In Stock", color: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400", icon: Check };
}

export function ProductDetailsPopup({ 
  isOpen, 
  onClose, 
  product,
  onAddToCart,
  onAddToWishlist,
  isWishlistPending = false
}: ProductDetailsPopupProps) {
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [quantity, setQuantity] = useState(1);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [isGift, setIsGift] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<number | null>(null);
  const [giftMessage, setGiftMessage] = useState("");
  const { toast } = useToast();
  const { friends, isLoadingFriends: friendsLoading } = useFriends();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (product?.sizes && product.sizes.length > 0 && !selectedSize) {
      const firstInStockSize = product.sizes.find(s => s.inStock);
      if (firstInStockSize) {
        setSelectedSize(firstInStockSize.name);
      } else {
        setSelectedSize(product.sizes[0].name);
      }
    }
  }, [product, selectedSize]);

  useEffect(() => {
    if (isOpen) {
      setCurrentImageIndex(0);
    }
  }, [isOpen]);

  if (!product) return null;
  
  const isLoggedIn = !!user;
  const images: string[] = product.images && product.images.length > 0 
    ? product.images 
    : ((product.variants?.imageUrls && product.variants.imageUrls.length > 0) ? product.variants.imageUrls : (product.imageUrl ? [product.imageUrl] : []));

  const productPrice = Number(product.price) || product.basePrice || 0;
  const currentPrice = selectedSize 
    ? (product.sizes?.find(s => s.name === selectedSize)?.price ?? productPrice)
    : productPrice;

  const selectedSizeData = selectedSize ? product.sizes?.find(s => s.name === selectedSize) : null;

  const isInStock = selectedSize 
    ? selectedSizeData?.inStock || false
    : product.inStock ?? true;

  const currentStockQuantity = selectedSizeData?.stockQuantity ?? product.stockQuantity ?? 999;

  const totalPrice = (currentPrice || 0) * quantity;

  const handlePrevImage = () => {
    setCurrentImageIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  };

  const handleNextImage = () => {
    setCurrentImageIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  };

  const handleAddToCart = () => {
    if (product.sizes && product.sizes.length > 0 && !selectedSize) {
      toast({
        title: "Size Required",
        description: "Please select a size before adding to cart",
        variant: "destructive"
      });
      return;
    }

    if (isGift && !selectedFriend) {
      toast({
        title: "Friend Required",
        description: "Please select a friend to send this gift to",
        variant: "destructive"
      });
      return;
    }

    onAddToCart?.(
      product.id, 
      selectedSize || undefined, 
      quantity, 
      isGift ? selectedFriend || undefined : undefined
    );

    onClose();
  };

  const handleWishlist = () => {
    onAddToWishlist?.(product);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="max-w-5xl max-h-[90vh] overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {product.name}
          </DialogTitle>
          <DialogDescription>
            View product details, select size and quantity
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Product Images with Navigation */}
          <div className="space-y-4">
            <div className="aspect-square relative bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden group">
              {images.length > 0 ? (
                <img 
                  src={images[currentImageIndex]}
                  alt={product.name}
                  className="w-full h-full object-cover"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                  <Package className="h-16 w-16" />
                </div>
              )}
              {!isInStock && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <Badge variant="destructive" className="text-lg">Out of Stock</Badge>
                </div>
              )}
              
              {images.length > 1 && (
                <>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute left-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/80 dark:bg-gray-900/80 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={handlePrevImage}
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="icon"
                    className="absolute right-2 top-1/2 -translate-y-1/2 h-10 w-10 rounded-full bg-white/80 dark:bg-gray-900/80 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={handleNextImage}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/60 text-white text-xs px-3 py-1 rounded-full">
                    {currentImageIndex + 1} / {images.length}
                  </div>
                </>
              )}
            </div>
            
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`w-16 h-16 rounded-lg border-2 overflow-hidden flex-shrink-0 transition-all ${
                      index === currentImageIndex 
                        ? 'border-primary ring-2 ring-primary/30' 
                        : 'border-gray-200 dark:border-gray-700 hover:border-primary/50'
                    }`}
                  >
                    <img 
                      src={image}
                      alt={`${product.name} ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div className="space-y-6">
            <div>
              <div className="flex items-start justify-between mb-2">
                <h1 className="text-2xl font-bold">{product.name}</h1>
                <div className="flex items-center gap-1">
                  <ProductShareButton 
                    productName={product.name}
                    url={`${window.location.origin}/business/${product.businessId}`}
                    variant="icon"
                  />
                  <Button variant="outline" size="sm" onClick={handleWishlist} disabled={isWishlistPending}>
                    <Heart className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              
              <div className="flex items-center gap-4 mb-3">
                <span className="text-3xl font-bold text-primary">
                  ${currentPrice.toFixed(2)}
                </span>
                {product.rating && (
                  <div className="flex items-center gap-1">
                    <div className="flex">
                      {[...Array(5)].map((_, i) => (
                        <Star 
                          key={i} 
                          className={`h-4 w-4 ${i < Math.floor(product.rating!) ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} 
                        />
                      ))}
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {product.rating} ({product.reviewCount || 0} reviews)
                    </span>
                  </div>
                )}
              </div>

              {/* Stock status - show per-size when sizes are selected, otherwise show general */}
              <div className="flex items-center gap-2 mb-4">
                {selectedSizeData ? (
                  (() => {
                    const status = getStockStatus(selectedSizeData);
                    const StatusIcon = status.icon;
                    return (
                      <Badge className={status.color}>
                        <StatusIcon className="h-3 w-3 mr-1" />
                        {status.label}
                      </Badge>
                    );
                  })()
                ) : (
                  isInStock ? (
                    <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                      <Check className="h-3 w-3 mr-1" />
                      In Stock
                    </Badge>
                  ) : (
                    <Badge variant="destructive">
                      <X className="h-3 w-3 mr-1" />
                      Out of Stock
                    </Badge>
                  )
                )}
                
                {product.category && (
                  <Badge variant="outline">{product.category}</Badge>
                )}
              </div>

              <p className="text-muted-foreground mb-4">{product.description}</p>

              {product.tags && product.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {product.tags.map(tag => (
                    <Badge key={tag} variant="secondary" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              )}
            </div>

            <Separator />

            {/* Size Selection with Stock Indicators */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Select Size</Label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {product.sizes.map((size) => {
                    const status = getStockStatus(size);
                    const isSelected = selectedSize === size.name;
                    const isDisabled = !size.inStock || (size.stockQuantity !== undefined && size.stockQuantity <= 0);
                    return (
                      <Button
                        key={size.name}
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => setSelectedSize(size.name)}
                        disabled={isDisabled}
                        className={`flex flex-col h-auto py-2.5 px-3 relative ${isDisabled ? 'opacity-50' : ''}`}
                      >
                        <span className="font-semibold text-sm">{size.name}</span>
                        <span className="text-xs mt-0.5">${size.price.toFixed(2)}</span>
                        {!isDisabled && size.stockQuantity !== undefined && size.stockQuantity <= LOW_STOCK_THRESHOLD && (
                          <span className="text-[10px] mt-0.5 text-orange-500 dark:text-orange-400 font-medium">
                            {size.stockQuantity} left
                          </span>
                        )}
                        {isDisabled && (
                          <span className="text-[10px] mt-0.5 line-through">Sold Out</span>
                        )}
                      </Button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Gift Toggle */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Button
                  variant={isGift ? "default" : "outline"}
                  size="sm"
                  onClick={() => setIsGift(!isGift)}
                  className="flex items-center gap-2"
                >
                  <Gift className="h-4 w-4" />
                  {isGift ? "Sending as Gift" : "Send as Gift"}
                </Button>
              </div>

              {isGift && (
                <div className="space-y-3 p-4 border rounded-lg bg-muted/50">
                  <div className="space-y-2">
                    <Label>Send to Friend</Label>
                    <Select value={selectedFriend?.toString() || ""} onValueChange={(value) => setSelectedFriend(parseInt(value))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a friend" />
                      </SelectTrigger>
                      <SelectContent>
                        {friendsLoading ? (
                          <SelectItem value="" disabled>Loading friends...</SelectItem>
                        ) : friends.length > 0 ? (
                          friends.map((friend: any) => (
                            <SelectItem key={friend.id} value={friend.id.toString()}>
                              {friend.fullName}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="" disabled>No friends added yet</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Gift Message (Optional)</Label>
                    <Textarea
                      placeholder="Add a personal message to your gift..."
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      rows={3}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Quantity and Add to Cart */}
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Label className="text-base font-medium">Quantity</Label>
                <div className="flex items-center border rounded">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                    disabled={quantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    type="number"
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 border-0 text-center"
                    min="1"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQuantity(quantity + 1)}
                    disabled={currentStockQuantity > 0 && quantity >= currentStockQuantity}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex items-center justify-between text-lg font-semibold">
                <span>Total:</span>
                <span>${totalPrice.toFixed(2)}</span>
              </div>

              {isLoggedIn ? (
                <Button 
                  onClick={handleAddToCart}
                  disabled={!isInStock || (product.sizes && product.sizes.length > 0 && !selectedSize)}
                  className="w-full h-12 text-lg"
                >
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  {isGift ? "Add Gift to Cart" : "Add to Cart"}
                </Button>
              ) : (
                <Button 
                  onClick={() => navigate('/auth')}
                  className="w-full h-12 text-lg"
                  variant="outline"
                >
                  <ShoppingCart className="h-5 w-5 mr-2" />
                  Log in to Add to Cart
                </Button>
              )}
            </div>

          </div>
        </div>

        <Separator className="my-4" />
        <ProductQnA
          productId={product.id}
          productName={product.name}
        />
      </DialogContent>
    </Dialog>
  );
}
