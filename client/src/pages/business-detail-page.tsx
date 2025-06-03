import React, { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DietaryFilters } from "@/components/dietary-filters";
import { 
  MapPin, 
  Heart, 
  Star, 
  Clock, 
  Phone, 
  Globe, 
  Navigation, 
  ChevronDown, 
  MessageSquare, 
  Plus, 
  Minus,
  ShoppingCart,
  Camera,
  Utensils,
  Leaf,
  Shield,
  Award,
  Eye,
  X,
  MapIcon,
  Share,
  Bookmark,
  Calendar
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { BookingCalendar } from "@/components/booking-calendar";

interface MenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isVegan: boolean;
  isGlutenFree: boolean;
  isHealthy: boolean;
  category: string;
}

interface BusinessUpdate {
  id: number;
  title: string;
  description: string;
  type: 'NEW_ITEM' | 'HAPPY_HOUR' | 'SPECIAL' | 'PROMO';
  imageUrl?: string;
  createdAt: Date;
}

interface Order {
  items: { menuItem: MenuItem; quantity: number }[];
  total: number;
}

export default function BusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();

  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showAllHours, setShowAllHours] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [order, setOrder] = useState<Order>({ items: [], total: 0 });
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showBookingDialog, setShowBookingDialog] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [dietaryFilter, setDietaryFilter] = useState<string>('');

  // Fetch business details
  const { data: business, isLoading } = useQuery({
    queryKey: [`/api/businesses/${id}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}`);
      if (!res.ok) throw new Error("Failed to fetch business details");
      return res.json();
    }
  });

  // Mock menu data - would come from API
  const menuItems: MenuItem[] = [
    {
      id: 1,
      name: "Fresh Catch of the Day",
      description: "Local fish served with island vegetables and plantains",
      price: 28.00,
      imageUrl: "/api/placeholder/300/300",
      isVegan: false,
      isGlutenFree: true,
      isHealthy: true,
      category: "Main Course"
    },
    {
      id: 2,
      name: "Caribbean Lobster Special",
      description: "Grilled Caribbean lobster with garlic butter and coconut rice",
      price: 45.00,
      imageUrl: "/api/placeholder/300/300",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false,
      category: "Seafood"
    },
    {
      id: 3,
      name: "Vegan Island Bowl",
      description: "Fresh vegetables, quinoa, and tropical fruit with tahini dressing",
      price: 22.00,
      imageUrl: "/api/placeholder/300/300",
      isVegan: true,
      isGlutenFree: true,
      isHealthy: true,
      category: "Healthy"
    },
    {
      id: 4,
      name: "Island Paella",
      description: "Seafood paella with local spices and saffron rice",
      price: 32.00,
      imageUrl: "/api/placeholder/300/300",
      isVegan: false,
      isGlutenFree: false,
      isHealthy: false,
      category: "Main Course"
    }
  ];

  // Filter menu items based on dietary preferences
  const filteredMenuItems = menuItems.filter(item => {
    if (!dietaryFilter) return true;

    switch (dietaryFilter) {
      case 'vegan':
        return item.isVegan;
      case 'gluten-free':
        return item.isGlutenFree;
      case 'healthy':
        return item.isHealthy;
      default:
        return true;
    }
  });

  // Mock business updates
  const businessUpdates: BusinessUpdate[] = [
    {
      id: 1,
      title: "New Summer Menu Available",
      description: "Try our fresh seafood specials with tropical flavors",
      type: 'NEW_ITEM',
      imageUrl: "/api/placeholder/200/150",
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
    },
    {
      id: 2,
      title: "Happy Hour 4-6 PM Daily",
      description: "50% off all cocktails and appetizers",
      type: 'HAPPY_HOUR',
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000)
    }
  ];

  // Photo gallery
  const photoGallery = [
    "/api/placeholder/400/400",
    "/api/placeholder/400/400",
    "/api/placeholder/400/400",
    "/api/placeholder/400/400",
    "/api/placeholder/400/400",
    "/api/placeholder/400/400"
  ];

  // Add item to order
  const addToOrder = (menuItem: MenuItem) => {
    const existingItem = order.items.find(item => item.menuItem.id === menuItem.id);

    if (existingItem) {
      setOrder(prev => ({
        items: prev.items.map(item => 
          item.menuItem.id === menuItem.id 
            ? { ...item, quantity: item.quantity + 1 }
            : item
        ),
        total: prev.total + menuItem.price
      }));
    } else {
      setOrder(prev => ({
        items: [...prev.items, { menuItem, quantity: 1 }],
        total: prev.total + menuItem.price
      }));
    }

    toast({
      title: "Added to order",
      description: `${menuItem.name} added to your order`,
      duration: 2000,
    });
  };

  // Remove item from order
  const removeFromOrder = (menuItemId: number) => {
    const item = order.items.find(item => item.menuItem.id === menuItemId);
    if (!item) return;

    if (item.quantity > 1) {
      setOrder(prev => ({
        items: prev.items.map(orderItem => 
          orderItem.menuItem.id === menuItemId 
            ? { ...orderItem, quantity: orderItem.quantity - 1 }
            : orderItem
        ),
        total: prev.total - item.menuItem.price
      }));
    } else {
      setOrder(prev => ({
        items: prev.items.filter(orderItem => orderItem.menuItem.id !== menuItemId),
        total: prev.total - item.menuItem.price
      }));
    }
  };

  // Toggle favorite mutation
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("You must be logged in to save favorites");

      if (business.isFavorite) {
        await apiRequest("DELETE", `/api/favorites/${business.id}`);
      } else {
        await apiRequest("POST", "/api/favorites", { businessId: business.id });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${id}`] });
      toast({
        title: business.isFavorite ? "Removed from favorites" : "Added to favorites",
        description: business.isFavorite 
          ? `${business.name} has been removed from your favorites.`
          : `${business.name} has been added to your favorites.`
      });
    },
    onError: (error: Error) => {
      if (error.message.includes("must be logged in")) {
        navigate("/auth");
      }
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  // Submit review mutation
  const submitReview = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("You must be logged in to write reviews");

      await apiRequest("POST", "/api/reviews", {
        businessId: parseInt(id!),
        rating: reviewRating,
        content: reviewText
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${id}`] });
      setShowReviewForm(false);
      setReviewText('');
      setReviewRating(5);
      toast({
        title: "Review submitted",
        description: "Thank you for your feedback!"
      });
    },
    onError: (error: Error) => {
      if (error.message.includes("must be logged in")) {
        navigate("/auth");
      }
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  });

  const getDietaryBadgeColor = (type: string) => {
    switch (type) {
      case 'vegan': return 'bg-green-100 text-green-800 border-green-200';
      case 'gluten-free': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'healthy': return 'bg-purple-100 text-purple-800 border-purple-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getUpdateTypeIcon = (type: string) => {
    switch (type) {
      case 'NEW_ITEM': return <Utensils className="h-4 w-4" />;
      case 'HAPPY_HOUR': return <Clock className="h-4 w-4" />;
      case 'SPECIAL': return <Award className="h-4 w-4" />;
      case 'PROMO': return <Star className="h-4 w-4" />;
      default: return <Star className="h-4 w-4" />;
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="py-12 text-center">
          <div className="animate-pulse flex flex-col items-center">
            <div className="h-48 w-full bg-gray-200 rounded-md mb-4"></div>
            <div className="h-6 w-48 bg-gray-200 rounded-md mb-2"></div>
            <div className="h-4 w-24 bg-gray-200 rounded-md"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!business) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader showBackButton={true} />
        <div className="container mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold mb-4">Business Not Found</h2>
          <p className="text-muted-foreground mb-6">The business you're looking for doesn't exist or has been removed.</p>
          <Button onClick={() => navigate("/")}>Return to Home</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader showBackButton={true} />

      <div className="relative">
        {/* Hero Image */}
        <div className="relative h-64 overflow-hidden">
          <img 
            src={business.imageUrl} 
            alt={business.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/50" />

          {/* Action Buttons */}
          <div className="absolute top-4 right-4 flex gap-2">
            <Button 
              size="icon" 
              variant="secondary" 
              className="rounded-full bg-white/90 backdrop-blur-sm"
            >
              <Share className="h-4 w-4" />
            </Button>
            <Button 
              size="icon" 
              variant="secondary" 
              className="rounded-full bg-white/90 backdrop-blur-sm"
              onClick={() => toggleFavorite.mutate()}
            >
              <Heart className={cn("h-4 w-4", business.isFavorite && "fill-red-500 text-red-500")} />
            </Button>
          </div>
        </div>

        {/* Profile Photo - Centered at top */}
        <div className="flex justify-center -mt-16 relative z-10 mb-4">
          <Avatar className="h-32 w-32 border-4 border-white shadow-xl">
            <AvatarImage src={business.profileImageUrl || business.imageUrl} alt={business.name} />
            <AvatarFallback className="text-2xl font-bold bg-primary text-white">
              {business.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
        </div>

        {/* Business Info */}
        <div className="px-4 text-center mb-6">
          <h1 className="text-2xl font-bold mb-2">{business.name}</h1>
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="flex items-center">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={cn(
                    "h-4 w-4",
                    star <= Math.round(business.avgRating || 0)
                      ? "fill-yellow-400 text-yellow-400"
                      : "text-gray-300"
                  )}
                />
              ))}
            </div>
            <span className="text-sm text-muted-foreground">
              ({business.reviewCount || 0} reviews)
            </span>
          </div>

          <div className="flex flex-wrap justify-center gap-2 mb-4">
            <Badge variant="secondary">{business.category || 'Restaurant'}</Badge>
            {business.priceRange && (
              <Badge variant="outline">
                {business.priceRange === 'LOW' ? '$0-30' : 
                 business.priceRange === 'MEDIUM' ? '$30-60' : '$60+'}
              </Badge>
            )}
            <Badge variant="outline" className="text-green-600">Open Now</Badge>
          </div>
        </div>

        {/* Business Updates Card */}
        {businessUpdates.length > 0 && (
          <div className="px-4 mb-4">
            <h3 className="text-base font-semibold mb-2">Latest Updates</h3>
            <Card>
              <CardContent className="p-3">
                <div className="space-y-2">
                  {businessUpdates.map((update) => (
                    <div key={update.id} className="flex items-start gap-2">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                        {getUpdateTypeIcon(update.type)}
                      </div>
                      <div className="flex-1">
                        <h4 className="font-medium text-xs">{update.title}</h4>
                        <p className="text-xs text-muted-foreground">{update.description}</p>
                        <span className="text-xs text-muted-foreground">
                          {new Date(update.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      {update.imageUrl && (
                        <img 
                          src={update.imageUrl} 
                          alt={update.title}
                          className="w-8 h-8 rounded-lg object-cover"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Contact & Location */}
        <div className="px-4 mb-6 space-y-3">
          {business.address && (
            <Card>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium text-xs">Location</p>
                    <p className="text-xs text-muted-foreground">{business.address}</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-7 text-xs">
                  <Navigation className="h-3 w-3 mr-1" />
                  Directions
                </Button>
              </CardContent>
            </Card>
          )}

          {business.phone && (
            <Card>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium text-xs">Contact</p>
                    <p className="text-xs text-muted-foreground">{business.phone}</p>
                  </div>
                </div>
                <Button size="sm" variant="outline" className="h-7 text-xs">
                  <MessageSquare className="h-3 w-3 mr-1" />
                  Chat
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Booking Section - Only show for service businesses */}
          {(business.businessType === 'SERVICE' || business.businessType === 'RESTAURANT') && (
            <Card>
              <CardContent className="p-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <div>
                    <p className="font-medium text-xs">Book Appointment</p>
                    <p className="text-xs text-muted-foreground">Schedule your visit</p>
                  </div>
                </div>
                <Button 
                  size="sm" 
                  variant="default"
                  className="h-7 text-xs"
                  onClick={() => {
                    if (!user) {
                      navigate("/auth");
                      return;
                    }
                    setShowBookingDialog(true);
                  }}
                >
                  <Calendar className="h-3 w-3 mr-1" />
                  Book Now
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* About Section */}
        {business.description && (
          <div className="px-4 mb-4">
            <h3 className="text-base font-semibold mb-2">About</h3>
            <Card>
              <CardContent className="p-3">
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {business.description}
                </p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Menu Section */}
        <div className="px-4 mb-6">
          <h3 className="text-lg font-semibold mb-3">Menu</h3>

          {/* Dietary Filters */}
          <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
            <Button
              variant={!dietaryFilter ? "default" : "outline"}
              size="sm"
              onClick={() => setDietaryFilter('')}
              className="whitespace-nowrap"
            >
              All Items
            </Button>
            <DietaryFilters
              veganActive={dietaryFilter === 'vegan'}
              glutenFreeActive={dietaryFilter === 'gluten-free'}
              healthyChoiceActive={dietaryFilter === 'healthy'}
              onToggleVegan={() => setDietaryFilter(dietaryFilter === 'vegan' ? '' : 'vegan')}
              onToggleGlutenFree={() => setDietaryFilter(dietaryFilter === 'gluten-free' ? '' : 'gluten-free')}
              onToggleHealthyChoice={() => setDietaryFilter(dietaryFilter === 'healthy' ? '' : 'healthy')}
            />
          </div>

          {/* Menu Items Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredMenuItems.map((item: MenuItem, index) => {
              // Create different sizes - some items larger, some smaller
              const isLarge = index % 3 === 0; // Every 3rd item is large
              const isMedium = index % 3 === 1; // Every 3rd+1 item is medium
              const imageHeight = isLarge ? "h-40" : isMedium ? "h-32" : "h-24";
              
              return (
              <Card key={item.id} className={cn(
                "overflow-hidden hover:shadow-lg transition-shadow",
                isLarge && "md:col-span-2" // Large items span 2 columns on medium screens
              )}>
                <div className="relative">
                  <div 
                    className={cn("w-full cursor-pointer", imageHeight)}
                    onClick={() => setSelectedImage(item.imageUrl)}
                  >
                    <img 
                      src={item.imageUrl} 
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  {/* Price Badge */}
                  <div className="absolute top-2 right-2">
                    <Badge className="bg-black/70 text-white font-semibold">
                      ${item.price.toFixed(2)}
                    </Badge>
                  </div>

                  {/* Dietary Badges */}
                  <div className="absolute top-2 left-2 flex flex-col gap-1">
                    {item.isVegan && (
                      <Badge variant="outline" className="bg-green-100 text-green-800 border-green-200">
                        <Leaf className="h-3 w-3 mr-1" />
                        Vegan
                      </Badge>
                    )}
                    {item.isGlutenFree && (
                      <Badge variant="outline" className="bg-yellow-100 text-yellow-800 border-yellow-200">
                        <Shield className="h-3 w-3 mr-1" />
                        GF
                      </Badge>
                    )}
                    {item.isHealthy && (
                      <Badge variant="outline" className="bg-purple-100 text-purple-800 border-purple-200">
                        <Award className="h-3 w-3 mr-1" />
                        Healthy
                      </Badge>
                    )}
                  </div>
                </div>

                <CardContent className={cn("p-2", isLarge && "p-3")}>
                  <div className={cn("mb-2", isLarge && "mb-3")}>
                    <h4 className={cn(
                      "font-semibold mb-1",
                      isLarge ? "text-base" : isMedium ? "text-sm" : "text-xs"
                    )}>{item.name}</h4>
                    <p className={cn(
                      "text-muted-foreground mb-1 line-clamp-2",
                      isLarge ? "text-sm" : "text-xs"
                    )}>
                      {item.description}
                    </p>
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="text-xs">
                        {item.category}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        <Clock className="h-3 w-3 inline mr-1" />
                        15-20 min
                      </span>
                    </div>
                  </div>

                  {/* Add to Order Section */}
                  <div className="flex items-center justify-center">
                    {order.items.find(orderItem => orderItem.menuItem.id === item.id) ? (
                      <div className="flex items-center gap-3 w-full">
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="h-8 w-8 p-0 rounded-full"
                          onClick={() => removeFromOrder(item.id)}
                        >
                          <Minus className="h-4 w-4" />
                        </Button>
                        <div className="flex-1 text-center">
                          <span className="text-lg font-semibold">
                            {order.items.find(orderItem => orderItem.menuItem.id === item.id)?.quantity || 0}
                          </span>
                          <p className="text-xs text-muted-foreground">in cart</p>
                        </div>
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="h-8 w-8 p-0 rounded-full"
                          onClick={() => addToOrder(item)}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button 
                        onClick={() => addToOrder(item)}
                        className="w-full h-10 font-medium"
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add to Order
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
              );
            })}
          </div>

          {filteredMenuItems.length === 0 && (
            <div className="text-center py-8">
              <Utensils className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No menu items match your dietary preferences</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDietaryFilter('')}
                className="mt-2"
              >
                Clear Filters
              </Button>
            </div>
          )}
        </div>

        {/* Photo Gallery */}
        <div className="px-4 mb-6">
          <h3 className="text-lg font-semibold mb-3">Photos</h3>
          <div className="grid grid-cols-3 gap-2">
            {photoGallery.map((photo, index) => (
              <div 
                key={index}
                className="aspect-square cursor-pointer"
                onClick={() => setSelectedImage(photo)}
              >
                <img 
                  src={photo} 
                  alt={`${business.name} photo ${index + 1}`}
                  className="w-full h-full object-cover rounded-lg"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Reviews Section */}
        <div className="px-4 mb-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-semibold">Reviews</h3>
            <Button 
              size="sm" 
              variant="outline"
              className="h-7 text-xs"
              onClick={() => {
                if (!user) {
                  navigate("/auth");
                  return;
                }
                setShowReviewForm(true);
              }}
            >
              Write Review
            </Button>
          </div>

          {business.reviews && business.reviews.length > 0 ? (
            <div className="space-y-2">
              {business.reviews.slice(0, 3).map((review: any) => (
                <Card key={review.id}>
                  <CardContent className="p-2">
                    <div className="flex items-start gap-2">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-xs">{review.userName?.charAt(0).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-xs">{review.userName}</span>
                          <div className="flex">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={cn(
                                  "h-2 w-2",
                                  star <= review.rating
                                    ? "fill-yellow-400 text-yellow-400"
                                    : "text-gray-300"
                                )}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">{review.content}</p>
                        <span className="text-xs text-muted-foreground">
                          {new Date(review.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {business.reviews.length > 3 && (
                <Button variant="outline" className="w-full">
                  View All Reviews ({business.reviews.length})
                </Button>
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="p-8 text-center">
                <p className="text-muted-foreground">No reviews yet. Be the first to review!</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {/* Floating Order Button */}
      {order.items.length > 0 && (
        <div className="fixed bottom-20 left-4 right-4 z-50">
          <Button 
            className="w-full h-12 text-lg font-semibold shadow-lg"
            onClick={() => setShowOrderDialog(true)}
          >
            <ShoppingCart className="h-5 w-5 mr-2" />
            View Order (${order.total.toFixed(2)})
          </Button>
        </div>
      )}

      {/* Image Modal */}
      {selectedImage && (
        <Dialog open={!!selectedImage} onOpenChange={() => setSelectedImage(null)}>
          <DialogContent className="max-w-4xl h-[80vh] p-0 bg-background text-foreground">
            <div className="relative w-full h-full">
              <img 
                src={selectedImage} 
                alt="Full size view"
                className="w-full h-full object-contain"
              />
              <Button 
                size="icon" 
                variant="secondary"
                className="absolute top-4 right-4"
                onClick={() => setSelectedImage(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Order Dialog */}
      <Dialog open={showOrderDialog} onOpenChange={setShowOrderDialog}>
        <DialogContent className="max-w-md bg-background text-foreground">
          <DialogHeader>
            <DialogTitle className="text-foreground">Your Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {order.items.map((item) => (
              <div key={item.menuItem.id} className="flex items-center justify-between">
                <div className="flex-1">
                  <p className="font-medium text-sm text-foreground">{item.menuItem.name}</p>
                  <p className="text-sm text-muted-foreground">
                    ${item.menuItem.price.toFixed(2)} x {item.quantity}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-6 w-6 p-0"
                    onClick={() => removeFromOrder(item.menuItem.id)}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="text-sm font-medium text-foreground">{item.quantity}</span>
                  <Button 
                    size="sm" 
                    variant="outline" 
                    className="h-6 w-6 p-0"
                    onClick={() => addToOrder(item.menuItem)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between items-center">
              <span className="font-semibold text-foreground">Total: ${order.total.toFixed(2)}</span>
            </div>
            <Button 
              className="w-full" 
              onClick={() => {
                toast({
                  title: "Order processing",
                  description: "Redirecting to checkout...",
                });
                setShowOrderDialog(false);
              }}
            >
              Proceed to Checkout
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Review Form Dialog */}
      <Dialog open={showReviewForm} onOpenChange={setShowReviewForm}>
        <DialogContent className="max-w-md bg-background text-foreground">
          <DialogHeader>
            <DialogTitle className="text-foreground">Write a Review</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-foreground">Rating</Label>
              <div className="flex gap-1 mt-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={cn(
                        "h-6 w-6",
                        star <= reviewRating
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-300 dark:text-gray-600"
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="review" className="text-foreground">Your Review</Label>
              <Textarea
                id="review"
                placeholder="Share your experience..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="mt-1 bg-background text-foreground placeholder:text-muted-foreground"
              />
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowReviewForm(false)}
              >
                Cancel
              </Button>
              <Button 
                className="flex-1"
                onClick={() => submitReview.mutate()}
                disabled={submitReview.isPending || !reviewText.trim()}
              >
                {submitReview.isPending ? "Submitting..." : "Submit Review"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Booking Dialog */}
      <Dialog open={showBookingDialog} onOpenChange={setShowBookingDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Book Appointment at {business?.name}</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <BookingCalendar
              businessId={parseInt(id!)}
              businessName={business?.name || ''}
              onBookingComplete={(booking) => {
                setShowBookingDialog(false);
                toast({
                  title: "Booking Confirmed",
                  description: `Your appointment has been scheduled for ${new Date(booking.selectedDate).toLocaleDateString()} at ${booking.selectedTime}.`,
                });
              }}
            />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}