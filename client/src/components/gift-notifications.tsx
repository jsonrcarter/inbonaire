import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Gift, 
  Clock, 
  CheckCircle, 
  XCircle, 
  Loader2,
  User,
  Store,
  Bell
} from "lucide-react";

interface PendingGift {
  id: number;
  giftCode: string;
  senderUserId: number;
  businessId: number;
  total: string;
  items: any[];
  giftMessage?: string;
  expiresAt: string;
  status: string;
}

interface GiftNotification {
  id: number;
  giftId: number;
  type: string;
  message?: string;
  isRead: boolean;
  createdAt: string;
}

interface GiftRespondModalProps {
  open: boolean;
  onClose: () => void;
  gift: PendingGift | null;
  senderName?: string;
  businessName?: string;
  onRespond: (giftId: number, response: 'ACCEPT' | 'REJECT') => Promise<void>;
}

export function GiftRespondModal({ 
  open, 
  onClose, 
  gift, 
  senderName = 'Someone',
  businessName = 'a business',
  onRespond 
}: GiftRespondModalProps) {
  const { toast } = useToast();
  const [isResponding, setIsResponding] = useState(false);
  const [respondingAction, setRespondingAction] = useState<'ACCEPT' | 'REJECT' | null>(null);

  const handleRespond = async (response: 'ACCEPT' | 'REJECT') => {
    if (!gift) return;
    
    setIsResponding(true);
    setRespondingAction(response);
    
    try {
      await onRespond(gift.id, response);
      toast({
        title: response === 'ACCEPT' ? 'Gift Accepted!' : 'Gift Declined',
        description: response === 'ACCEPT' 
          ? 'The order is now active. Enjoy your gift!' 
          : 'The gift has been declined and the sender will be notified.',
      });
      onClose();
    } catch (error: any) {
      toast({
        title: 'Failed to Respond',
        description: error.message || 'Something went wrong. Please try again.',
        variant: 'destructive'
      });
    } finally {
      setIsResponding(false);
      setRespondingAction(null);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  const getTimeRemaining = () => {
    if (!gift?.expiresAt) return 'Unknown';
    const expires = new Date(gift.expiresAt);
    const now = new Date();
    const diffMs = expires.getTime() - now.getTime();
    
    if (diffMs <= 0) return 'Expired';
    
    const hours = Math.floor(diffMs / (1000 * 60 * 60));
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    
    return `${hours}h ${minutes}m remaining`;
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md" data-testid="gift-respond-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            You Received a Gift!
          </DialogTitle>
          <DialogDescription>
            {senderName} sent you a gift from {businessName}
          </DialogDescription>
        </DialogHeader>

        {gift && (
          <div className="space-y-4 py-4">
            {/* Gift Info */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="h-4 w-4" />
                <span>From: {senderName}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Store className="h-4 w-4" />
                <span>{businessName}</span>
              </div>
            </div>

            {/* Gift Message */}
            {gift.giftMessage && (
              <div className="bg-primary/5 p-4 rounded-lg border">
                <p className="text-sm italic">"{gift.giftMessage}"</p>
              </div>
            )}

            {/* Items */}
            <div className="space-y-2">
              <p className="text-sm font-medium">Gift Contains:</p>
              <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                {Array.isArray(gift.items) && gift.items.map((item: any, index: number) => (
                  <div key={index} className="flex justify-between text-sm">
                    <span>{item.quantity}x {item.name}</span>
                    <span>{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
                <Separator />
                <div className="flex justify-between font-bold">
                  <span>Total Value</span>
                  <span className="text-primary">{formatCurrency(parseFloat(gift.total))}</span>
                </div>
              </div>
            </div>

            {/* Time Remaining */}
            <div className="flex items-center justify-center gap-2 text-amber-600">
              <Clock className="h-4 w-4" />
              <span className="text-sm font-medium">{getTimeRemaining()}</span>
            </div>

            {/* Notice */}
            <div className="text-xs text-center text-muted-foreground">
              <p>If you accept, the order will be prepared for you.</p>
              <p>If you decline or don't respond in time, the gift will be cancelled.</p>
            </div>
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="destructive"
            onClick={() => handleRespond('REJECT')}
            disabled={isResponding}
            className="gap-2"
            data-testid="button-reject-gift"
          >
            {isResponding && respondingAction === 'REJECT' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            Decline
          </Button>
          <Button
            onClick={() => handleRespond('ACCEPT')}
            disabled={isResponding}
            className="gap-2 bg-green-600 hover:bg-green-700"
            data-testid="button-accept-gift"
          >
            {isResponding && respondingAction === 'ACCEPT' ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4" />
            )}
            Accept Gift
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Gift Notification Badge for Header
export function GiftNotificationBadge() {
  const { data: notifications = [] } = useQuery({
    queryKey: ['/api/gifts/notifications'],
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  const unreadCount = Array.isArray(notifications) 
    ? notifications.filter((n: any) => !n.isRead).length 
    : 0;

  if (unreadCount === 0) return null;

  return (
    <Badge 
      variant="destructive" 
      className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center text-xs"
      data-testid="gift-notification-badge"
    >
      {unreadCount > 9 ? '9+' : unreadCount}
    </Badge>
  );
}

// Gift Notifications List Component
export function GiftNotificationsList() {
  const { toast } = useToast();
  
  const { data: pendingGifts = [], isLoading: loadingGifts } = useQuery({
    queryKey: ['/api/gifts/pending'],
  });

  const { data: notifications = [], isLoading: loadingNotifications } = useQuery({
    queryKey: ['/api/gifts/notifications'],
  });

  const respondMutation = useMutation({
    mutationFn: async ({ giftId, response }: { giftId: number; response: 'ACCEPT' | 'REJECT' }) => {
      return apiRequest('POST', `/api/gifts/${giftId}/respond`, { response });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/notifications'] });
    }
  });

  const [selectedGift, setSelectedGift] = useState<PendingGift | null>(null);

  if (loadingGifts || loadingNotifications) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  const hasPendingGifts = Array.isArray(pendingGifts) && pendingGifts.length > 0;

  return (
    <div className="space-y-4">
      {hasPendingGifts && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium flex items-center gap-2">
            <Gift className="h-4 w-4 text-primary" />
            Pending Gifts
          </h3>
          {pendingGifts.map((gift: PendingGift) => (
            <div
              key={gift.id}
              className="p-3 rounded-lg border bg-primary/5 hover:bg-primary/10 cursor-pointer transition-colors"
              onClick={() => setSelectedGift(gift)}
              data-testid={`pending-gift-${gift.id}`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Gift #{gift.giftCode}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatCurrency(parseFloat(gift.total))} • {gift.items?.length || 0} items
                  </p>
                </div>
                <Badge variant="secondary">
                  <Clock className="h-3 w-3 mr-1" />
                  Pending
                </Badge>
              </div>
            </div>
          ))}
        </div>
      )}

      {Array.isArray(notifications) && notifications.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-medium flex items-center gap-2">
            <Bell className="h-4 w-4" />
            Recent Notifications
          </h3>
          {notifications.slice(0, 5).map((notification: GiftNotification) => (
            <div
              key={notification.id}
              className={`p-3 rounded-lg border ${notification.isRead ? 'bg-muted/50' : 'bg-background'}`}
              data-testid={`gift-notification-${notification.id}`}
            >
              <p className="text-sm">{notification.message}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {new Date(notification.createdAt).toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      {!hasPendingGifts && (!Array.isArray(notifications) || notifications.length === 0) && (
        <div className="text-center py-8 text-muted-foreground">
          <Gift className="h-10 w-10 mx-auto mb-2 opacity-50" />
          <p>No gift notifications</p>
        </div>
      )}

      <GiftRespondModal
        open={!!selectedGift}
        onClose={() => setSelectedGift(null)}
        gift={selectedGift}
        onRespond={async (giftId, response) => {
          await respondMutation.mutateAsync({ giftId, response });
        }}
      />
    </div>
  );
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}
