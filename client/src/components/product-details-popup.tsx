import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Truck,
  Clock,
  Users,
  Check,
  X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useFriends } from "@/hooks/use-friends";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";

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
}

interface ProductDetailsPopupProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onAddToCart?: (productId: number, size?: string, quantity?: number, giftRecipient?: number) => void;
  onAddToWishlist?: (product: Product) => void;
  isWishlistPending?: boolean;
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

  if (!product) return null;
  
  const isLoggedIn = !!user;

  const currentPrice = selectedSize 
    ? (product.sizes?.find(s => s.name === selectedSize)?.price ?? product.basePrice ?? 0)
    : (product.basePrice ?? 0);

  const isInStock = selectedSize 
    ? product.sizes?.find(s => s.name === selectedSize)?.inStock || false
    : product.inStock;

  const totalPrice = (currentPrice || 0) * quantity;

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

    toast({
      title: isGift ? "Gift Added to Cart" : "Added to Cart",
      description: `${product.name} ${selectedSize ? `(${selectedSize})` : ""} x${quantity}${isGift ? ` as gift for ${friends.find((f: any) => f.id === selectedFriend)?.fullName}` : ""}`,
    });

    onClose();
  };

  const handleWishlist = () => {
    onAddToWishlist?.(product);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="h-5 w-5" />
            {product.name}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Product Images */}
          <div className="space-y-4">
            <div className="aspect-square relative bg-gray-100 rounded-lg overflow-hidden">
              <img 
                src={product.images?.[currentImageIndex] || product.images?.[0] || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=500&h=500&fit=crop&auto=format&q=80'}
                alt={product.name}
                className="w-full h-full object-cover"
              />
              {!isInStock && (
                <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                  <Badge variant="destructive" className="text-lg">Out of Stock</Badge>
                </div>
              )}
            </div>
            
            {product.images && product.images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {product.images.map((image, index) => (
                  <button
                    key={index}
                    onClick={() => setCurrentImageIndex(index)}
                    className={`w-16 h-16 rounded border-2 overflow-hidden flex-shrink-0 ${
                      index === currentImageIndex ? 'border-primary' : 'border-gray-200'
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
                <Button variant="outline" size="sm" onClick={handleWishlist} disabled={isWishlistPending}>
                  <Heart className="h-4 w-4" />
                </Button>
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

              <div className="flex items-center gap-2 mb-4">
                {isInStock ? (
                  <Badge className="bg-green-100 text-green-800">
                    <Check className="h-3 w-3 mr-1" />
                    In Stock ({product.stockQuantity || 0} available)
                  </Badge>
                ) : (
                  <Badge variant="destructive">
                    <X className="h-3 w-3 mr-1" />
                    Out of Stock
                  </Badge>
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

            {/* Size Selection */}
            {product.sizes && product.sizes.length > 0 && (
              <div className="space-y-3">
                <Label className="text-base font-medium">Size</Label>
                <div className="grid grid-cols-3 gap-3">
                  {product.sizes.map((size) => (
                    <Button
                      key={size.name}
                      variant={selectedSize === size.name ? "default" : "outline"}
                      onClick={() => setSelectedSize(size.name)}
                      disabled={!size.inStock}
                      className="flex flex-col h-auto py-3"
                    >
                      <span className="font-medium">{size.name}</span>
                      <span className="text-sm">
                        ${size.price.toFixed(2)}
                        {!size.inStock && " (Out)"}
                      </span>
                    </Button>
                  ))}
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
                    disabled={quantity >= (product.stockQuantity || 0)}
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

            {/* Product Information */}
            <Separator />
            
            <Tabs defaultValue="details" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="details">Details</TabsTrigger>
                <TabsTrigger value="specs">Specifications</TabsTrigger>
                <TabsTrigger value="shipping">Shipping</TabsTrigger>
              </TabsList>
              
              <TabsContent value="details" className="space-y-3">
                <div className="space-y-2">
                  {product.sku && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">SKU:</span>
                      <span className="text-sm">{product.sku}</span>
                    </div>
                  )}
                  {product.weight && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Weight:</span>
                      <span className="text-sm">{product.weight}</span>
                    </div>
                  )}
                  {product.dimensions && (
                    <div className="flex justify-between">
                      <span className="text-sm text-muted-foreground">Dimensions:</span>
                      <span className="text-sm">{product.dimensions}</span>
                    </div>
                  )}
                </div>
              </TabsContent>
              
              <TabsContent value="specs" className="space-y-3">
                {product.specifications && Object.keys(product.specifications).length > 0 ? (
                  <div className="space-y-2">
                    {Object.entries(product.specifications).map(([key, value]) => (
                      <div key={key} className="flex justify-between">
                        <span className="text-sm text-muted-foreground">{key}:</span>
                        <span className="text-sm">{value}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No specifications available</p>
                )}
              </TabsContent>
              
              <TabsContent value="shipping" className="space-y-3">
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Free shipping on orders over $50</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Estimated delivery: 2-3 business days</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Carefully packaged for safe delivery</span>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}