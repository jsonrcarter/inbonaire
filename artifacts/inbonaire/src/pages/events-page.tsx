import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { FlashSaleTimer } from "@/components/flash-sale-timer";
import { useQuery, useMutation } from "@tanstack/react-query";
import { uploadToServer } from "@/lib/upload";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { useCartStore } from "@/lib/cart-store";
import { useCartVisibility } from "@/hooks/use-cart-visibility";
import { format } from "date-fns";
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Beer, 
  Ticket, 
  Music, 
  ChevronUp, 
  Cake, 
  Play,
  Save,
  Trash2,
  Heart, 
  Copy, 
  Check,
  MessageSquare,
  Target,
  Search,
  Filter,
  Plus,
  UserPlus,
  Gift,
  ImageIcon,
  Compass,
  Pencil,
  Loader2,
  LayoutGrid,
  Utensils,
  Trophy,
  ImagePlus,
  X,
  DollarSign,
  ChevronDown,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import BirthdayReminderCard from "@/components/birthday-reminder-card";
import useEmblaCarousel from 'embla-carousel-react';
import { TicketPurchaseModal } from "@/components/events/TicketPurchaseModal";
import { VibesAlbumGrid } from "@/components/events/VibesAlbumGrid";
import { ToursAttractionsTab } from "@/components/events/ToursAttractionsTab";
import { useSwipeRegistration } from "@/hooks/use-swipe-registration";
import { AddHappyHourModal } from '@/components/events/AddHappyHourModal';
import { NavigationStep } from "@/lib/navigation-sequence";
import { useSwipeNavigation } from "@/contexts/swipe-navigation-context";
import { useLanguage } from '@/hooks/use-language';
import { useDocumentMeta } from "@/hooks/use-document-meta";
import { useJsonLd } from "@/hooks/use-json-ld";
import { calculateOnlineFee } from "@shared/pricing";
import { LegalFooterLinks } from "@/components/legal-footer-links";
import { ImageLightbox } from "@/components/image-lightbox";
import { InbonaireRating } from "@/components/inbonaire-rating";
import { EVENT_CATEGORIES, getEventCategoryLabel, normalizeEventCategory } from "@shared/constants";
import { getUserFriendlyErrorMessage } from "@/lib/error-utils";
import LoadingFallback from "@/components/loading-fallback";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogAction } from "@/components/ui/alert-dialog";
import { Separator } from "@/components/ui/separator";
import { RestaurantMap } from "@/components/restaurant-map";
import { ChallengeCommentsSection } from "@/components/challenges/ChallengeCommentsSection";

const eventGradients = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #a18cd1 0%, #fbc2eb 100%)',
  'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fad0c4 100%)',
];

function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLng/2) * Math.sin(dLng/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
}

function isEventPast(event: any): boolean {
  const now = new Date();
  if (event.endDate) return new Date(event.endDate) < now;
  const startRef = event.startDate || event.date;
  if (startRef) return new Date(startRef) < now;
  return false;
}

type HappyHourCountdownState =
  | { state: 'live'; msLeft: number }
  | { state: 'starting_today'; msLeft: number }
  | { state: 'future'; dayName: string; daysAway: number }
  | { state: 'none' };

function getNextHappyHourCountdown(listing: any): HappyHourCountdownState {
  if (!listing.daysOfWeek?.length || !listing.startTime || !listing.endTime) {
    return { state: 'none' };
  }

  const parseMin = (timeStr: string): number => {
    const t = timeStr.trim();
    const m24 = t.match(/^(\d{1,2}):(\d{2})$/);
    if (m24) return parseInt(m24[1]) * 60 + parseInt(m24[2]);
    const m12 = t.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (m12) {
      let h = parseInt(m12[1]);
      const m = parseInt(m12[2]);
      if (m12[3].toUpperCase() === 'PM' && h !== 12) h += 12;
      if (m12[3].toUpperCase() === 'AM' && h === 12) h = 0;
      return h * 60 + m;
    }
    return -1;
  };

  const now = new Date();
  const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayIndex = now.getDay();
  const currentMin = now.getHours() * 60 + now.getMinutes();
  const subMinMs = now.getSeconds() * 1000 + now.getMilliseconds();

  const startMin = parseMin(listing.startTime);
  const endMin = parseMin(listing.endTime);
  if (startMin === -1 || endMin === -1) return { state: 'none' };

  const todayName = DAY_NAMES[todayIndex];
  if (listing.daysOfWeek.includes(todayName)) {
    const crossesMidnight = endMin <= startMin;
    const isLive = crossesMidnight
      ? currentMin >= startMin || currentMin < endMin
      : currentMin >= startMin && currentMin < endMin;

    if (isLive) {
      const endMinAdj = crossesMidnight && currentMin >= startMin ? endMin + 1440 : endMin;
      const msLeft = Math.max(0, (endMinAdj - currentMin) * 60 * 1000 - subMinMs);
      return { state: 'live', msLeft };
    }

    if (currentMin < startMin) {
      const msLeft = Math.max(0, (startMin - currentMin) * 60 * 1000 - subMinMs);
      return { state: 'starting_today', msLeft };
    }
  }

  for (let i = 1; i <= 7; i++) {
    const nextName = DAY_NAMES[(todayIndex + i) % 7];
    if (listing.daysOfWeek.includes(nextName)) {
      return { state: 'future', dayName: nextName, daysAway: i };
    }
  }

  return { state: 'none' };
}

function HappyHourCountdownBadge({ listing }: { listing: any }) {
  const [countdown, setCountdown] = useState<HappyHourCountdownState>(() => getNextHappyHourCountdown(listing));

  useEffect(() => {
    const id = setInterval(() => setCountdown(getNextHappyHourCountdown(listing)), 1000);
    return () => clearInterval(id);
  }, [listing.daysOfWeek, listing.startTime, listing.endTime]);

  if (countdown.state === 'none') return null;

  const pad = (n: number) => n.toString().padStart(2, '0');
  const fmtMs = (ms: number) => {
    const totalS = Math.floor(ms / 1000);
    const s = totalS % 60;
    const m = Math.floor(totalS / 60) % 60;
    const h = Math.floor(totalS / 3600);
    if (h > 0) return `${h}h ${pad(m)}m`;
    if (m > 0) return `${pad(m)}m ${pad(s)}s`;
    return `${pad(s)}s`;
  };

  if (countdown.state === 'live') {
    return (
      <Badge className="text-xs text-white bg-green-500 border-none shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 font-bold animate-pulse">
        <Clock className="h-3 w-3 mr-1" />
        Ends in {fmtMs(countdown.msLeft)}
      </Badge>
    );
  }

  if (countdown.state === 'starting_today') {
    return (
      <Badge className="text-xs text-white bg-gradient-to-r from-orange-500 to-amber-500 border-none shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 font-bold">
        <Clock className="h-3 w-3 mr-1" />
        Starts in {fmtMs(countdown.msLeft)}
      </Badge>
    );
  }

  return (
    <Badge className="text-xs text-white bg-gradient-to-r from-blue-500 to-blue-600 border-none shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 font-bold">
      <Clock className="h-3 w-3 mr-1" />
      Next {countdown.dayName.substring(0, 3)} in {countdown.daysAway}d
    </Badge>
  );
}

function BusinessHeroBanner({ businessId }: { businessId: number }) {
  const { data: biz } = useQuery<any>({
    queryKey: ['/api/businesses', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}`);
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });
  const src = biz?.heroImage || biz?.profileImage || biz?.logoUrl || null;
  if (!src) return null;
  return (
    <div className="relative w-full h-40 bg-muted overflow-hidden">
      <img
        src={src}
        alt={biz?.name || 'Business'}
        className="w-full h-full object-cover"
        onError={(e) => { (e.currentTarget as HTMLImageElement).parentElement!.style.display = 'none'; }}
      />
    </div>
  );
}

interface EventCardProps {
  event: any;
  showTickets?: boolean;
  userLocation: { lat: number; lng: number } | null;
  user: any;
  businessAccounts: any[];
  isAdminOrSupport: boolean;
  deleteEventMutation: any;
  setSelectedEvent: (event: any) => void;
  setShowEventDetails: (show: boolean) => void;
  startEditEvent: (event: any) => void;
  handleToggleFavorite: (businessId: number) => void;
  favorites: any[];
  myWaitlistEntries: any[];
  leaveWaitlistMutation: any;
  joinWaitlistMutation: any;
  handleBuyTickets: (event: any) => void;
  handleJoinFreeEvent: (event: any) => void;
  unjoinEventMutation: any;
  setSelectedEventTitle: (title: string) => void;
  setShowInviteDialog: (show: boolean) => void;
  setSelectedEventId?: (id: number | null) => void;
  isPast?: boolean;
  t: (key: string, fallback?: string) => string;
  onImageClick?: (url: string, alt: string) => void;
}

function EventCard({
  event,
  showTickets = true,
  userLocation,
  user,
  businessAccounts,
  isAdminOrSupport,
  deleteEventMutation,
  setSelectedEvent,
  setShowEventDetails,
  startEditEvent,
  handleToggleFavorite,
  favorites,
  myWaitlistEntries,
  leaveWaitlistMutation,
  joinWaitlistMutation,
  handleBuyTickets,
  handleJoinFreeEvent,
  unjoinEventMutation,
  setSelectedEventTitle,
  setShowInviteDialog,
  setSelectedEventId,
  isPast = false,
  t,
  onImageClick,
}: EventCardProps) {
  const distance = userLocation ? calculateDistance(
    userLocation.lat, userLocation.lng,
    event.lat, event.lng
  ) : null;

  const isOrganizer = event.createdBy === user?.id;
  const isSoldOut = (event.capacity != null && event.capacity > 0 && event.attendeeCount >= event.capacity) || !event.ticketsAvailable;
  const isOwner = event.businessId && businessAccounts.some((acc: any) => acc.id === event.businessId);

  return (
    <Card
      key={event.id}
      className="overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer"
      onClick={() => {
        setSelectedEvent(event);
        setShowEventDetails(true);
      }}
    >
      <div className="relative flex">
        {/* Left Side - Image (40% width) */}
        <div className="relative w-2/5 overflow-hidden">
          <div className="absolute inset-0 w-full aspect-square" style={{ background: eventGradients[(event.id || 0) % eventGradients.length] }} />
          {event.imageUrl && (
            <img
              src={event.imageUrl}
              alt={event.title}
              loading="lazy"
              decoding="async"
              className="relative w-full object-cover aspect-square cursor-pointer"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
              onClick={(e) => { e.stopPropagation(); onImageClick?.(event.imageUrl, event.title); }}
            />
          )}
          {/* Right fade overlay on image */}
          <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-background to-transparent"></div>

          {(isAdminOrSupport || isOrganizer || isOwner) && (
            <div className="absolute top-2 right-2 flex flex-col gap-1 z-10">
              <Button
                variant="destructive"
                size="icon"
                className="h-7 w-7 bg-destructive/80 backdrop-blur-sm hover:bg-destructive"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm('Are you sure you want to delete this event?')) {
                    deleteEventMutation.mutate(event.id);
                  }
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              {isAdminOrSupport && (
                <Button
                  variant="secondary"
                  size="icon"
                  className="h-7 w-7 bg-background/80 backdrop-blur-sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedEvent(event);
                    startEditEvent(event);
                  }}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
              )}
            </div>
          )}

          {(() => {
            const soldOut = (event.capacity && event.capacity > 0 && event.attendeeCount >= event.capacity) || !event.ticketsAvailable;
            return soldOut ? (
              <div className="absolute inset-0 flex items-center justify-center z-10">
                <div className="absolute inset-0 bg-black/40" />
                <span className="relative text-white font-bold text-sm tracking-widest uppercase bg-red-600 px-3 py-1 rounded">
                  Sold Out
                </span>
              </div>
            ) : null;
          })()}
          {(() => {
            if (isPast) {
              return (
                <div className="absolute top-2 right-2 z-10">
                  <Badge className="bg-gray-500/80 text-white border-none shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold">
                    Past
                  </Badge>
                </div>
              );
            }
            const startTarget = event.startDate
              ? new Date(event.startDate)
              : event.date instanceof Date
                ? (() => {
                    const d = new Date(event.date);
                    if (event.time && event.time !== 'TBD') {
                      const parsed = new Date(`1970-01-01 ${event.time}`);
                      if (!isNaN(parsed.getTime())) {
                        d.setHours(parsed.getHours(), parsed.getMinutes(), 0, 0);
                      }
                    }
                    return d;
                  })()
                : null;
            return startTarget && startTarget > new Date()
              ? (
                <div className="absolute top-2 right-2 z-10">
                  <FlashSaleTimer
                    endTime={startTarget}
                    variant="badge"
                    icon={Clock}
                    hideOnExpire
                    className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold"
                  />
                </div>
              )
              : null;
          })()}
          <Badge className="absolute bottom-2 left-2 text-xs bg-black/60 text-white border-none">
            {event.attendeeCount} going
          </Badge>
          <Badge
            variant="secondary"
            className="absolute bottom-2 right-2 text-xs px-2 py-1"
          >
            {getEventCategoryLabel(event.category)}
          </Badge>
        </div>

        {/* Right Side - Content (60% width) */}
        <div className="w-3/5 p-3 flex flex-col justify-between min-h-0">
          <div className="space-y-2 flex-1">
            <div className="flex items-start justify-between">
              <h3 className="font-semibold text-sm leading-tight flex-1 pr-2">{event.title}</h3>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 flex-shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFavorite(event.businessId);
                }}
              >
                <Heart className={cn("h-4 w-4", favorites.some((f: any) => f.businessId === event.businessId) && "fill-red-500 text-red-500")} />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              {event.description}
            </p>

            <div className="text-xs text-muted-foreground space-y-1">
              <div className="flex items-center">
                <Calendar className="h-3 w-3 mr-1 flex-shrink-0" />
                <span className="truncate">{format(event.date, "MMM d")} at {event.time}</span>
              </div>
              <div className="flex items-center">
                <MapPin className="h-3 w-3 mr-1 flex-shrink-0" />
                <span className="truncate">{event.location}</span>
              </div>
            </div>

            <div className="text-xs text-muted-foreground">
              <span
                className="font-medium cursor-pointer hover:text-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.href = `/business/${event.businessId || 1}`;
                }}
              >
                {event.businessName}
              </span>
            </div>

            {event.ratingCount > 0 && (
              <div className="flex items-center gap-1">
                <InbonaireRating
                  rating={Math.round(event.averageRating ?? 0)}
                  size="sm"
                  readOnly
                />
                <span className="text-xs text-muted-foreground">
                  {Number(event.averageRating ?? 0).toFixed(1)} ({event.ratingCount})
                </span>
              </div>
            )}

            {event.price !== undefined && event.price !== null && (
              <div className="text-xs text-green-600 font-medium">
                {parseFloat(event.price) === 0 || event.price === 0 ? (
                  <Badge className="bg-green-500 hover:bg-green-600 text-white">{t('events.free', 'FREE')}</Badge>
                ) : (
                  `$${event.price}`
                )}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="space-y-2 mt-2">
            <div className="flex items-center gap-1">
              {showTickets && !isSoldOut ? (
                event.isAttending ? (
                  <Button
                    size="sm"
                    className="h-6 px-2 text-xs flex-1 bg-green-500 hover:bg-green-600 text-white"
                    title={event.price && parseFloat(event.price) > 0 ? t('events.paidTicketCannotLeave', 'Paid ticket – visit My Tickets to manage') : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!(event.price && parseFloat(event.price) > 0)) {
                        unjoinEventMutation.mutate(event.id);
                      }
                    }}
                  >
                    <Check className="h-3 w-3 mr-1" />
                    {t('events.attending', 'Attending')}
                  </Button>
                ) : event.price && parseFloat(event.price) > 0 ? (
                  <Button
                    size="sm"
                    variant="default"
                    className="h-6 px-2 text-xs flex-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleBuyTickets(event);
                    }}
                  >
                    <Ticket className="h-3 w-3 mr-1" />
                    {t('events.buy', 'Buy')} - ${event.price}
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="default"
                    className="h-6 px-2 text-xs flex-1"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleJoinFreeEvent(event);
                    }}
                  >
                    <Check className="h-3 w-3 mr-1" />
                    {t('events.joinEvent', 'Join Event')}
                  </Button>
                )
              ) : isSoldOut ? (
                (() => {
                  const waitlistEntry = myWaitlistEntries.find((w: any) => w.eventId === event.id);
                  return waitlistEntry ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-6 px-2 text-xs flex-1 border-primary text-primary"
                      onClick={(e) => {
                        e.stopPropagation();
                        leaveWaitlistMutation.mutate(event.id);
                      }}
                      disabled={leaveWaitlistMutation.isPending}
                    >
                      <Clock className="h-3 w-3 mr-1" />
                      Waitlisted #{waitlistEntry.displayPosition}
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="default"
                      className="h-6 px-2 text-xs flex-1"
                      onClick={(e) => {
                        e.stopPropagation();
                        joinWaitlistMutation.mutate(event.id);
                      }}
                      disabled={joinWaitlistMutation.isPending}
                    >
                      <Clock className="h-3 w-3 mr-1" />
                      {t('events.joinWaitlist', 'Join Waitlist')}
                    </Button>
                  );
                })()
              ) : (
                <Button
                  size="sm"
                  variant="default"
                  className="h-6 px-2 text-xs flex-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleJoinFreeEvent(event);
                  }}
                >
                  <Check className="h-3 w-3 mr-1" />
                  Join Event
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedEventTitle(event.title);
                  setSelectedEventId?.(event.id);
                  setShowInviteDialog(true);
                }}
              >
                <UserPlus className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

interface ChallengeCardProps {
  challenge: any;
  handleToggleFavorite: (businessId: number) => void;
  favorites: any[];
  joinChallengeMutation: any;
  setSelectedChallenge: (challenge: any) => void;
  setShowChallengeDetails: (show: boolean) => void;
  setSelectedEventTitle: (title: string) => void;
  setShowInviteDialog: (show: boolean) => void;
  t: (key: string, fallback?: string) => string;
}

function ChallengeCard({
  challenge,
  handleToggleFavorite,
  favorites,
  joinChallengeMutation,
  setSelectedChallenge,
  setShowChallengeDetails,
  setSelectedEventTitle,
  setShowInviteDialog,
  t,
}: ChallengeCardProps) {
  return (
    <Card key={challenge.id} className="overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer">
      <div
        className="relative flex"
        onClick={() => {
          setSelectedChallenge(challenge);
          setShowChallengeDetails(true);
        }}
      >
        {/* Left Side - Image (40% width) */}
        <div className="relative w-2/5 overflow-hidden">
          <img
            src={challenge.imageUrl}
            alt={challenge.title}
            loading="lazy"
            decoding="async"
            className="w-full object-cover aspect-square"
          />
          {/* Right fade overlay on image */}
          <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-background to-transparent"></div>

          <Badge
            variant={challenge.status === 'ACTIVE' ? 'default' : 'secondary'}
            className="absolute top-2 left-2 text-xs px-2 py-1"
          >
            {challenge.status}
          </Badge>
          {challenge.isParticipating && (
            <Badge className="absolute bottom-2 left-2 text-xs bg-green-500 hover:bg-green-600">
              {t('events.joined', 'Joined')}
            </Badge>
          )}
          {(() => {
            const endTarget = challenge.endDate ? new Date(challenge.endDate) : null;
            if (endTarget && endTarget <= new Date()) {
              return (
                <div className="absolute top-2 right-2 z-10">
                  <Badge className="bg-gray-500/80 text-white border-none shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold">
                    Ended
                  </Badge>
                </div>
              );
            }
            return endTarget && endTarget > new Date() && challenge.status === 'ACTIVE'
              ? (
                <div className="absolute top-2 right-2 z-10">
                  <FlashSaleTimer
                    endTime={endTarget}
                    variant="badge"
                    icon={Clock}
                    hideOnExpire
                    className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold"
                  />
                </div>
              )
              : null;
          })()}
        </div>

        {/* Right Side - Content (60% width) */}
        <div className="w-3/5 p-3 flex flex-col justify-between min-h-0">
          <div className="space-y-2 flex-1">
            <div className="flex items-start justify-between">
              <h3 className="font-semibold text-sm leading-tight flex-1 pr-2">{challenge.title}</h3>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 flex-shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFavorite(challenge.businessId);
                }}
              >
                <Heart className={cn("h-4 w-4", favorites.some((f: any) => f.businessId === challenge.businessId) && "fill-red-500 text-red-500")} />
              </Button>
            </div>

            <p className="text-xs text-muted-foreground">
              {challenge.description}
            </p>

            <div className="text-xs text-muted-foreground">
              <span
                className="font-medium cursor-pointer hover:text-primary"
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.href = `/business/${challenge.businessId}`;
                }}
              >
                {challenge.businessName}
              </span>
            </div>

            <div className="text-xs text-green-600 font-medium">
              Prize: {challenge.prize}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="space-y-2 mt-2">
            <div className="text-xs text-muted-foreground">
              <span>{challenge.participants}/{challenge.maxParticipants} participants</span>
            </div>

            <div className="flex items-center gap-1">
              <Button
                size="sm"
                variant={challenge.isParticipating ? "secondary" : "default"}
                className="h-6 px-2 text-xs flex-1"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!challenge.isParticipating) {
                    joinChallengeMutation.mutate(challenge.id);
                  }
                }}
                disabled={joinChallengeMutation.isPending || challenge.status !== 'ACTIVE'}
              >
                <Target className="h-3 w-3 mr-1" />
                {challenge.isParticipating ? t('events.joined', 'Joined') : t('events.join', 'Join')}
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-6 px-2 text-xs"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedEventTitle(challenge.title);
                  setShowInviteDialog(true);
                }}
              >
                <UserPlus className="h-3 w-3" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export default function EventsPage() {
  const { t } = useLanguage();

  useDocumentMeta({
    title: 'Events & Things To Do in Bonaire',
    description: 'Discover upcoming events, activities, happy hours, and challenges in Bonaire. Join local experiences, community events, and island entertainment.',
    ogUrl: 'https://inbonaire.com/events',
    canonicalUrl: 'https://inbonaire.com/events',
  });

  const { user } = useAuth();
  const effectiveRole = useEffectiveRole();
  const { toast } = useToast();
  const cartStore = useCartStore();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<number[]>([]);
  const [preInvitedFriendId, setPreInvitedFriendId] = useState<number | null>(null);
  const [inviteLink, setInviteLink] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedEventTitle, setSelectedEventTitle] = useState('');
  const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

  // Clear business context and track pool payments on events page
  useCartVisibility({ isBusinessPage: false });

  // Filter and search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Events');
  const [locationFilter, setLocationFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [friendSearchQuery, setFriendSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);
  const [showChallengeDetails, setShowChallengeDetails] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);
  const [showEventDetails, setShowEventDetails] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [lightboxAlt, setLightboxAlt] = useState('');
  const [pendingRating, setPendingRating] = useState(0);

  useEffect(() => {
    setPendingRating(0);
  }, [selectedEvent?.id]);

  const { data: myRatingData, refetch: refetchMyRating } = useQuery<{ rating: number | null }>({
    queryKey: ["/api/events", selectedEvent?.id, "my-rating"],
    queryFn: async () => {
      if (!selectedEvent?.id) return { rating: null };
      const res = await apiRequest("GET", `/api/events/${selectedEvent.id}/my-rating`);
      return res.json();
    },
    enabled: showEventDetails && !!selectedEvent?.id && !!user,
    staleTime: 30000,
  });

  const rateEventMutation = useMutation({
    mutationFn: async (rating: number) => {
      const res = await apiRequest("POST", `/api/events/${selectedEvent!.id}/rate`, { rating });
      return res.json() as Promise<{ rating: number; averageRating: number; ratingCount: number }>;
    },
    onSuccess: (data) => {
      toast({ title: "Rating submitted!", description: `You rated this event ${data.rating}/5 flamingos.` });
      setPendingRating(0);
      refetchMyRating();
      queryClient.setQueryData(["/api/events"], (old: any[]) => {
        if (!old || !selectedEvent) return old;
        return old.map(e => e.id === selectedEvent.id
          ? { ...e, averageRating: data.averageRating, ratingCount: data.ratingCount }
          : e
        );
      });
      setSelectedEvent((prev: any) => prev ? { ...prev, averageRating: data.averageRating, ratingCount: data.ratingCount } : prev);
    },
    onError: (err: any) => {
      toast({ title: "Rating failed", description: getUserFriendlyErrorMessage(err) || "Could not submit your rating.", variant: "destructive" });
    },
  });

  const { data: liveTicketTiers } = useQuery<Array<{ id: number; ticketType: string; price: string; totalAvailable: number; soldCount: number; availableTickets: number; isSoldOut: boolean }>>({
    queryKey: ["/api/events", selectedEvent?.id, "ticket-types"],
    queryFn: async () => {
      if (!selectedEvent?.id) return [];
      const res = await fetch(`/api/events/${selectedEvent.id}/ticket-types`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: showEventDetails && !!selectedEvent?.id,
    refetchInterval: 30000,
    staleTime: 20000,
  });
  const [selectedHappyHour, setSelectedHappyHour] = useState<any>(null);
  
  // Gift sending states
  const [showInsufficientFundsDialog, setShowInsufficientFundsDialog] = useState(false);
  const [giftTransactionDetails, setGiftTransactionDetails] = useState<{
    item: any;
    subtotal: number;
    transactionFee: number;
    total: number;
    currentBalance: number;
    shortfall?: number;
  } | null>(null);
  const [showHappyHourDetails, setShowHappyHourDetails] = useState(false);
  const [, navigate] = useLocation();
  const [showWishlistPopup, setShowWishlistPopup] = useState(false);
  const [selectedBirthdayFriend, setSelectedBirthdayFriend] = useState<any>(null);
  const [activeEventTab, setActiveEventTab] = useState('events');
  const [activeEventsSubTab, setActiveEventsSubTab] = useState('upcoming');
  const [challengeSearchQuery, setChallengeSearchQuery] = useState('');
  const [challengeTypeFilter, setChallengeTypeFilter] = useState('all');
  const [challengeFilterTab, setChallengeFilterTab] = useState('all');
  const [showTicketPurchaseModal, setShowTicketPurchaseModal] = useState(false);
  const [showMapView, setShowMapView] = useState(false);
  const [eventForPurchase, setEventForPurchase] = useState<any>(null);
  const [showAddHappyHour, setShowAddHappyHour] = useState(false);
  const [happeningNowFilter, setHappeningNowFilter] = useState(false);
  const [showPastEvents, setShowPastEvents] = useState(false);
  const [editingEvent, setEditingEvent] = useState(false);
  const [isUploadingEventImage, setIsUploadingEventImage] = useState(false);
  const eventImageInputRef = useRef<HTMLInputElement>(null);
  const [editEventData, setEditEventData] = useState<{
    title: string;
    description: string;
    location: string;
    category: string;
    imageUrl: string;
    startDate: string;
    endDate: string;
    ticketLink: string;
    price: string;
    status: string;
    organizer: string;
    ticketsAvailable: boolean;
    capacity: string;
  }>({ title: '', description: '', location: '', category: '', imageUrl: '', startDate: '', endDate: '', ticketLink: '', price: '0', status: 'active', organizer: '', ticketsAvailable: true, capacity: '' });
  const [showEditUrlInput, setShowEditUrlInput] = useState(false);
  const [showEditTicketTiers, setShowEditTicketTiers] = useState(false);
  const [editTicketTiers, setEditTicketTiers] = useState<Array<{ id?: number; ticketType: string; price: string; totalAvailable: string; maxPerUser: string; description: string; _deleted?: boolean }>>([]);

  const { data: apiEvents, isError: eventsError, refetch: refetchEvents } = useQuery<any[]>({ queryKey: ['/api/events'], staleTime: 30_000, refetchOnMount: 'always' });

  const eventsJsonLd = useMemo(() => {
    const upcoming = (apiEvents ?? [])
      .filter((e: any) => !isEventPast(e))
      .slice(0, 10);
    if (upcoming.length === 0) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Upcoming Events in Bonaire',
      url: 'https://inbonaire.com/events',
      itemListElement: upcoming.map((e: any, i: number) => ({
        '@type': 'ListItem',
        position: i + 1,
        item: {
          '@type': 'Event',
          '@id': `https://inbonaire.com/events?highlight=${e.id}`,
          name: e.title,
          description: e.description ?? undefined,
          startDate: e.startDate
            ? new Date(e.startDate).toISOString()
            : e.date ? new Date(e.date).toISOString() : undefined,
          ...(e.endDate ? { endDate: new Date(e.endDate).toISOString() } : {}),
          url: `https://inbonaire.com/events?highlight=${e.id}`,
          ...(e.imageUrl ? { image: e.imageUrl } : {}),
          location: {
            '@type': 'Place',
            name: e.location ?? 'Bonaire',
            address: { '@type': 'PostalAddress', addressLocality: 'Bonaire', addressCountry: 'BQ' },
          },
          ...(e.businessName ? {
            organizer: {
              '@type': 'Organization',
              name: e.businessName,
              url: `https://inbonaire.com/business/${e.businessId}`,
            },
          } : {}),
          ...(e.price != null && parseFloat(e.price) >= 0 ? {
            offers: {
              '@type': 'Offer',
              price: parseFloat(e.price).toFixed(2),
              priceCurrency: 'USD',
              availability: 'https://schema.org/InStock',
            },
          } : {}),
          eventStatus: 'https://schema.org/EventScheduled',
          eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
        },
      })),
    };
  }, [apiEvents]);
  useJsonLd(eventsJsonLd);
  const { data: apiChallenges, isError: challengesError, refetch: refetchChallenges } = useQuery<any[]>({ queryKey: ['/api/challenges/active'] });
  const { data: apiFriends, isError: friendsError, refetch: refetchFriends } = useQuery<any[]>({ queryKey: ['/api/friends'], enabled: !!user });
  const { data: happyHourListings = [], isLoading: loadingHappyHour, isError: happyHourError, refetch: refetchHappyHour } = useQuery<any[]>({ queryKey: ['/api/happy-hour'] });
  const { data: favorites = [], isError: favoritesError } = useQuery<any[]>({ queryKey: ['/api/favorites'] });
  const { data: favoriteEvents = [] } = useQuery<any[]>({
    queryKey: ['/api/favorites/events'],
    enabled: !!user,
  });
  const { data: businessAccounts = [] } = useQuery<any[]>({ 
    queryKey: ['/api/business-accounts'],
    enabled: !!user,
    select: (data: any) => Array.isArray(data) ? data : (data?.accounts ?? data?.businessAccounts ?? [])
  });

  const isAdminOrSupport = effectiveRole === 'SUPERADMIN' || effectiveRole === 'ADMIN' || effectiveRole === 'SUPPORT';
  const isRestaurantOwner = effectiveRole === 'BUSINESS' && (user as any)?.businessType === 'restaurant';
  const hasTourBusiness = businessAccounts.some((acc: any) => acc.businessType === 'TOUR' || acc.type === 'TOUR');
  const canAddTourListing = isAdminOrSupport || (user as any)?.businessType === 'TOUR' || hasTourBusiness;

  useSwipeRegistration({
    type: 'event-tab',
    route: '/events',
    eventTab: activeEventTab,
    onNavigate: undefined
  });

  const { swipeOffset, isTransitioning, transitionDirection, animationProgress } = useSwipeNavigation();

  // Calculate animation transform and opacity
  const getAnimationStyle = () => {
    if (!isTransitioning) {
      return {
        transform: `translateX(${swipeOffset}px)`,
        transition: swipeOffset === 0 ? 'transform 0.2s ease-out' : 'none',
        opacity: 1
      };
    }

    const direction = transitionDirection === 'left' ? -1 : 1;
    const slideDistance = 30; // pixels to slide
    const progress = animationProgress;

    // Easing function for smooth animation
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
    const easedProgress = easeOutCubic(progress);

    return {
      transform: `translateX(${direction * slideDistance * (1 - easedProgress)}px)`,
      opacity: 0.3 + (0.7 * easedProgress),
      transition: 'none'
    };
  };

  const getEventImageUrl = (event: any) => {
    if (event.imageUrl) return event.imageUrl;
    if (event.image) return event.image;
    return null;
  };

  // Transform API events to match expected format
  const events = React.useMemo(() => {
    if (apiEvents && apiEvents.length > 0) {
      return apiEvents.map((event: any) => {
        const dateStr = event.date || event.eventDate;
        const eventDate = dateStr ? new Date(dateStr) : new Date();
        const isValidDate = !isNaN(eventDate.getTime());
        const safeDate = isValidDate ? eventDate : new Date();
        
        return {
          id: event.id,
          title: event.title || event.name,
          description: event.description || '',
          date: safeDate,
          time: event.time || (isValidDate ? format(safeDate, 'h:mm a') : 'TBD'),
          location: event.location || event.venue || 'Bonaire',
          lat: event.lat || event.latitude || 12.1696,
          lng: event.lng || event.longitude || -68.2900,
          imageUrl: getEventImageUrl(event),
          category: event.category || 'Event',
          price: event.price || 0,
          ticketsAvailable: event.ticketsAvailable !== false,
          businessName: event.businessName || event.organizerName || 'Local Business',
          businessId: event.businessId,
          createdBy: event.createdBy,
          isFavorite: event.isFavorite || false,
          isAttending: event.isAttending ?? false,
          ticketLink: event.ticketLink || null,
          organizer: event.organizer || null,
          startDate: event.startDate || event.date || event.eventDate,
          endDate: event.endDate || null,
          status: event.status || 'active',
          attendeeCount: event.attendeeCount ?? 0,
          capacity: event.capacity ?? null,
        };
      });
    }
    return [];
  }, [apiEvents]);

  // Transform API challenges to match expected format
  const challenges = React.useMemo(() => {
    if (apiChallenges && apiChallenges.length > 0) {
      return apiChallenges;
    }
    return [];
  }, [apiChallenges]);

  const filteredChallenges = React.useMemo(() => {
    return challenges.filter((challenge: any) => {
      if (challengeFilterTab === 'active' && challenge.status !== 'ACTIVE') return false;
      if (challengeFilterTab === 'joined' && !challenge.isParticipating) return false;
      if (challengeSearchQuery && !challenge.title?.toLowerCase().includes(challengeSearchQuery.toLowerCase()) &&
          !challenge.businessName?.toLowerCase().includes(challengeSearchQuery.toLowerCase())) return false;
      if (challengeTypeFilter !== 'all' && challenge.type !== challengeTypeFilter) return false;
      return true;
    });
  }, [challenges, challengeFilterTab, challengeSearchQuery, challengeTypeFilter]);

  // Filter friends with upcoming birthdays (within next 30 days, with year-rollover support)
  const friendsWithBirthdays = React.useMemo(() => {
    if (apiFriends && apiFriends.length > 0) {
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      return apiFriends.filter((friend: any) => {
        if (!friend.birthday) return false;
        const birthday = new Date(friend.birthday);
        // Try this year's birthday first
        birthday.setFullYear(now.getFullYear());
        birthday.setHours(0, 0, 0, 0);
        // If already past this year, try next year
        if (birthday < now) {
          birthday.setFullYear(now.getFullYear() + 1);
        }
        return birthday >= now && birthday <= thirtyDaysFromNow;
      }).map((friend: any) => ({
        id: friend.id,
        name: friend.fullName || friend.username,
        profilePicture: friend.profilePicture,
        birthday: new Date(friend.birthday),
        wishlist: friend.wishlist || [],
      }));
    }
    return [];
  }, [apiFriends]);

  // Join challenge mutation
  const joinChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const response = await apiRequest("POST", `/api/challenges/${challengeId}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: t('events.joinedChallenge', 'Joined Challenge!'),
        description: t('events.joinedChallengeDesc', "You've successfully joined the challenge."),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/challenges/active"] });
    },
    onError: (error: Error) => {
      toast({
        title: t('events.couldNotJoinChallenge', 'Could not join challenge'),
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive",
      });
    },
  });

  // Send gift mutation with transaction fee calculation
  const sendGiftMutation = useMutation({
    mutationFn: async (giftData: any) => {
      const response = await apiRequest("POST", "/api/gifts/send", giftData);
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        toast({
          title: "Gift Request Sent!",
          description: data.message,
        });
        setShowWishlistPopup(false);
        queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
        queryClient.invalidateQueries({ queryKey: ['/api/gifts'] });
      }
    },
    onError: (error: Error) => {
      const msg = getUserFriendlyErrorMessage(error);
      if (msg.toLowerCase().includes("insufficient fund")) {
        setShowInsufficientFundsDialog(true);
      } else {
        toast({
          title: t('events.couldNotSendGift', 'Could not send gift'),
          description: msg,
          variant: "destructive",
        });
      }
    },
  });

  // Handle gift sending with transaction fee calculation
  const handleSendGift = async (item: any, receiverId: number, receiverName: string) => {
    const subtotal = parseFloat(item.price);
    const transactionFee = calculateOnlineFee(subtotal);
    const total = subtotal + transactionFee;

    // Fetch current wallet balance
    try {
      const walletResponse = await fetch(`/api/wallet/user/${user?.id}`, {
        credentials: 'include'
      });
      const walletData = await walletResponse.json();
      const currentBalance = walletData.balance || 0;

      // Store transaction details for display
      setGiftTransactionDetails({
        item,
        subtotal,
        transactionFee,
        total,
        currentBalance,
        shortfall: total > currentBalance ? total - currentBalance : undefined
      });

      // Check if sufficient funds
      if (total > currentBalance) {
        setShowInsufficientFundsDialog(true);
        return;
      }

      // Send gift request
      sendGiftMutation.mutate({
        receiverId,
        giftItemId: item.id,
        giftType: 'wishlist_item',
        giftValue: subtotal,
        giftDescription: item.name,
        message: `Birthday gift from ${user?.username || 'a friend'}`
      });
    } catch (error) {
      toast({
        title: t('common.error', 'Error'),
        description: t('events.failedCheckWallet', 'Failed to check wallet balance'),
        variant: "destructive",
      });
    }
  };

  // Switch to challenges tab when navigated via URL param (e.g. ?tab=challenges)
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'challenges') {
      setActiveEventTab('challenges');
    }
    const inviteId = parseInt(params.get('invite') || '', 10);
    if (!isNaN(inviteId) && inviteId > 0) {
      setPreInvitedFriendId(inviteId);
    }
  }, []);

  // When the invite dialog opens and we have a pre-invited friend, auto-select them
  React.useEffect(() => {
    if (showInviteDialog && preInvitedFriendId !== null) {
      setSelectedFriends(prev =>
        prev.includes(preInvitedFriendId) ? prev : [...prev, preInvitedFriendId]
      );
    }
  }, [showInviteDialog]);

  // Auto-scroll for sponsored slideshow
  React.useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 10000);

      return () => clearInterval(intervalId);
    }
    return undefined;
  }, [emblaApi]);

  const scrollPrev = React.useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = React.useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Check scroll position for "Back to Top" button
  React.useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Get user's current location
  React.useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          // Geolocation not available - silently use fallback
          // Fallback to Bonaire coordinates
          setUserLocation({
            lat: 12.1696,
            lng: -68.2900
          });
        }
      );
    }
  }, []);

  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  const happyHourEvents = Array.isArray(happyHourListings) ? happyHourListings : [];

  const parseTimeToMinutes = (timeStr: string): number => {
    if (!timeStr) return -1;
    const trimmed = timeStr.trim();
    const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
    if (match24) {
      return parseInt(match24[1]) * 60 + parseInt(match24[2]);
    }
    const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match12) {
      let h = parseInt(match12[1]);
      const m = parseInt(match12[2]);
      const period = match12[3].toUpperCase();
      if (period === 'PM' && h !== 12) h += 12;
      if (period === 'AM' && h === 12) h = 0;
      return h * 60 + m;
    }
    return -1;
  };

  const isHappeningNow = (listing: any): boolean => {
    const now = new Date();
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const today = dayNames[now.getDay()];
    if (!listing.daysOfWeek || !listing.daysOfWeek.includes(today)) return false;
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const start = parseTimeToMinutes(listing.startTime);
    const end = parseTimeToMinutes(listing.endTime);
    if (start === -1 || end === -1) return false;
    if (end > start) {
      return currentMinutes >= start && currentMinutes < end;
    }
    return currentMinutes >= start || currentMinutes < end;
  };

  const filteredHappyHourEvents = happeningNowFilter
    ? happyHourEvents.filter((listing: any) => isHappeningNow(listing))
    : happyHourEvents;

  const friendsList = (apiFriends || []).map((f: any) => ({
    id: f.id,
    name: f.fullName || f.username || 'Friend',
    profilePicture: f.profilePicture || '',
  }));

  // Filter friends based on search query
  const filteredFriendsList = friendsList.filter(friend =>
    friend.name.toLowerCase().includes(friendSearchQuery.toLowerCase())
  );

  const handleStartChat = (friendId: number) => {
    // Navigate to chat page with the friend's user ID
    navigate(`/chat?userId=${friendId}`);
  };

  const toggleFavoriteMutation = useMutation({
    mutationFn: async (businessId: number) => {
      const isFav = favorites.some((f: any) => f.businessId === businessId);
      if (isFav) {
        await apiRequest("DELETE", `/api/favorites/${businessId}`);
      } else {
        await apiRequest("POST", "/api/favorites", { businessId });
      }
      return { businessId, wasFavorite: isFav };
    },
    onMutate: async (businessId: number) => {
      await queryClient.cancelQueries({ queryKey: ['/api/favorites'] });
      const previousFavorites = queryClient.getQueryData<any[]>(['/api/favorites']);
      const isFav = (previousFavorites ?? []).some((f: any) => f.businessId === businessId);
      queryClient.setQueryData(['/api/favorites'], (old: any[]) => {
        if (!old) return old;
        if (isFav) return old.filter((f: any) => f.businessId !== businessId);
        return [...old, { businessId }];
      });
      return { previousFavorites };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      toast({
        title: data.wasFavorite ? t('events.removedFromFavorites', 'Removed from Favorites') : t('events.addedToFavorites', 'Added to Favorites'),
        description: data.wasFavorite ? t('events.eventRemovedFromFavorites', 'Event removed from your favorites') : t('events.eventAddedToFavorites', 'Event added to your favorites'),
      });
    },
    onError: (_err, _businessId, context: any) => {
      if (context?.previousFavorites !== undefined) {
        queryClient.setQueryData(['/api/favorites'], context.previousFavorites);
      }
      toast({
        title: t('common.error', 'Error'),
        description: t('events.failedUpdateFavorites', 'Failed to update favorites'),
        variant: "destructive",
      });
    },
  });

  const handleToggleFavorite = (businessId: number) => {
    if (!user) {
      toast({ title: t('events.loginRequired', 'Login Required'), description: t('events.loginRequiredFavorites', 'Please log in to manage favorites.'), variant: "destructive" });
      return;
    }
    toggleFavoriteMutation.mutate(businessId);
  };

  const handleInviteFriends = async (event: any) => {
    const shareUrl = `${window.location.origin}/events?highlight=${event.id}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: event.title,
          text: `Check out this event: ${event.title}`,
          url: shareUrl,
        });
      } catch (err) {
        setSelectedEventTitle(event.title);
        setSelectedEventId(event.id);
        setInviteLink(shareUrl);
        setShowInviteDialog(true);
      }
    } else {
      setSelectedEventTitle(event.title);
      setSelectedEventId(event.id);
      setInviteLink(shareUrl);
      setShowInviteDialog(true);
    }
  };

  const handleBuyTickets = (event: any) => {
    setEventForPurchase(event);
    setShowTicketPurchaseModal(true);
  };

  const joinWaitlistMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const res = await apiRequest("POST", `/api/events/${eventId}/waitlist`);
      return res.json();
    },
    onSuccess: (_, eventId) => {
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist/my"] });
      toast({ title: "You've been added to the waitlist!" });
    },
    onError: (error: Error) => {
      toast({ title: error.message || "Failed to join waitlist", variant: "destructive" });
    },
  });

  const leaveWaitlistMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const res = await apiRequest("DELETE", `/api/events/${eventId}/waitlist`);
      return res.json();
    },
    onSuccess: (_, eventId) => {
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist/my"] });
      toast({ title: t('events.removedFromWaitlist', 'Removed from waitlist') });
    },
    onError: () => toast({ title: t('events.failedLeaveWaitlist', 'Failed to leave waitlist'), variant: "destructive" }),
  });

  const { data: myWaitlistEntries = [] } = useQuery<any[]>({
    queryKey: ["/api/waitlist/my"],
    enabled: !!user,
  });

  // Join free event mutation
  const joinEventMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const response = await apiRequest("POST", `/api/events/${eventId}/join`);
      return response.json();
    },
    onMutate: async (eventId: number) => {
      await queryClient.cancelQueries({ queryKey: ["/api/events"] });
      const previousEvents = queryClient.getQueryData<Record<string, unknown>[]>(["/api/events"]);
      queryClient.setQueryData<Record<string, unknown>[]>(["/api/events"], (old) =>
        old ? old.map(e => e.id === eventId ? { ...e, isAttending: true } : e) : old
      );
      return { previousEvents };
    },
    onSuccess: (_data, _eventId) => {
      toast({
        title: "Successfully Joined!",
        description: "You're registered as attending this event.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets/my"] });
    },
    onError: (error: Error, _eventId, context: { previousEvents?: Record<string, unknown>[] } | undefined) => {
      if (context?.previousEvents) {
        queryClient.setQueryData(["/api/events"], context.previousEvents);
      }
      toast({
        title: "Join Failed",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  const updateEventMutation = useMutation({
    mutationFn: async ({ id, data, ticketTiers }: { id: number; data: any; ticketTiers?: Array<{ id?: number; ticketType: string; price: string; totalAvailable: string; maxPerUser: string; description: string; _deleted?: boolean }> }) => {
      const response = await apiRequest("PATCH", `/api/events/${id}`, data);
      if (ticketTiers && ticketTiers.length > 0) {
        const tierErrors: string[] = [];
        for (const tier of ticketTiers) {
          try {
            if (tier._deleted && tier.id) {
              const r = await apiRequest("DELETE", `/api/events/${id}/ticket-types/${tier.id}`);
              if (!r.ok) tierErrors.push(`Delete ${tier.ticketType}: ${r.status}`);
            } else if (tier.id) {
              const r = await apiRequest("PATCH", `/api/events/${id}/ticket-types/${tier.id}`, {
                price: tier.price,
                totalAvailable: tier.totalAvailable,
                maxPerUser: tier.maxPerUser || "10",
                description: tier.description || null,
              });
              if (!r.ok) tierErrors.push(`Update ${tier.ticketType}: ${r.status}`);
            } else if (!tier._deleted) {
              const r = await apiRequest("POST", `/api/events/${id}/ticket-types`, {
                ticketType: tier.ticketType,
                price: tier.price,
                totalAvailable: tier.totalAvailable,
                maxPerUser: tier.maxPerUser || "10",
                description: tier.description || null,
              });
              if (!r.ok) tierErrors.push(`Create ${tier.ticketType}: ${r.status}`);
            }
          } catch (e: any) {
            tierErrors.push(`${tier.ticketType}: ${e?.message || 'error'}`);
          }
        }
        if (tierErrors.length > 0) {
          throw new Error(`Some ticket tiers failed to save:\n${tierErrors.join('\n')}`);
        }
      }
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Event Updated", description: "Your event has been updated successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      setEditingEvent(false);
      setShowEventDetails(false);
    },
    onError: (error: Error) => {
      toast({ title: "Update Failed", description: getUserFriendlyErrorMessage(error), variant: "destructive" });
      // Re-fetch event state so the UI reflects actual server state after partial failure
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
    },
  });

  const canEditEvent = (event: any) => {
    if (!user) return false;
    const isAdmin = effectiveRole === 'SUPERADMIN' || effectiveRole === 'ADMIN' || effectiveRole === 'SUPPORT';
    return isAdmin || event.createdBy === user.id;
  };

  const startEditEvent = async (event: any) => {
    const dateVal = event.startDate ? new Date(event.startDate) : event.date;
    const dateStr = dateVal instanceof Date && !isNaN(dateVal.getTime()) ? format(dateVal, "yyyy-MM-dd'T'HH:mm") : '';
    const endDateVal = event.endDate ? new Date(event.endDate) : null;
    const endDateStr = endDateVal instanceof Date && !isNaN(endDateVal.getTime()) ? format(endDateVal, "yyyy-MM-dd'T'HH:mm") : '';
    setEditEventData({
      title: event.title || '',
      description: event.description || '',
      location: event.location || '',
      category: normalizeEventCategory(event.category) || '',
      imageUrl: event.imageUrl || '',
      startDate: dateStr,
      endDate: endDateStr,
      ticketLink: event.ticketLink || '',
      price: event.price !== undefined && event.price !== null ? String(event.price) : '0',
      status: event.status || 'active',
      organizer: event.organizer || '',
      ticketsAvailable: event.ticketsAvailable !== false,
      capacity: event.capacity !== undefined && event.capacity !== null ? String(event.capacity) : '',
    });
    setShowEditUrlInput(false);
    setIsUploadingEventImage(false);
    setShowEditTicketTiers(false);
    try {
      const res = await fetch(`/api/events/${event.id}/ticket-types`, { credentials: "include" });
      if (res.ok) {
        const existingTiers = await res.json();
        setEditTicketTiers(existingTiers.map((t: any) => ({
          id: t.id,
          ticketType: t.ticketType,
          price: String(t.price),
          totalAvailable: String(t.totalAvailable),
          maxPerUser: String(t.maxPerUser || 10),
          description: t.description || "",
        })));
        if (existingTiers.length > 0) setShowEditTicketTiers(true);
      } else {
        setEditTicketTiers([]);
      }
    } catch {
      setEditTicketTiers([]);
    }
    setEditingEvent(true);
  };

  const handleEventImageUpload = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: t('common.error', 'Error'), description: t('events.selectImageFile', 'Please select an image file'), variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: t('common.error', 'Error'), description: t('events.imageMustBeUnder5MB', 'Image must be under 5MB'), variant: "destructive" });
      return;
    }
    setIsUploadingEventImage(true);
    try {
      const url = await uploadToServer(file, 'events');
      setEditEventData(prev => ({ ...prev, imageUrl: url }));
      toast({ title: t('events.imageUploadedSuccessfully', 'Image uploaded successfully') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('events.failedUploadImage', 'Failed to upload image'), variant: "destructive" });
    } finally {
      setIsUploadingEventImage(false);
    }
  };

  const handleSaveEvent = () => {
    if (!selectedEvent || !editEventData.title.trim()) {
      toast({ title: "Error", description: "Title is required", variant: "destructive" });
      return;
    }
    if (editEventData.endDate && editEventData.startDate && new Date(editEventData.endDate) <= new Date(editEventData.startDate)) {
      toast({ title: "Error", description: "End date must be after start date", variant: "destructive" });
      return;
    }
    const payload: any = {
      title: editEventData.title.trim(),
      description: editEventData.description.trim() || null,
      location: editEventData.location.trim() || null,
      category: editEventData.category.trim() || null,
      imageUrl: editEventData.imageUrl.trim() || null,
      ticketLink: editEventData.ticketLink.trim() || null,
      price: editEventData.price ? String(editEventData.price) : "0",
      status: editEventData.status || "active",
      organizer: editEventData.organizer.trim() || null,
      ticketsAvailable: editEventData.ticketsAvailable,
      capacity: editEventData.capacity ? parseInt(editEventData.capacity, 10) : null,
    };
    if (editEventData.startDate) {
      payload.startDate = new Date(editEventData.startDate).toISOString();
    }
    if (editEventData.endDate) {
      payload.endDate = new Date(editEventData.endDate).toISOString();
    }
    updateEventMutation.mutate({ id: selectedEvent.id, data: payload, ticketTiers: editTicketTiers });
  };

  const deleteEventMutation = useMutation({
    mutationFn: async (eventId: number) => {
      await apiRequest("DELETE", `/api/events/${eventId}`);
    },
    onSuccess: () => {
      toast({ title: "Event Deleted", description: "The event has been removed." });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      setShowEventDetails(false);
      setSelectedEvent(null);
    },
    onError: (error: Error) => {
      toast({ title: "Delete Failed", description: getUserFriendlyErrorMessage(error), variant: "destructive" });
    },
  });

  const handleJoinFreeEvent = (event: any) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please log in to join events.",
        variant: "destructive"
      });
      return;
    }

    joinEventMutation.mutate(event.id);
  };

  const unjoinEventMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const response = await apiRequest("DELETE", `/api/events/${eventId}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: t('events.leftEvent', 'Left Event'),
        description: t('events.noLongerAttending', 'You are no longer attending this event.'),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tickets/my"] });
    },
    onError: (error: Error) => {
      toast({
        title: t('events.leaveFailed', 'Leave Failed'),
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Add event to wishlist mutation
  const addEventToWishlistMutation = useMutation({
    mutationFn: async (item: { itemType: string; itemId: number; itemName: string; itemPrice?: string; itemImageUrl?: string; businessId?: number }) => {
      return apiRequest('POST', '/api/wishlists', item);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
      toast({
        title: t('events.addedToWishlist', 'Added to Wishlist'),
        description: t('events.eventAddedToWishlist', 'Event has been added to your wishlist'),
      });
    },
    onError: (error: any) => {
      const message = error?.message || '';
      if (message.includes('already') || message.includes('duplicate')) {
        toast({
          title: t('events.alreadyInWishlist', 'Already in Wishlist'),
          description: t('events.eventAlreadyInWishlist', 'This event is already in your wishlist'),
        });
      } else {
        toast({
          title: t('common.error', 'Error'),
          description: t('events.failedAddToWishlist', 'Failed to add event to wishlist. Please try again.'),
          variant: "destructive"
        });
      }
    }
  });

  const sendInvitesMutation = useMutation({
    mutationFn: async (friendIds: number[]) => {
      if (selectedEventId) {
        const res = await apiRequest("POST", `/api/events/${selectedEventId}/invite`, { friendIds });
        return res.json();
      }
      const results = await Promise.all(
        friendIds.map(friendId =>
          apiRequest("POST", "/api/messages", {
            recipientId: friendId,
            content: `You're invited to: ${selectedEventTitle}! Check it out on inBonaire.`,
          }).then(r => r.json())
        )
      );
      return results;
    },
    onSuccess: () => {
      toast({
        title: "Invites Sent!",
        description: `Sent invites to ${selectedFriends.length} friend${selectedFriends.length !== 1 ? 's' : ''}`,
      });
      setShowInviteDialog(false);
      setSelectedFriends([]);
      setSelectedEventId(null);
    },
    onError: () => {
      toast({
        title: t('common.error', 'Error'),
        description: t('events.failedSendInvites', 'Failed to send some invites. Please try again.'),
        variant: "destructive",
      });
    },
  });

  const handleSendInvites = () => {
    if (selectedFriends.length === 0) {
      toast({ title: t('events.noFriendsSelected', 'No friends selected'), description: t('events.noFriendsSelectedDesc', 'Please select at least one friend to invite.'), variant: "destructive" });
      return;
    }
    sendInvitesMutation.mutate(selectedFriends);
  };

  const toggleFriendSelection = (friendId: number) => {
    setSelectedFriends(prev => 
      prev.includes(friendId) 
        ? prev.filter(id => id !== friendId)
        : [...prev, friendId]
    );
  };

  // Filter events based on search, category, location, and date
  const filteredEvents = React.useMemo(() => {
    let filtered = [...events];

    // Search filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(event =>
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.businessName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Category filter
    if (selectedCategory !== 'All Events') {
      filtered = filtered.filter(event => normalizeEventCategory(event.category) === selectedCategory);
    }

    // Date filter
    const now = new Date();
    if (dateFilter === 'today') {
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate.toDateString() === now.toDateString();
      });
    } else if (dateFilter === 'this_week') {
      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate >= now && eventDate <= weekFromNow;
      });
    } else if (dateFilter === 'this_month') {
      const monthFromNow = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate >= now && eventDate <= monthFromNow;
      });
    }

    // Location filter
    if (locationFilter !== 'all' && userLocation) {
      if (locationFilter === 'nearby') {
        filtered = filtered.filter(event => {
          const distance = calculateDistance(
            userLocation.lat, userLocation.lng,
            event.lat, event.lng
          );
          return distance <= 5; // Within 5km
        });
      } else if (locationFilter === 'close') {
        filtered = filtered.filter(event => {
          const distance = calculateDistance(
            userLocation.lat, userLocation.lng,
            event.lat, event.lng
          );
          return distance <= 2; // Within 2km
        });
      }
    }

    // Sort by distance if user location is available
    if (userLocation) {
      filtered.sort((a, b) => {
        const distanceA = calculateDistance(userLocation.lat, userLocation.lng, a.lat, a.lng);
        const distanceB = calculateDistance(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return distanceA - distanceB;
      });
    }

    return filtered;
  }, [events, searchQuery, selectedCategory, locationFilter, dateFilter, userLocation]);

  const upcomingEvents = React.useMemo(() => filteredEvents.filter(e => !isEventPast(e)), [filteredEvents]);
  const pastEvents = React.useMemo(() => filteredEvents.filter(e => isEventPast(e)), [filteredEvents]);

  // Get unique categories for filter options
  const categories = ['All Events', ...EVENT_CATEGORIES.map(c => c.id)];

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Events');
    setLocationFilter('all');
    setDateFilter('all');
  };

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        <div className="flex justify-between items-center mt-4">
          <h1 className="text-2xl font-bold">{t('events.title', 'Events & Vibes')}</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowMapView(!showMapView)}
            className="gap-2"
          >
            {showMapView ? (
              <>
                <LayoutGrid className="h-4 w-4" />
                List View
              </>
            ) : (
              <>
                <MapPin className="h-4 w-4" />
                Map View
              </>
            )}
          </Button>
        </div>

        {showMapView ? (
          <div className="mt-4 h-[600px] rounded-xl overflow-hidden border shadow-sm">
            <RestaurantMap 
              restaurants={filteredEvents.map(e => ({
                id: e.id,
                name: e.title,
                description: '',
                latitude: String(e.lat),
                longitude: String(e.lng),
                address: e.location,
                phone: '',
                imageUrl: e.imageUrl,
                businessType: 'EVENT',
                categories: [] as string[]
              })) as any}
              onEventSelect={(id) => {
                const event = filteredEvents.find(ev => ev.id === id);
                if (event) {
                  setSelectedEvent(event);
                  setShowEventDetails(true);
                }
              }}
            />
          </div>
        ) : (
          <>
            {/* Advertisement Banner */}
            <section className="mt-4">
              <AdBanner />
            </section>

        <div 
          style={getAnimationStyle()}
        >
          <Tabs value={activeEventTab} onValueChange={setActiveEventTab}>
            {/* Main Category Tabs - 1x1 Grid Style matching Shopping/Food pages */}
            <TabsList className="grid grid-cols-3 gap-2 h-auto bg-transparent p-0 mb-6">
              <TabsTrigger 
                value="events"
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-lg border-2 transition-all duration-200",
                  "hover:scale-105 hover:shadow-md cursor-pointer min-h-[80px]",
                  "data-[state=active]:bg-primary data-[state=active]:border-primary data-[state=active]:text-white data-[state=active]:shadow-lg",
                  "data-[state=inactive]:bg-card data-[state=inactive]:text-foreground data-[state=inactive]:hover:border-primary/50",
                  activeEventTab !== "events" && "animate-border-glow-orange"
                )}
                data-testid="button-category-events"
              >
                <Calendar className={cn(
                  "h-6 w-6 mb-1",
                  activeEventTab === "events" ? "text-white" : "text-primary"
                )} />
                <span className="text-xs font-medium text-center leading-tight">
                  {t('navigation.events')}
                </span>
              </TabsTrigger>
              
              <TabsTrigger 
                value="happyhour"
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-lg border-2 transition-all duration-200",
                  "hover:scale-105 hover:shadow-md cursor-pointer min-h-[80px]",
                  "data-[state=active]:bg-primary data-[state=active]:border-primary data-[state=active]:text-white data-[state=active]:shadow-lg",
                  "data-[state=inactive]:bg-card data-[state=inactive]:text-foreground data-[state=inactive]:hover:border-primary/50",
                  activeEventTab !== "happyhour" && "animate-border-glow-green"
                )}
                data-testid="button-category-happyhour"
              >
                <Beer className={cn(
                  "h-6 w-6 mb-1",
                  activeEventTab === "happyhour" ? "text-white" : "text-primary"
                )} />
                <span className="text-xs font-medium text-center leading-tight">
                  {t('events.happyHour', 'Happy Hour')}
                </span>
              </TabsTrigger>
              
              <TabsTrigger 
                value="challenges"
                className={cn(
                  "flex flex-col items-center justify-center p-3 rounded-lg border-2 transition-all duration-200",
                  "hover:scale-105 hover:shadow-md cursor-pointer min-h-[80px]",
                  "data-[state=active]:bg-primary data-[state=active]:border-primary data-[state=active]:text-white data-[state=active]:shadow-lg",
                  "data-[state=inactive]:bg-card data-[state=inactive]:text-foreground data-[state=inactive]:hover:border-primary/50",
                  activeEventTab !== "challenges" && "animate-border-glow-blue"
                )}
                data-testid="button-category-challenges"
              >
                <Target className={cn(
                  "h-6 w-6 mb-1",
                  activeEventTab === "challenges" ? "text-white" : "text-primary"
                )} />
                <span className="text-xs font-medium text-center leading-tight">
                  {t('events.challenges', 'Challenges')}
                </span>
              </TabsTrigger>
            </TabsList>

            {/* EVENTS TAB WITH NESTED SUB-TABS */}
            <TabsContent value="events">
              {/* Birthday Reminders - Horizontal Scroll, 25% smaller */}
              {friendsWithBirthdays.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3">{t('events.birthdayReminders', 'Birthday Reminders')}</h3>
                  <div className="overflow-x-auto pb-2">
                    <div className="flex gap-3 w-max">
                      {friendsWithBirthdays.map((friend) => (
                        <div key={friend.id} style={{ width: '300px' }}>
                          <BirthdayReminderCard
                            friend={friend}
                            onSendGift={() => {
                              setSelectedBirthdayFriend(friend);
                              setShowWishlistPopup(true);
                            }}
                            onStartChat={() => handleStartChat(friend.id)}
                            compact={true}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <Tabs value={activeEventsSubTab} onValueChange={setActiveEventsSubTab}>
                <TabsList className="grid grid-cols-3 mb-4 w-full">
                  <TabsTrigger 
                    value="tours" 
                    className="flex items-center gap-1 text-xs sm:text-sm border-2 data-[state=active]:border-cyan-500 data-[state=inactive]:border-cyan-500/30"
                  >
                    <Compass className="h-4 w-4" />
                    <span className="hidden sm:inline">{t('events.toursAttractions')}</span>
                    <span className="sm:hidden">{t('events.tours')}</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="upcoming" 
                    className="flex items-center gap-1 text-xs sm:text-sm border-2 data-[state=active]:border-green-500 data-[state=inactive]:border-green-500/30"
                  >
                    <Calendar className="h-4 w-4" />
                    <span className="hidden sm:inline">{t('events.upcomingEvents', 'Upcoming Events')}</span>
                    <span className="sm:hidden">{t('navigation.events')}</span>
                  </TabsTrigger>
                  <TabsTrigger 
                    value="vibes" 
                    className="flex items-center gap-1 text-xs sm:text-sm border-2 data-[state=active]:border-orange-500 data-[state=inactive]:border-orange-500/30"
                  >
                    <ImageIcon className="h-4 w-4" />
                    {t('events.vibes')}
                  </TabsTrigger>
                </TabsList>

                {/* TOURS & ATTRACTIONS SUB-TAB */}
                <TabsContent value="tours">
                  <ToursAttractionsTab />
                </TabsContent>

                {/* UPCOMING EVENTS SUB-TAB */}
                <TabsContent value="upcoming">
              <div className="mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-bold">{t('events.upcomingEvents', 'Upcoming Events')}</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFilters(!showFilters)}
                    className="flex items-center gap-2"
                  >
                    <Filter className="h-4 w-4" />
                    {t('events.filters', 'Filters')}
                  </Button>
                </div>

                {/* Search Bar */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder={t('events.searchPlaceholder', 'Search events, locations, businesses...')}
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Advanced Filters */}
                {showFilters && (
                  <Card className="p-4 mb-4">
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium mb-2 block">{t('events.category', 'Category')}</label>
                        <div className="flex flex-wrap gap-2">
                          {categories.map((category) => (
                            <Button
                              key={category}
                              variant={selectedCategory === category ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedCategory(category)}
                              className="text-xs"
                            >
                              {category === 'All Events' ? category : getEventCategoryLabel(category)}
                            </Button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium mb-2 block">{t('events.distance')}</label>
                        <div className="flex gap-2">
                          <Button
                            variant={locationFilter === 'all' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('all')}
                            className="text-xs"
                          >
                            {t('events.allLocations')}
                          </Button>
                          <Button
                            variant={locationFilter === 'close' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('close')}
                            className="text-xs"
                          >
                            <MapPin className="h-3 w-3 mr-1" />
                            {t('events.within2km')}
                          </Button>
                          <Button
                            variant={locationFilter === 'nearby' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('nearby')}
                            className="text-xs"
                          >
                            <MapPin className="h-3 w-3 mr-1" />
                            {t('events.within5km')}
                          </Button>
                        </div>
                      </div>

                      <div>
                        <label className="text-sm font-medium mb-2 block">{t('events.when')}</label>
                        <div className="flex gap-2">
                          <Button
                            variant={dateFilter === 'all' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('all')}
                            className="text-xs"
                          >
                            {t('events.allDates')}
                          </Button>
                          <Button
                            variant={dateFilter === 'today' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('today')}
                            className="text-xs"
                          >
                            {t('events.today')}
                          </Button>
                          <Button
                            variant={dateFilter === 'this_week' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('this_week')}
                            className="text-xs"
                          >
                            {t('events.thisWeek')}
                          </Button>
                          <Button
                            variant={dateFilter === 'this_month' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('this_month')}
                            className="text-xs"
                          >
                            {t('events.thisMonth')}
                          </Button>
                        </div>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t">
                        <span className="text-sm text-muted-foreground">
                          {upcomingEvents.length} {t('events.eventsFound')}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearFilters}
                          className="text-xs"
                        >
                          {t('events.clearAll')}
                        </Button>
                      </div>
                    </div>
                  </Card>
                )}
              </div>

              {/* Events Grid */}
              {pastEvents.length > 0 && (
                <div className="flex justify-end mb-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-muted-foreground"
                    onClick={() => setShowPastEvents(v => !v)}
                  >
                    <ChevronDown className={cn("h-3.5 w-3.5 mr-1 transition-transform", showPastEvents && "rotate-180")} />
                    {showPastEvents ? `Hide past events` : `Show past events (${pastEvents.length})`}
                  </Button>
                </div>
              )}
              <div className="grid grid-cols-1 gap-4">
                {eventsError ? (
                  <div className="col-span-full">
                    <LoadingFallback
                      type="error"
                      title={t('events.unableToLoadEvents', 'Unable to load events')}
                      description={t('events.checkConnectionRetry', 'Please check your connection and try again.')}
                      onRetry={() => refetchEvents()}
                    />
                  </div>
                ) : upcomingEvents.length > 0 || (showPastEvents && pastEvents.length > 0) ? (
                  <>
                    {upcomingEvents.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                      userLocation={userLocation}
                      user={user}
                      businessAccounts={businessAccounts}
                      isAdminOrSupport={isAdminOrSupport}
                      deleteEventMutation={deleteEventMutation}
                      setSelectedEvent={setSelectedEvent}
                      setShowEventDetails={setShowEventDetails}
                      startEditEvent={startEditEvent}
                      handleToggleFavorite={handleToggleFavorite}
                      favorites={favorites}
                      myWaitlistEntries={myWaitlistEntries}
                      leaveWaitlistMutation={leaveWaitlistMutation}
                      joinWaitlistMutation={joinWaitlistMutation}
                      handleBuyTickets={handleBuyTickets}
                      handleJoinFreeEvent={handleJoinFreeEvent}
                      unjoinEventMutation={unjoinEventMutation}
                      setSelectedEventTitle={setSelectedEventTitle}
                      setShowInviteDialog={setShowInviteDialog}
                      setSelectedEventId={setSelectedEventId}
                      t={t}
                      onImageClick={(url, alt) => { setLightboxSrc(url); setLightboxAlt(alt); }}
                    />
                  ))}
                    {showPastEvents && pastEvents.map((event) => (
                      <div key={`past-${event.id}`} className="opacity-60">
                        <EventCard
                          event={event}
                          userLocation={userLocation}
                          user={user}
                          businessAccounts={businessAccounts}
                          isAdminOrSupport={isAdminOrSupport}
                          deleteEventMutation={deleteEventMutation}
                          setSelectedEvent={setSelectedEvent}
                          setShowEventDetails={setShowEventDetails}
                          startEditEvent={startEditEvent}
                          handleToggleFavorite={handleToggleFavorite}
                          favorites={favorites}
                          myWaitlistEntries={myWaitlistEntries}
                          leaveWaitlistMutation={leaveWaitlistMutation}
                          joinWaitlistMutation={joinWaitlistMutation}
                          handleBuyTickets={handleBuyTickets}
                          handleJoinFreeEvent={handleJoinFreeEvent}
                          unjoinEventMutation={unjoinEventMutation}
                          setSelectedEventTitle={setSelectedEventTitle}
                          setShowInviteDialog={setShowInviteDialog}
                          setSelectedEventId={setSelectedEventId}
                          isPast
                          t={t}
                          onImageClick={(url, alt) => { setLightboxSrc(url); setLightboxAlt(alt); }}
                        />
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="col-span-full text-center py-8">
                    <div className="text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-medium mb-2">{t('events.noEventsFound')}</h3>
                      <p className="text-sm">{t('events.adjustFilters')}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* My Favorites Section — events from favoriteEvents endpoint (server-side 30-day guard applied) */}
              {user && favoriteEvents.length > 0 && (() => {
                const transformedFavEvents = favoriteEvents.map((e: any) => ({
                  id: e.id,
                  title: e.title || e.name || 'Unnamed Event',
                  description: e.description || '',
                  location: e.location || '',
                  category: e.category || 'other',
                  imageUrl: e.imageUrl || null,
                  lat: e.lat || (e.latitude ? parseFloat(e.latitude) : 12.15),
                  lng: e.lng || (e.longitude ? parseFloat(e.longitude) : -68.267),
                  price: e.price || '0',
                  businessId: e.businessId || null,
                  businessName: e.businessName || '',
                  createdBy: e.createdBy,
                  isFavorite: true,
                  isAttending: e.isAttending ?? false,
                  ticketLink: e.ticketLink || null,
                  organizer: e.organizer || null,
                  startDate: e.startDate || e.date || e.eventDate,
                  endDate: e.endDate || null,
                  status: e.status || 'active',
                  attendeeCount: e.attendeeCount ?? 0,
                  capacity: e.capacity ?? null,
                  ticketsAvailable: e.ticketsAvailable !== false,
                }));
                return (
                  <div className="mt-6">
                    <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                      <Heart className="h-5 w-5 fill-red-500 text-red-500" />
                      My Favorites
                    </h3>
                    <div className="grid grid-cols-1 gap-4">
                      {transformedFavEvents.map((event: any) => (
                        <EventCard
                          key={`fav-${event.id}`}
                          event={event}
                          userLocation={userLocation}
                          user={user}
                          businessAccounts={businessAccounts}
                          isAdminOrSupport={isAdminOrSupport}
                          deleteEventMutation={deleteEventMutation}
                          setSelectedEvent={setSelectedEvent}
                          setShowEventDetails={setShowEventDetails}
                          startEditEvent={startEditEvent}
                          handleToggleFavorite={handleToggleFavorite}
                          favorites={favorites}
                          myWaitlistEntries={myWaitlistEntries}
                          leaveWaitlistMutation={leaveWaitlistMutation}
                          joinWaitlistMutation={joinWaitlistMutation}
                          handleBuyTickets={handleBuyTickets}
                          handleJoinFreeEvent={handleJoinFreeEvent}
                          unjoinEventMutation={unjoinEventMutation}
                          setSelectedEventTitle={setSelectedEventTitle}
                          setShowInviteDialog={setShowInviteDialog}
                          setSelectedEventId={setSelectedEventId}
                          t={t}
                          onImageClick={(url, alt) => { setLightboxSrc(url); setLightboxAlt(alt); }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
                </TabsContent>

                {/* VIBES SUB-TAB */}
                <TabsContent value="vibes">
                  <VibesAlbumGrid />
                </TabsContent>
              </Tabs>
            </TabsContent>

            {/* HAPPY HOUR TAB */}
            <TabsContent value="happyhour">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold">{t('events.happyHourClub')}</h2>
                  <p className="text-sm text-muted-foreground">{t('events.happyHourDesc')}</p>
                </div>
                {(isAdminOrSupport || isRestaurantOwner) && (
                  <Button onClick={() => setShowAddHappyHour(true)} size="sm">
                    <Plus className="h-4 w-4 mr-1" />
                    {t('events.addListing')}
                  </Button>
                )}
              </div>

              <div className="mb-4 flex items-center gap-3">
                <Button
                  variant={happeningNowFilter ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setHappeningNowFilter(!happeningNowFilter)}
                  className={happeningNowFilter ? 'bg-green-600 hover:bg-green-700 text-white' : ''}
                >
                  <div className={`h-2 w-2 rounded-full mr-2 ${happeningNowFilter ? 'bg-white animate-pulse' : 'bg-green-500'}`} />
                  {t('events.happeningNow', 'Happening Now')}
                </Button>
                {happeningNowFilter && filteredHappyHourEvents.length === 0 && happyHourEvents.length > 0 && (
                  <p className="text-xs text-muted-foreground">{t('events.noHappyHoursActive', 'No happy hours active right now')}</p>
                )}
              </div>

              {happyHourError ? (
                <LoadingFallback
                  type="error"
                  title={t('events.unableToLoadHappyHours', 'Unable to load happy hour listings')}
                  description={t('events.checkConnectionRetry', 'Please check your connection and try again.')}
                  onRetry={() => refetchHappyHour()}
                />
              ) : loadingHappyHour ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredHappyHourEvents.map((listing: any, index: number) => (
                    <Card 
                      key={listing.id || index} 
                      className={cn("overflow-hidden min-h-fit cursor-pointer hover:shadow-lg transition-all duration-300", isHappeningNow(listing) && "ring-2 ring-green-500 ring-offset-1")}
                      onClick={() => {
                        setSelectedHappyHour(listing);
                        setShowHappyHourDetails(true);
                      }}
                    >
                      <CardContent className="p-0">
                        <div className="relative">
                          <div className="h-32 relative overflow-hidden">
                            {listing.imageUrl ? (
                              <img 
                                src={listing.imageUrl} 
                                alt={listing.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 flex items-center justify-center">
                                <Beer className="h-12 w-12 text-white/60" />
                              </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/20"></div>
                            <div className="absolute top-2 right-2 z-10">
                              <HappyHourCountdownBadge listing={listing} />
                            </div>
                          </div>

                          <div className="p-4">
                            <div className="flex justify-between items-start mb-2">
                              <div className="flex-1">
                                <h3 className="font-semibold text-sm mb-1">{listing.title}</h3>
                                <p className="text-xs text-muted-foreground mb-1">
                                  {listing.businessName || t('events.localRestaurant')}
                                </p>
                                <p className="text-xs text-muted-foreground line-clamp-2">{listing.description}</p>
                              </div>
                              <div className="flex flex-col items-end gap-1">
                                {isHappeningNow(listing) && (
                                  <Badge className="text-xs bg-green-500 text-white border-none animate-pulse">
                                    <div className="h-1.5 w-1.5 rounded-full bg-white mr-1" />
                                    Live Now
                                  </Badge>
                                )}
                                <Badge className="text-xs bg-amber-500 text-white border-none">
                                  {t('events.happyHour')}
                                </Badge>
                                {listing.discountPercentage && (
                                  <Badge variant="outline" className="text-xs text-green-600 border-green-300">
                                    {listing.discountPercentage}% off
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 text-xs text-muted-foreground mt-2">
                              <div className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {listing.startTime} - {listing.endTime}
                              </div>
                              {listing.location && (
                                <div className="flex items-center gap-1">
                                  <MapPin className="h-3 w-3" />
                                  <span className="truncate max-w-[120px]">{listing.location}</span>
                                </div>
                              )}
                            </div>

                            {listing.daysOfWeek && listing.daysOfWeek.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {listing.daysOfWeek.map((day: string) => (
                                  <Badge key={day} variant="secondary" className="text-[10px] px-1.5 py-0">
                                    {day.substring(0, 3)}
                                  </Badge>
                                ))}
                              </div>
                            )}

                            <div className="flex gap-2 mt-3">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedEventTitle(listing.title);
                                  setShowInviteDialog(true);
                                }}
                              >
                                <UserPlus className="h-3 w-3 mr-1" />
                                {t('events.invite')}
                              </Button>
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  navigate(`/business/${listing.businessId || 1}`);
                                }}
                              >
                                {t('events.visitPage')}
                              </Button>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}

                  {filteredHappyHourEvents.length === 0 && (
                    <div className="text-center py-12 text-muted-foreground">
                      <Beer className="h-12 w-12 mx-auto mb-3 opacity-40" />
                      <p>{happeningNowFilter ? t('events.noHappyHoursNow', 'No happy hours happening right now') : t('events.noHappyHourListings')}</p>
                      <p className="text-sm mt-1">{happeningNowFilter ? t('events.tryRemovingFilter', 'Try removing the filter to see all listings') : t('events.checkBackSoon')}</p>
                      <div className="flex gap-2 justify-center mt-4">
                        <Button variant="outline" size="sm" onClick={() => setActiveEventTab('events')}>
                          <Calendar className="h-4 w-4 mr-1" />
                          {t('dashboard.browseEvents', 'Browse Events')}
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => navigate('/food')}>
                          <Utensils className="h-4 w-4 mr-1" />
                          {t('events.browseRestaurants', 'Browse Restaurants')}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <AddHappyHourModal
                open={showAddHappyHour}
                onOpenChange={setShowAddHappyHour}
                isAdmin={!!isAdminOrSupport}
              />
            </TabsContent>

            {/* CHALLENGES TAB */}
            <TabsContent value="challenges">
              {/* Header */}
              <div className="mb-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h2 className="text-xl font-bold">{t('events.communityChallenges', 'Community Challenges')}</h2>
                    <p className="text-sm text-muted-foreground">{t('events.joinChallengesSubtitle', 'Join local business challenges and win prizes!')}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => navigate('/leaderboard')}>
                    <Trophy className="h-7 w-7 text-primary" />
                  </Button>
                </div>

                {/* Search + Type Filter */}
                <div className="flex gap-2 mb-3">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('events.searchChallengesPlaceholder', 'Search challenges...')}
                      value={challengeSearchQuery}
                      onChange={(e) => setChallengeSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                  <Select value={challengeTypeFilter} onValueChange={setChallengeTypeFilter}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder={t('admin.allTypes', 'All Types')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('admin.allTypes', 'All Types')}</SelectItem>
                      <SelectItem value="PHOTO_CONTEST">{t('business.challenges.typePhotoContest', 'Photo Contest')}</SelectItem>
                      <SelectItem value="CHECK_IN">{t('business.challenges.typeCheckIn', 'Check-in')}</SelectItem>
                      <SelectItem value="PURCHASE_GOAL">{t('business.challenges.typePurchaseGoal', 'Purchase Goal')}</SelectItem>
                      <SelectItem value="REVIEW_CHALLENGE">{t('business.challenges.typeReview', 'Reviews')}</SelectItem>
                      <SelectItem value="LOYALTY_POINTS">{t('business.challenges.typeLoyaltyPoints', 'Loyalty Points')}</SelectItem>
                      <SelectItem value="COMMUNITY_GOAL">{t('business.challenges.typeCommunityGoal', 'Community Goal')}</SelectItem>
                      <SelectItem value="TRIVIA">{t('business.challenges.typeTrivia', 'Trivia')}</SelectItem>
                      <SelectItem value="SCAVENGER_HUNT">{t('business.challenges.typeScavengerHunt', 'Scavenger Hunt')}</SelectItem>
                      <SelectItem value="OTHER">{t('business.challenges.typeOther', 'Other')}</SelectItem>
                      <SelectItem value="REFERRAL">
                        <div className="flex items-center gap-2">
                          <span>{t('business.challenges.typeReferral', 'Referral')}</span>
                          <Badge variant="secondary" className="text-[8px] h-3 px-1 bg-amber-100 text-amber-700">{t('common.planned', 'Planned')}</Badge>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* All / Active / My Challenges tabs */}
                <Tabs value={challengeFilterTab} onValueChange={setChallengeFilterTab}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="all" className="truncate">{t('business.challenges.allChallenges', 'All Challenges')}</TabsTrigger>
                    <TabsTrigger value="active" className="truncate">{t('business.challenges.active', 'Active')}</TabsTrigger>
                    <TabsTrigger value="joined" className="truncate">{t('business.challenges.myChallenges', 'My Challenges')}</TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>

              {/* Challenge Cards */}
              {challengesError ? (
                <LoadingFallback
                  type="error"
                  title={t('events.unableToLoadChallenges', 'Unable to load challenges')}
                  description={t('events.checkConnectionRetry', 'Please check your connection and try again.')}
                  onRetry={() => refetchChallenges()}
                />
              ) : !apiChallenges ? (
                <div className="grid grid-cols-1 gap-4">
                  {[...Array(3)].map((_, i) => (
                    <Card key={i} className="animate-pulse">
                      <CardContent className="p-4">
                        <div className="h-4 bg-muted rounded w-3/4 mb-2" />
                        <div className="h-3 bg-muted rounded w-1/2 mb-4" />
                        <div className="h-20 bg-muted rounded" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : filteredChallenges.length > 0 ? (
                <div className="grid grid-cols-1 gap-4">
                  {filteredChallenges.map((challenge: any) => (
                    <ChallengeCard
                      key={challenge.id}
                      challenge={challenge}
                      handleToggleFavorite={handleToggleFavorite}
                      favorites={favorites}
                      joinChallengeMutation={joinChallengeMutation}
                      setSelectedChallenge={setSelectedChallenge}
                      setShowChallengeDetails={setShowChallengeDetails}
                      setSelectedEventTitle={setSelectedEventTitle}
                      setShowInviteDialog={setShowInviteDialog}
                      t={t}
                    />
                  ))}
                </div>
              ) : (
                <div className="text-center py-12">
                  <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
                  <h3 className="text-lg font-semibold mb-2">
                    {challengeSearchQuery || challengeTypeFilter !== 'all'
                      ? t('events.noChallengesFound', 'No Challenges Found')
                      : t('events.noChallenges', 'No Active Challenges')}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {challengeSearchQuery || challengeTypeFilter !== 'all'
                      ? t('events.tryAdjustingFilters', 'Try adjusting your search or filters.')
                      : t('events.checkBackSoon', 'Check back soon for new challenges!')}
                  </p>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
          </>
        )}
      </div>

      {/* Back to Top Button */}
      {showBackToTop && (
        <Button
          onClick={scrollToTop}
          className="fixed bottom-[calc(var(--bottom-nav-height)+1rem)] right-4 z-50 rounded-full h-12 w-12 p-0 shadow-lg"
          size="sm"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}

      {/* Invite Friends Dialog */}
      <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
        <DialogContent className="max-w-md bg-background text-foreground border">
          <DialogHeader>
            <DialogTitle className="text-foreground font-semibold text-lg">
              {t('events.inviteFriendsTo')} {selectedEventTitle}
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <h4 className="text-sm font-medium mb-2 text-foreground">{t('events.selectFriends')}</h4>
              {/* Search Bar for Friends */}
              <div className="relative mb-3">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder={t('events.searchFriends')}
                  className="pl-10"
                  value={friendSearchQuery}
                  onChange={(e) => setFriendSearchQuery(e.target.value)}
                />
              </div>
              <div className="max-h-40 overflow-y-auto space-y-2 border rounded-md p-2 bg-muted/30">
                {filteredFriendsList.map((friend) => (
                  <div key={friend.id} className="flex items-center space-x-2 p-2 rounded-md hover:bg-muted/50 transition-colors">
                    <Checkbox
                      id={`friend-${friend.id}`}
                      checked={selectedFriends.includes(friend.id)}
                      onCheckedChange={() => toggleFriendSelection(friend.id)}
                    />
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={friend.profilePicture} />
                      <AvatarFallback className="text-xs bg-primary/10 text-foreground">
                        {friend.name.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <label 
                      htmlFor={`friend-${friend.id}`} 
                      className="text-sm cursor-pointer flex-1 text-foreground font-medium"
                    >
                      {friend.name}
                    </label>
                    <span className="text-xs text-muted-foreground">#{friend.id}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1 border-border text-foreground hover:bg-muted"
                onClick={() => setShowInviteDialog(false)}
              >
                Cancel
              </Button>
              <Button 
                className="flex-1 bg-primary text-primary-foreground hover:bg-primary/90"
                onClick={handleSendInvites}
                disabled={selectedFriends.length === 0 || sendInvitesMutation.isPending}
              >
                {sendInvitesMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <MessageSquare className="h-4 w-4 mr-2" />
                )}
                {sendInvitesMutation.isPending ? 'Sending...' : `Send Invites (${selectedFriends.length})`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Happy Hour Details Modal */}
      <Dialog open={showHappyHourDetails} onOpenChange={setShowHappyHourDetails}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedHappyHour && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl text-foreground font-bold">
                  {selectedHappyHour.title}
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-col md:flex-row gap-6">
                <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                  {selectedHappyHour.imageUrl ? (
                    <img 
                      src={selectedHappyHour.imageUrl} 
                      alt={selectedHappyHour.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 flex items-center justify-center min-h-[200px]">
                      <Beer className="h-16 w-16 text-white/60" />
                    </div>
                  )}
                  <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  <div className="absolute top-3 left-3">
                    <Badge className="text-sm px-3 py-1 bg-amber-500 text-white border-none">
                      Happy Hour
                    </Badge>
                  </div>
                  <div className="absolute bottom-3 left-3">
                    <HappyHourCountdownBadge listing={selectedHappyHour} />
                  </div>
                  {selectedHappyHour.discountPercentage && (
                    <div className="absolute top-3 right-3">
                      <Badge variant="secondary" className="text-sm px-3 py-1 bg-green-500 text-white border-none">
                        {selectedHappyHour.discountPercentage}% off
                      </Badge>
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-6">
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">About This Happy Hour</h3>
                    <p className="text-muted-foreground">{selectedHappyHour.description}</p>
                  </div>

                  <div className="p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center gap-3 mb-2">
                      <div className="text-foreground font-medium">{selectedHappyHour.businessName || "Local Restaurant"}</div>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="border-border text-foreground hover:bg-muted mt-2"
                      onClick={() => {
                        if (selectedHappyHour.businessId) {
                          setShowHappyHourDetails(false);
                          navigate(`/business/${selectedHappyHour.businessId}`);
                        }
                      }}
                    >
                      {t('events.visitBusiness')}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.time')}</h4>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {selectedHappyHour.startTime} - {selectedHappyHour.endTime}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.location')}</h4>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {selectedHappyHour.location || selectedHappyHour.businessAddress || t('events.visitPage')}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {selectedHappyHour.drinkSpecials && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.drinkSpecials')}</h4>
                          <p className="text-sm text-green-600 dark:text-green-400">
                            {selectedHappyHour.drinkSpecials}
                          </p>
                        </div>
                      )}
                      {selectedHappyHour.foodSpecials && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.foodSpecials')}</h4>
                          <p className="text-sm text-green-600 dark:text-green-400">
                            {selectedHappyHour.foodSpecials}
                          </p>
                        </div>
                      )}
                      {selectedHappyHour.daysOfWeek && selectedHappyHour.daysOfWeek.length > 0 && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.days')}</h4>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {selectedHappyHour.daysOfWeek.map((day: string) => (
                              <Badge key={day} variant="secondary" className="text-xs">
                                {day}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-4 border-t">
                    <Button 
                      className="flex-1"
                      onClick={() => {
                        if (selectedHappyHour.businessId) {
                          setShowHappyHourDetails(false);
                          navigate(`/business/${selectedHappyHour.businessId}`);
                        }
                      }}
                    >
                      <Beer className="h-4 w-4 mr-2" />
                      {t('events.viewMenu')}
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setSelectedEventTitle(selectedHappyHour.title);
                        setShowHappyHourDetails(false);
                        setShowInviteDialog(true);
                      }}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      {t('events.inviteFriends')}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Event Details Modal */}
      <Dialog open={showEventDetails} onOpenChange={(open) => { setShowEventDetails(open); if (!open) setEditingEvent(false); }}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedEvent && (
            <>
              <DialogHeader>
                <div className="flex items-center justify-between">
                  <DialogTitle className="text-xl text-foreground font-bold">
                    {editingEvent ? t('events.editEvent') : selectedEvent.title}
                  </DialogTitle>
                  {canEditEvent(selectedEvent) && !editingEvent && (
                    <Button variant="outline" size="sm" onClick={() => startEditEvent(selectedEvent)}>
                      <Pencil className="h-4 w-4 mr-1" />
                      {t('events.edit')}
                    </Button>
                  )}
                </div>
              </DialogHeader>

              {editingEvent ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>{t('events.title')} *</Label>
                    <Input value={editEventData.title} onChange={(e) => setEditEventData(prev => ({ ...prev, title: e.target.value }))} maxLength={200} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('events.description')}</Label>
                    <Textarea value={editEventData.description} onChange={(e) => setEditEventData(prev => ({ ...prev, description: e.target.value }))} rows={4} maxLength={2000} />
                  </div>

                  <div className="space-y-2">
                    <Label>{t('events.eventImage', 'Event Image')}</Label>
                    {editEventData.imageUrl ? (
                      <div className="relative rounded-lg overflow-hidden h-32 bg-muted">
                        <img src={editEventData.imageUrl} alt="Event preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        <Button variant="destructive" size="icon" className="absolute top-2 right-2 h-7 w-7" onClick={() => setEditEventData(prev => ({ ...prev, imageUrl: '' }))}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        className="border-2 border-dashed border-muted-foreground/30 rounded-lg h-20 flex flex-col items-center justify-center gap-1 cursor-pointer hover:border-primary/50 transition-colors"
                        onClick={() => eventImageInputRef.current?.click()}
                      >
                        {isUploadingEventImage ? (
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        ) : (
                          <>
                            <ImagePlus className="h-5 w-5 text-muted-foreground" />
                            <span className="text-xs text-muted-foreground">Click to upload image</span>
                          </>
                        )}
                      </div>
                    )}
                    <input
                      ref={eventImageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleEventImageUpload(file);
                        e.target.value = "";
                      }}
                    />
                    {!editEventData.imageUrl && (
                      <div>
                        {showEditUrlInput ? (
                          <Input value={editEventData.imageUrl} onChange={(e) => setEditEventData(prev => ({ ...prev, imageUrl: e.target.value }))} placeholder="https://..." className="text-xs h-8" />
                        ) : (
                          <button type="button" className="text-xs text-muted-foreground hover:text-foreground underline" onClick={() => setShowEditUrlInput(true)}>
                            or paste a URL
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('events.startDate', 'Start Date')} *</Label>
                      <Input type="datetime-local" value={editEventData.startDate} onChange={(e) => setEditEventData(prev => ({ ...prev, startDate: e.target.value }))} />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('events.endDate', 'End Date')}</Label>
                      <Input type="datetime-local" value={editEventData.endDate} onChange={(e) => setEditEventData(prev => ({ ...prev, endDate: e.target.value }))} />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('events.category')}</Label>
                      <Select value={editEventData.category} onValueChange={(val) => setEditEventData(prev => ({ ...prev, category: val }))}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('events.selectCategory', 'Select category')} />
                        </SelectTrigger>
                        <SelectContent>
                          {EVENT_CATEGORIES.map((cat) => (
                            <SelectItem key={cat.id} value={cat.id}>{cat.icon} {cat.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>{t('common.status', 'Status')}</Label>
                      <Select value={editEventData.status} onValueChange={(val) => setEditEventData(prev => ({ ...prev, status: val }))}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('common.status', 'Status')} />
                        </SelectTrigger>
                        <SelectContent>
                          {["active", "draft", "cancelled", "completed"].map((s) => (
                            <SelectItem key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('events.location')}</Label>
                    <Input value={editEventData.location} onChange={(e) => setEditEventData(prev => ({ ...prev, location: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>{t('events.imageUrl', 'Event Image')}</Label>
                    {editEventData.imageUrl ? (
                      <div className="relative rounded-lg overflow-hidden h-36 bg-muted">
                        <img src={editEventData.imageUrl} alt="Event preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        <Button variant="destructive" size="icon" className="absolute top-2 right-2 h-7 w-7" onClick={() => setEditEventData(prev => ({ ...prev, imageUrl: '' }))}>
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <div
                        className="border-2 border-dashed border-muted-foreground/30 rounded-lg h-24 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-primary/50 transition-colors"
                        onClick={() => eventImageInputRef.current?.click()}
                      >
                        {isUploadingEventImage ? (
                          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                        ) : (
                          <>
                            <ImageIcon className="h-6 w-6 text-muted-foreground" />
                            <span className="text-sm text-muted-foreground">{t('events.clickToUpload', 'Click to upload image')}</span>
                            <span className="text-xs text-muted-foreground/70">PNG, JPG up to 5MB</span>
                          </>
                        )}
                      </div>
                    )}
                    <input
                      ref={eventImageInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        e.target.value = "";
                        setIsUploadingEventImage(true);
                        try {
                          const url = await uploadToServer(file, 'event-images');
                          if (url) {
                            setEditEventData(prev => ({ ...prev, imageUrl: url }));
                          }
                        } catch (err) {
                          toast({ title: t('events.uploadFailed', 'Failed to upload image'), variant: 'destructive' });
                        } finally {
                          setIsUploadingEventImage(false);
                        }
                      }}
                    />
                    {!editEventData.imageUrl && (
                      <Input value={editEventData.imageUrl} onChange={(e) => setEditEventData(prev => ({ ...prev, imageUrl: e.target.value }))} placeholder={t('events.pasteUrl', 'Or paste image URL...')} className="text-xs h-8" />
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>{t('events.organizer', 'Organizer')}</Label>
                    <Input value={editEventData.organizer} onChange={(e) => setEditEventData(prev => ({ ...prev, organizer: e.target.value }))} placeholder={t('events.organizer', 'Organizer')} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('events.price')} ($)</Label>
                      <Input type="number" min="0" step="0.01" value={editEventData.price} onChange={(e) => setEditEventData(prev => ({ ...prev, price: e.target.value }))} placeholder="0 for free" />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('events.ticketLink')}</Label>
                      <Input value={editEventData.ticketLink} onChange={(e) => setEditEventData(prev => ({ ...prev, ticketLink: e.target.value }))} placeholder="https://..." />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>{t('events.capacity', 'Capacity (max attendees)')}</Label>
                      <Input type="number" min="0" step="1" value={editEventData.capacity} onChange={(e) => setEditEventData(prev => ({ ...prev, capacity: e.target.value }))} placeholder="Unlimited" />
                    </div>
                    <div className="space-y-2 flex flex-col justify-end">
                      <div className="flex items-center gap-3">
                        <Label>{t('events.ticketsAvailable', 'Tickets Available')}</Label>
                        <Switch checked={editEventData.ticketsAvailable} onCheckedChange={(checked) => setEditEventData(prev => ({ ...prev, ticketsAvailable: checked }))} />
                        <span className="text-sm text-muted-foreground">{editEventData.ticketsAvailable ? t('common.available', 'Available') : t('events.soldOut', 'Sold Out')}</span>
                      </div>
                    </div>
                  </div>
                  <div className="border rounded-lg p-3 space-y-2">
                    <button type="button" className="flex items-center justify-between w-full text-sm font-medium" onClick={() => setShowEditTicketTiers(!showEditTicketTiers)}>
                      <span>Ticket Tiers ({editTicketTiers.filter(t => !t._deleted).length})</span>
                      {showEditTicketTiers ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    </button>
                    {showEditTicketTiers && (
                      <div className="space-y-3">
                        {editTicketTiers.map((tier, actualIndex) => ({ tier, actualIndex })).filter(({ tier }) => !tier._deleted).map(({ tier, actualIndex }, i) => {
                          return (
                            <div key={actualIndex} className="border rounded p-3 space-y-2 bg-muted/30">
                              <div className="flex items-center justify-between">
                                <Label className="text-xs font-medium">{tier.id ? tier.ticketType.replace('_', ' ') : `Tier ${i + 1}`}</Label>
                                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                                  setEditTicketTiers(prev => prev.map((t, idx) => {
                                    if (idx !== actualIndex) return t;
                                    if (t.id) return { ...t, _deleted: true };
                                    return t;
                                  }).filter((t, idx) => idx !== actualIndex || t.id));
                                }}>
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                              <Select value={tier.ticketType} onValueChange={(val) => setEditTicketTiers(prev => prev.map((t, idx) => idx === actualIndex ? { ...t, ticketType: val } : t))} disabled={!!tier.id}>
                                <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="EARLY_BIRD">{t('events.ticketTypeEarlyBird', 'Early Bird')}</SelectItem>
                                  <SelectItem value="GENERAL">{t('events.ticketTypeGeneral', 'General')}</SelectItem>
                                  <SelectItem value="VIP">{t('events.ticketTypeVIP', 'VIP')}</SelectItem>
                                </SelectContent>
                              </Select>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                <div>
                                  <Label className="text-xs">Price ($)</Label>
                                  <Input className="h-8 text-xs" type="number" min="0" step="0.01" value={tier.price} onChange={(e) => setEditTicketTiers(prev => prev.map((t, idx) => idx === actualIndex ? { ...t, price: e.target.value } : t))} />
                                </div>
                                <div>
                                  <Label className="text-xs">Qty</Label>
                                  <Input className="h-8 text-xs" type="number" min="1" value={tier.totalAvailable} onChange={(e) => setEditTicketTiers(prev => prev.map((t, idx) => idx === actualIndex ? { ...t, totalAvailable: e.target.value } : t))} />
                                </div>
                                <div>
                                  <Label className="text-xs">Max/User</Label>
                                  <Input className="h-8 text-xs" type="number" min="1" value={tier.maxPerUser} onChange={(e) => setEditTicketTiers(prev => prev.map((t, idx) => idx === actualIndex ? { ...t, maxPerUser: e.target.value } : t))} />
                                </div>
                              </div>
                              <Input className="h-8 text-xs" placeholder="Description (optional)" value={tier.description} onChange={(e) => setEditTicketTiers(prev => prev.map((t, idx) => idx === actualIndex ? { ...t, description: e.target.value } : t))} />
                            </div>
                          );
                        })}
                        <Button variant="outline" size="sm" className="w-full" onClick={() => setEditTicketTiers(prev => [...prev, { ticketType: "GENERAL", price: "0", totalAvailable: "100", maxPerUser: "10", description: "" }])}>
                          <Plus className="h-3 w-3 mr-1" />
                          Add Ticket Tier
                        </Button>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2 pt-2">
                    <Button variant="outline" onClick={() => setEditingEvent(false)} className="flex-1">{t('common.cancel')}</Button>
                    <Button onClick={handleSaveEvent} disabled={updateEventMutation.isPending} className="flex-1">
                      {updateEventMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
                      {t('events.saveChanges')}
                    </Button>
                  </div>
                </div>
              ) : (
              <div className="flex flex-col md:flex-row gap-6">
                <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                  <div className="absolute inset-0" style={{ background: eventGradients[(selectedEvent.id || 0) % eventGradients.length] }} />
                  {selectedEvent.imageUrl && (
                    <img 
                      src={selectedEvent.imageUrl} 
                      alt={selectedEvent.title}
                      className="relative w-full h-full object-cover cursor-pointer"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                      onClick={() => { setLightboxSrc(selectedEvent.imageUrl); setLightboxAlt(selectedEvent.title); }}
                    />
                  )}
                  <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  <div className="absolute top-3 left-3 flex flex-col gap-1">
                    <Badge 
                      variant="secondary"
                      className="text-sm px-3 py-1"
                    >
                      {getEventCategoryLabel(selectedEvent.category)}
                    </Badge>
                    {(() => {
                      const dist = userLocation ? calculateDistance(
                        userLocation.lat, userLocation.lng,
                        selectedEvent.lat, selectedEvent.lng
                      ) : null;
                      return dist !== null ? (
                        <Badge className="text-xs bg-blue-500 hover:bg-blue-600 self-start">
                          {dist < 1 ? `${Math.round(dist * 1000)}m` : `${dist.toFixed(1)}km`}
                        </Badge>
                      ) : null;
                    })()}
                  </div>
                  <Badge className="absolute bottom-3 left-3 text-xs bg-black/60 text-white border-none">
                    {selectedEvent.attendeeCount} going
                  </Badge>
                  {((selectedEvent.capacity && selectedEvent.capacity > 0 && selectedEvent.attendeeCount >= selectedEvent.capacity) || !selectedEvent.ticketsAvailable) && (
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-red-600 text-white border-none">Sold Out</Badge>
                    </div>
                  )}
                  {(() => {
                    const now = new Date();
                    const startTarget = selectedEvent.startDate
                      ? new Date(selectedEvent.startDate)
                      : selectedEvent.date instanceof Date
                        ? (() => {
                            const d = new Date(selectedEvent.date);
                            if (selectedEvent.time && selectedEvent.time !== 'TBD') {
                              const parsed = new Date(`1970-01-01 ${selectedEvent.time}`);
                              if (!isNaN(parsed.getTime())) {
                                d.setHours(parsed.getHours(), parsed.getMinutes(), 0, 0);
                              }
                            }
                            return d;
                          })()
                        : null;
                    const endTarget = selectedEvent.endDate ? new Date(selectedEvent.endDate) : null;
                    const target = startTarget && startTarget > now ? startTarget
                      : endTarget && endTarget > now ? endTarget
                      : null;
                    return target ? (
                      <div className="absolute bottom-3 right-3">
                        <FlashSaleTimer
                          endTime={target}
                          variant="badge"
                          icon={Clock}
                          hideOnExpire
                          className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm"
                        />
                      </div>
                    ) : null;
                  })()}
                </div>

                <div className="flex-1 space-y-6">
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('events.aboutThisEvent')}</h3>
                    <p className="text-muted-foreground">{selectedEvent.description}</p>
                  </div>

                  <div className="bg-muted/50 rounded-lg border overflow-hidden">
                    {selectedEvent.businessId && (
                      <BusinessHeroBanner businessId={selectedEvent.businessId} />
                    )}
                    <div className="p-4">
                      <div className="flex items-center gap-3 mb-2">
                        <div className="text-foreground font-medium">{selectedEvent.businessName}</div>
                      </div>
                      <Button 
                        variant="outline" 
                        size="sm"
                        className="border-border text-foreground hover:bg-muted mt-2"
                        onClick={() => {
                          if (selectedEvent.businessId) {
                            window.location.href = `/business/${selectedEvent.businessId}`;
                          }
                        }}
                      >
                        {t('events.visitBusiness')}
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.dateTime')}</h4>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-4 w-4" />
                          {format(selectedEvent.date, "MMM d, yyyy")} at {selectedEvent.time}
                        </p>
                        {selectedEvent.endDate && (
                          <p className="text-xs text-muted-foreground ml-5">
                            Ends: {format(new Date(selectedEvent.endDate), "MMM d, yyyy 'at' h:mm a")}
                          </p>
                        )}
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.location')}</h4>
                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {selectedEvent.location}
                        </p>
                      </div>
                      {selectedEvent.organizer && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.organizer', 'Organizer')}</h4>
                          <p className="text-sm text-muted-foreground">{selectedEvent.organizer}</p>
                        </div>
                      )}
                    </div>
                    <div className="space-y-3">
                      {selectedEvent.price !== undefined && selectedEvent.price !== null && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.price')}</h4>
                          {parseFloat(selectedEvent.price) === 0 ? (
                            <Badge className="bg-green-500 hover:bg-green-600 text-white text-sm">{t('events.freeEvent')}</Badge>
                          ) : (
                            <p className="text-sm font-medium text-green-600 dark:text-green-400">
                              ${parseFloat(selectedEvent.price).toFixed(2)}
                            </p>
                          )}
                        </div>
                      )}
                      {selectedEvent.capacity != null && selectedEvent.capacity > 0 && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">{t('events.attendance', 'Attendance')}</h4>
                          <div className="mt-1.5 space-y-1.5">
                            <div className="flex items-center gap-1.5 text-sm">
                              <Users className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="tabular-nums">{selectedEvent.attendeeCount ?? 0}</span>
                              <span className="text-muted-foreground">/</span>
                              <span className="tabular-nums">{selectedEvent.capacity}</span>
                              <span className="text-muted-foreground">{selectedEvent.attendeeCount === 1 ? 'spot' : 'spots'}</span>
                            </div>
                            <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all",
                                  (selectedEvent.attendeeCount ?? 0) >= selectedEvent.capacity ? "bg-red-500" : (selectedEvent.attendeeCount ?? 0) / selectedEvent.capacity >= 0.8 ? "bg-amber-500" : "bg-green-500"
                                )}
                                style={{ width: `${Math.min(100, ((selectedEvent.attendeeCount ?? 0) / selectedEvent.capacity) * 100)}%` }}
                              />
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {((selectedEvent.attendeeCount ?? 0) >= selectedEvent.capacity) ? t('events.soldOut') : `${Math.max(0, selectedEvent.capacity - (selectedEvent.attendeeCount ?? 0))} ${selectedEvent.capacity - (selectedEvent.attendeeCount ?? 0) === 1 ? 'spot' : 'spots'} remaining`}
                            </p>
                          </div>
                        </div>
                      )}
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.availability')}</h4>
                        <p className="text-sm text-muted-foreground">
                          {selectedEvent.ticketsAvailable ? t('events.ticketsAvailable') : t('events.soldOut')}
                        </p>
                      </div>
                      {selectedEvent.status && (
                        <div>
                          <h4 className="font-medium text-sm text-foreground">Status</h4>
                          <Badge variant={selectedEvent.status === 'active' ? 'default' : selectedEvent.status === 'cancelled' ? 'destructive' : 'secondary'}>
                            {selectedEvent.status.charAt(0).toUpperCase() + selectedEvent.status.slice(1)}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Live ticket tier availability */}
                  {liveTicketTiers && liveTicketTiers.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <h4 className="font-medium text-sm text-foreground">Tickets</h4>
                      <div className="space-y-3">
                        {liveTicketTiers.map((tier) => {
                          const sold = tier.soldCount ?? 0;
                          const total = tier.totalAvailable ?? 0;
                          const pct = total > 0 ? (sold / total) * 100 : 0;
                          const soldOut = tier.isSoldOut ?? (total > 0 && sold >= total);
                          return (
                            <div key={tier.id} className="space-y-1.5">
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-foreground">{tier.ticketType.replace('_', ' ')}</span>
                                <span className="text-muted-foreground">
                                  {sold} / {total} sold
                                  {soldOut && (
                                    <Badge variant="destructive" className="ml-2 text-xs py-0 px-1.5">{t('events.soldOut')}</Badge>
                                  )}
                                </span>
                              </div>
                              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full transition-all",
                                    soldOut ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-green-500"
                                  )}
                                  style={{ width: `${Math.min(100, pct)}%` }}
                                />
                              </div>
                              {total > 0 && !soldOut && (
                                <p className="text-xs text-muted-foreground">{Math.max(0, total - sold)} remaining · ${parseFloat(tier.price || '0').toFixed(2)}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Average rating display */}
                  {(selectedEvent.ratingCount > 0) && (
                    <div className="flex items-center gap-2 py-2">
                      <InbonaireRating
                        rating={Math.round(selectedEvent.averageRating ?? 0)}
                        size="md"
                        readOnly
                        showCount
                        count={selectedEvent.ratingCount}
                      />
                      <span className="text-sm text-muted-foreground">
                        {Number(selectedEvent.averageRating ?? 0).toFixed(1)} avg
                      </span>
                    </div>
                  )}

                  {/* Rate this event section */}
                  {user &&
                    selectedEvent.createdBy !== user.id &&
                    selectedEvent.endDate &&
                    new Date(selectedEvent.endDate) < new Date() && (
                    <div className="border rounded-lg p-4 space-y-3 bg-muted/30">
                      <h4 className="font-medium text-sm text-foreground">Rate This Event</h4>
                      {myRatingData?.rating != null && (
                        <p className="text-xs text-muted-foreground">
                          Your current rating: {myRatingData.rating}/5 — click to update
                        </p>
                      )}
                      <div className="flex items-center gap-3">
                        <InbonaireRating
                          rating={pendingRating || myRatingData?.rating || 0}
                          readOnly={false}
                          onChange={setPendingRating}
                          size="lg"
                        />
                        {pendingRating > 0 && (
                          <Button
                            size="sm"
                            onClick={() => rateEventMutation.mutate(pendingRating)}
                            disabled={rateEventMutation.isPending}
                            className="bg-pink-500 hover:bg-pink-600 text-white"
                          >
                            {rateEventMutation.isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                            ) : null}
                            {rateEventMutation.isPending ? 'Submitting...' : (myRatingData?.rating != null ? 'Update Rating' : 'Submit Rating')}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-4 border-t">
                    {selectedEvent.ticketsAvailable ? (
                      selectedEvent.isAttending ? (
                        <Button 
                          className="flex-1 bg-green-500 hover:bg-green-600 text-white"
                          onClick={() => {
                            if (!(selectedEvent.price && parseFloat(selectedEvent.price) > 0)) {
                              setShowEventDetails(false);
                              unjoinEventMutation.mutate(selectedEvent.id);
                            }
                          }}
                          disabled={unjoinEventMutation.isPending}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          {unjoinEventMutation.isPending ? t('events.leaving', 'Leaving...') : t('events.attending', 'Attending')}
                        </Button>
                      ) : selectedEvent.price && parseFloat(selectedEvent.price) > 0 ? (
                        <Button 
                          className="flex-1"
                          onClick={() => {
                            setShowEventDetails(false);
                            handleBuyTickets(selectedEvent);
                          }}
                        >
                          <Ticket className="h-4 w-4 mr-2" />
                          {t('events.buyTicket')} - ${selectedEvent.price}
                        </Button>
                      ) : (
                        <Button 
                          className="flex-1"
                          onClick={() => {
                            setShowEventDetails(false);
                            handleJoinFreeEvent(selectedEvent);
                          }}
                          disabled={joinEventMutation.isPending}
                        >
                          <Check className="h-4 w-4 mr-2" />
                          {joinEventMutation.isPending ? t('events.joining') : t('events.joinEvent')}
                        </Button>
                      )
                    ) : (
                      (() => {
                        const waitlistEntry = myWaitlistEntries.find((w: any) => w.eventId === selectedEvent.id);
                        return waitlistEntry ? (
                          <Button 
                            className="flex-1"
                            variant="outline"
                            onClick={() => leaveWaitlistMutation.mutate(selectedEvent.id)}
                            disabled={leaveWaitlistMutation.isPending}
                          >
                            <Clock className="h-4 w-4 mr-2" />
                            Waitlisted #{waitlistEntry.displayPosition} - Leave
                          </Button>
                        ) : (
                          <Button 
                            className="flex-1"
                            onClick={() => joinWaitlistMutation.mutate(selectedEvent.id)}
                            disabled={joinWaitlistMutation.isPending}
                          >
                            <Clock className="h-4 w-4 mr-2" />
                            {t('events.joinWaitlist', 'Join Waitlist')}
                          </Button>
                        );
                      })()
                    )}
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setSelectedEventTitle(selectedEvent.title);
                        setSelectedEventId(selectedEvent.id);
                        setShowEventDetails(false);
                        setShowInviteDialog(true);
                      }}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      {t('events.inviteFriends')}
                    </Button>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => {
                        if (!user) {
                          toast({
                            title: t('events.signInRequired'),
                            description: t('events.signInWishlist'),
                            variant: "destructive"
                          });
                          return;
                        }
                        if (isEventPast(selectedEvent)) {
                          toast({
                            title: t('events.eventPassed', 'Event Passed'),
                            description: t('events.cannotAddPastEvent', 'This event has already passed and cannot be added to your wishlist'),
                            variant: "destructive"
                          });
                          return;
                        }
                        addEventToWishlistMutation.mutate({
                          itemType: 'event',
                          itemId: selectedEvent.id,
                          itemName: selectedEvent.title,
                          itemPrice: selectedEvent.price?.toString(),
                          itemImageUrl: selectedEvent.imageUrl,
                          businessId: selectedEvent.businessId
                        });
                      }}
                      disabled={addEventToWishlistMutation?.isPending}
                    >
                      <Heart className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Challenge Details Modal */}
      <Dialog open={showChallengeDetails} onOpenChange={setShowChallengeDetails}>
        <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-[90vh] overflow-y-auto bg-background text-foreground border">
          {selectedChallenge && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl text-foreground font-bold">
                  {selectedChallenge.title}
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-col md:flex-row gap-6">
                {/* Left Side - Image (with fade-out on right edge for md+ screens) */}
                <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 rounded-lg overflow-hidden">
                  <img 
                    src={selectedChallenge.imageUrl} 
                    alt={selectedChallenge.title}
                    className="w-full h-full object-cover"
                  />
                  {/* Fade-out gradient on right edge (only on md+ screens) */}
                  <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-background to-transparent pointer-events-none"></div>
                  <div className="absolute top-3 left-3 flex flex-col gap-1">
                    <Badge 
                      variant={selectedChallenge.status === 'ACTIVE' ? 'default' : 'secondary'}
                      className="text-sm px-3 py-1 self-start"
                    >
                      {selectedChallenge.status}
                    </Badge>
                    {selectedChallenge.status === 'ACTIVE' && selectedChallenge.endDate > new Date() && (
                      <FlashSaleTimer
                        endTime={selectedChallenge.endDate}
                        variant="badge"
                        icon={Trophy}
                        hideOnExpire
                        className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm self-start"
                      />
                    )}
                  </div>
                </div>

                {/* Right Side - All Details */}
                <div className="flex-1 space-y-6">
                  <div>
                    <h3 className="font-semibold mb-2 text-foreground">{t('events.aboutThisChallenge')}</h3>
                    <p className="text-muted-foreground">{selectedChallenge.fullDescription}</p>
                  </div>

                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-12 w-12">
                        <AvatarImage src={selectedChallenge.organizer?.avatar} />
                        <AvatarFallback className="bg-primary/10 text-foreground">
                          {selectedChallenge.organizer?.name?.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium text-foreground">{selectedChallenge.organizer?.name}</p>
                        <p className="text-sm text-muted-foreground">{selectedChallenge.organizer?.title}</p>
                      </div>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      className="border-border text-foreground hover:bg-muted"
                      onClick={() => window.location.href = `/business/${selectedChallenge.businessId}`}
                    >
                      Visit {selectedChallenge.businessName}
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.location')}</h4>
                        <p className="text-sm text-muted-foreground">{selectedChallenge.location}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.participants')}</h4>
                        <p className="text-sm text-muted-foreground">
                          {selectedChallenge.participants}/{selectedChallenge.maxParticipants} {t('events.joined')}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.prize')}</h4>
                        <p className="text-sm font-medium text-green-600 dark:text-green-400">{selectedChallenge.prize}</p>
                      </div>
                      <div>
                        <h4 className="font-medium text-sm text-foreground">{t('events.ends')}</h4>
                        <p className="text-sm text-muted-foreground">
                          {format(selectedChallenge.endDate, "MMM d, yyyy 'at' h:mm a")}
                        </p>
                      </div>
                    </div>
                  </div>

                  {selectedChallenge.rules && (
                    <div>
                      <h3 className="font-semibold mb-2 text-foreground">{t('events.rulesRequirements')}</h3>
                      <ul className="space-y-1">
                        {selectedChallenge.rules.map((rule: string, index: number) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-primary mt-1 font-bold">•</span>
                            {rule}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedChallenge.prizes && (
                    <div>
                      <h3 className="font-semibold mb-2 text-foreground">{t('events.prizesRewards')}</h3>
                      <ul className="space-y-1">
                        {selectedChallenge.prizes.map((prize: string, index: number) => (
                          <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                            <span className="text-yellow-500 dark:text-yellow-400 mt-1 font-bold">★</span>
                            {prize}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="border-t pt-4">
                    <ChallengeCommentsSection challengeId={selectedChallenge.id} />
                  </div>

                  <div className="flex items-center gap-3 pt-4 border-t">
                    <Button 
                      className="flex-1"
                      variant={selectedChallenge.isParticipating ? "secondary" : "default"}
                      onClick={() => {
                        if (!selectedChallenge.isParticipating) {
                          joinChallengeMutation.mutate(selectedChallenge.id);
                        }
                      }}
                      disabled={joinChallengeMutation.isPending || selectedChallenge.status !== 'ACTIVE'}
                    >
                      <Target className="h-4 w-4 mr-2" />
                      {selectedChallenge.isParticipating ? t('events.youreParticipating') : t('events.joinChallenge')}
                    </Button>
                    <Button 
                      variant="outline" 
                      onClick={() => {
                        setSelectedEventTitle(selectedChallenge.title);
                        setShowChallengeDetails(false);
                        setShowInviteDialog(true);
                      }}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      {t('events.inviteFriends')}
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Birthday Wishlist Popup */}
      <Dialog open={showWishlistPopup} onOpenChange={setShowWishlistPopup}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto" data-testid="dialog-birthday-wishlist">
          <DialogHeader>
            <DialogTitle className="text-2xl flex items-center gap-2">
              <Gift className="h-6 w-6 text-pink-600" />
              {selectedBirthdayFriend?.name}'s Wishlist
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <p className="text-muted-foreground">
              Choose a gift from {selectedBirthdayFriend?.name}'s wishlist to send them birthday wishes!
            </p>

            {selectedBirthdayFriend?.wishlist && selectedBirthdayFriend.wishlist.length > 0 ? (
              <div className="grid gap-4">
                {selectedBirthdayFriend.wishlist.map((item: any) => (
                  <Card key={item.id} className="hover:shadow-md transition-shadow" data-testid={`wishlist-item-${item.id}`}>
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        <img 
                          src={item.imageUrl} 
                          alt={item.name}
                          className="w-24 h-24 object-cover rounded-lg"
                        />
                        <div className="flex-1">
                          <h4 className="font-semibold text-lg">{item.name}</h4>
                          <Badge variant="secondary" className="mt-1">{item.type || item.category}</Badge>
                          <p className="text-xl font-bold text-primary mt-2">${item.price}</p>
                        </div>
                        <Button
                          className="self-end"
                          onClick={() => handleSendGift(item, selectedBirthdayFriend.id, selectedBirthdayFriend.name)}
                          disabled={sendGiftMutation.isPending}
                          data-testid={`button-send-wishlist-item-${item.id}`}
                        >
                          <Gift className="h-4 w-4 mr-2" />
                          {sendGiftMutation.isPending ? 'Sending...' : 'Send This Gift'}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Gift className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>{t('events.noWishlistItems', 'No wishlist items yet')}</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Ticket Purchase Modal */}
      {eventForPurchase && (
        <TicketPurchaseModal
          open={showTicketPurchaseModal}
          onOpenChange={setShowTicketPurchaseModal}
          eventId={eventForPurchase.id}
          eventTitle={eventForPurchase.title}
          eventImage={eventForPurchase.imageUrl}
          eventDate={eventForPurchase.date}
          eventLocation={eventForPurchase.location}
        />
      )}

      {/* Insufficient Funds Dialog */}
      <AlertDialog open={showInsufficientFundsDialog} onOpenChange={setShowInsufficientFundsDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('wallet.insufficientFunds', 'Insufficient funds in inWallet account.')}</AlertDialogTitle>
            <AlertDialogDescription>
              {giftTransactionDetails && (
                <div className="space-y-3 mt-4">
                  <div className="p-4 bg-muted rounded-lg space-y-2">
                    <div className="flex justify-between text-sm">
                      <span>{t('wallet.giftItem', 'Gift Item')}:</span>
                      <span className="font-semibold">{giftTransactionDetails.item.name}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>{t('checkout.subtotal', 'Subtotal')}:</span>
                      <span className="font-semibold">${giftTransactionDetails.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>{t('checkout.transactionFee', 'Transaction Fee')} ({t('common.online', 'Online')}):</span>
                      <span className="font-semibold">${giftTransactionDetails.transactionFee.toFixed(2)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-bold">
                      <span>{t('wallet.totalRequired', 'Total Required')}:</span>
                      <span className="text-primary">${giftTransactionDetails.total.toFixed(2)}</span>
                    </div>
                  </div>
                  <div className="p-4 bg-destructive/10 rounded-lg space-y-2 border border-destructive/20">
                    <div className="flex justify-between text-sm">
                      <span>{t('wallet.currentBalance', 'Current Balance')}:</span>
                      <span className="font-semibold">${giftTransactionDetails.currentBalance.toFixed(2)}</span>
                    </div>
                    {giftTransactionDetails.shortfall && (
                      <div className="flex justify-between text-sm text-destructive font-bold">
                        <span>{t('wallet.shortfall', 'Shortfall')}:</span>
                        <span>-${giftTransactionDetails.shortfall.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {t('wallet.insufficientFundsDesc', 'Please add funds to your inWallet account to send this gift.')}
                  </p>
                </div>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowInsufficientFundsDialog(false)}>
              OK
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <div className="mt-4">
        <LegalFooterLinks />
      </div>

      <ImageLightbox
        src={lightboxSrc}
        alt={lightboxAlt}
        onClose={() => setLightboxSrc(null)}
      />
    </div>
  );
}