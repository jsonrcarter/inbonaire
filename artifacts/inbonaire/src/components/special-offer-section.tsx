import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SpecialOfferCard } from "./special-offer-card";
import { SpecialOfferDetailModal } from "./special-offer-detail-modal";
import { SpecialOfferEditorModal } from "./special-offer-editor-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Sparkles, Pencil, Clock, Wine } from "lucide-react";
import { FlashSaleTimer } from "@/components/flash-sale-timer";
import { useLanguage } from "@/hooks/use-language";
import { useCartStore } from "@/lib/cart-store";

interface SpecialOfferSectionProps {
  businessId: number;
  businessName?: string;
  businessType: string;
  isOwner?: boolean;
  onCheckAvailability?: (deal: Deal) => void;
}

interface Deal {
  id: number;
  title: string;
  description?: string;
  imageUrl?: string;
  discount?: string;
  validUntil?: string;
  isGiftable?: boolean;
  dietaryTags?: string[];
  originalPrice?: number | string;
  dealPrice?: number | string;
  colorTheme?: string;
  durationDays?: number;
  isActive?: boolean;
  business?: {
    id: number;
    name: string;
    businessType?: string;
  };
}

interface HappyHourListing {
  id: number;
  businessId: number;
  title: string;
  description?: string;
  imageUrl?: string;
  startTime?: string;
  endTime?: string;
  daysOfWeek?: string[];
  drinkSpecials?: string;
  foodSpecials?: string;
  discountPercentage?: number;
  location?: string;
  status?: string;
  validFrom?: string;
  validUntil?: string;
  businessName?: string;
}

function HappyHourCard({ listing, onClick }: { listing: HappyHourListing; onClick?: () => void }) {
  const { t } = useLanguage();
  const formatTime = (time?: string) => {
    if (!time) return '';
    const [h, m] = time.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour > 12 ? hour - 12 : hour === 0 ? 12 : hour;
    return `${displayHour}:${m} ${ampm}`;
  };

  const formatDays = (days?: string[]) => {
    if (!days || days.length === 0) return t('events.allDates', 'Every day');
    if (days.length === 7) return t('events.allDates', 'Every day');
    const dayMap: Record<string, string> = {
      'monday': 'Mon', 'tuesday': 'Tue', 'wednesday': 'Wed',
      'thursday': 'Thu', 'friday': 'Fri', 'saturday': 'Sat', 'sunday': 'Sun',
      'mon': 'Mon', 'tue': 'Tue', 'wed': 'Wed', 'thu': 'Thu',
      'fri': 'Fri', 'sat': 'Sat', 'sun': 'Sun'
    };
    return days.map(d => dayMap[d.toLowerCase()] || d).join(', ');
  };

  return (
    <div
      className="relative flex-shrink-0 w-[240px] sm:w-[280px] lg:w-[320px] rounded-xl overflow-hidden cursor-pointer hover:shadow-lg transition-shadow border-2 border-amber-400/50"
      onClick={onClick}
      style={{
        background: 'linear-gradient(135deg, #f59e0b 0%, #d97706 50%, #b45309 100%)',
      }}
    >
      <div className="p-4 text-white">
        <div className="flex items-center gap-2 mb-2">
          <Wine className="w-5 h-5" />
          <span className="font-bold text-sm uppercase tracking-wider">{t('events.happyHour', 'Happy Hour')}</span>
        </div>
        <h4 className="font-bold text-lg leading-tight mb-1">{listing.title}</h4>
        {listing.startTime && listing.endTime && (
          <div className="flex items-center gap-1.5 mb-2">
            <Clock className="w-3.5 h-3.5 opacity-80" />
            <span className="text-sm opacity-90">
              {formatTime(listing.startTime)} - {formatTime(listing.endTime)}
            </span>
          </div>
        )}
        {listing.daysOfWeek && listing.daysOfWeek.length > 0 && (
          <p className="text-xs opacity-80 mb-2">{formatDays(listing.daysOfWeek)}</p>
        )}
        {listing.discountPercentage && listing.discountPercentage > 0 && (
          <Badge className="bg-white/20 text-white border-white/30 text-xs">
            {listing.discountPercentage}% OFF
          </Badge>
        )}
        {listing.drinkSpecials && (
          <p className="text-xs opacity-80 mt-2 line-clamp-2">{listing.drinkSpecials}</p>
        )}
      </div>
      {listing.validUntil && new Date(listing.validUntil) > new Date() && (
        <div className="absolute top-3 right-3 z-10">
          <FlashSaleTimer endTime={listing.validUntil} variant="badge" icon={Clock} hideOnExpire />
        </div>
      )}
    </div>
  );
}

export function SpecialOfferSection({
  businessId,
  businessName: propBusinessName,
  businessType,
  isOwner = false,
  onCheckAvailability
}: SpecialOfferSectionProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const { t } = useLanguage();
  const cartStore = useCartStore();
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [showCartSwitchDialog, setShowCartSwitchDialog] = useState(false);
  const [cartSwitchBusinessName, setCartSwitchBusinessName] = useState("");

  const { data: deals = [], isLoading, refetch } = useQuery<Deal[]>({
    queryKey: [`/api/businesses/${businessId}/deals`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/deals`);
      if (!res.ok) return [];
      return res.json();
    }
  });

  const isRestaurant = businessType === 'RESTAURANT';

  const { data: happyHourListings = [] } = useQuery<HappyHourListing[]>({
    queryKey: ['/api/happy-hour/business', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/happy-hour/business/${businessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isRestaurant
  });

  const activeHappyHours = happyHourListings.filter(h => h.status === 'active');

  const { data: walletData } = useQuery<{ totalBalance: number; availableBalance: number }>({
    queryKey: ['/api/wallet/balance'],
    queryFn: async () => {
      const res = await fetch('/api/wallet/balance', { credentials: 'include' });
      if (!res.ok) return { totalBalance: 0, availableBalance: 0 };
      return res.json();
    },
    enabled: isOwner && !!user
  });

  const { data: adCreditData } = useQuery<{ balance: string }>({
    queryKey: ['/api/business/credits', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/credits/${businessId}`, { credentials: 'include' });
      if (!res.ok) return { balance: '0' };
      return res.json();
    },
    enabled: isOwner && !!user && !!businessId
  });

  const userWalletBalance = walletData?.availableBalance || 0;
  const userAdCredit = parseFloat(adCreditData?.balance || '0');

  const now = new Date();
  const visibleDeals = isOwner
    ? deals
    : deals.filter(d => {
        if (d.isActive === false) return false;
        if (d.validUntil && new Date(d.validUntil) < now) return false;
        return true;
      });
  const sortedDeals = [...visibleDeals].sort((a, b) => b.id - a.id);
  const activeDeals = deals.filter(d => d.isActive !== false);

  const handleCardClick = (deal: Deal) => {
    if (isOwner) {
      setEditingDeal(deal);
      setIsEditorOpen(true);
    } else {
      setSelectedDeal(deal);
      setIsDetailOpen(true);
    }
  };

  const handleConfirmCartSwitch = () => {
    cartStore.clearCart();
    setShowCartSwitchDialog(false);
    addDealToCart();
  };

  const handleAddToCart = () => {
    if (!selectedDeal) return;

    const { needsWarning, currentBusinessName } = cartStore.needsBusinessSwitchWarning(businessId);
    if (needsWarning) {
      setCartSwitchBusinessName(currentBusinessName || 'another business');
      setShowCartSwitchDialog(true);
      return;
    }

    addDealToCart();
  };

  const addDealToCart = () => {
    if (!selectedDeal) return;
    const dealPrice = selectedDeal.dealPrice ? Number(selectedDeal.dealPrice) : 0;
    const dealName = selectedDeal.title || 'Special Offer';
    const bName = selectedDeal.business?.name || propBusinessName || 'Business';

    cartStore.addItem({
      menuItemId: -(selectedDeal.id),
      name: dealName,
      price: dealPrice,
      quantity: 1,
      businessId: businessId,
      businessName: bName,
      imageUrl: selectedDeal.imageUrl,
      notes: `Special Offer: ${dealName}`,
    });

    toast({
      title: t('businessProfile.addedToCart', 'Added to Cart'),
      description: `${dealName} - $${dealPrice.toFixed(2)}`,
    });
    setIsDetailOpen(false);
  };

  const handleCheckAvailability = () => {
    if (selectedDeal && onCheckAvailability) {
      setIsDetailOpen(false);
      onCheckAvailability(selectedDeal);
    }
  };

  const handleSendGift = () => {
    toast({
      title: t('businessProfile.share', 'Send as Gift'),
      description: t('common.loading', 'Opening gift options...'),
    });
    setIsDetailOpen(false);
  };

  const handleCreateNew = () => {
    if (activeDeals.length >= 4) {
      toast({
        title: t('common.warning', 'Limit Reached'),
        description: t('businessProfile.specialOffers', 'You can only have 4 active special offers at a time. Edit or delete an existing offer first.'),
        variant: "destructive"
      });
      return;
    }
    setEditingDeal(null);
    setIsEditorOpen(true);
  };

  const hasHappyHours = isRestaurant && activeHappyHours.length > 0;
  const hasContent = sortedDeals.length > 0 || hasHappyHours;

  if (isLoading) {
    return (
      <div className="py-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-lg">{t('businessProfile.specialOffers', 'Special Offers')}</h3>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {[1, 2].map(i => (
            <div key={i} className="w-[240px] sm:w-[280px] lg:w-[320px] h-[120px] bg-muted animate-pulse rounded-xl flex-shrink-0" />
          ))}
        </div>
      </div>
    );
  }


  return (
    <div className="py-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-lg">{t('businessProfile.specialOffers', 'Special Offers')}</h3>
        </div>
        {isOwner && (
          <Button
            size="sm"
            variant={activeDeals.length >= 4 ? "outline" : "default"}
            onClick={handleCreateNew}
            disabled={activeDeals.length >= 4}
          >
            <Plus className="w-4 h-4 mr-1" />
            {t('common.add', 'Add Offer')}
          </Button>
        )}
      </div>

      {hasContent ? (
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
          {activeHappyHours.map(listing => (
            <HappyHourCard
              key={`hh-${listing.id}`}
              listing={listing}
              onClick={() => {
                toast({
                  title: listing.title,
                  description: listing.description || `${listing.startTime || ''} - ${listing.endTime || ''}`,
                });
              }}
            />
          ))}
          {sortedDeals.map(deal => {
            const isExpired = deal.validUntil ? new Date(deal.validUntil) < now : false;
            const isInactive = deal.isActive === false;
            const dealStatus = isExpired ? 'expired' : isInactive ? 'inactive' : 'active';

            return (
            <div key={deal.id} className="relative flex-shrink-0 w-[240px] sm:w-[280px] lg:w-[320px]">
              <SpecialOfferCard
                deal={deal}
                businessType={businessType}
                onClick={() => handleCardClick(deal)}
                isExpired={isExpired || isInactive}
              />
              {isOwner && dealStatus !== 'active' && (
                <Badge
                  className={`absolute bottom-2 left-2 text-[10px] ${
                    dealStatus === 'expired'
                      ? 'bg-red-500 text-white'
                      : 'bg-yellow-500 text-white'
                  }`}
                >
                  {dealStatus === 'expired' ? 'Expired' : 'Inactive'}
                </Badge>
              )}
              {isOwner && (
                <Button
                  size="icon"
                  variant="secondary"
                  className="absolute top-2 right-2 w-8 h-8 rounded-full opacity-90"
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditingDeal(deal);
                    setIsEditorOpen(true);
                  }}
                >
                  <Pencil className="w-3 h-3" />
                </Button>
              )}
            </div>
            );
          })}
        </div>
      ) : isOwner ? (
        <div 
          className="border-2 border-dashed border-muted-foreground/30 rounded-xl p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
          onClick={handleCreateNew}
        >
          <Sparkles className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">
            {t('businessProfile.noSpecialOffers', 'Create your first special offer to attract more customers')}
          </p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            {t('businessProfile.specialOffers', 'Paid via inWallet or Advertisement Credit')}
          </p>
        </div>
      ) : (
        <div className="border border-muted rounded-xl p-6 text-center bg-muted/30">
          <Sparkles className="w-6 h-6 text-muted-foreground/50 mx-auto mb-2" />
          <p className="text-muted-foreground text-sm">
            {t('businessProfile.noSpecialOffers', 'No special offers available at the moment')}
          </p>
        </div>
      )}

      <SpecialOfferDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        deal={selectedDeal}
        businessType={businessType}
        isExpired={selectedDeal ? (selectedDeal.validUntil ? new Date(selectedDeal.validUntil) < new Date() : false) : false}
        onAddToCart={handleAddToCart}
        onCheckAvailability={onCheckAvailability ? handleCheckAvailability : undefined}
        onSendGift={handleSendGift}
      />

      <SpecialOfferEditorModal
        isOpen={isEditorOpen}
        onClose={() => {
          setIsEditorOpen(false);
          setEditingDeal(null);
        }}
        businessId={businessId}
        businessType={businessType}
        existingDeal={editingDeal}
        userWalletBalance={userWalletBalance}
        userAdCredit={userAdCredit}
        onSuccess={() => refetch()}
        businessName={propBusinessName}
      />

      <AlertDialog open={showCartSwitchDialog} onOpenChange={setShowCartSwitchDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('common.warning', 'Switch Cart?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('cart.switchWarning', `You have items from ${cartSwitchBusinessName} in your cart. Adding this offer will clear your current cart. Do you want to continue?`)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmCartSwitch}>
              {t('common.continue', 'Continue')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
