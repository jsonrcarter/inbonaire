import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, useLocation } from "wouter";
import { Heart, Navigation, ChevronDown, Phone, Globe, MapPin, Clock } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { Button } from "@/components/ui/button";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { ReviewCard } from "@/components/review-card";
import { ReviewForm } from "@/components/review-form";
import { BusinessHours } from "@/components/business-hours";
import { SocialShare } from "@/components/social-share";
import { OneTapActions } from "@/components/one-tap-actions";
import { BusinessStoryHighlights } from "@/components/business-story-highlights";
import { formatCategory } from "@/lib/utils/constants";

export default function BusinessDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [showAllHours, setShowAllHours] = useState(false);

  // Fetch business details
  const { data: business, isLoading } = useQuery({
    queryKey: [`/api/businesses/${id}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${id}`);
      if (!res.ok) throw new Error("Failed to fetch business details");
      return res.json();
    }
  });
  
  // Scroll to top on page load
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
      queryClient.invalidateQueries({ queryKey: ["/api/favorites"] });
      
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader showBackButton={true} showSearch={false} />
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
      <div className="min-h-screen bg-gray-50">
        <AppHeader showBackButton={true} showSearch={false} />
        <div className="container mx-auto px-4 py-12 text-center">
          <h2 className="text-2xl font-bold text-gray-800 mb-4">Business Not Found</h2>
          <p className="text-gray-600 mb-6">The business you're looking for doesn't exist or has been removed.</p>
          <Button onClick={() => navigate("/")}>Return to Home</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="fixed inset-0 bg-white z-40 overflow-y-auto">
        <div className="relative">
          <img 
            src={business.imageUrl} 
            alt={business.name}
            className="w-full h-56 object-cover"
          />
          <button 
            className="absolute top-4 left-4 bg-white rounded-full p-2 shadow-md"
            onClick={() => window.history.back()}
          >
            <MapPin className="h-5 w-5" />
          </button>
          <div className="absolute top-4 right-4 flex space-x-2">
            <div className="bg-white rounded-full p-2 shadow-md">
              <SocialShare 
                title={business.name}
                description={business.description || `Discover ${business.name} on inBonaire app`}
                imageUrl={business.imageUrl}
                url={`/business/${business.id}`}
              />
            </div>
            <button 
              className={`bg-white rounded-full p-2 shadow-md ${business.isFavorite ? 'text-amber-500' : ''}`}
              onClick={() => toggleFavorite.mutate()}
            >
              <Heart className={`h-5 w-5 ${business.isFavorite ? 'fill-amber-500' : ''}`} />
            </button>
          </div>
          <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black to-transparent">
            <div className="flex items-center">
              {business.isPremium && (
                <div className="mr-2">
                  <PremiumBadge />
                </div>
              )}
              {/* Would add open/closed status based on current time & business hours */}
              <span className="text-xs bg-amber-500 text-white px-2 py-0.5 rounded-full">Open Now</span>
            </div>
            <h1 className="text-2xl font-bold text-white mt-1">{business.name}</h1>
            <div className="flex items-center mt-1">
              <InbonaireRating 
                rating={Math.round(business.avgRating)} 
                size="md"
              />
              <span className="text-xs text-white ml-1">({business.reviewCount} reviews)</span>
            </div>
          </div>
        </div>
        
        <div className="p-4">
          <div className="flex flex-wrap gap-2 mb-4">
            {business.priceRange && (
              <span className="text-xs bg-gray-100 rounded-full px-3 py-1.5">
                {business.priceRange === 'LOW' ? '$0-30' : business.priceRange === 'MEDIUM' ? '$30-60' : '$60+'}
              </span>
            )}
            {business.categories.map((category: string, index: number) => (
              <span key={index} className="text-xs bg-gray-100 rounded-full px-3 py-1.5">
                {formatCategory(category)}
              </span>
            ))}
          </div>
          
          {business.address && (
            <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg mb-4">
              <div>
                <p className="text-xs text-muted-foreground">Location</p>
                <p className="text-sm font-medium">{business.address}</p>
              </div>
              {business.latitude && business.longitude && (
                <Button 
                  size="icon" 
                  variant="default"
                  onClick={() => {
                    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}&destination_place_id=${business.name}`;
                    window.open(mapsUrl, '_blank');
                  }}
                >
                  <Navigation className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}
          
          {business.hours && business.hours.length > 0 && (
            <div className="p-3 bg-gray-100 rounded-lg mb-4">
              <div className="flex items-center justify-between" onClick={() => setShowAllHours(!showAllHours)}>
                <div>
                  <p className="text-xs text-muted-foreground">Hours Today</p>
                  <BusinessHours hours={business.hours} showAll={false} />
                </div>
                <Button variant="ghost" size="icon" className="text-primary">
                  <ChevronDown className={`h-4 w-4 transform ${showAllHours ? 'rotate-180' : ''}`} />
                </Button>
              </div>
              
              {showAllHours && (
                <div className="mt-2 pt-2 border-t border-gray-200">
                  <BusinessHours hours={business.hours} showAll={true} />
                </div>
              )}
            </div>
          )}
          
          {business.phone && (
            <div className="flex items-center justify-between p-3 bg-gray-100 rounded-lg mb-4">
              <div>
                <p className="text-xs text-muted-foreground">Contact</p>
                <p className="text-sm font-medium">{business.phone}</p>
              </div>
              <div className="flex space-x-2">
                <Button 
                  size="icon" 
                  variant="default"
                  onClick={() => {
                    const formattedPhone = business.phone!.replace(/\s+/g, '');
                    window.location.href = `tel:${formattedPhone}`;
                  }}
                >
                  <Phone className="h-4 w-4" />
                </Button>
                {business.website && (
                  <Button size="icon" variant="default" onClick={() => window.open(business.website, '_blank')}>
                    <Globe className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>
          )}
          
          {business.description && (
            <div className="mb-6">
              <h2 className="text-lg font-bold mb-2">About</h2>
              <p className="text-sm text-gray-700">{business.description}</p>
            </div>
          )}
          
          {/* Business Story Highlights */}
          <div className="mb-6">
            <BusinessStoryHighlights 
              businessId={parseInt(id)} 
              isBusinessOwner={user && (user.id === business.ownerId || user.role === "ADMIN" || user.role === "SUPERADMIN")}
            />
          </div>
          
          {/* Menu section - would be conditionally rendered for restaurants */}
          {business.businessType === 'RESTAURANT' && (
            <>
              <h2 className="text-lg font-bold mb-3">Menu</h2>
              
              <div className="space-y-3 mb-6">
                <div className="p-3 bg-gray-100 rounded-lg">
                  <h3 className="font-medium">Fresh Catch of the Day</h3>
                  <p className="text-sm text-muted-foreground mb-1">Local fish served with island vegetables and plantains</p>
                  <p className="text-sm font-medium">$28.00</p>
                </div>
                
                <div className="p-3 bg-gray-100 rounded-lg">
                  <h3 className="font-medium">Lobster Special</h3>
                  <p className="text-sm text-muted-foreground mb-1">Grilled Caribbean lobster with garlic butter</p>
                  <p className="text-sm font-medium">$45.00</p>
                </div>
                
                <div className="p-3 bg-gray-100 rounded-lg">
                  <h3 className="font-medium">Island Paella</h3>
                  <p className="text-sm text-muted-foreground mb-1">Seafood paella with local spices and saffron rice</p>
                  <p className="text-sm font-medium">$32.00</p>
                </div>
                
                <Button variant="outline" className="w-full py-2 text-primary">
                  View Full Menu
                </Button>
              </div>
            </>
          )}
          
          {/* Photos gallery */}
          <h2 className="text-lg font-bold mb-3">Photos</h2>
          <div className="grid grid-cols-3 gap-2 mb-6">
            <img 
              src="https://images.unsplash.com/photo-1478145046317-39f10e56b5e9" 
              alt={`${business.name} photo 1`}
              className="w-full h-24 object-cover rounded-lg"
            />
            <img 
              src="https://images.unsplash.com/photo-1484980972926-edee96e0960d" 
              alt={`${business.name} photo 2`}
              className="w-full h-24 object-cover rounded-lg"
            />
            <img 
              src="https://images.unsplash.com/photo-1467003909585-2f8a72700288" 
              alt={`${business.name} photo 3`}
              className="w-full h-24 object-cover rounded-lg"
            />
            <div className="w-full h-24 bg-gray-100 rounded-lg flex items-center justify-center">
              <span className="text-primary font-medium">+more</span>
            </div>
          </div>
          
          {/* Reviews section */}
          <h2 className="text-lg font-bold mb-3">Reviews</h2>
          
          {showReviewForm ? (
            <ReviewForm 
              businessId={parseInt(id)}
              onCancel={() => setShowReviewForm(false)}
              onSuccess={() => {
                setShowReviewForm(false);
                queryClient.invalidateQueries({ queryKey: [`/api/businesses/${id}`] });
              }}
            />
          ) : (
            <Button 
              onClick={() => {
                if (!user) {
                  navigate("/auth");
                  return;
                }
                setShowReviewForm(true);
              }}
              className="w-full py-3 mb-4"
            >
              Write a Review
            </Button>
          )}
          
          <div className="space-y-4 mb-4">
            {business.reviews && business.reviews.length > 0 ? (
              business.reviews.map((review: any) => (
                <ReviewCard key={review.id} review={review} />
              ))
            ) : (
              <div className="p-4 bg-gray-100 rounded-lg text-center">
                <p className="text-muted-foreground">No reviews yet. Be the first to review!</p>
              </div>
            )}
          </div>
        </div>
        
        {/* Add the OneTapActions component */}
        <OneTapActions business={business} />
      </div>
    </div>
  );
}
