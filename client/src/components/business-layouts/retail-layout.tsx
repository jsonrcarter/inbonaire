import React, { useState } from "react";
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
  Eye
} from "lucide-react";
import { ProductDetailsPopup } from "@/components/product-details-popup";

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

interface RetailLayoutProps {
  business: {
    id: number;
    name: string;
    description: string;
    address: string;
    phone: string;
    imageUrl: string;
  };
  products?: Product[];
  onAddToCart?: (product: Product) => void;
  onAddToWishlist?: (product: Product) => void;
}

export function RetailLayout({ 
  business, 
  products = [],
  onAddToCart,
  onAddToWishlist 
}: RetailLayoutProps) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isProductPopupOpen, setIsProductPopupOpen] = useState(false);

  const categories = ["all", ...Array.from(new Set(products.map(p => p.category)))];
  
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === "all" || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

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
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Hero Section */}
      <div className="relative h-48 rounded-xl overflow-hidden">
        <img 
          src={business.imageUrl}
          alt={business.name}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
          <div className="text-center text-white">
            <h1 className="text-3xl font-bold mb-2">{business.name}</h1>
            <p className="text-lg opacity-90">{business.description}</p>
          </div>
        </div>
      </div>

      {/* Search and Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4 items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search products..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            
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
        </CardContent>
      </Card>

      {/* Products Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Package className="h-6 w-6" />
            Products ({filteredProducts.length})
          </h2>
        </div>

        {viewMode === "grid" ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {filteredProducts.map(product => (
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
                      <Badge variant="destructive">Out of Stock</Badge>
                    </div>
                  )}
                  <div className="absolute top-2 right-2 flex gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="opacity-80 hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAddToWishlist?.(product);
                      }}
                    >
                      <Heart className="h-3 w-3" />
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="opacity-80 hover:opacity-100"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProductClick(product);
                      }}
                    >
                      <Eye className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
                <CardContent className="p-3">
                  <h3 className="font-medium text-sm mb-1 line-clamp-2">{product.name}</h3>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-lg">${getDisplayPrice(product)}</span>
                    {product.rating && (
                      <div className="flex items-center gap-1">
                        <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                        <span className="text-xs">{product.rating}</span>
                      </div>
                    )}
                  </div>
                  {product.inStock ? (
                    <p className="text-xs text-green-600 mt-1">In Stock ({product.stockQuantity || 0} available)</p>
                  ) : (
                    <p className="text-xs text-red-600 mt-1">Out of Stock</p>
                  )}
                  <div className="flex gap-2 mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      disabled={!product.inStock}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleProductClick(product);
                      }}
                    >
                      <Eye className="h-3 w-3 mr-1" />
                      View
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1"
                      disabled={!product.inStock}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddToCart(product.id);
                      }}
                    >
                      <Plus className="h-3 w-3 mr-1" />
                      Add
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredProducts.map(product => (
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