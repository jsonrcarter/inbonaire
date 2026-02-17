import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SpecialOfferCard } from "./special-offer-card";
import { SpecialOfferDetailModal } from "./special-offer-detail-modal";
import { SpecialOfferEditorModal } from "./special-offer-editor-modal";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Plus, Sparkles, Pencil } from "lucide-react";

interface SpecialOfferSectionProps {
  businessId: number;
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

export function SpecialOfferSection({
  businessId,
  businessType,
  isOwner = false,
  onCheckAvailability
}: SpecialOfferSectionProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedDeal, setSelectedDeal] = useState<Deal | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);

  const { data: deals = [], isLoading, refetch } = useQuery<Deal[]>({
    queryKey: [`/api/businesses/${businessId}/deals`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/deals`);
      if (!res.ok) return [];
      return res.json();
    }
  });

  const { data: walletData } = useQuery<{ totalBalance: number; availableBalance: number }>({
    queryKey: ['/api/wallet/balance'],
    queryFn: async () => {
      const res = await fetch('/api/wallet/balance', { credentials: 'include' });
      if (!res.ok) return { totalBalance: 0, availableBalance: 0 };
      return res.json();
    },
    enabled: isOwner && !!user
  });

  const userWalletBalance = walletData?.availableBalance || 0;
  const userAdCredit = 0; // Ad credit system not yet implemented - reserved for future

  // Show all deals sorted by newest first (latest on left)
  const sortedDeals = [...deals].sort((a, b) => b.id - a.id);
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

  const handleAddToCart = () => {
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
      title: "Send as Gift",
      description: "Opening gift options...",
    });
    setIsDetailOpen(false);
  };

  const handleCreateNew = () => {
    if (activeDeals.length >= 4) {
      toast({
        title: "Limit Reached",
        description: "You can only have 4 active special offers at a time. Edit or delete an existing offer first.",
        variant: "destructive"
      });
      return;
    }
    setEditingDeal(null);
    setIsEditorOpen(true);
  };

  if (isLoading) {
    return (
      <div className="py-4">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-5 h-5 text-primary" />
          <h3 className="font-bold text-lg">Special Offers</h3>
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
          <h3 className="font-bold text-lg">Special Offers</h3>
        </div>
        {isOwner && (
          <Button
            size="sm"
            variant={activeDeals.length >= 4 ? "outline" : "default"}
            onClick={handleCreateNew}
            disabled={activeDeals.length >= 4}
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Offer
          </Button>
        )}
      </div>

      {sortedDeals.length > 0 ? (
        <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-thin scrollbar-thumb-muted-foreground/20 scrollbar-track-transparent">
          {sortedDeals.map(deal => (
            <div key={deal.id} className="relative flex-shrink-0 w-[240px] sm:w-[280px] lg:w-[320px]">
              <SpecialOfferCard
                deal={deal}
                businessType={businessType}
                onClick={() => handleCardClick(deal)}
                isExpired={deal.isActive === false}
              />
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
          ))}
        </div>
      ) : isOwner ? (
        <div 
          className="border-2 border-dashed border-muted-foreground/30 rounded-xl p-8 text-center cursor-pointer hover:border-primary/50 transition-colors"
          onClick={handleCreateNew}
        >
          <Sparkles className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
          <p className="text-muted-foreground">
            Create your first special offer to attract more customers
          </p>
          <p className="text-sm text-muted-foreground/70 mt-1">
            $3.50 per day • Paid via inWallet or Ad Credit
          </p>
        </div>
      ) : (
        <div className="border border-muted rounded-xl p-6 text-center bg-muted/30">
          <Sparkles className="w-6 h-6 text-muted-foreground/50 mx-auto mb-2" />
          <p className="text-muted-foreground text-sm">
            No special offers available at the moment
          </p>
        </div>
      )}

      <SpecialOfferDetailModal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        deal={selectedDeal}
        businessType={businessType}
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
      />
    </div>
  );
}
