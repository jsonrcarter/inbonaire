import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea"; // Import Textarea
import { PremiumTag } from "@/components/premium-tag";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Phone, 
  Star,
  Heart,
  CheckCircle,
  ShoppingCart,
  Gift,
  ChevronLeft,
  ChevronRight,
  User,
  Truck,
  ShoppingBag
} from "lucide-react";
import { CheckoutWizard, CheckoutItem, BusinessCapabilities } from "@/components/checkout-wizard";

interface ProductSize {
  name: string;
  price: number;
  inStock: boolean;
  stockQuantity?: number;
}

interface Product {
  id: number;
  name: string;
  description: string;
  basePrice: number;
  imageUrl: string;
  category: string;
  images?: string[];
  inStock: boolean;
  stockQuantity?: number;
  sizes?: ProductSize[];
}

interface ShoppingLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    imageUrl: string;
    profileImageUrl?: string;
    rating?: number;
    priceRange: string;
    isPremium?: boolean;
    premiumStatus?: string;
  };
  products?: Product[];
  onAddToCart?: (productId: number, size: string, quantity: number) => void;
}

export function ShoppingLayout({ 
  business, 
  products = [],
  onAddToCart 
}: ShoppingLayoutProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [showProductDetails, setShowProductDetails] = useState(false);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedSizeData, setSelectedSizeData] = useState<ProductSize | null>(null);
  const [currentPrice, setCurrentPrice] = useState<number>(0);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [reviewRating, setReviewRating] = useState(0); // State for review rating
  const [reviewComment, setReviewComment] = useState(""); // State for review comment
  const [cartItems, setCartItems] = useState<Array<{id: number, name: string, size: string, quantity: number, price: number, imageUrl?: string}>>([]);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showCheckoutWizard, setShowCheckoutWizard] = useState(false);

  // Mock products if none provided (50% smaller than service layout thumbnails)
  const displayProducts = products.length > 0 ? products : [
    {
      id: 1,
      name: "Summer T-Shirt",
      description: "Comfortable cotton t-shirt",
      basePrice: 24.99,
      imageUrl: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=400&h=400&fit=crop",
      category: "CLOTHING",
      images: [
        "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1576566588028-4147f3842f27?w=800&h=600&fit=crop"
      ],
      inStock: true,
      stockQuantity: 15,
      sizes: [
        { name: "Adult S", price: 24.99, inStock: true, stockQuantity: 5 },
        { name: "Adult M", price: 24.99, inStock: true, stockQuantity: 7 },
        { name: "Adult L", price: 26.99, inStock: true, stockQuantity: 3 },
        { name: "Adult XL", price: 28.99, inStock: false, stockQuantity: 0 }
      ]
    },
    {
      id: 2,
      name: "Running Shoes",
      description: "Lightweight athletic shoes",
      basePrice: 89.99,
      imageUrl: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&h=400&fit=crop",
      category: "FOOTWEAR",
      images: [
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&h=600&fit=crop",
        "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&h=600&fit=crop"
      ],
      inStock: true,
      stockQuantity: 8,
      sizes: [
        { name: "Size 8", price: 89.99, inStock: true, stockQuantity: 2 },
        { name: "Size 9", price: 89.99, inStock: true, stockQuantity: 3 },
        { name: "Size 10", price: 89.99, inStock: true, stockQuantity: 3 },
        { name: "Size 11", price: 94.99, inStock: false, stockQuantity: 0 }
      ]
    }
  ];

  // Get size options from product sizes or default options
  const getSizeOptions = (product: Product | null) => {
    if (!product) return [];

    // If product has specific sizes with pricing, use those
    if (product.sizes && product.sizes.length > 0) {
      return product.sizes;
    }

    // Default size options for products without specific sizes
    if (product.category === "CLOTHING" || product.category === "FASHION_ACCESSORIES") {
      return [
        { name: "Baby (0-6M)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Baby (6-12M)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Baby (12-24M)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Kids XS (2-4Y)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Kids S (5-6Y)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Kids M (7-8Y)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Kids L (9-10Y)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Kids XL (11-12Y)", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Adult XS", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Adult S", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Adult M", price: product.basePrice, inStock: true, stockQuantity: 10 },
        { name: "Adult L", price: product.basePrice + 2, inStock: true, stockQuantity: 10 },
        { name: "Adult XL", price: product.basePrice + 4, inStock: true, stockQuantity: 10 },
        { name: "Adult XXL", price: product.basePrice + 6, inStock: true, stockQuantity: 10 }
      ];
    }

    // Regular shopping items (default)
    return [
      { name: "Small", price: product.basePrice, inStock: true, stockQuantity: 10 },
      { name: "Medium", price: product.basePrice, inStock: true, stockQuantity: 10 },
      { name: "Large", price: product.basePrice + 2, inStock: true, stockQuantity: 10 }
    ];
  };

  // Handle size selection change
  const handleSizeChange = (sizeName: string) => {
    setSelectedSize(sizeName);
    const sizeOptions = getSizeOptions(selectedProduct);
    const sizeData = sizeOptions.find(s => s.name === sizeName);
    if (sizeData) {
      setSelectedSizeData(sizeData);
      setCurrentPrice(sizeData.price);
    }
  };

  const handleAddToCart = () => {
    if (!selectedProduct) return;

    if (!selectedSize) {
      toast({
        title: "Size Required",
        description: "Please select a size before adding to cart",
        variant: "destructive"
      });
      return;
    }

    // Add to cart state
    const newItem = {
      id: selectedProduct.id,
      name: selectedProduct.name,
      size: selectedSize,
      quantity: 1,
      price: currentPrice > 0 ? currentPrice : selectedProduct.basePrice,
      imageUrl: selectedProduct.imageUrl
    };
    
    setCartItems(prev => {
      const existingIndex = prev.findIndex(item => item.id === newItem.id && item.size === newItem.size);
      if (existingIndex >= 0) {
        const updated = [...prev];
        updated[existingIndex].quantity += 1;
        return updated;
      }
      return [...prev, newItem];
    });

    onAddToCart?.(selectedProduct.id, selectedSize, 1);
    toast({
      title: "Added to Cart",
      description: `${selectedProduct.name} (${selectedSize}) added to your cart`
    });

    setShowProductDetails(false);
    setSelectedSize("");
  };

  const getTotalCartItems = () => {
    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  };

  const getCartTotal = () => {
    return cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  };

  const handleSendAsGift = () => {
    if (!selectedProduct) return;

    if (!selectedSize) {
      toast({
        title: "Size Required",
        description: "Please select a size before sending as gift",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Gift Mode",
      description: "Opening gift options...",
    });
  };

  const nextImage = () => {
    if (selectedProduct?.images) {
      setCurrentImageIndex((prev) => 
        prev === selectedProduct.images!.length - 1 ? 0 : prev + 1
      );
    }
  };

  const prevImage = () => {
    if (selectedProduct?.images) {
      setCurrentImageIndex((prev) => 
        prev === 0 ? selectedProduct.images!.length - 1 : prev - 1
      );
    }
  };

  const currentImages = selectedProduct?.images || [selectedProduct?.imageUrl || ""];

  // Handle order completion from CheckoutWizard
  const handleOrderComplete = (orderId: string) => {
    toast({
      title: "Order Placed Successfully!",
      description: `Your order #${orderId} has been confirmed.`,
    });
    setCartItems([]);
    setShowCheckoutWizard(false);
    setShowCheckout(false);
  };

  // Update cart item quantity (for CheckoutWizard)
  const handleUpdateCartItem = (itemId: string, change: number) => {
    setCartItems(prev => {
      const index = parseInt(itemId, 10);
      if (index >= 0 && index < prev.length) {
        const updated = [...prev];
        const newQuantity = updated[index].quantity + change;
        if (newQuantity <= 0) {
          updated.splice(index, 1);
        } else {
          updated[index].quantity = newQuantity;
        }
        return updated;
      }
      return prev;
    });
  };

  // Function to handle submitting a review
  const handleSubmitReview = () => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to write a review.",
        variant: "destructive"
      });
      return;
    }
    if (!reviewRating) {
      toast({
        title: "Rating Required",
        description: "Please provide a star rating for your review.",
        variant: "destructive"
      });
      return;
    }
    if (!reviewComment.trim()) {
      toast({
        title: "Comment Required",
        description: "Please write something for your review.",
        variant: "destructive"
      });
      return;
    }

    // In a real application, you would send this data to your backend API
    console.log("Submitting review:", { rating: reviewRating, comment: reviewComment });

    toast({
      title: "Review Submitted",
      description: "Thank you for your feedback!",
    });

    // Reset form
    setReviewRating(0);
    setReviewComment("");
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Section with Profile Photo */}
      <div className="relative h-64 md:h-80 rounded-xl overflow-hidden">
        <img 
          src={business.imageUrl}
          alt={business.name}
          className="w-full h-full object-cover"
        />

        {/* Profile Photo Thumbnail - Centered */}
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
          <div className="w-24 h-24 rounded-full border-4 border-white overflow-hidden shadow-lg">
            <img 
              src={business.profileImageUrl || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=200&h=200&fit=crop&auto=format&q=80"}
              alt={`${business.name} profile`}
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Business Name - Below Banner */}
      <div className="text-center py-4">
        <div className="flex items-center justify-center gap-2">
          <h1 className="text-3xl font-bold">{business.name}</h1>
          <PremiumTag isPremium={business.isPremium || false} size="lg" />
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button 
          variant="outline" 
          className="flex items-center gap-2"
          data-testid="button-save-to-favorites"
        >
          <Heart className="h-4 w-4" />
          Save to Favorites
        </Button>

        <Button 
          variant="outline" 
          className="flex items-center gap-2"
          data-testid="button-contact-store"
        >
          <Phone className="h-4 w-4" />
          Contact Store
        </Button>
      </div>

      {/* About Us and Business Hours Cards */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* About Us */}
        <Card>
          <CardHeader>
            <CardTitle>About Us</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              {business.description || "Your one-stop shop for quality products in Bonaire. We offer a wide selection of items with excellent customer service and competitive prices."}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Quality Products</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Fast Delivery</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Easy Returns</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Business Hours */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              <CardTitle>Business Hours</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2 text-sm">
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
            </div>

            {/* Business Address */}
            <div className="pt-4 border-t">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-1 flex-shrink-0" />
                <div>
                  <p className="text-sm font-medium">Address</p>
                  <p className="text-sm text-muted-foreground">{business.address}</p>
                  <p className="text-sm text-muted-foreground">Bonaire, Caribbean Netherlands</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Meet Our Manager Section - Tablet/Desktop only (under opening hours) */}
      <Card data-testid="card-manager-section" className="hidden md:block">
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-5 w-5" />
            <CardTitle>Meet Our Manager</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            {/* Manager Photo (4x6 ratio - left side) */}
            <div className="w-24 h-36 flex-shrink-0">
              <img 
                src="https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"
                alt="Store Manager"
                className="w-full h-full object-cover rounded-lg"
                data-testid="img-manager-photo"
              />
            </div>

            {/* Manager Bio (right side) */}
            <div className="flex-1">
              <h4 className="font-semibold mb-2" data-testid="text-manager-name">Maria van der Berg</h4>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-manager-bio">
                With over 10 years of retail experience in Bonaire, Maria brings passion for customer service and deep knowledge of local products. She personally curates our selection to ensure every item meets our quality standards and serves our community's needs.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="secondary" className="text-xs" data-testid="badge-manager-experience">10+ Years Experience</Badge>
                <Badge variant="secondary" className="text-xs" data-testid="badge-manager-expertise">Local Expert</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Available Order Types Banner */}
      {(() => {
        const orderTypes: { icon: any; label: string; available: boolean }[] = [
          { icon: ShoppingBag, label: 'Pickup', available: (business as any).acceptsOrders === true },
          { icon: Truck, label: 'Delivery', available: (business as any).deliveryAvailable === true },
          { icon: Gift, label: 'Gift', available: (business as any).giftsEnabled === true },
        ];
        const availableTypes = orderTypes.filter(t => t.available);
        
        if (availableTypes.length === 0) return null;
        
        return (
          <Card className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 border-green-200 dark:border-green-800">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Order Options:</span>
                </div>
                <div className="flex items-center gap-3">
                  {availableTypes.map(({ icon: Icon, label }) => (
                    <div 
                      key={label}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-gray-800 shadow-sm border"
                    >
                      <Icon className="h-4 w-4 text-green-600 dark:text-green-400" />
                      <span className="text-sm font-medium">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Products Section */}
      {displayProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Our Products</CardTitle>
            <CardDescription>
              Browse our selection of quality items
            </CardDescription>
          </CardHeader>
          <CardContent>
            {/* Horizontal Scroll Container - 50% smaller thumbnails (66px instead of 132px) */}
            <div className="overflow-x-auto pb-2">
              <div className="flex gap-3 w-max">
                {displayProducts.map((product) => (
                  <div
                    key={product.id}
                    className="flex-shrink-0 cursor-pointer hover:scale-105 transition-transform"
                    style={{ width: '66px' }}
                    onClick={() => {
                      setSelectedProduct(product);
                      setShowProductDetails(true);
                      setCurrentImageIndex(0);
                      setSelectedSize("");
                      setSelectedSizeData(null);
                      setCurrentPrice(product.basePrice);
                    }}
                    data-testid={`product-card-${product.id}`}
                  >
                    <div className="rounded-lg overflow-hidden mb-2" style={{ width: '66px', height: '66px' }}>
                      <img 
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h4 className="font-medium text-[10px] mb-1 line-clamp-1">{product.name}</h4>
                    <span className="font-bold text-primary text-[10px]">${product.basePrice.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Meet Our Manager Section - Mobile only (at bottom after products) */}
      <Card data-testid="card-manager-section-mobile" className="block md:hidden">
        <CardHeader>
          <div className="flex items-center gap-2">
            <User className="h-5 w-5" />
            <CardTitle>Meet Our Manager</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            {/* Manager Photo (4x6 ratio - left side) */}
            <div className="w-24 h-36 flex-shrink-0">
              <img 
                src="https://images.unsplash.com/photo-1560250097-0b93528c311a?w=200&h=300&fit=crop&auto=format&q=80"
                alt="Store Manager"
                className="w-full h-full object-cover rounded-lg"
                data-testid="img-manager-photo-mobile"
              />
            </div>

            {/* Manager Bio (right side) */}
            <div className="flex-1">
              <h4 className="font-semibold mb-2" data-testid="text-manager-name-mobile">Maria van der Berg</h4>
              <p className="text-sm text-muted-foreground leading-relaxed" data-testid="text-manager-bio-mobile">
                With over 10 years of retail experience in Bonaire, Maria brings passion for customer service and deep knowledge of local products. She personally curates our selection to ensure every item meets our quality standards and serves our community's needs.
              </p>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant="secondary" className="text-xs" data-testid="badge-manager-experience-mobile">10+ Years Experience</Badge>
                <Badge variant="secondary" className="text-xs" data-testid="badge-manager-expertise-mobile">Local Expert</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Product Details Popup */}
      <Dialog open={showProductDetails} onOpenChange={setShowProductDetails}>
        <DialogContent 
          className="max-w-4xl max-h-[90vh] overflow-y-auto"
          data-testid="dialog-product-details"
        >
          <DialogHeader>
            <DialogTitle className="text-2xl">{selectedProduct?.name}</DialogTitle>
          </DialogHeader>

          {selectedProduct && (
            <div className="flex flex-col md:flex-row gap-6">
              {/* Photo Gallery - Left Side (max 5 photos, scrollable) */}
              <div className="md:w-80 flex-shrink-0">
                <div className="relative">
                  <div className="aspect-square rounded-lg overflow-hidden bg-muted">
                    <img 
                      src={currentImages[currentImageIndex]}
                      alt={`${selectedProduct.name} - Image ${currentImageIndex + 1}`}
                      className="w-full h-full object-cover"
                      data-testid={`product-detail-image-${currentImageIndex}`}
                    />
                  </div>

                  {/* Navigation arrows for multiple images */}
                  {currentImages.length > 1 && (
                    <>
                      <Button
                        variant="outline"
                        size="icon"
                        className="absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
                        onClick={prevImage}
                        data-testid="button-prev-image"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="icon"
                        className="absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white"
                        onClick={nextImage}
                        data-testid="button-next-image"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </>
                  )}

                  {/* Image counter/dots */}
                  {currentImages.length > 1 && (
                    <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
                      {currentImages.slice(0, 5).map((_, idx) => (
                        <button
                          key={idx}
                          className={`w-2 h-2 rounded-full ${
                            currentImageIndex === idx ? 'bg-primary' : 'bg-gray-400'
                          }`}
                          onClick={() => setCurrentImageIndex(idx)}
                          aria-label={`Go to image ${idx + 1}`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Thumbnail strip (max 5) */}
                {currentImages.length > 1 && (
                  <div className="flex gap-2 mt-3 overflow-x-auto pb-2">
                    {currentImages.slice(0, 5).map((img, idx) => (
                      <div
                        key={idx}
                        className={`w-20 h-20 rounded-md overflow-hidden cursor-pointer border-2 flex-shrink-0 ${
                          currentImageIndex === idx ? 'border-primary' : 'border-transparent'
                        }`}
                        onClick={() => setCurrentImageIndex(idx)}
                        data-testid={`thumbnail-product-image-${idx}`}
                      >
                        <img 
                          src={img}
                          alt={`Thumbnail ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Product Details - Right Side */}
              <div className="flex-1 space-y-4">
                <div>
                  <p className="text-3xl font-bold text-primary">
                    ${currentPrice > 0 ? currentPrice.toFixed(2) : selectedProduct.basePrice.toFixed(2)}
                  </p>
                  {selectedSizeData ? (
                    <Badge className={`mt-2 ${selectedSizeData.inStock ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {selectedSizeData.inStock 
                        ? `In Stock (${selectedSizeData.stockQuantity || 0} available)` 
                        : 'Out of Stock'}
                    </Badge>
                  ) : selectedProduct.inStock ? (
                    <Badge className="mt-2 bg-green-100 text-green-800">
                      In Stock ({selectedProduct.stockQuantity || 0} available)
                    </Badge>
                  ) : (
                    <Badge variant="destructive" className="mt-2">Out of Stock</Badge>
                  )}
                </div>

                <p className="text-muted-foreground">{selectedProduct.description}</p>

                {/* Size Selection - Required */}
                <div className="space-y-2">
                  <Label className="text-base font-medium">
                    Select Size <span className="text-red-500">*</span>
                  </Label>
                  <Select value={selectedSize} onValueChange={handleSizeChange}>
                    <SelectTrigger data-testid="select-product-size">
                      <SelectValue placeholder="Choose a size..." />
                    </SelectTrigger>
                    <SelectContent>
                      {getSizeOptions(selectedProduct).map((sizeOption) => (
                        <SelectItem 
                          key={sizeOption.name} 
                          value={sizeOption.name}
                          disabled={!sizeOption.inStock}
                        >
                          {sizeOption.name} - ${sizeOption.price.toFixed(2)} 
                          {!sizeOption.inStock && ' (Out of Stock)'}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Price varies by size selection
                  </p>
                </div>

                {/* Quantity Selection */}
                <div className="space-y-2">
                  <Label className="text-base font-medium">Quantity</Label>
                  <Select defaultValue="1"> 
                    <SelectTrigger data-testid="select-product-quantity">
                      <SelectValue placeholder="1" />
                    </SelectTrigger>
                    <SelectContent>
                      {[...Array(selectedSizeData?.stockQuantity || selectedProduct.stockQuantity || 10).keys()].map((num) => (
                        <SelectItem key={num + 1} value={(num + 1).toString()}>
                          {num + 1}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Product Details Tabs - Moved above action buttons */}
                <div className="border-t pt-4">
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm mb-2">Product Details</h4>
                      <p className="text-sm text-muted-foreground">
                        {selectedProduct.description || "High-quality product with excellent craftsmanship and attention to detail."}
                      </p>
                    </div>
                    
                    <div>
                      <h4 className="font-medium text-sm mb-2">Specifications</h4>
                      <div className="space-y-1 text-sm text-muted-foreground">
                        <div className="flex justify-between">
                          <span>Material:</span>
                          <span>Premium Quality</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Care:</span>
                          <span>Machine Washable</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Origin:</span>
                          <span>Imported</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-3 pt-4">
                  <Button
                    className="flex-1"
                    onClick={handleAddToCart}
                    disabled={!selectedSize || (selectedSizeData && !selectedSizeData.inStock)}
                    data-testid="button-add-to-cart"
                  >
                    <ShoppingCart className="h-4 w-4 mr-2" />
                    Add to Cart
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-10 w-10"
                    onClick={() => {
                      toast({
                        title: "Added to Wishlist",
                        description: `${selectedProduct.name} has been added to your wishlist`,
                      });
                    }}
                    data-testid="button-add-to-wishlist"
                  >
                    <Heart className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    onClick={handleSendAsGift}
                    disabled={!selectedSize || (selectedSizeData && !selectedSizeData.inStock)}
                    data-testid="button-send-as-gift"
                  >
                    <Gift className="h-4 w-4 mr-2" />
                    Send as Gift
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Store / Customer Reviews Section */}
      <Card>
        <CardHeader>
          <CardTitle>Store / Customer Reviews</CardTitle>
          <CardDescription>
            See what our customers are saying
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Write a Review Section - Only for logged in users */}
          {user && (
            <div className="p-4 bg-muted/30 rounded-lg border-2 border-dashed">
              <h3 className="font-medium text-sm mb-3">Write a Review</h3>
              <div className="space-y-3">
                <div>
                  <Label className="text-sm mb-2 block">Your Rating</Label>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-6 w-6 cursor-pointer transition-colors ${
                          i < reviewRating
                            ? 'text-yellow-500 fill-yellow-500'
                            : 'text-gray-300 hover:text-yellow-400'
                        }`}
                        onClick={() => setReviewRating(i + 1)}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <Label className="text-sm mb-2 block">Your Review</Label>
                  <Textarea
                    placeholder="Share your experience with this store..."
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    rows={3}
                  />
                </div>
                <Button onClick={handleSubmitReview} className="w-full">
                  Submit Review
                </Button>
              </div>
            </div>
          )}

          {/* Mock reviews data */}
          {[
            {
              id: 1,
              author: "Sarah M.",
              rating: 5,
              comment: "Amazing products and great customer service! Will definitely shop here again.",
              date: "2 days ago"
            },
            {
              id: 2,
              author: "John D.",
              rating: 4,
              comment: "Good quality items. Fast delivery and responsive staff.",
              date: "1 week ago"
            },
            {
              id: 3,
              author: "Maria L.",
              rating: 5,
              comment: "Love this store! Everything I ordered was exactly as described.",
              date: "2 weeks ago"
            }
          ].map((review) => (
            <div key={review.id} className="p-4 bg-muted/50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-sm font-bold">
                    {review.author.charAt(0)}
                  </div>
                  <div>
                    <p className="font-medium text-sm">{review.author}</p>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`h-3 w-3 ${
                            i < review.rating
                              ? 'text-yellow-500 fill-yellow-500'
                              : 'text-gray-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                <span className="text-xs text-muted-foreground">{review.date}</span>
              </div>
              <p className="text-sm text-muted-foreground">{review.comment}</p>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Floating Cart Button */}
      {getTotalCartItems() > 0 && (
        <Button
          onClick={() => setShowCheckout(true)}
          className="fixed bottom-[calc(var(--bottom-nav-height)+1rem)] right-6 h-14 w-14 rounded-full shadow-lg z-50"
          size="icon"
          data-testid="floating-cart-button"
        >
          <ShoppingCart className="h-6 w-6" />
          <Badge 
            className="absolute -top-1 -right-1 h-6 w-6 flex items-center justify-center rounded-full bg-red-500 text-white p-0"
          >
            {getTotalCartItems()}
          </Badge>
        </Button>
      )}

      {/* Checkout Dialog */}
      <Dialog open={showCheckout} onOpenChange={setShowCheckout}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Shopping Cart</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Cart Items */}
            {cartItems.map((item, index) => (
              <div key={`${item.id}-${item.size}-${index}`} className="flex items-center justify-between p-4 border rounded-lg">
                <div className="flex-1">
                  <h4 className="font-medium">{item.name}</h4>
                  <p className="text-sm text-muted-foreground">Size: {item.size}</p>
                  <p className="text-sm font-semibold text-primary">${item.price.toFixed(2)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCartItems(prev => {
                          const updated = [...prev];
                          if (updated[index].quantity > 1) {
                            updated[index].quantity -= 1;
                          } else {
                            updated.splice(index, 1);
                          }
                          return updated;
                        });
                      }}
                    >
                      -
                    </Button>
                    <span className="w-8 text-center">{item.quantity}</span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setCartItems(prev => {
                          const updated = [...prev];
                          updated[index].quantity += 1;
                          return updated;
                        });
                      }}
                    >
                      +
                    </Button>
                  </div>
                  <p className="font-bold w-20 text-right">
                    ${(item.price * item.quantity).toFixed(2)}
                  </p>
                </div>
              </div>
            ))}

            {/* Cart Summary */}
            <div className="border-t pt-4 space-y-2">
              <div className="flex justify-between text-lg font-semibold">
                <span>Total:</span>
                <span>${getCartTotal().toFixed(2)}</span>
              </div>
              
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowCheckout(false)}
                >
                  Continue Shopping
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setShowCheckout(false);
                    setShowCheckoutWizard(true);
                  }}
                  data-testid="button-proceed-checkout"
                >
                  Proceed to Checkout
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Checkout Wizard with 4-Tab Structure */}
      <CheckoutWizard
        open={showCheckoutWizard}
        onClose={() => setShowCheckoutWizard(false)}
        onOrderComplete={handleOrderComplete}
        items={cartItems.map((item, index) => ({
          id: String(index),
          name: `${item.name} (${item.size})`,
          price: item.price,
          quantity: item.quantity,
        }))}
        onUpdateItem={handleUpdateCartItem}
        businessName={business.name}
        businessId={business.id}
        capabilities={{
          businessType: 'SHOP',
          enableDineIn: false,
          enableTakeout: true,
          enableDelivery: true,
          enableGifts: true,
          onlineOrderingEnabled: true,
          deliveryFee: 5.99,
          bookingFee: 0,
        }}
        isBusinessPOS={false}
        userWalletBalance={user?.walletBalance ?? 0}
      />
    </div>
  );
}