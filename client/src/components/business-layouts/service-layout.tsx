import React, { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useCartStore } from "@/lib/cart-store";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PremiumTag } from "@/components/premium-tag";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { SpecialOfferSection } from "@/components/special-offer-section";
import { SendGiftPopup } from "@/components/send-gift-popup";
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
  Truck,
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
  Lock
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
    imageUrl: string;
    profileImageUrl?: string;
    logoUrl?: string;
    rating?: number;
    priceRange: string;
    isPremium?: boolean;
    premiumStatus?: string;
    deliveryAvailable?: boolean;
    tabsEnabled?: boolean;
    bookingsEnabled?: boolean;
  };
  services?: ServiceItem[];
  newProducts?: NewProduct[];
  photoGallery?: string[];
  onBookService?: (service: ServiceItem) => void;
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
  onEditSocialMedia?: () => void;
  onEditLogo?: () => void;
}

export function ServiceLayout({ 
  business, 
  services = [],
  newProducts = [],
  photoGallery = [],
  onBookService,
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
  onEditSocialMedia,
  onEditLogo
}: ServiceLayoutProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const cartStore = useCartStore();
  
  const [showServiceDetails, setShowServiceDetails] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [selectedProduct, setSelectedProduct] = useState<NewProduct | null>(null);
  const [showProductDetails, setShowProductDetails] = useState(false);
  const [serviceQuantity, setServiceQuantity] = useState(1);
  const [showGiftPopup, setShowGiftPopup] = useState(false);
  const [giftItem, setGiftItem] = useState<{name: string; price: string; imageUrl?: string; id: number; type: 'service' | 'product'} | null>(null);
  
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
    setSelectedService(service);
    onBookService?.(service);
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

  // Mock new products if none provided
  const displayProducts = newProducts.length > 0 ? newProducts : [
    {
      id: 1,
      name: "Aromatherapy Oil Set",
      description: "Premium essential oils for relaxation",
      price: "45.00",
      imageUrl: "https://images.unsplash.com/photo-1608571423902-eed4a5ad8108?w=400&h=400&fit=crop"
    },
    {
      id: 2,
      name: "Spa Gift Certificate",
      description: "Perfect gift for someone special",
      price: "100.00",
      imageUrl: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=400&h=400&fit=crop"
    }
  ];

  // Mock photo gallery if none provided
  const displayGallery = photoGallery.length > 0 ? photoGallery : [
    "https://images.unsplash.com/photo-1600334089648-b0d9d3028eb2?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1544161515-4ab6ce6db874?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1519823551278-64ac92734fb1?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1552693673-1bf958298935?w=400&h=300&fit=crop",
    "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=400&h=300&fit=crop"
  ];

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
          <div className="relative group/logo">
            <div className="w-24 h-24 rounded-full border-4 border-white overflow-hidden shadow-lg">
              <img 
                src={business.profileImageUrl || "https://images.unsplash.com/photo-1507652313519-d4e9174996dd?w=200&h=200&fit=crop&auto=format&q=80"}
                alt={`${business.name} profile`}
                className="w-full h-full object-cover"
              />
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

      {/* Business Name - Below Banner */}
      <div className="text-center py-4">
        <div className="flex items-center justify-center gap-2">
          <h1 className="text-3xl font-bold">{business.name}</h1>
          <PremiumTag isPremium={business.isPremium || false} size="lg" />
        </div>
        {/* Feature Badges */}
        <div className="flex items-center justify-center gap-2 mt-2">
          {business.bookingsEnabled && (
            <Badge variant="outline" className="text-orange-600 border-orange-300 bg-orange-50 dark:bg-orange-900/20">
              <Calendar className="h-3 w-3 mr-1" />
              Appointments
            </Badge>
          )}
          {business.tabsEnabled && (
            <Badge variant="outline" className="text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
              <Users className="h-3 w-3 mr-1" />
              Open Tab
            </Badge>
          )}
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center">
        {business.bookingsEnabled && (
          <Button 
            onClick={onViewCalendar}
            className="flex items-center gap-2"
          >
            <Calendar className="h-4 w-4" />
            View Availability
          </Button>
        )}
        {business.tabsEnabled && onStartTab && (
          <Button 
            onClick={onStartTab}
            variant="outline"
            className="flex items-center gap-2 border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20"
          >
            <Users className="h-4 w-4" />
            Start Tab
          </Button>
        )}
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
              {business.description || "Professional services tailored to your wellness and beauty needs. Our experienced staff provides personalized care in a relaxing environment."}
            </p>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Licensed & Certified</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Professional Staff</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span className="text-sm">Quality Guarantee</span>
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
                <CardTitle>Business Hours</CardTitle>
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

      {/* Special Offers Section */}
      <SpecialOfferSection
        businessId={business.id}
        businessType="SERVICE"
        isOwner={isOwner}
      />

      {/* New Products/Services Card */}
      {displayProducts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>New Products & Services</CardTitle>
            <CardDescription>
              Check out our latest offerings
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
                      <span className="font-bold text-primary text-xs">${product.price}</span>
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

      {/* Available Order Types Banner */}
      {(() => {
        const orderTypes: { icon: any; label: string; available: boolean }[] = [
          { icon: Calendar, label: 'Booking', available: (business as any).hasBookingCalendar === true },
          { icon: Wrench, label: 'Mobile Service', available: (business as any).mobileServiceAvailable === true },
          { icon: Truck, label: 'Delivery', available: business.deliveryAvailable === true },
          { icon: Gift, label: 'Gift', available: (business as any).giftsEnabled === true },
        ];
        const availableTypes = orderTypes.filter(t => t.available);
        
        if (availableTypes.length === 0) return null;
        
        return (
          <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 border-blue-200 dark:border-blue-800">
            <CardContent className="py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">Service Options:</span>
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

      {/* Services Section */}
      {(services.length > 0 || isOwner) && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-5 w-5" />
                <CardTitle>Our Services</CardTitle>
              </div>
              {isOwner && onAddListing && (
                <Button size="sm" onClick={onAddListing} data-testid="add-service-btn">
                  <Plus className="h-4 w-4 mr-1" />
                  Add Service
                </Button>
              )}
            </div>
            <CardDescription>
              Professional services tailored to your needs
            </CardDescription>
          </CardHeader>
          <CardContent>
            {categories.length > 1 ? (
              <Tabs defaultValue={categories[0]} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  {categories.slice(0, 3).map(category => (
                    <TabsTrigger 
                      key={category} 
                      value={category}
                      className="capitalize"
                      data-testid={`tab-${category}`}
                    >
                      {getCategoryDisplayName(category)}
                    </TabsTrigger>
                  ))}
                </TabsList>
                
                {categories.map(category => (
                  <TabsContent key={category} value={category} className="mt-6">
                    <div className="grid gap-4">
                      {services
                        .filter(service => service.category === category)
                        .map(service => (
                          <ServiceCard 
                            key={service.id}
                            service={service}
                            onBook={() => handleBookNow(service)}
                            onViewDetails={() => handleViewDetails(service)}
                          />
                        ))}
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
            ) : (
              <div className="grid gap-4">
                {services.map(service => (
                  <ServiceCard 
                    key={service.id}
                    service={service}
                    onBook={() => handleBookNow(service)}
                    onViewDetails={() => handleViewDetails(service)}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Photo Gallery */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Photo Gallery</CardTitle>
              <CardDescription>
                See our facility and services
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
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {displayGallery.map((photoUrl, index) => (
              <img 
                key={index}
                src={photoUrl}
                alt={`Gallery ${index + 1}`}
                className="w-full h-32 md:h-40 object-cover rounded-lg hover:scale-105 transition-transform cursor-pointer"
                data-testid={`gallery-image-${index}`}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {services.length === 0 && (
        <Card>
          <CardContent className="p-8 text-center">
            <CheckCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Services Yet</h3>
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

      {/* Service Details Dialog - Large Popup Similar to Community Challenges */}
      <Dialog open={showServiceDetails} onOpenChange={setShowServiceDetails}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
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
                    {selectedService.popular && (
                      <div className="absolute top-3 left-3">
                        <Badge className="text-sm px-3 py-1">
                          Popular
                        </Badge>
                      </div>
                    )}
                  </div>
                )}

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  {/* Full Description */}
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">About This Service</h3>
                    <p className="text-muted-foreground">
                      {selectedService.fullDescription || selectedService.description}
                    </p>
                  </div>

                  {/* Photo Gallery - Only for Rental Services (max 7 photos) */}
                  {selectedService.photos && selectedService.photos.length > 0 && 
                   selectedService.category.toLowerCase().includes('rental') && (
                    <div>
                      <h3 className="font-semibold mb-2 text-foreground">Photo Gallery</h3>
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
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm text-foreground">Duration</h4>
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {selectedService.duration}
                      </p>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm text-foreground">Category</h4>
                      <p className="text-sm text-muted-foreground capitalize">
                        {getCategoryDisplayName(selectedService.category)}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm text-foreground">Price</h4>
                      <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-1">
                        <DollarSign className="h-4 w-4" />
                        ${selectedService.price}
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
                    <h3 className="font-semibold mb-2 text-foreground">Benefits</h3>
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
                      <h3 className="font-semibold mb-2 text-foreground">Requirements</h3>
                      <p className="text-sm text-muted-foreground">{selectedService.requirements}</p>
                    </div>
                  )}

                  {/* Quantity Selector */}
                  <div className="flex items-center gap-3 pt-4 border-t">
                    <span className="text-sm font-medium">Quantity:</span>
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
                      ${(parseFloat(selectedService.price) * serviceQuantity).toFixed(2)}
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
                        cartStore.addItem({
                          menuItemId: selectedService.id,
                          name: selectedService.name,
                          price: parseFloat(selectedService.price),
                          quantity: serviceQuantity,
                          businessId: business.id,
                          businessName: business.name,
                          imageUrl: selectedService.imageUrl,
                        });
                        toast({
                          title: "Added to Cart",
                          description: `${selectedService.name} x${serviceQuantity} added to your cart`
                        });
                        setShowServiceDetails(false);
                      }}
                      data-testid="service-add-to-cart-button"
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Add to Cart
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
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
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
                    <Badge className="text-sm px-3 py-1">New Product</Badge>
                  </div>
                </div>

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  {/* Product Description */}
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">About This Product</h3>
                    <p className="text-muted-foreground">{selectedProduct.description}</p>
                  </div>

                  {/* Product Details */}
                  <div className="p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-sm text-foreground mb-1">Price</h4>
                        <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                          ${selectedProduct.price}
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
                        cartStore.addItem({
                          menuItemId: selectedProduct.id,
                          name: selectedProduct.name,
                          price: parseFloat(selectedProduct.price),
                          quantity: 1,
                          businessId: business.id,
                          businessName: business.name,
                          imageUrl: selectedProduct.imageUrl,
                        });
                        toast({
                          title: "Added to Cart",
                          description: `${selectedProduct.name} added to your cart`
                        });
                        setShowProductDetails(false);
                      }}
                      data-testid="product-add-to-cart"
                    >
                      <ShoppingCart className="h-4 w-4 mr-2" />
                      Add to Cart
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
    </div>
  );
}

interface ServiceCardProps {
  service: ServiceItem;
  onBook: () => void;
  onViewDetails: () => void;
}

function ServiceCard({ service, onBook, onViewDetails }: ServiceCardProps) {
  return (
    <div 
      className="service-item border rounded-lg p-4 hover:shadow-md transition-shadow cursor-pointer"
      onClick={onViewDetails}
      data-testid={`service-card-${service.id}`}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="font-semibold text-lg">{service.name}</h3>
            {service.popular && (
              <Badge variant="secondary" className="text-xs">
                Popular
              </Badge>
            )}
          </div>
          <p className="text-muted-foreground text-sm mb-3 line-clamp-2">
            {service.description}
          </p>
          
          <div className="flex items-center gap-4 text-sm text-muted-foreground mb-3">
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>{service.duration}</span>
            </div>
            <div className="flex items-center gap-1">
              <DollarSign className="h-4 w-4" />
              <span>${service.price}</span>
            </div>
          </div>

          {service.staff && service.staff.length > 0 && (
            <div className="flex items-center gap-2 mb-3">
              <User className="h-4 w-4" />
              <div className="flex gap-1">
                {service.staff.map(staffMember => (
                  <Badge key={staffMember} variant="outline" className="text-xs">
                    {staffMember}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="text-right ml-4">
          <div className="text-2xl font-bold mb-2">${service.price}</div>
          <Button 
            onClick={(e) => {
              e.stopPropagation();
              onBook();
            }}
            data-testid={`service-book-${service.id}`}
          >
            Book Now
          </Button>
        </div>
      </div>
    </div>
  );
}
