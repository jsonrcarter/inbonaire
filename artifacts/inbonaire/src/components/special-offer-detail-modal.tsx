import { useState, useCallback, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { ShoppingCart, Gift, Tag, Clock, Store, ExternalLink, CalendarSearch, Share2, X } from "lucide-react";
import { CountdownTimer } from "@/components/countdown-timer";
import { FlashSaleTimer } from "@/components/flash-sale-timer";
import { useLocation } from "wouter";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { useToast } from "@/hooks/use-toast";

interface SpecialOfferDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  deal: {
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
    business?: {
      id: number;
      name: string;
      businessType?: string;
    };
  } | null;
  businessType?: string;
  isExpired?: boolean;
  onAddToCart?: () => void;
  onCheckAvailability?: () => void;
  onSendGift?: () => void;
  onVisitPage?: () => void;
}

const colorThemes: Record<string, { gradient: string; border: string; badge: string; text: string; button: string }> = {
  pink: {
    gradient: "from-pink-50 to-rose-50 dark:from-pink-950 dark:to-rose-950",
    border: "border-pink-200 dark:border-pink-800",
    badge: "bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300",
    text: "text-pink-700 dark:text-pink-300",
    button: "bg-pink-600 hover:bg-pink-700"
  },
  blue: {
    gradient: "from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950",
    border: "border-blue-200 dark:border-blue-800",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
    text: "text-blue-700 dark:text-blue-300",
    button: "bg-blue-600 hover:bg-blue-700"
  },
  green: {
    gradient: "from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950",
    border: "border-green-200 dark:border-green-800",
    badge: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    text: "text-green-700 dark:text-green-300",
    button: "bg-green-600 hover:bg-green-700"
  },
  orange: {
    gradient: "from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950",
    border: "border-orange-200 dark:border-orange-800",
    badge: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    text: "text-orange-700 dark:text-orange-300",
    button: "bg-orange-600 hover:bg-orange-700"
  },
  purple: {
    gradient: "from-purple-50 to-violet-50 dark:from-purple-950 dark:to-violet-950",
    border: "border-purple-200 dark:border-purple-800",
    badge: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
    text: "text-purple-700 dark:text-purple-300",
    button: "bg-purple-600 hover:bg-purple-700"
  }
};

export function SpecialOfferDetailModal({
  isOpen,
  onClose,
  deal,
  businessType,
  isExpired: isExpiredProp,
  onAddToCart,
  onCheckAvailability,
  onSendGift,
  onVisitPage
}: SpecialOfferDetailModalProps) {
  const [, setLocation] = useLocation();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [hasExpired, setHasExpired] = useState(false);
  const handleExpire = useCallback(() => setHasExpired(true), []);

  useEffect(() => {
    if (isOpen) setHasExpired(false);
  }, [deal?.id, isOpen]);

  if (!deal) return null;

  const handleShare = async () => {
    const url = deal.business?.id
      ? `${window.location.origin}/business/${deal.business.id}`
      : window.location.href;
    const shareData = { title: deal.title, text: deal.description || deal.title, url };
    if (navigator.share && navigator.canShare?.(shareData)) {
      try { await navigator.share(shareData); } catch (_) {}
    } else {
      await navigator.clipboard.writeText(url).catch(() => {});
      toast({ title: t('common.linkCopied', 'Link copied!'), description: url });
    }
  };

  const theme = colorThemes[deal.colorTheme || "pink"] || colorThemes.pink;
  const showDietaryTags = businessType === "RESTAURANT" && deal.dietaryTags && deal.dietaryTags.length > 0;
  
  const handleVisitPage = () => {
    if (onVisitPage) {
      onVisitPage();
    } else if (deal.business?.id) {
      onClose();
      setLocation(`/business/${deal.business.id}`);
    }
  };

  const isExpired = isExpiredProp || hasExpired || (deal.validUntil ? new Date(deal.validUntil) < new Date() : false);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className={`max-w-md bg-gradient-to-b ${theme.gradient} ${theme.border}`}>
        <DialogHeader>
          <DialogTitle className={`${theme.text} flex items-center gap-2`}>
            <Tag className="w-5 h-5" />
            {t('businessProfile.specialOffers', 'Special Offer')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {deal.imageUrl && (
            <div className="relative rounded-lg overflow-hidden">
              <img
                src={deal.imageUrl}
                alt={deal.title}
                className="w-full h-48 object-cover"
              />
              {deal.discount && (
                <Badge className={`absolute top-3 right-3 ${theme.badge} text-sm font-bold px-3 py-1`}>
                  {deal.discount}
                </Badge>
              )}
            </div>
          )}

          <div>
            <h2 className={`text-xl font-bold ${theme.text}`}>{deal.title}</h2>
            {deal.business && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
                <Store className="w-4 h-4" />
                <span>{deal.business.name}</span>
              </div>
            )}
          </div>

          {deal.description && (
            <p className="text-foreground"><TranslatableText text={deal.description} context="special offer description" /></p>
          )}

          {showDietaryTags && (
            <div className="flex flex-wrap gap-2">
              {deal.dietaryTags!.map((tag, index) => (
                <Badge key={index} variant="outline" className={theme.border}>
                  {tag}
                </Badge>
              ))}
            </div>
          )}

          {deal.validUntil && (
            <div className="flex justify-center">
              <FlashSaleTimer
                endTime={deal.validUntil}
                variant={isExpired ? "badge" : "full"}
                icon={Clock}
                expiredLabel={t('businessProfile.offerEnded', 'Offer Ended')}
                onExpire={handleExpire}
              />
            </div>
          )}

          <div className="flex items-center justify-between py-3 border-t border-b border-border/50">
            <div>
              {(deal.dealPrice || deal.originalPrice) && (
                <div className="flex items-center gap-3">
                  {deal.originalPrice && (
                    <span className="text-lg text-muted-foreground line-through">
                      ${Number(deal.originalPrice).toFixed(2)}
                    </span>
                  )}
                  {deal.dealPrice && (
                    <span className="text-2xl font-bold text-green-600 dark:text-green-400">
                      ${Number(deal.dealPrice).toFixed(2)}
                    </span>
                  )}
                </div>
              )}
            </div>
            {deal.validUntil && (
              <div className="flex flex-col gap-1 items-end">
                {!isExpired && (
                  <CountdownTimer targetDate={deal.validUntil} prefix="Ends in " />
                )}
                <div className={`flex items-center gap-1 text-sm ${theme.text}`}>
                  <Clock className="w-4 h-4" />
                  <span>{t('businessProfile.availability', 'Valid until')} {format(new Date(deal.validUntil), 'MMM d, yyyy')}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex gap-2">
              <Button
                onClick={handleVisitPage}
                variant="outline"
                className={`flex-1 ${theme.border} ${theme.text}`}
              >
                <ExternalLink className="w-4 h-4 mr-2" />
                {t('events.visitPage', 'Visit Page')}
              </Button>
              <Button
                onClick={handleShare}
                variant="outline"
                className={`${theme.border} ${theme.text}`}
                aria-label={t('common.share', 'Share')}
              >
                <Share2 className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              {isExpired ? (
                <Button
                  onClick={onClose}
                  variant="destructive"
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  <X className="w-4 h-4 mr-2" />
                  {t('businessProfile.specialsOver', "Special's Over")}
                </Button>
              ) : (businessType === "SERVICE" || deal.business?.businessType === "SERVICE") ? (
                <Button
                  onClick={onCheckAvailability || onAddToCart}
                  className={`flex-1 ${theme.button} text-white`}
                >
                  <CalendarSearch className="w-4 h-4 mr-2" />
                  {t('businessProfile.checkAvailability', 'Check Availability')}
                </Button>
              ) : (
                <Button
                  onClick={onAddToCart}
                  className={`flex-1 ${theme.button} text-white`}
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  {t('businessProfile.addToCart', 'Add to Cart')}
                </Button>
              )}
              {deal.isGiftable && !isExpired && (
                <Button
                  onClick={onSendGift}
                  variant="outline"
                  className={`flex-1 ${theme.border} ${theme.text}`}
                >
                  <Gift className="w-4 h-4 mr-2" />
                  {t('businessProfile.share', 'Send Gift')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
