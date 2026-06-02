import { PremiumTag } from "./premium-tag";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { SpecialOfferDetailModal } from "./special-offer-detail-modal";
import { FlashSaleTimer } from "./flash-sale-timer";
import { CountdownTimer } from "./countdown-timer";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Tag, Clock } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";

interface DealCardProps {
  deal: {
    id: number;
    title: string;
    description: string;
    imageUrl: string;
    discount: string;
    validUntil: string;
    business: {
      id: number;
      name: string;
      isPremium: boolean;
      logo?: string;
      dietary?: string[];
      dealPrice?: number;
      originalPrice?: number;
      showDealPrice?: boolean;
      businessType?: string;
    };
  };
  hideDietaryFilters?: boolean;
  usePopup?: boolean;
  businessType?: string;
}

const gradientVariants = [
  "from-violet-500 via-purple-500 to-fuchsia-500",
  "from-cyan-500 via-blue-500 to-indigo-500",
  "from-orange-400 via-pink-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-500",
  "from-amber-400 via-orange-500 to-red-500",
  "from-blue-400 via-indigo-500 to-purple-600",
];

export function DealCard({ deal, hideDietaryFilters = false, usePopup = true, businessType }: DealCardProps) {
  const [, navigate] = useLocation();
  const [showOfferModal, setShowOfferModal] = useState(false);
  const { t } = useLanguage();

  if (!deal || !deal.business) {
    return null;
  }

  const handleClick = () => {
    if (usePopup) {
      setShowOfferModal(true);
    } else {
      navigate(`/business/${deal.business.id}`);
    }
  };

  const effectiveBusinessType = businessType || deal.business.businessType;

  const handleAddToCart = () => {
    setShowOfferModal(false);
    if (effectiveBusinessType === "SERVICE") {
      const dealPrice = deal.business.dealPrice || '';
      navigate(`/business/${deal.business.id}?checkAvailability=${deal.id}&dealPrice=${dealPrice}&dealName=${encodeURIComponent(deal.title)}`);
    } else {
      navigate(`/business/${deal.business.id}?addToCart=${deal.id}`);
    }
  };

  const handleSendGift = () => {
    setShowOfferModal(false);
    navigate(`/business/${deal.business.id}?sendGift=${deal.id}`);
  };

  const modalDeal = {
    id: deal.id,
    title: deal.title,
    description: deal.description,
    imageUrl: deal.imageUrl,
    discount: deal.discount,
    validUntil: deal.validUntil,
    isGiftable: true,
    dietaryTags: deal.business.dietary,
    originalPrice: deal.business.originalPrice,
    dealPrice: deal.business.dealPrice,
    business: {
      id: deal.business.id,
      name: deal.business.name,
      businessType: businessType || deal.business.businessType
    }
  };

  const gradientClass = gradientVariants[deal.id % gradientVariants.length];

  return (
    <>
    <div
      className={cn(
        "deal-card rounded-xl overflow-hidden border-0 shadow-md",
        "transition-all duration-200",
        "hover:shadow-xl hover:scale-[1.02] flex-shrink-0 w-[240px] sm:w-[280px] lg:w-[320px]",
        "cursor-pointer"
      )}
      onClick={handleClick}
    >
      <div className={cn("relative h-28 sm:h-32 bg-gradient-to-br", gradientClass)}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.2),transparent_50%)]" />

        {deal.imageUrl ? (
          <img
            src={deal.imageUrl}
            alt={deal.title}
            className="w-full h-full object-cover mix-blend-overlay opacity-80"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-12 h-12 text-white drop-shadow-lg animate-pulse" />
            <Tag className="w-6 h-6 text-white/80 absolute bottom-1/2 right-1/3 translate-y-3 translate-x-3" />
          </div>
        )}

        {deal.discount && (
          <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold text-xs px-2 py-0.5 shadow-lg border-0">
            <span className="mr-1">🔥</span> {deal.discount}
          </Badge>
        )}

        {deal.validUntil && (
          <div className="absolute top-2 right-2">
            <FlashSaleTimer
              endTime={deal.validUntil}
              variant="badge"
              icon={Clock}
              expiredLabel={t('businessProfile.offerEnded', 'Offer Ended')}
              className="shadow-lg shadow-black/40 ring-1 ring-white/20 backdrop-blur-sm px-2.5 py-1 text-xs font-bold"
            />
          </div>
        )}

      </div>

      <div className="p-3 bg-card">
        <div className="flex items-center gap-2 mb-2">
          {deal.business.logo ? (
            <img
              src={deal.business.logo}
              alt={deal.business.name}
              className="w-7 h-7 rounded-full object-cover border-2 border-border shadow-sm flex-shrink-0"
            />
          ) : (
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary border-2 border-border shadow-sm flex-shrink-0">
              {deal.business.name.charAt(0)}
            </div>
          )}
          <span className="text-sm font-semibold text-card-foreground truncate">
            {deal.business.name}
          </span>
          {deal.business.isPremium && (
            <PremiumTag isPremium={true} size="sm" />
          )}
        </div>
        <h4 className="font-bold text-sm text-card-foreground line-clamp-1">{deal.title}</h4>
        {deal.description && (
          <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
            <TranslatableText text={deal.description} context="special offer description" />
          </p>
        )}

        {!hideDietaryFilters && deal.business.dietary && deal.business.dietary.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {deal.business.dietary.slice(0, 3).map((tag, index) => (
              <span
                key={index}
                className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {deal.business.showDealPrice && deal.business.dealPrice ? (
          <div className="flex items-center justify-between mt-2 py-1.5 px-2 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg">
            <div className="flex items-baseline gap-1.5">
              <span className="text-lg font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                ${deal.business.dealPrice}
              </span>
              {deal.business.originalPrice && (
                <span className="text-xs text-muted-foreground line-through">
                  ${deal.business.originalPrice}
                </span>
              )}
            </div>
          </div>
        ) : (
          !deal.validUntil && (
            <p className="text-xs text-primary font-medium mt-1.5">{t('businessProfile.specialOffers', 'Limited time offer')}</p>
          )
        )}
        {deal.validUntil && (
          <div className="flex items-center gap-1 mt-1.5">
            <CountdownTimer targetDate={deal.validUntil} />
          </div>
        )}
      </div>
    </div>

    <SpecialOfferDetailModal
      isOpen={showOfferModal}
      onClose={() => setShowOfferModal(false)}
      deal={modalDeal}
      businessType={effectiveBusinessType}
      isExpired={deal.validUntil ? new Date(deal.validUntil) < new Date() : false}
      onAddToCart={handleAddToCart}
      onCheckAvailability={effectiveBusinessType === "SERVICE" ? handleAddToCart : undefined}
      onSendGift={handleSendGift}
    />
    </>
  );
}
