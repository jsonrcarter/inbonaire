import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/hooks/use-auth";
import { ConsumerProfileEditor } from "@/components/profile-editors";
import {
  Heart,
  Calendar,
  Star,
  Trophy,
  MessageSquare,
  MapPin,
  Cake,
  ArrowLeft,
  Pencil,
  ShoppingBag
} from "lucide-react";

interface PublicProfileData {
  id: number;
  username: string;
  fullName: string;
  profilePicture?: string;
  favorites?: Array<{ name: string; category: string; rating: number }>;
  wishlist?: Array<{ name: string; category: string; price: string }>;
  reviews?: Array<{ business: string; rating: number; comment: string; date: string }>;
  challenges?: Array<{ name: string; status: string; progress: number }>;
  events?: Array<{ name: string; date: string; location: string }>;
  showBirthday?: boolean;
  showFavorites?: boolean;
  showWishlist?: boolean;
  showReviews?: boolean;
  showChallenges?: boolean;
  showEvents?: boolean;
}

export default function PublicProfilePage() {
  const { userId } = useParams();
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [showProfileEditor, setShowProfileEditor] = useState(false);
  
  const { data: profile, isLoading } = useQuery<PublicProfileData>({
    queryKey: [`/api/users/${userId}/public-profile`],
    enabled: !!userId
  });

  // Check if the logged-in user is viewing their own profile
  // Normalize types for comparison (user.id may be string or number, userId is string from URL params)
  const isOwner = user && userId && String(user.id) === String(userId);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-20">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3"></div>
            <div className="h-4 bg-muted rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-24 max-w-4xl">
          <Button
            variant="ghost"
            onClick={() => window.history.back()}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground" data-testid="text-profile-not-found">User profile not found</p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <div className="container mx-auto px-4 py-6 pb-24 max-w-4xl">
        <Button
          variant="ghost"
          onClick={() => window.history.back()}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back
        </Button>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{profile.fullName || profile.username}'s Profile</CardTitle>
                <CardDescription>
                  Public profile information
                </CardDescription>
              </div>
              {isOwner && (
                <Button 
                  size="sm"
                  onClick={() => setShowProfileEditor(true)}
                  data-testid="button-edit-profile"
                >
                  <Pencil className="h-4 w-4 mr-1" />
                  Edit Profile
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Profile Header */}
            <div className="flex flex-col items-center text-center space-y-4" data-testid="section-profile-header">
              <Avatar className="h-24 w-24" data-testid="avatar-profile-picture">
                <AvatarImage src={profile.profilePicture || undefined} />
                <AvatarFallback className="text-2xl">
                  {profile.username?.[0]?.toUpperCase() || 'U'}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="text-xl font-bold" data-testid="text-profile-name">{profile.fullName || profile.username}</h3>
                <p className="text-muted-foreground" data-testid="text-profile-username">@{profile.username}</p>
                <p className="text-sm text-muted-foreground mt-1" data-testid="text-profile-id">
                  ID: #{profile.id}
                </p>
              </div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground" data-testid="text-profile-location">
                <MapPin className="h-4 w-4" />
                <span>Kralendijk, Bonaire</span>
              </div>
            </div>

            <Separator />

            {/* Favorites Section */}
            {profile.showFavorites !== false && profile.favorites && profile.favorites.length > 0 && (
              <div className="space-y-3" data-testid="section-favorites">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold flex items-center gap-2">
                    <Heart className="h-4 w-4 text-red-500" />
                    Favorites
                  </h4>
                  <Badge variant="secondary" data-testid="badge-favorites-count">{profile.favorites.length}</Badge>
                </div>
                <div className="grid gap-2">
                  {profile.favorites.map((fav, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`favorite-item-${idx}`}>
                      <div>
                        <p className="font-medium text-sm">{fav.name}</p>
                        <p className="text-xs text-muted-foreground">{fav.category}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        <span className="text-sm font-medium">{fav.rating}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Wishlist Section */}
            {profile.showWishlist !== false && profile.wishlist && profile.wishlist.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3" data-testid="section-wishlist">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold flex items-center gap-2">
                      <ShoppingBag className="h-4 w-4 text-purple-500" />
                      Wishlist
                    </h4>
                    <Badge variant="secondary" data-testid="badge-wishlist-count">{profile.wishlist.length}</Badge>
                  </div>
                  <div className="grid gap-2">
                    {profile.wishlist.map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg" data-testid={`wishlist-item-${idx}`}>
                        <div>
                          <p className="font-medium text-sm">{item.name}</p>
                          <p className="text-xs text-muted-foreground">{item.category}</p>
                        </div>
                        <span className="text-sm font-medium text-primary">{item.price}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Reviews Section */}
            {profile.showReviews !== false && profile.reviews && profile.reviews.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3" data-testid="section-reviews">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-blue-500" />
                      Reviews
                    </h4>
                    <Badge variant="secondary" data-testid="badge-reviews-count">{profile.reviews.length}</Badge>
                  </div>
                  <div className="grid gap-3">
                    {profile.reviews.map((review, idx) => (
                      <div key={idx} className="p-3 bg-muted/50 rounded-lg space-y-2" data-testid={`review-item-${idx}`}>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{review.business}</p>
                          <div className="flex items-center gap-1">
                            {[...Array(review.rating)].map((_, i) => (
                              <Star key={i} className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm text-muted-foreground">{review.comment}</p>
                        <p className="text-xs text-muted-foreground">{review.date}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Challenges Section */}
            {profile.showChallenges !== false && profile.challenges && profile.challenges.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3" data-testid="section-challenges">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-yellow-500" />
                      Challenges
                    </h4>
                    <Badge variant="secondary" data-testid="badge-challenges-count">{profile.challenges.length}</Badge>
                  </div>
                  <div className="grid gap-2">
                    {profile.challenges.map((challenge, idx) => (
                      <div key={idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`challenge-item-${idx}`}>
                        <div className="flex items-center justify-between mb-2">
                          <p className="font-medium text-sm">{challenge.name}</p>
                          <Badge variant={challenge.status === "Completed" ? "default" : "secondary"}>
                            {challenge.status}
                          </Badge>
                        </div>
                        <div className="w-full bg-muted rounded-full h-2">
                          <div 
                            className="bg-primary h-2 rounded-full transition-all" 
                            style={{ width: `${challenge.progress}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Events Section */}
            {profile.showEvents !== false && profile.events && profile.events.length > 0 && (
              <>
                <Separator />
                <div className="space-y-3" data-testid="section-events">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold flex items-center gap-2">
                      <Calendar className="h-4 w-4 text-green-500" />
                      Upcoming Events
                    </h4>
                    <Badge variant="secondary" data-testid="badge-events-count">{profile.events.length}</Badge>
                  </div>
                  <div className="grid gap-2">
                    {profile.events.map((event, idx) => (
                      <div key={idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`event-item-${idx}`}>
                        <p className="font-medium text-sm">{event.name}</p>
                        <p className="text-xs text-muted-foreground">{event.date} • {event.location}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {/* Birthday Section */}
            {profile.showBirthday && (
              <>
                <Separator />
                <div className="flex items-center gap-2 text-sm">
                  <Cake className="h-4 w-4 text-pink-500" />
                  <span className="text-muted-foreground">Birthday visible to friends</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Consumer Profile Editor Modal - Only for owner */}
      {isOwner && user && (
        <ConsumerProfileEditor
          isOpen={showProfileEditor}
          onClose={() => setShowProfileEditor(false)}
          userId={user.id}
          currentBio={user.bio || ''}
          currentLocation={user.location || ''}
          currentInterests={(user as any)?.interests || []}
        />
      )}
    </div>
  );
}
