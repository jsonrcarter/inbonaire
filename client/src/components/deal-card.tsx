import { PremiumTag } from "./premium-tag";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { SpecialOfferDetailModal } from "./special-offer-detail-modal";
import { FlashSaleTimer } from "./flash-sale-timer";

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

export function DealCard({ deal, hideDietaryFilters = false, usePopup = true, businessType }: DealCardProps) {
  const [, navigate] = useLocation();
  const [showOfferModal, setShowOfferModal] = useState(false);

  const fakeLogos = ["🍕", "🍣", "🍔", "🥗", "🌮", "🍝", "🥘", "🍜", "🍽️"];
  const randomLogo = fakeLogos[Math.floor(Math.random() * fakeLogos.length)];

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

  const handleAddToCart = () => {
    setShowOfferModal(false);
    navigate(`/business/${deal.business.id}?addToCart=${deal.id}`);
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

  return (
    <>
    <div 
      className={cn(
        "deal-card rounded-xl p-3 bg-card border border-border",
        "flex gap-3 items-start transition-all duration-200",
        "hover:shadow-md hover:scale-[1.02] flex-shrink-0 w-[280px] sm:w-[320px]",
        "cursor-pointer"
      )}
      onClick={handleClick}
    >
      {/* Left Column - Round Logo (30% width) */}
      <div className="flex-shrink-0">
        {deal.business.logo ? (
          <img 
            src={deal.business.logo} 
            alt={`${deal.business.name} logo`}
            className="round-logo w-16 h-16 rounded-full object-cover bg-muted"
          />
        ) : (
          <div className={cn(
            "fake-logo w-16 h-16 rounded-full",
            "bg-muted flex items-center justify-center text-2xl"
          )}>
            {randomLogo}
          </div>
        )}
      </div>

      {/* Right Column - Deal Details (70% width) */}
      <div className="flex-1 min-w-0">
        {/* Restaurant Name with Premium Tag */}
        <div className="flex items-center gap-2 mb-2">
          <h3 className="font-bold text-card-foreground text-sm truncate">
            {deal.business.name}
          </h3>
          {deal.business.isPremium && (
            <PremiumTag isPremium={true} size="sm" />
          )}
        </div>
        
        {/* Dietary Categories - Hidden for shopping */}
        {!hideDietaryFilters && deal.business.dietary && deal.business.dietary.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {deal.business.dietary.map((tag, index) => (
              <span 
                key={index}
                className="dietary-pill text-muted-foreground text-xs px-1 py-1"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Deal Title */}
        <h4 className="text-sm font-semibold text-card-foreground mb-1 line-clamp-1">
          {deal.title}
        </h4>

        {/* Deal Description */}
        {deal.description && (
          <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
            {deal.description}
          </p>
        )}

        {/* Deal Price - Conditional Display in GREEN */}
        {deal.business.showDealPrice && deal.business.dealPrice && (
          <div className="deal-price mb-2">
            {deal.business.originalPrice && (
              <span className="original-price text-muted-foreground text-sm line-through mr-2">
                ${deal.business.originalPrice}
              </span>
            )}
            <span className="font-bold text-green-600 dark:text-green-500">
              ${deal.business.dealPrice}
            </span>
          </div>
        )}

        {/* Countdown Timer */}
        {deal.validUntil ? (
          <FlashSaleTimer 
            endTime={deal.validUntil} 
            variant="compact" 
            className="mt-1"
          />
        ) : (
          <p className="text-xs text-primary font-medium">Limited time offer</p>
        )}
      </div>
    </div>

    <SpecialOfferDetailModal
      isOpen={showOfferModal}
      onClose={() => setShowOfferModal(false)}
      deal={modalDeal}
      businessType={businessType || deal.business.businessType}
      onAddToCart={handleAddToCart}
      onSendGift={handleSendGift}
    />
    </>
  );
}