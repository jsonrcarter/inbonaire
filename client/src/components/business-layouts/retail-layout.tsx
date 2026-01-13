import React, { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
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
  Truck,
  Pencil,
  Settings,
  FileText,
  Image,
  DollarSign,
  PlusCircle,
  Phone,
  Globe,
  ChevronDown,
  Lock
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { PasswordVerificationModal } from "@/components/profile-editors";
import { ProductDetailsPopup } from "@/components/product-details-popup";
import { PremiumTag } from "@/components/premium-tag";
import { SpecialOfferSection } from "@/components/special-offer-section";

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
  sizes?: { name: string; price: number; inStock: boolean }[];
  tags?: string[];
  sku?: string;
  weight?: string;
  dimensions?: string;
  specifications?: { [key: string]: string };
  // Legacy support for existing layouts
  price?: string;
  image?: string;
}

interface NewProduct {
  id: number;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
}

interface RetailLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    imageUrl: string;
    profileImageUrl?: string;
    rating?: number;
    priceRange?: string;
    isPremium?: boolean;
    latitude?: number;
    longitude?: number;
    deliveryAvailable?: boolean;
  };
  products?: Product[];
  newProducts?: NewProduct[];
  onAddToCart?: (product: Product) => void;
  onAddToWishlist?: (product: Product) => void;
  isOwner?: boolean;
  onEditAbout?: () => void;
  onEditContact?: () => void;
  onEditHours?: () => void;
  onEditGallery?: () => void;
  onAddListing?: () => void;
  onEditHero?: () => void;
  onEditName?: () => void;
  onEditFeatures?: () => void;
  onEditOrderTypes?: () => void;
  onEditPriceRange?: () => void;
  onEditLocation?: () => void;
  onEditSocialMedia?: () => void;
}

export function RetailLayout({ 
  business, 
  products = [],
  newProducts = [],
  onAddToCart,
  onAddToWishlist,
  isOwner = false,
  onEditAbout,
  onEditContact,
  onEditHours,
  onEditGallery,
  onAddListing,
  onEditHero,
  onEditName,
  onEditFeatures,
  onEditOrderTypes,
  onEditPriceRange,
  onEditLocation,
  onEditSocialMedia
}: RetailLayoutProps) {
  const [isQuickEditOpen, setIsQuickEditOpen] = useState(false);
  const [showPasswordVerification, setShowPasswordVerification] = useState(false);
  const [isPasswordVerified, setIsPasswordVerified] = useState(false);
  
  const handleQuickEditToggle = (open: boolean) => {
    if (open && !isPasswordVerified) {
      setShowPasswordVerification(true);
    } else {
      setIsQuickEditOpen(open);
    }
  };
  
  const handlePasswordVerified = () => {
    setIsPasswordVerified(true);
    setIsQuickEditOpen(true);
  };
  
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isProductPopupOpen, setIsProductPopupOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);
  const productsPerPage = 12;

  const categories = ["all", ...Array.from(new Set(products.map(p => p.category)))];
  
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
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
    const lat = business.latitude || 12.1784; // Default to Bonaire coordinates
    const lng = business.longitude || -68.2385;
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
    window.open(mapsUrl, '_blank');
  };

  // Mock new products if none provided
  const displayNewProducts = newProducts.length > 0 ? newProducts : [
    {
      id: 1,
      name: "Summer Collection 2024",
      description: "Fresh arrivals perfect for the season",
      price: "29.99",
      imageUrl: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=400&h=400&fit=crop"
    },
    {
      id: 2,
      name: "Limited Edition Set",
      description: "Exclusive bundle deal - save 30%",
      price: "79.99",
      imageUrl: "https://images.unsplash.com/photo-1556906781-9cba4a74aaa5?w=400&h=400&fit=crop"
    }
  ];

  const handleProductClick = (product: Product) => {
    setSelectedProduct(product);
    setIsProductPopupOpen(true);
  };

  const handleAddToCart = (productId: number, size?: string, quantity?: number, giftRecipient?: number) => {
    const product = products.find(p => p.id === productId);
    if (product && onAddToCart) {
      // Transform to legacy format for existing onAddToCart handler
      const legacyProduct = {
        ...product,
        price: product.price || product.basePrice.toString(),
        image: product.image || product.images?.[0] || ""
      };
      onAddToCart(legacyProduct);
    }
  };

  const getDisplayPrice = (product: Product) => {
    return product.price || `${product.basePrice}`;
  };

  const getDisplayImage = (product: Product) => {
    return product.image || product.images?.[0] || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop&auto=format&q=80';
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Section with Profile Photo */}
      <div className="relative h-64 md:h-80 rounded-xl overflow-hidden group">
        <img 
          src={business.imageUrl}
          alt={business.name}
          className="w-full h-full object-cover"
        />

        {/* Edit Hero Button - Owner Only */}
        {isOwner && onEditHero && (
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

      {/* Owner Quick Edit Panel - Collapsible Dropdown */}
      {isOwner && (
        <Collapsible open={isQuickEditOpen} onOpenChange={handleQuickEditToggle}>
          <CollapsibleTrigger asChild>
            <Button 
              variant="outline" 
              className="w-full mb-4 border-primary/30 bg-primary/5 hover:bg-primary/10"
            >
              <Settings className="h-4 w-4 mr-2" />
              Quick Edit Profile
              <ChevronDown className={`h-4 w-4 ml-auto transition-transform ${isQuickEditOpen ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <Card className="mb-4 border-primary/30 bg-primary/5">
              <CardContent className="pt-4">
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {onEditAbout && (
                    <Button variant="outline" size="sm" onClick={onEditAbout} className="justify-start">
                      <FileText className="h-4 w-4 mr-2" />
                      About
                    </Button>
                  )}
                  {onEditContact && (
                    <Button variant="outline" size="sm" onClick={onEditContact} className="justify-start">
                      <Phone className="h-4 w-4 mr-2" />
                      Contact
                    </Button>
                  )}
                  {onEditHours && (
                    <Button variant="outline" size="sm" onClick={onEditHours} className="justify-start">
                      <Clock className="h-4 w-4 mr-2" />
                      Hours
                    </Button>
                  )}
                  {onEditGallery && (
                    <Button variant="outline" size="sm" onClick={onEditGallery} className="justify-start">
                      <Image className="h-4 w-4 mr-2" />
                      Gallery
                    </Button>
                  )}
                  {onEditPriceRange && (
                    <Button variant="outline" size="sm" onClick={onEditPriceRange} className="justify-start">
                      <DollarSign className="h-4 w-4 mr-2" />
                      Pricing
                    </Button>
                  )}
                  {onEditLocation && (
                    <Button variant="outline" size="sm" onClick={onEditLocation} className="justify-start">
                      <MapPin className="h-4 w-4 mr-2" />
                      Location
                    </Button>
                  )}
                  {onEditSocialMedia && (
                    <Button variant="outline" size="sm" onClick={onEditSocialMedia} className="justify-start">
                      <Globe className="h-4 w-4 mr-2" />
                      Social
                    </Button>
                  )}
                  {onEditOrderTypes && (
                    <Button variant="outline" size="sm" onClick={onEditOrderTypes} className="justify-start">
                      <Truck className="h-4 w-4 mr-2" />
                      Delivery
                    </Button>
                  )}
                  {onEditFeatures && (
                    <Button variant="outline" size="sm" onClick={onEditFeatures} className="justify-start">
                      <Star className="h-4 w-4 mr-2" />
                      Features
                    </Button>
                  )}
                  {onAddListing && (
                    <Button variant="outline" size="sm" onClick={onAddListing} className="justify-start">
                      <PlusCircle className="h-4 w-4 mr-2" />
                      Add Item
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      )}

      {/* Password Verification Modal for Quick Edit */}
      <PasswordVerificationModal
        open={showPasswordVerification}
        onOpenChange={setShowPasswordVerification}
        onVerified={handlePasswordVerified}
        title="Verify Password to Edit Profile"
      />

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3">
        <Button 
          className="flex items-center gap-2"
        >
          <ShoppingCart className="h-4 w-4" />
          Shop Now
        </Button>
        
        <Button variant="outline" className="flex items-center gap-2">
          <Heart className="h-4 w-4" />
          Save to Favorites
        </Button>
      </div>

      {/* About Us and Business Hours Cards */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* About Us */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>About Us</CardTitle>
              {isOwner && onEditAbout && (
                <Button variant="ghost" size="sm" onClick={onEditAbout} data-testid="button-edit-about">
                  <Pencil className="h-4 w-4 mr-1" />
                  <span className="hidden sm:inline">Edit</span>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-muted-foreground leading-relaxed">
              {business.description || "Your trusted local shop offering quality products and exceptional customer service. We pride ourselves on bringing the best selection to the Bonaire community."}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Quality Guaranteed</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Local Business</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Fast Service</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Business Hours */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <CardTitle>Opening Hours</CardTitle>
                {business.deliveryAvailable && (
                  <div className="ml-2 flex items-center" title="Delivery Available">
                    <Truck className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                )}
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
          </CardContent>
        </Card>
      </div>

      {/* Location Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5" />
              <CardTitle>Location</CardTitle>
            </div>
            {isOwner && onEditContact && (
              <Button variant="ghost" size="sm" onClick={onEditContact} data-testid="button-edit-contact">
                <Pencil className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">{business.address || "Kralendijk, Bonaire"}</p>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium">Phone:</span> {business.phone || "Not available"}
          </p>
          <Button 
            variant="outline" 
            className="w-full flex items-center gap-2"
            onClick={handleViewOnMaps}
          >
            <MapPin className="h-4 w-4" />
            View on Maps
          </Button>
        </CardContent>
      </Card>

      {/* Special Offers Section */}
      <SpecialOfferSection
        businessId={business.id}
        businessType="SHOP"
        isOwner={isOwner}
      />

      {/* New Products Card */}
      {displayNewProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>New Products</CardTitle>
            <CardDescription>
              Check out our latest arrivals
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
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <h4 className="font-medium text-sm mb-1 line-clamp-1">{product.name}</h4>
                    <p className="text-xs text-muted-foreground mb-2 line-clamp-2">{product.description}</p>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-primary text-sm">${product.price}</span>
                      <Button 
                        size="sm" 
                        variant="outline"
                        className="h-7 px-2 text-xs"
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

      {/* Search Bar */}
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

      {/* Filters and View Mode */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4" />
          <select 
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border rounded px-3 py-2 text-sm"
          >
            {categories.map(category => (
              <option key={category} value={category}>
                {category === "all" ? "All Categories" : category.charAt(0).toUpperCase() + category.slice(1)}
              </option>
            ))}
          </select>
        </div>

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
      </div>

      {/* Products Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Products ({filteredProducts.length})
          </h2>
          {isOwner && onAddListing && (
            <Button size="sm" onClick={onAddListing} data-testid="add-product-btn">
              <Plus className="h-4 w-4 mr-1" />
              Add Product
            </Button>
          )}
        </div>

        {viewMode === "grid" ? (
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {paginatedProducts.map(product => (
              <Card key={product.id} className="retail-item overflow-hidden cursor-pointer" onClick={() => handleProductClick(product)}>
                <div className="aspect-square relative">
                  <img 
                    src={getDisplayImage(product)}
                    alt={product.name}
                    className="w-full h-full object-cover transition-transform hover:scale-105"
                    loading="lazy"
                    onError={(e) => {
                      const target = e.target as HTMLImageElement;
                      target.src = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop&auto=format&q=80';
                    }}
                  />
                  {!product.inStock && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <Badge variant="destructive" className="text-[10px] px-1">Out of Stock</Badge>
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
                <CardContent className="p-2">
                  <h3 className="font-medium text-xs mb-1 line-clamp-2">{product.name}</h3>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-sm">${getDisplayPrice(product)}</span>
                    {product.rating && (
                      <div className="flex items-center gap-0.5">
                        <Star className="h-2.5 w-2.5 fill-yellow-400 text-yellow-400" />
                        <span className="text-[10px]">{product.rating}</span>
                      </div>
                    )}
                  </div>
                  {product.inStock ? (
                    <p className="text-[10px] text-green-600">In Stock</p>
                  ) : (
                    <p className="text-[10px] text-red-600">Out of Stock</p>
                  )}
                  <Button
                    size="sm"
                    className="w-full mt-2 h-7 text-[10px]"
                    disabled={!product.inStock}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleAddToCart(product.id);
                    }}
                  >
                    <Plus className="h-3 w-3 mr-1" />
                    Add to Cart
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {paginatedProducts.map(product => (
              <Card key={product.id} className="retail-item cursor-pointer hover:shadow-md transition-shadow" onClick={() => handleProductClick(product)}>
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    <div className="w-24 h-24 relative flex-shrink-0">
                      <img 
                        src={getDisplayImage(product)}
                        alt={product.name}
                        className="w-full h-full object-cover rounded transition-transform hover:scale-105"
                        loading="lazy"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.src = 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop&auto=format&q=80';
                        }}
                      />
                      {!product.inStock && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded">
                          <Badge variant="destructive" className="text-xs">Out of Stock</Badge>
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-medium text-lg mb-1">{product.name}</h3>
                          <p className="text-sm text-muted-foreground mb-2 line-clamp-2">
                            {product.description}
                          </p>
                          {product.tags && (
                            <div className="flex gap-1 mb-2">
                              {product.tags.map(tag => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  {tag}
                                </Badge>
                              ))}
                            </div>
                          )}
                          <div className="flex items-center gap-4">
                            <span className="font-bold text-xl">${getDisplayPrice(product)}</span>
                            {product.rating && (
                              <div className="flex items-center gap-1">
                                <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                                <span className="text-sm">{product.rating} ({product.reviewCount || 0})</span>
                              </div>
                            )}
                            {product.inStock ? (
                              <Badge variant="outline" className="text-green-600">
                                In Stock ({product.stockQuantity || 0})
                              </Badge>
                            ) : (
                              <Badge variant="destructive">
                                Out of Stock
                              </Badge>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 ml-4">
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
                            View
                          </Button>
                          <Button
                            size="sm"
                            disabled={!product.inStock}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAddToCart(product.id);
                            }}
                          >
                            <ShoppingCart className="h-4 w-4 mr-1" />
                            Add
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {filteredProducts.length === 0 && (
          <Card>
            <CardContent className="p-8 text-center">
              <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No products found</h3>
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
              Previous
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
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>

      {/* Product Details Popup */}
      <ProductDetailsPopup
        isOpen={isProductPopupOpen}
        onClose={() => setIsProductPopupOpen(false)}
        product={selectedProduct}
        onAddToCart={handleAddToCart}
        onAddToWishlist={onAddToWishlist}
      />
    </div>
  );
}