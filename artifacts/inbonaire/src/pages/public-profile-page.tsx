import * as React from "react";
import { useParams, useLocation } from "wouter";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { AppHeader } from "@/components/app-header";
import { ProfileView, ProfileViewSkeleton } from "@/components/profile-view";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { isInBonaireAccount, InBonaireHeroVideo, InBonaireFeedbackForm, InBonaireMedia } from "@/components/inbonaire-profile";
import {
  Heart,
  Calendar,
  Star,
  Trophy,
  ArrowLeft,
  Lock,
  Users,
  UserPlus,
  ShoppingBag,
  Clock
} from "lucide-react";

interface PublicProfileData {
  id: number;
  displayName: string;
  username: string;
  profilePicture: string | null;
  bannerImage: string | null;
  bio: string | null;
  profileVisibility: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE' | null;
  role: string;
  isOwner: boolean;
  favorites: any[];
  wishlist: any[];
  showFavorites: boolean;
  showWishlist: boolean;
  showChallenges: boolean;
  showEvents: boolean;
  hostedEvents: any[];
  hostedChallenges: any[];
  joinedChallenges: any[];
  dateOfBirth: string | null;
  shareBirthday: boolean;
}

export default function PublicProfilePage() {
  const { userId } = useParams<{ userId: string }>();
  const [, navigate] = useLocation();
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  
  const numericUserId = userId ? parseInt(userId) : null;

  const { data: profile, isLoading, error } = useQuery<PublicProfileData>({
    queryKey: ["/api/users", numericUserId, "public-profile"],
    enabled: !!numericUserId,
    queryFn: async () => {
      const res = await fetch(`/api/users/${numericUserId}/public-profile`, {
        credentials: "include"
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || "Failed to load profile");
      }
      return res.json();
    }
  });

  // If user is viewing their own profile, redirect to /profile
  React.useEffect(() => {
    if (currentUser && numericUserId === currentUser.id) {
      navigate("/profile?tab=myprofile", { replace: true });
    }
  }, [currentUser, numericUserId, navigate]);

  const handleProfileUpdate = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/users", numericUserId, "public-profile"] });
  };

  if (!numericUserId) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6">
          <p className="text-center text-muted-foreground">{t('profile.invalidUserId')}</p>
        </div>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-nav-safe max-w-2xl">
          <Button
            variant="ghost"
            onClick={() => window.history.back()}
            className="mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('common.back')}
          </Button>
          <Card className="overflow-hidden">
            <ProfileViewSkeleton />
            <div className="p-4 space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          </Card>
        </div>
      </div>
    );
  }

  if (error) {
    const errorMessage = error instanceof Error ? error.message : "Failed to load profile";
    const isPrivate = errorMessage.includes("private") || errorMessage.includes("friends");
    
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 pb-nav-safe max-w-2xl">
          <Button
            variant="ghost"
            onClick={() => window.history.back()}
            className="mb-4"
            data-testid="button-back"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('common.back')}
          </Button>
          
          <Card className="text-center py-12">
            <CardContent>
              <div className="flex flex-col items-center gap-4">
                {isPrivate ? (
                  <>
                    <Lock className="h-16 w-16 text-muted-foreground" />
                    <h2 className="text-xl font-semibold">{t('profile.thisProfilePrivate')}</h2>
                    <p className="text-muted-foreground max-w-sm">
                      {errorMessage.includes("friends") 
                        ? t('profile.friendsOnlyProfile')
                        : t('profile.privateProfile')}
                    </p>
                  </>
                ) : (
                  <>
                    <Users className="h-16 w-16 text-muted-foreground" />
                    <h2 className="text-xl font-semibold">{t('profile.profileNotFound')}</h2>
                    <p className="text-muted-foreground">
                      {t('profile.profileNotFoundDesc')}
                    </p>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!profile) {
    return null;
  }

  const isInBonairePage = profile.username === 'inBonaire';
  const isOwnerViewing = isInBonaireAccount(currentUser);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      <div className="w-full px-0 pb-nav-safe">
        <Button
          variant="ghost"
          onClick={() => window.history.back()}
          className="mt-4 mb-4 ml-2"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {t('common.back')}
        </Button>

        <Card className={`overflow-hidden rounded-none border-0 shadow-none${isInBonairePage ? "" : " max-w-2xl mx-auto"}`}>
          <ProfileView
            userId={profile.id}
            displayName={profile.displayName}
            username={profile.username}
            profilePicture={profile.profilePicture}
            bannerImage={profile.bannerImage}
            bio={profile.bio}
            dateOfBirth={profile.dateOfBirth || null}
            shareBirthday={profile.shareBirthday !== false}
            isOwner={profile.isOwner}
            onProfileUpdate={handleProfileUpdate}
            fullBleedBanner={true}
            {...(isInBonairePage ? { avatarAlign: 'left' } : {})}
          />
          
          <Separator />

          {/* inBonaire Hero Video — at the top */}
          {isInBonairePage && (
            <div className="px-0 py-4" data-testid="inbonaire-hero-video">
              <InBonaireHeroVideo isOwner={isOwnerViewing} />
            </div>
          )}

          {/* Favorites Section — hidden for inBonaire account */}
          {!isInBonairePage && profile.showFavorites && profile.favorites && profile.favorites.length > 0 && (
            <div className="p-4" data-testid="section-favorites">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Heart className="h-5 w-5 text-red-500" />
                  <h3 className="font-semibold">{t('favorites.myFavorites')}</h3>
                </div>
                <Badge variant="secondary" data-testid="badge-favorites-count">
                  {profile.favorites.length}
                </Badge>
              </div>
              <div className="grid gap-2">
                {profile.favorites.slice(0, 6).map((fav: any, idx: number) => (
                  <div 
                    key={idx} 
                    className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                    data-testid={`favorite-item-${idx}`}
                  >
                    <div>
                      <p className="font-medium text-sm">{fav.businessName || fav.name || "Business"}</p>
                      <p className="text-xs text-muted-foreground">{fav.category || "Business"}</p>
                    </div>
                    {fav.rating && (
                      <div className="flex items-center gap-1">
                        <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                        <span className="text-sm font-medium">{fav.rating}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wishlist Section — hidden for inBonaire account */}
          {!isInBonairePage && profile.showWishlist && profile.wishlist && profile.wishlist.length > 0 && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-wishlist">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <ShoppingBag className="h-5 w-5 text-purple-500" />
                    <h3 className="font-semibold">{t('events.wishlist')}</h3>
                  </div>
                  <Badge variant="secondary" data-testid="badge-wishlist-count">
                    {profile.wishlist.length}
                  </Badge>
                </div>
                <div className="grid gap-2">
                  {profile.wishlist.slice(0, 6).map((item: any, idx: number) => (
                    <div 
                      key={idx} 
                      className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
                      data-testid={`wishlist-item-${idx}`}
                    >
                      <div>
                        <p className="font-medium text-sm">{item.productName || item.name || "Item"}</p>
                        <p className="text-xs text-muted-foreground">{item.category || "Product"}</p>
                      </div>
                      {item.price && (
                        <span className="text-sm font-medium text-primary">${item.price}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Challenges Section */}
          {!isInBonairePage && profile.showChallenges && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-challenges">
                <div className="flex items-center gap-2 mb-3">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <h3 className="font-semibold">{t('events.challenges')}</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('profile.noChallenges')}
                </p>
              </div>
            </>
          )}

          {/* Confirmed Events Section */}
          {!isInBonairePage && profile.showEvents && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-events">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="h-5 w-5 text-blue-500" />
                  <h3 className="font-semibold">{t('profile.confirmedEvents')}</h3>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t('profile.noConfirmedEvents')}
                </p>
              </div>
            </>
          )}

          {/* Events Hosted by inBonaire — card grid */}
          {isInBonairePage && profile.hostedEvents && profile.hostedEvents.length > 0 && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-hosted-events">
                <div className="flex items-center gap-2 mb-3">
                  <Calendar className="h-5 w-5 text-blue-500" />
                  <h3 className="font-semibold">{t('profile.confirmedEvents') || 'Events by inBonaire'}</h3>
                  <Badge variant="secondary">{profile.hostedEvents.length}</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {profile.hostedEvents.slice(0, 6).map((event: any, idx: number) => (
                    <div
                      key={idx}
                      className="rounded-xl overflow-hidden border bg-card cursor-pointer hover:shadow-md transition-shadow flex flex-col"
                      onClick={() => navigate(`/events/${event.id}`)}
                      data-testid={`hosted-event-${idx}`}
                    >
                      {event.imageUrl ? (
                        <img
                          src={event.imageUrl}
                          alt={event.title}
                          className="w-full aspect-square object-cover"
                          onError={(e) => {
                            const el = e.currentTarget as HTMLImageElement;
                            el.style.display = 'none';
                            (el.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                          }}
                        />
                      ) : null}
                      <div className={`w-full aspect-square bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center${event.imageUrl ? ' hidden' : ''}`}>
                        <Calendar className="h-8 w-8 text-blue-300" />
                      </div>
                      <div className="p-2 flex flex-col gap-1 flex-1">
                        <p className="font-semibold text-xs leading-tight line-clamp-2">{event.title}</p>
                        {event.startDate && (
                          <p className="text-[11px] text-muted-foreground">{new Date(event.startDate).toLocaleDateString()}</p>
                        )}
                        {event.location && (
                          <p className="text-[11px] text-muted-foreground truncate">{event.location}</p>
                        )}
                        <div className="mt-auto pt-1">
                          {event.price && parseFloat(event.price) > 0 ? (
                            <span className="text-xs font-semibold text-primary">${parseFloat(event.price).toFixed(2)}</span>
                          ) : (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">Free</Badge>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Challenges Hosted by inBonaire — card grid */}
          {isInBonairePage && profile.hostedChallenges && profile.hostedChallenges.length > 0 && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-hosted-challenges">
                <div className="flex items-center gap-2 mb-3">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <h3 className="font-semibold">{t('events.challenges') || 'Challenges by inBonaire'}</h3>
                  <Badge variant="secondary">{profile.hostedChallenges.length}</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {profile.hostedChallenges.slice(0, 6).map((challenge: any, idx: number) => (
                    <div
                      key={idx}
                      className="rounded-xl overflow-hidden border bg-card flex flex-col"
                      data-testid={`hosted-challenge-${idx}`}
                    >
                      {challenge.imageUrl ? (
                        <img
                          src={challenge.imageUrl}
                          alt={challenge.title}
                          className="w-full aspect-square object-cover"
                          onError={(e) => {
                            const el = e.currentTarget as HTMLImageElement;
                            el.style.display = 'none';
                            (el.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                          }}
                        />
                      ) : null}
                      <div className={`w-full aspect-square bg-amber-50 dark:bg-amber-950/30 flex items-center justify-center${challenge.imageUrl ? ' hidden' : ''}`}>
                        <Trophy className="h-8 w-8 text-amber-300" />
                      </div>
                      <div className="p-2 flex flex-col gap-1 flex-1">
                        <p className="font-semibold text-xs leading-tight line-clamp-2">{challenge.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {challenge.currentParticipants ?? 0} participants
                        </p>
                        {challenge.endDate && (
                          <p className="text-[11px] text-muted-foreground">
                            Ends {new Date(challenge.endDate).toLocaleDateString()}
                          </p>
                        )}
                        <div className="mt-auto pt-1">
                          <Badge
                            variant={challenge.status === 'ACTIVE' ? 'default' : 'secondary'}
                            className="text-[10px] px-1.5 py-0 capitalize"
                          >
                            {(challenge.status || 'active').toLowerCase()}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Joined Challenges — shown when shareChallenges is enabled */}
          {!isInBonairePage && profile.showChallenges && profile.joinedChallenges && profile.joinedChallenges.length > 0 && (
            <>
              <Separator />
              <div className="p-4" data-testid="section-joined-challenges">
                <div className="flex items-center gap-2 mb-3">
                  <Trophy className="h-5 w-5 text-yellow-500" />
                  <h3 className="font-semibold">Challenges</h3>
                  <Badge variant="secondary">{profile.joinedChallenges.length}</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {profile.joinedChallenges.map((c: any, idx: number) => {
                    const isCompleted = c.participationStatus === 'COMPLETED' || c.challengeStatus === 'COMPLETED';
                    const isUpcoming = c.challengeStatus === 'UPCOMING';
                    const daysLeft = c.endDate
                      ? Math.max(0, Math.ceil((new Date(c.endDate).getTime() - Date.now()) / 86400000))
                      : null;
                    return (
                      <div
                        key={idx}
                        className="rounded-xl overflow-hidden border bg-card flex flex-col"
                        data-testid={`joined-challenge-${idx}`}
                      >
                        {c.imageUrl ? (
                          <img
                            src={c.imageUrl}
                            alt={c.title}
                            className="w-full aspect-square object-cover"
                            onError={(e) => {
                              const el = e.currentTarget as HTMLImageElement;
                              el.style.display = 'none';
                              (el.nextElementSibling as HTMLElement | null)?.classList.remove('hidden');
                            }}
                          />
                        ) : null}
                        <div className={`w-full aspect-square bg-yellow-50 dark:bg-yellow-950/30 flex items-center justify-center${c.imageUrl ? ' hidden' : ''}`}>
                          <Trophy className="h-8 w-8 text-yellow-300" />
                        </div>
                        <div className="p-2 flex flex-col gap-1 flex-1">
                          <p className="font-semibold text-xs leading-tight line-clamp-2">{c.title}</p>
                          {!isUpcoming && typeof c.progress === 'number' && (
                            <div className="mt-0.5 space-y-0.5">
                              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                                <span>Progress</span>
                                <span>{c.progress}%</span>
                              </div>
                              <Progress value={c.progress} className="h-1" />
                            </div>
                          )}
                          {c.prizeDescription && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Trophy className="h-2.5 w-2.5 text-yellow-500" />
                              {c.prizeDescription}
                            </p>
                          )}
                          {daysLeft !== null && !isCompleted && (
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                              <Clock className="h-2.5 w-2.5" />
                              {daysLeft === 0 ? 'Ends today' : `${daysLeft}d left`}
                            </p>
                          )}
                          <div className="mt-auto pt-1">
                            <Badge
                              variant={isCompleted ? 'default' : isUpcoming ? 'outline' : 'secondary'}
                              className={`text-[10px] px-1.5 py-0 ${isCompleted ? 'bg-green-500 hover:bg-green-500' : isUpcoming ? 'border-blue-400 text-blue-600' : ''}`}
                            >
                              {isCompleted ? 'Completed' : isUpcoming ? 'Upcoming' : 'Active'}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* inBonaire Media — after events */}
          {isInBonairePage && (
            <div className="px-0" data-testid="inbonaire-media">
              <InBonaireMedia isOwner={isOwnerViewing} fullBleed />
            </div>
          )}

          {/* inBonaire Feedback — at the bottom */}
          {isInBonairePage && (
            <div className="px-0" data-testid="inbonaire-feedback">
              <InBonaireFeedbackForm currentUser={currentUser} fullBleed />
            </div>
          )}
        </Card>

        {/* Add Friend Button (if viewing someone else's profile) */}
        {currentUser && !profile.isOwner && !isInBonairePage && profile.role !== 'BUSINESS' && (
          <div className="mt-4 flex justify-center">
            <Button data-testid="button-add-friend" onClick={async () => {
              try {
                await apiRequest("POST", `/api/friends/request`, { userId: numericUserId });
                toast({ title: t('profile.friendRequestSent'), description: `${profile.displayName}` });
              } catch (error: unknown) {
                const message = error instanceof Error ? error.message : t('profile.failedFriendRequest');
                toast({ title: t('common.error'), description: message, variant: "destructive" });
              }
            }}>
              <UserPlus className="h-4 w-4 mr-2" />
              {t('profile.addFriend')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
