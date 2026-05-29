import { useState, useMemo, useEffect, useRef, type ChangeEvent, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { TradingItem } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Search, Plus, Eye, Heart, ChevronLeft, ChevronRight, Package, Tag, DollarSign,
  ImagePlus, Trash2, Edit, X, Filter, ShoppingBag, Loader2, Maximize2,
  Wallet, CheckCircle2, MessageCircle, User, XCircle, Video, ChevronDown, ChevronUp, Archive
} from "lucide-react";
import { cn } from "@/lib/utils";
import LoadingFallback from "@/components/loading-fallback";
import { useFirestoreTradingItem } from "@/lib/firestore/hooks";

const DEFAULT_CONDITIONS = [
  { value: "NEW", label: "New" },
  { value: "LIKE_NEW", label: "Like New" },
  { value: "GOOD", label: "Good" },
  { value: "FAIR", label: "Fair" },
  { value: "POOR", label: "Poor" },
];

const DEFAULT_CATEGORIES = [
  "Electronics", "Clothing", "Furniture", "Sports", "Books",
  "Toys", "Vehicles", "Home & Garden", "Art", "Other"
];

// Fetched from /api/trading/options — CONDITIONS and CATEGORIES are the live values
let CONDITIONS = DEFAULT_CONDITIONS;
let CATEGORIES = DEFAULT_CATEGORIES;

const CONDITION_COLORS: Record<string, string> = {
  NEW: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
  LIKE_NEW: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400",
  GOOD: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
  FAIR: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
  POOR: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
};

interface TradingItemWithSeller extends TradingItem {
  seller?: { id: number; username: string; displayName: string | null; profilePicture: string | null; createdAt: string | null } | null;
}

function TradingItemCard({ item, onClick, currentUserId }: { item: TradingItemWithSeller; onClick: () => void; currentUserId?: number }) {
  const mainImage = item.images && item.images.length > 0 ? item.images[0] : null;
  const conditionLabel = CONDITIONS.find(c => c.value === item.condition)?.label || item.condition;
  const sellerName = item.seller?.displayName || item.seller?.username || null;

  const isBuyer = item.buyerId === currentUserId;
  const isSeller = item.userId === currentUserId;
  const otherConfirmed = isBuyer ? item.sellerConfirmed : (isSeller ? item.buyerConfirmed : false);
  const myConfirmed = isBuyer ? item.buyerConfirmed : (isSeller ? item.sellerConfirmed : false);
  const needsMyConfirmation = item.status === 'RESERVED' && currentUserId && otherConfirmed && !myConfirmed;

  // Realtime view/interest counts from Firestore (falls back to DB values if unavailable)
  const realtimeCounts = useFirestoreTradingItem(item.id);
  const isFirestoreLive = realtimeCounts !== null && realtimeCounts !== undefined;
  const displayViews = realtimeCounts?.viewCount ?? item.viewCount ?? 0;
  const displayUniqueViewers = realtimeCounts?.uniqueViewerCount ?? (item as any).uniqueViewerCount ?? 0;
  const displayInterest = realtimeCounts?.interestedParties ?? item.interestedParties ?? 0;

  return (
    <Card
      className="overflow-hidden cursor-pointer hover:shadow-lg transition-all duration-200 group"
      onClick={onClick}
    >
      <div className="aspect-square bg-muted relative overflow-hidden">
        <div className="absolute inset-0 flex items-center justify-center">
          <Package className="w-12 h-12 text-muted-foreground/40" />
        </div>
        {mainImage && (
          <img
            src={mainImage}
            alt={item.title}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
        )}
        {item.isFree && (
          <Badge className="absolute top-2 left-2 bg-green-600 text-white">FREE</Badge>
        )}
        {item.status === "SOLD" && (
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
            <Badge className="bg-red-600 text-white text-lg px-4 py-1">SOLD</Badge>
          </div>
        )}
        {item.status === "RESERVED" && !needsMyConfirmation && (
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <Badge className="bg-yellow-600 text-white text-lg px-4 py-1">RESERVED</Badge>
          </div>
        )}
        {needsMyConfirmation && (
          <div className="absolute inset-0 bg-orange-500/30 flex items-center justify-center">
            <Badge className="bg-orange-600 text-white text-sm px-3 py-1 animate-pulse">Awaiting Your Confirmation</Badge>
          </div>
        )}
      </div>
      <div className="p-3">
        <h3 className="font-semibold text-sm line-clamp-1">{item.title}</h3>
        <div className="flex items-center justify-between mt-1.5">
          {item.isFree ? (
            <span className="text-green-600 font-bold text-sm">Free</span>
          ) : (
            <span className="font-bold text-primary text-sm">
              ${Number(item.price || 0).toFixed(2)}
              {item.isNegotiable && <span className="text-xs text-muted-foreground font-normal ml-1">OBO</span>}
            </span>
          )}
          {item.condition && (
            <Badge variant="outline" className={cn("text-xs", CONDITION_COLORS[item.condition] || "")}>
              {conditionLabel}
            </Badge>
          )}
        </div>
        {sellerName && (
          <div className="flex items-center gap-1.5 mt-1.5 text-xs text-muted-foreground">
            {item.seller?.profilePicture ? (
              <img src={item.seller.profilePicture} alt="" className="w-4 h-4 rounded-full object-cover" />
            ) : (
              <User className="w-3.5 h-3.5" />
            )}
            <span className="line-clamp-1">{sellerName}</span>
            {item.seller?.createdAt && (
              <span className="text-muted-foreground/60">· {new Date(item.seller.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
            )}
          </div>
        )}
        <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1" title={`${displayUniqueViewers} unique viewer${displayUniqueViewers === 1 ? '' : 's'}`}>
            <Eye className="w-3 h-3" />
            {displayViews}
            {displayUniqueViewers > 0 && <span className="text-muted-foreground/60">({displayUniqueViewers})</span>}
          </span>
          <span className="flex items-center gap-1"><Heart className="w-3 h-3" />{displayInterest}</span>
          {!isFirestoreLive && (
            <span title="Live counts unavailable — showing last known values" className="flex items-center gap-0.5 text-orange-400">
              <span className="w-1.5 h-1.5 rounded-full bg-orange-400 inline-block" />
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

function SellerInfo({ itemId }: { itemId: number }) {
  const { data: seller } = useQuery<{ id: number; username: string; displayName: string | null; profilePicture: string | null; createdAt: string }>({
    queryKey: ['/api/trading/items', itemId, 'seller'],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/trading/items/${itemId}/seller`);
      return res.json();
    },
  });

  if (!seller) return null;

  const memberSince = seller.createdAt ? new Date(seller.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }) : '';

  return (
    <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
      <div className="w-10 h-10 rounded-full bg-muted overflow-hidden flex items-center justify-center flex-shrink-0">
        {seller.profilePicture ? (
          <img src={seller.profilePicture} alt="" className="w-full h-full object-cover" />
        ) : (
          <User className="w-5 h-5 text-muted-foreground" />
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-sm truncate">{seller.displayName || seller.username}</p>
        {memberSince && <p className="text-xs text-muted-foreground">Member since {memberSince}</p>}
      </div>
    </div>
  );
}

function HandoffStatus({ item, userId, onConfirm, onCancel, confirmPending, cancelPending }: {
  item: TradingItem;
  userId: number;
  onConfirm: () => void;
  onCancel: () => void;
  confirmPending: boolean;
  cancelPending: boolean;
}) {
  const isBuyer = item.buyerId === userId;
  const isSeller = item.userId === userId;
  const myConfirmed = isBuyer ? item.buyerConfirmed : item.sellerConfirmed;
  const otherConfirmed = isBuyer ? item.sellerConfirmed : item.buyerConfirmed;

  return (
    <div className="space-y-3 p-3 border rounded-lg bg-yellow-50/50 dark:bg-yellow-900/10">
      <div className="flex items-center gap-2">
        <CheckCircle2 className="w-5 h-5 text-yellow-600" />
        <h4 className="font-semibold text-sm">Handoff Confirmation</h4>
      </div>
      <p className="text-xs text-muted-foreground">
        Both buyer and seller must confirm they've met and completed the handoff. Once both confirm, the payment is released to the seller.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <div className={cn("p-2 rounded-md text-center text-xs font-medium border",
          item.buyerConfirmed ? "bg-green-100 border-green-300 text-green-800 dark:bg-green-900/30 dark:border-green-700 dark:text-green-400" : "bg-muted border-muted-foreground/20"
        )}>
          {item.buyerConfirmed ? <CheckCircle2 className="w-4 h-4 mx-auto mb-1 text-green-600" /> : <XCircle className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />}
          Buyer {item.buyerConfirmed ? "Confirmed" : "Pending"}
        </div>
        <div className={cn("p-2 rounded-md text-center text-xs font-medium border",
          item.sellerConfirmed ? "bg-green-100 border-green-300 text-green-800 dark:bg-green-900/30 dark:border-green-700 dark:text-green-400" : "bg-muted border-muted-foreground/20"
        )}>
          {item.sellerConfirmed ? <CheckCircle2 className="w-4 h-4 mx-auto mb-1 text-green-600" /> : <XCircle className="w-4 h-4 mx-auto mb-1 text-muted-foreground" />}
          Seller {item.sellerConfirmed ? "Confirmed" : "Pending"}
        </div>
      </div>
      {(isBuyer || isSeller) && !myConfirmed && (
        <Button className="w-full bg-green-600 hover:bg-green-700" onClick={onConfirm} disabled={confirmPending}>
          {confirmPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          <CheckCircle2 className="w-4 h-4 mr-2" />
          Confirm Handoff
        </Button>
      )}
      {myConfirmed && !otherConfirmed && (
        <p className="text-xs text-center text-muted-foreground">Waiting for the other party to confirm...</p>
      )}
      {(isBuyer || (isSeller && !item.buyerConfirmed && !item.sellerConfirmed)) && (
        <Button variant="outline" size="sm" className="w-full text-red-600 hover:text-red-700" onClick={onCancel} disabled={cancelPending}>
          {cancelPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Cancel Purchase
        </Button>
      )}
      {isSeller && (item.buyerConfirmed || item.sellerConfirmed) && !myConfirmed && (
        <p className="text-xs text-center text-muted-foreground">Contact support if you need to dispute this transaction.</p>
      )}
    </div>
  );
}

function VideoPlayer({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [src]);
  if (failed) {
    return (
      <div className="rounded-lg bg-muted aspect-video flex flex-col items-center justify-center gap-2 text-muted-foreground">
        <Video className="w-10 h-10 opacity-40" />
        <span className="text-sm">Video unavailable</span>
      </div>
    );
  }
  return (
    <div className="rounded-lg overflow-hidden bg-black aspect-video">
      <video
        src={src}
        controls
        className="w-full h-full object-contain"
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function PhotoLightbox({
  images,
  initialIndex,
  onClose,
}: {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}) {
  const [idx, setIdx] = useState(initialIndex);
  const [touchStart, setTouchStart] = useState<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setIdx(i => Math.min(i + 1, images.length - 1));
      if (e.key === "ArrowLeft") setIdx(i => Math.max(i - 1, 0));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [images.length, onClose]);

  const prev = () => setIdx(i => Math.max(0, i - 1));
  const next = () => setIdx(i => Math.min(images.length - 1, i + 1));

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/95 flex flex-col"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
        aria-label="Close lightbox"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Main image */}
      <div
        className="flex-1 flex items-center justify-center relative"
        onTouchStart={(e) => setTouchStart(e.changedTouches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchStart == null) return;
          const delta = e.changedTouches[0].clientX - touchStart;
          if (delta < -40) next();
          if (delta > 40) prev();
          setTouchStart(null);
        }}
      >
        {idx > 0 && (
          <button
            onClick={(e) => { e.stopPropagation(); prev(); }}
            className="absolute left-2 sm:left-6 z-10 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
            aria-label="Previous photo"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <img
          src={images[idx]}
          alt=""
          className="max-w-full max-h-full object-contain select-none"
          draggable={false}
        />
        {idx < images.length - 1 && (
          <button
            onClick={(e) => { e.stopPropagation(); next(); }}
            className="absolute right-2 sm:right-6 z-10 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
            aria-label="Next photo"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
        {/* Photo counter */}
        <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-black/50 text-white text-sm font-medium">
          {idx + 1} / {images.length}
        </div>
      </div>

      {/* Thumbnail strip */}
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto px-4 py-3 scrollbar-thin scrollbar-thumb-white/20 scrollbar-track-transparent bg-black/60">
          {images.map((img, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={cn(
                "w-14 h-14 rounded-md overflow-hidden border-2 flex-shrink-0 transition-all",
                i === idx ? "border-white" : "border-transparent opacity-50 hover:opacity-80"
              )}
            >
              <img src={img} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ListingDetailDialog({
  item,
  open,
  onOpenChange,
  onInterest,
  onBuyNow,
  onMarkSold,
  onEdit,
  onDelete,
  onConfirmHandoff,
  onCancelPurchase,
  onChat,
  isOwner,
  isLoggedIn,
  userId,
  interestPending,
  buyPending,
  confirmPending,
  cancelPending,
}: {
  item: TradingItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInterest: () => void;
  onBuyNow: () => void;
  onMarkSold: (status: string) => void;
  onEdit: () => void;
  onDelete: () => void;
  onConfirmHandoff: () => void;
  onCancelPurchase: () => void;
  onChat: (sellerId: number) => void;
  isOwner: boolean;
  isLoggedIn: boolean;
  userId: number | undefined;
  interestPending: boolean;
  buyPending: boolean;
  confirmPending: boolean;
  cancelPending: boolean;
}) {
  const [imageIndex, setImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);

  useEffect(() => {
    setImageIndex(0);
  }, [item?.id]);

  if (!item) return null;

  const images = item.images && item.images.length > 0 ? item.images : [];
  const conditionLabel = CONDITIONS.find(c => c.value === item.condition)?.label || item.condition;
  const isBuyerOrSeller = userId && (item.buyerId === userId || item.userId === userId);
  const isReservedForMe = item.status === 'RESERVED' && item.buyerId === userId;
  const price = Number(item.price || 0);
  const canBuy = !item.isFree && price > 0 && item.status === 'ACTIVE' && !isOwner && isLoggedIn;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-lg">{item.title}</DialogTitle>
        </DialogHeader>

        {/* Media: photos always first, video below */}
        <div className="space-y-2">
          {images.length > 0 ? (
            <div className="relative">
              <div
                className="aspect-video bg-muted rounded-lg overflow-hidden relative cursor-zoom-in group"
                onClick={() => {
                  setLightboxIndex(imageIndex);
                  setLightboxOpen(true);
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <Package className="w-16 h-16 text-muted-foreground/30" />
                </div>
                <img
                  src={images[imageIndex]}
                  alt={item.title}
                  className="relative w-full h-full object-contain"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
                <div className="absolute top-2 right-2 p-1.5 rounded-full bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  <Maximize2 className="w-4 h-4" />
                </div>
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 mt-2 overflow-x-auto pb-1">
                  {images.map((img, i) => (
                    <button
                      key={i}
                      onClick={() => setImageIndex(i)}
                      className={cn(
                        "w-16 h-16 rounded-md overflow-hidden border-2 flex-shrink-0 transition-all relative",
                        i === imageIndex ? "border-primary" : "border-transparent opacity-60 hover:opacity-100"
                      )}
                    >
                      <img
                        src={img}
                        alt=""
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="aspect-video bg-muted rounded-lg flex items-center justify-center">
              <Package className="w-16 h-16 text-muted-foreground/30" />
            </div>
          )}
          {item.videoUrl && <VideoPlayer src={item.videoUrl} />}
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            {item.isFree ? (
              <span className="text-xl font-bold text-green-600">Free</span>
            ) : (
              <span className="text-xl font-bold text-primary">
                ${price.toFixed(2)}
                {item.isNegotiable && <span className="text-sm text-muted-foreground font-normal ml-2">Negotiable</span>}
              </span>
            )}
            <div className="flex gap-2">
              {item.condition && (
                <Badge className={cn(CONDITION_COLORS[item.condition] || "")}>
                  {conditionLabel}
                </Badge>
              )}
              {item.category && <Badge variant="outline">{item.category}</Badge>}
            </div>
          </div>

          {item.description && (
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{item.description}</p>
          )}

          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><Eye className="w-4 h-4" />{item.viewCount || 0} views</span>
            <span className="flex items-center gap-1"><Heart className="w-4 h-4" />{item.interestedParties || 0} interested</span>
          </div>

          {item.status === "SOLD" && (
            <Badge className="bg-red-600 text-white">Sold / Traded</Badge>
          )}

          {!isOwner && <SellerInfo itemId={item.id} />}

          {item.status === 'RESERVED' && isBuyerOrSeller && userId && (
            <HandoffStatus
              item={item}
              userId={userId}
              onConfirm={onConfirmHandoff}
              onCancel={onCancelPurchase}
              confirmPending={confirmPending}
              cancelPending={cancelPending}
            />
          )}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {isOwner ? (
            <div className="flex flex-col gap-2 w-full">
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={onEdit}>
                  <Edit className="w-4 h-4 mr-1" /> Edit
                </Button>
                <Button variant="destructive" className="flex-1" onClick={onDelete}>
                  <Trash2 className="w-4 h-4 mr-1" /> Delete
                </Button>
              </div>
              {item.status === 'ACTIVE' && (
                <Button
                  className="w-full bg-green-600 hover:bg-green-700"
                  onClick={() => onMarkSold("SOLD")}
                >
                  Mark as Sold/Traded
                </Button>
              )}
              {item.status === "SOLD" && !item.buyerId && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => onMarkSold("ACTIVE")}
                >
                  Relist Item
                </Button>
              )}
            </div>
          ) : (
            isLoggedIn && item.status === "ACTIVE" && (
              <div className="flex flex-col gap-2 w-full">
                {canBuy && (
                  <Button
                    className="w-full bg-green-600 hover:bg-green-700"
                    onClick={onBuyNow}
                    disabled={buyPending}
                  >
                    {buyPending ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Wallet className="w-4 h-4 mr-2" />
                    )}
                    Buy Now — ${price.toFixed(2)}
                  </Button>
                )}
                <Button
                  variant={canBuy ? "outline" : "default"}
                  className="w-full"
                  onClick={onInterest}
                  disabled={interestPending}
                >
                  {interestPending ? (
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Heart className="w-4 h-4 mr-2" />
                  )}
                  I'm Interested
                </Button>
              </div>
            )
          )}
          {isLoggedIn && !isOwner && item.userId && (
            <Button variant="ghost" size="sm" className="w-full" onClick={() => onChat(item.userId)}>
              <MessageCircle className="w-4 h-4 mr-2" />
              Chat with Seller
            </Button>
          )}
        </DialogFooter>
      </DialogContent>

      {lightboxOpen && images.length > 0 && (
        <PhotoLightbox
          images={images}
          initialIndex={lightboxIndex}
          onClose={() => setLightboxOpen(false)}
        />
      )}
    </Dialog>
  );
}

async function uploadTradingFile(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload/trading-media", {
    method: "POST",
    body: formData,
    credentials: "include",
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: "Upload failed" }));
    throw new Error(err.message || "Upload failed");
  }
  const data = await res.json();
  return data.url as string;
}

function CreateEditListingDialog({
  open,
  onOpenChange,
  editItem,
  onSaved,
  conditions = DEFAULT_CONDITIONS,
  categories = DEFAULT_CATEGORIES,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editItem: TradingItem | null;
  onSaved: () => void;
  conditions?: Array<{ value: string; label: string }>;
  categories?: string[];
}) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [condition, setCondition] = useState("GOOD");
  const [price, setPrice] = useState("");
  const [isFree, setIsFree] = useState(false);
  const [isNegotiable, setIsNegotiable] = useState(true);
  const [images, setImages] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (editItem) {
        setTitle(editItem.title);
        setDescription(editItem.description || "");
        setCategory(editItem.category || "");
        setCondition(editItem.condition || "GOOD");
        setPrice(editItem.price ? String(editItem.price) : "");
        setIsFree(editItem.isFree || false);
        setIsNegotiable(editItem.isNegotiable ?? true);
        const safeImages = (editItem.images || []).filter(img => img.startsWith('https://'));
        if ((editItem.images || []).length > safeImages.length) {
          toast({ title: "Some old photos could not be loaded", description: "Legacy photos from before the upload system update have been removed. You can add new photos.", variant: "destructive" });
        }
        setImages(safeImages);
        setVideoUrl(editItem.videoUrl || null);
      } else {
        setTitle("");
        setDescription("");
        setCategory("");
        setCondition("GOOD");
        setPrice("");
        setIsFree(false);
        setIsNegotiable(true);
        setImages([]);
        setVideoUrl(null);
      }
    }
  }, [open, editItem]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setCategory("");
    setCondition("GOOD");
    setPrice("");
    setIsFree(false);
    setIsNegotiable(true);
    setImages([]);
    setVideoUrl(null);
  };

  const handleImageAdd = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const fileArray = Array.from(files);
    e.target.value = "";

    const maxToAdd = 3 - images.length;
    if (maxToAdd <= 0) {
      toast({ title: "Maximum 3 photos allowed", variant: "destructive" });
      return;
    }

    const filesToUpload = fileArray.slice(0, maxToAdd);
    setUploadingImages(true);
    try {
      const urls: string[] = [];
      for (const f of filesToUpload) {
        const url = await uploadTradingFile(f);
        urls.push(url);
      }
      setImages(prev => [...prev, ...urls].slice(0, 3));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast({ title: "Photo upload failed", description: msg, variant: "destructive" });
    } finally {
      setUploadingImages(false);
    }
  };

  const handleVideoAdd = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    if (file.size > 100 * 1024 * 1024) {
      toast({ title: "Video too large", description: "Maximum video size is 100MB", variant: "destructive" });
      return;
    }

    setUploadingVideo(true);
    try {
      const url = await uploadTradingFile(file);
      setVideoUrl(url);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      toast({ title: "Video upload failed", description: msg, variant: "destructive" });
    } finally {
      setUploadingVideo(false);
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const removeVideo = () => setVideoUrl(null);

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/trading/items", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      toast({ title: "Listing created!" });
      onOpenChange(false);
      resetForm();
      onSaved();
    },
    onError: (err: Error) => {
      toast({ title: "Failed to create listing", description: err.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PATCH", `/api/trading/items/${editItem!.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      toast({ title: "Listing updated!" });
      onOpenChange(false);
      onSaved();
    },
    onError: (err: Error) => {
      toast({ title: "Failed to update listing", description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (!title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    if (uploadingImages || uploadingVideo) {
      toast({ title: "Please wait for uploads to finish", variant: "destructive" });
      return;
    }

    const data = {
      title: title.trim(),
      description: description.trim() || undefined,
      category: category || undefined,
      condition,
      price: isFree ? "0" : price || "0",
      isFree,
      isNegotiable,
      images,
      videoUrl,
    };

    if (editItem) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const isUploading = uploadingImages || uploadingVideo;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) resetForm(); onOpenChange(v); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editItem ? "Edit Listing" : "Post New Listing"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label>Title *</Label>
            <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="What are you selling/trading?" maxLength={100} />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe your item..." rows={3} maxLength={1000} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Condition</Label>
              <Select value={condition} onValueChange={setCondition}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {conditions.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Switch checked={isFree} onCheckedChange={setIsFree} id="isFree" />
            <Label htmlFor="isFree">Free item (no charge)</Label>
          </div>

          {!isFree && (
            <div>
              <Label>Asking Price ($)</Label>
              <Input
                type="number"
                value={price}
                onChange={e => setPrice(e.target.value)}
                placeholder="0.00"
                min="0"
                step="0.01"
              />
              <div className="flex items-center gap-3 mt-2">
                <Switch checked={isNegotiable} onCheckedChange={setIsNegotiable} id="isNegotiable" />
                <Label htmlFor="isNegotiable">Price is negotiable</Label>
              </div>
            </div>
          )}

          <div>
            <Label>Photos (up to 3)</Label>
            <div className="flex gap-2 flex-wrap mt-2">
              {images.map((img, i) => (
                <div key={i} className="relative w-20 h-20 rounded-md overflow-hidden border">
                  <img src={img} alt="" className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                  <button
                    type="button"
                    onClick={() => removeImage(i)}
                    className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {uploadingImages && (
                <div className="w-20 h-20 rounded-md border-2 border-dashed flex items-center justify-center bg-muted/50">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              )}
              {images.length < 3 && !uploadingImages && (
                <label className="w-20 h-20 rounded-md border-2 border-dashed flex items-center justify-center cursor-pointer hover:border-primary transition-colors">
                  <ImagePlus className="w-6 h-6 text-muted-foreground" />
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={handleImageAdd}
                    multiple
                  />
                </label>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">JPEG, PNG, WebP — max 10MB each</p>
          </div>

          <div>
            <Label>Video (optional — 1 max)</Label>
            <div className="mt-2">
              {videoUrl ? (
                <div className="relative rounded-md overflow-hidden border bg-black aspect-video max-h-40">
                  <video src={videoUrl} className="w-full h-full object-contain" />
                  <button
                    type="button"
                    onClick={removeVideo}
                    className="absolute top-1 right-1 bg-black/70 text-white rounded-full p-1"
                  >
                    <X className="w-3 h-3" />
                  </button>
                  <div className="absolute bottom-1 left-1">
                    <Badge variant="secondary" className="text-xs"><Video className="w-3 h-3 mr-1" />Video</Badge>
                  </div>
                </div>
              ) : uploadingVideo ? (
                <div className="rounded-md border-2 border-dashed flex items-center justify-center gap-2 h-20 bg-muted/50">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Uploading video...</span>
                </div>
              ) : (
                <label className="rounded-md border-2 border-dashed flex items-center justify-center gap-2 h-20 cursor-pointer hover:border-primary transition-colors">
                  <Video className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground">Add a video</span>
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/quicktime,video/webm,video/ogg,video/x-msvideo,video/x-matroska"
                    className="hidden"
                    onChange={handleVideoAdd}
                  />
                </label>
              )}
              <p className="text-xs text-muted-foreground mt-1">MP4, MOV, WebM — max 100MB</p>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSaving || isUploading}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isSaving || isUploading}>
            {(isSaving || isUploading) && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {isUploading ? "Uploading..." : editItem ? "Save Changes" : "Post Listing"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type TabMode = "browse" | "my-listings";

export default function TradingPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const [, navigate] = useLocation();

  const [tab, setTab] = useState<TabMode>("browse");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [filterCondition, setFilterCondition] = useState("ALL");
  const [filterCategory, setFilterCategory] = useState("ALL");
  const [showFilters, setShowFilters] = useState(false);

  const [selectedItem, setSelectedItem] = useState<TradingItem | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [editItem, setEditItem] = useState<TradingItem | null>(null);

  const { data: tradingOptions } = useQuery<{ conditions: Array<{ value: string; label: string }>; categories: string[] }>({
    queryKey: ['/api/trading/options'],
    staleTime: 60 * 60 * 1000,
  });
  const activeConditions = tradingOptions?.conditions ?? DEFAULT_CONDITIONS;
  const activeCategories = tradingOptions?.categories ?? DEFAULT_CATEGORIES;

  const { data: allItems = [], isLoading, isError, refetch } = useQuery<TradingItemWithSeller[]>({
    queryKey: ["/api/trading/items", debouncedSearch],
    queryFn: async () => {
      const url = debouncedSearch
        ? `/api/trading/items?search=${encodeURIComponent(debouncedSearch)}`
        : '/api/trading/items';
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch trading items');
      return res.json();
    },
  });

  const { data: myItems = [], isLoading: myLoading, refetch: refetchMine } = useQuery<TradingItemWithSeller[]>({
    queryKey: ["/api/trading/items/mine"],
    enabled: !!user,
  });

  const interestMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/trading/items/${id}/interest`);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: "Interest sent! A message has been sent to the seller." });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      if (data?.recipientId) {
        navigate(`/chat?userId=${data.recipientId}`);
      }
    },
    onError: (err: Error) => {
      toast({ title: "Failed to express interest", description: err.message, variant: "destructive" });
    },
  });

  const buyMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/trading/items/${id}/buy`);
      return res.json();
    },
    onSuccess: (data: { sellerId?: number }) => {
      toast({ title: "Purchase confirmed! Funds held in escrow.", description: "Arrange a meetup with the seller and confirm the handoff." });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      setDetailOpen(false);
      if (data?.sellerId) {
        navigate(`/chat?userId=${data.sellerId}`);
      }
    },
    onError: (err: Error) => {
      toast({ title: "Purchase failed", description: err.message, variant: "destructive" });
    },
  });

  const confirmHandoffMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/trading/items/${id}/confirm-handoff`);
      return res.json();
    },
    onSuccess: (data) => {
      if (data?.completed) {
        toast({ title: "Trade complete!", description: "Funds have been transferred." });
      } else {
        toast({ title: "Handoff confirmed!", description: "Waiting for the other party to confirm." });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      if (selectedItem) {
        const refreshed = { ...selectedItem };
        if (data?.buyerConfirmed !== undefined) refreshed.buyerConfirmed = data.buyerConfirmed;
        if (data?.sellerConfirmed !== undefined) refreshed.sellerConfirmed = data.sellerConfirmed;
        if (data?.status) refreshed.status = data.status;
        setSelectedItem(refreshed);
      }
    },
    onError: (err: Error) => {
      toast({ title: "Failed to confirm handoff", description: err.message, variant: "destructive" });
    },
  });

  const cancelPurchaseMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("POST", `/api/trading/items/${id}/cancel-purchase`);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Purchase cancelled", description: "Escrow funds have been released." });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      setDetailOpen(false);
    },
    onError: (err: Error) => {
      toast({ title: "Failed to cancel", description: err.message, variant: "destructive" });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      await apiRequest("PATCH", `/api/trading/items/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      setDetailOpen(false);
      toast({ title: "Item status updated!" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/trading/items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/trading/items/mine"] });
      setDetailOpen(false);
      toast({ title: "Listing deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete listing", variant: "destructive" });
    },
  });

  const [showArchived, setShowArchived] = useState(false);

  const activeItems = useMemo(() => {
    return allItems.filter(item => item.status === "ACTIVE" || item.status === "RESERVED");
  }, [allItems]);

  const activeMyItems = useMemo(() => {
    return myItems.filter(item => item.status === "ACTIVE" || item.status === "PENDING" || item.status === "RESERVED");
  }, [myItems]);

  const archivedMyItems = useMemo(() => {
    return myItems.filter(item => item.status === "SOLD" || item.status === "EXPIRED" || item.status === "REMOVED");
  }, [myItems]);

  const filteredItems = useMemo(() => {
    const source = tab === "my-listings" ? activeMyItems : activeItems;
    return source.filter(item => {
      if (tab === "my-listings" && searchQuery) {
        const q = searchQuery.toLowerCase();
        if (!item.title.toLowerCase().includes(q) && !item.description?.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filterCondition !== "ALL" && item.condition !== filterCondition) return false;
      if (filterCategory !== "ALL" && item.category !== filterCategory) return false;
      return true;
    });
  }, [tab, activeItems, activeMyItems, searchQuery, filterCondition, filterCategory]);

  const handleItemClick = useCallback((item: TradingItem) => {
    setSelectedItem(item);
    setDetailOpen(true);
    // Record a deduplicated view event on the server
    if (user) {
      apiRequest("POST", `/api/trading/items/${item.id}/view`).catch(() => {});
    }
  }, [user]);

  // Realtime Firestore counts for the open detail dialog
  const realtimeCounts = useFirestoreTradingItem(selectedItem?.id);
  const displayItem = useMemo(() => {
    if (!selectedItem) return null;
    if (!realtimeCounts) return selectedItem;
    return {
      ...selectedItem,
      ...(realtimeCounts.viewCount !== undefined ? { viewCount: realtimeCounts.viewCount } : {}),
      ...(realtimeCounts.interestedParties !== undefined ? { interestedParties: realtimeCounts.interestedParties } : {}),
    } as typeof selectedItem;
  }, [selectedItem, realtimeCounts]);

  const handleEdit = () => {
    if (selectedItem) {
      setEditItem(selectedItem);
      setDetailOpen(false);
      setCreateOpen(true);
    }
  };

  const handleDelete = () => {
    if (selectedItem && confirm("Are you sure you want to delete this listing?")) {
      deleteMutation.mutate(selectedItem.id);
    }
  };

  const handleBuyNow = () => {
    if (selectedItem && confirm(`Buy "${selectedItem.title}" for $${Number(selectedItem.price || 0).toFixed(2)} from your inWallet? Funds will be held in escrow until both parties confirm the handoff.`)) {
      buyMutation.mutate(selectedItem.id);
    }
  };

  const handleChat = (sellerId: number) => {
    navigate(`/chat?userId=${sellerId}`);
  };

  const isOwner = !!(user && selectedItem && selectedItem.userId === user.id);

  return (
    <div className="min-h-screen bg-background text-foreground pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="w-full max-w-[100vw] mx-auto px-4">
        <div className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => navigate("/shopping")}>
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <h2 className="text-xl font-bold flex items-center gap-2">
                <Tag className="w-5 h-5 text-primary" />
                Marketplace
              </h2>
            </div>
            {user && (
              <Button
                size="sm"
                onClick={() => { setEditItem(null); setCreateOpen(true); }}
              >
                <Plus className="w-4 h-4 mr-1" /> Post Item
              </Button>
            )}
          </div>

          {user && (
            <div className="flex gap-2 mb-4">
              <Button
                variant={tab === "browse" ? "default" : "outline"}
                size="sm"
                onClick={() => setTab("browse")}
                className="flex-1"
              >
                <ShoppingBag className="w-4 h-4 mr-1" /> Browse
              </Button>
              <Button
                variant={tab === "my-listings" ? "default" : "outline"}
                size="sm"
                onClick={() => setTab("my-listings")}
                className="flex-1"
              >
                <Package className="w-4 h-4 mr-1" /> My Listings
              </Button>
            </div>
          )}

          <div className="flex gap-2 mb-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={e => {
                  setSearchQuery(e.target.value);
                  if (tab === "browse") {
                    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
                    searchDebounceRef.current = setTimeout(() => setDebouncedSearch(e.target.value), 300);
                  }
                }}
                placeholder="Search listings..."
                className="pl-9"
              />
            </div>
            <Button
              variant={showFilters ? "default" : "outline"}
              size="icon"
              onClick={() => setShowFilters(!showFilters)}
            >
              <Filter className="w-4 h-4" />
            </Button>
          </div>

          {showFilters && (
            <div className="flex gap-2 mb-4 flex-wrap">
              <Select value={filterCondition} onValueChange={setFilterCondition}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Condition" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Conditions</SelectItem>
                  {activeConditions.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Categories</SelectItem>
                  {activeCategories.map(cat => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {(filterCondition !== "ALL" || filterCategory !== "ALL") && (
                <Button variant="ghost" size="sm" onClick={() => { setFilterCondition("ALL"); setFilterCategory("ALL"); }}>
                  Clear Filters
                </Button>
              )}
            </div>
          )}

          {isLoading || (tab === "my-listings" && myLoading) ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="aspect-square bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : isError ? (
            <LoadingFallback
              type="error"
              title="Unable to load listings"
              description="Please check your connection and try again."
              onRetry={() => refetch()}
            />
          ) : filteredItems.length === 0 && (tab !== "my-listings" || archivedMyItems.length === 0) ? (
            <div className="py-16 text-center">
              <Package className="w-12 h-12 text-muted-foreground/40 mx-auto mb-3" />
              <p className="text-muted-foreground font-medium">
                {tab === "my-listings" ? "You haven't posted any active listings yet" : "No listings found"}
              </p>
              {tab === "my-listings" && user && (
                <Button
                  variant="link"
                  className="mt-2"
                  onClick={() => { setEditItem(null); setCreateOpen(true); }}
                >
                  Post your first item
                </Button>
              )}
              {tab === "browse" && searchQuery && (
                <Button variant="link" className="mt-2" onClick={() => setSearchQuery("")}>
                  Clear search
                </Button>
              )}
            </div>
          ) : (
            <>
              {filteredItems.length > 0 && (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 mb-4">
                  {filteredItems.map(item => (
                    <TradingItemCard key={item.id} item={item} onClick={() => handleItemClick(item)} currentUserId={user?.id} />
                  ))}
                </div>
              )}
              {tab === "my-listings" && archivedMyItems.length > 0 && (
                <div className="mb-12">
                  <button
                    type="button"
                    onClick={() => setShowArchived(v => !v)}
                    className="flex items-center gap-2 w-full py-2 px-3 rounded-lg bg-muted/50 hover:bg-muted text-sm font-medium text-muted-foreground transition-colors mb-3"
                  >
                    <Archive className="w-4 h-4" />
                    Sold &amp; Archived
                    <span className="ml-1 text-xs bg-muted rounded-full px-2 py-0.5">{archivedMyItems.length}</span>
                    {showArchived ? <ChevronUp className="w-4 h-4 ml-auto" /> : <ChevronDown className="w-4 h-4 ml-auto" />}
                  </button>
                  {showArchived && (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {archivedMyItems.map(item => (
                        <TradingItemCard key={item.id} item={item} onClick={() => handleItemClick(item)} currentUserId={user?.id} />
                      ))}
                    </div>
                  )}
                </div>
              )}
              {tab !== "my-listings" && <div className="mb-12" />}
            </>
          )}
        </div>
      </div>

      <ListingDetailDialog
        item={displayItem}
        open={detailOpen}
        onOpenChange={setDetailOpen}
        onInterest={() => selectedItem && interestMutation.mutate(selectedItem.id)}
        onBuyNow={handleBuyNow}
        onMarkSold={(status) => selectedItem && statusMutation.mutate({ id: selectedItem.id, status })}
        onEdit={handleEdit}
        onDelete={handleDelete}
        onConfirmHandoff={() => selectedItem && confirmHandoffMutation.mutate(selectedItem.id)}
        onCancelPurchase={() => selectedItem && cancelPurchaseMutation.mutate(selectedItem.id)}
        onChat={handleChat}
        isOwner={isOwner}
        isLoggedIn={!!user}
        userId={user?.id}
        interestPending={interestMutation.isPending}
        buyPending={buyMutation.isPending}
        confirmPending={confirmHandoffMutation.isPending}
        cancelPending={cancelPurchaseMutation.isPending}
      />

      <CreateEditListingDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        editItem={editItem}
        onSaved={() => { refetch(); refetchMine(); }}
        conditions={activeConditions}
        categories={activeCategories}
      />
    </div>
  );
}
