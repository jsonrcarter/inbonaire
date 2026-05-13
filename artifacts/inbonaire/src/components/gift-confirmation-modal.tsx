import { useState, useEffect } from 'react';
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { 
  Gift, 
  Search, 
  User, 
  Wallet, 
  CheckCircle, 
  AlertCircle,
  Loader2,
  Users,
  Phone
} from "lucide-react";

interface Friend {
  id: number;
  username: string;
  fullName: string;
  profilePicture?: string;
  allowGiftsFromFriends: boolean;
}

interface GiftOrder {
  id: number;
  giftCode: string;
  businessId: number;
  total: string;
  subtotal: string;
  tipAmount?: string;
  transactionFee?: string;
  items: any[];
  status: string;
}

interface GiftConfirmationModalProps {
  open: boolean;
  onClose: () => void;
  giftOrder: GiftOrder | null;
  walletBalance: number;
  friends: Friend[];
  onConfirm: (recipientId: number, message: string) => Promise<void>;
}

export function GiftConfirmationModal({
  open,
  onClose,
  giftOrder,
  walletBalance: initialBalance,
  friends: initialFriends,
  onConfirm
}: GiftConfirmationModalProps) {
  const { toast } = useToast();
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [giftMessage, setGiftMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);

  const giftTotal = giftOrder ? parseFloat(giftOrder.total) : 0;
  const hasSufficientFunds = initialBalance >= giftTotal;

  const filteredFriends = initialFriends.filter(friend => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      friend.username.toLowerCase().includes(query) ||
      (friend.fullName && friend.fullName.toLowerCase().includes(query))
    );
  });

  const handleConfirm = async () => {
    if (!selectedFriend || !giftOrder) return;

    if (!hasSufficientFunds) {
      toast({
        title: "Insufficient Funds",
        description: "You don't have enough balance in your inWallet.",
        variant: "destructive"
      });
      return;
    }

    if (!selectedFriend.allowGiftsFromFriends) {
      toast({
        title: "Cannot Send Gift",
        description: `${selectedFriend.fullName || selectedFriend.username} has disabled receiving gifts.`,
        variant: "destructive"
      });
      return;
    }

    setIsConfirming(true);
    try {
      await onConfirm(selectedFriend.id, giftMessage);
      toast({
        title: "Gift Sent!",
        description: `Your gift has been sent to ${selectedFriend.fullName || selectedFriend.username}. They have 48 hours to accept.`,
      });
      onClose();
    } catch (error: any) {
      toast({
        title: "Failed to Send Gift",
        description: error.message || "Something went wrong. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsConfirming(false);
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-hidden flex flex-col" data-testid="gift-confirmation-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            Send Gift
          </DialogTitle>
          <DialogDescription>
            Select a friend to receive this gift
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 pr-4">
          <div className="space-y-6">
            {/* Wallet Balance Section */}
            <div className={`p-4 rounded-lg border-2 ${hasSufficientFunds ? 'border-green-500 bg-green-50 dark:bg-green-950' : 'border-red-500 bg-red-50 dark:bg-red-950'}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5" />
                  <span className="font-medium">inWallet Balance</span>
                </div>
                <span className="text-xl font-bold">{formatCurrency(initialBalance)}</span>
              </div>
              <Separator className="my-2" />
              <div className="flex items-center justify-between text-sm">
                <span>Gift Total</span>
                <span className="font-semibold">{formatCurrency(giftTotal)}</span>
              </div>
              <div className="flex items-center justify-between mt-1">
                {hasSufficientFunds ? (
                  <div className="flex items-center gap-1 text-green-600 text-sm">
                    <CheckCircle className="h-4 w-4" />
                    <span>Sufficient funds</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-red-600 text-sm">
                    <AlertCircle className="h-4 w-4" />
                    <span>Insufficient funds</span>
                  </div>
                )}
                <span className="text-sm text-muted-foreground">
                  After: {formatCurrency(Math.max(0, initialBalance - giftTotal))}
                </span>
              </div>
            </div>

            {/* Friend Selection */}
            <div className="space-y-3">
              <Label className="text-base font-medium flex items-center gap-2">
                <Users className="h-4 w-4" />
                Select Recipient
              </Label>
              
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search friends..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="input-search-friends"
                />
              </div>

              <div className="space-y-2 max-h-[200px] overflow-y-auto">
                {filteredFriends.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <User className="h-10 w-10 mx-auto mb-2 opacity-50" />
                    <p>No friends found</p>
                    <p className="text-xs">Add friends in your profile to send gifts</p>
                  </div>
                ) : (
                  filteredFriends.map((friend) => (
                    <div
                      key={friend.id}
                      onClick={() => friend.allowGiftsFromFriends && setSelectedFriend(friend)}
                      className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-colors ${
                        selectedFriend?.id === friend.id
                          ? 'border-primary bg-primary/5'
                          : friend.allowGiftsFromFriends
                          ? 'border-muted hover:border-primary/50 cursor-pointer'
                          : 'border-muted opacity-50 cursor-not-allowed'
                      }`}
                      data-testid={`friend-option-${friend.id}`}
                    >
                      <Avatar>
                        <AvatarImage src={friend.profilePicture} />
                        <AvatarFallback>
                          {(friend.fullName || friend.username).charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <p className="font-medium">{friend.fullName || friend.username}</p>
                        <p className="text-xs text-muted-foreground">@{friend.username}</p>
                      </div>
                      {!friend.allowGiftsFromFriends && (
                        <Badge variant="outline" className="text-xs">Gifts Disabled</Badge>
                      )}
                      {selectedFriend?.id === friend.id && (
                        <CheckCircle className="h-5 w-5 text-primary" />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Gift Message */}
            <div className="space-y-2">
              <Label htmlFor="gift-message">Message (optional)</Label>
              <Textarea
                id="gift-message"
                placeholder="Add a personal message..."
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                maxLength={200}
                rows={3}
                data-testid="input-gift-message"
              />
              <p className="text-xs text-muted-foreground text-right">{giftMessage.length}/200</p>
            </div>

            {/* Order Summary */}
            {giftOrder && (
              <div className="space-y-2">
                <Label className="text-base font-medium">Gift Items</Label>
                <div className="bg-muted/50 rounded-lg p-3 space-y-2">
                  {Array.isArray(giftOrder.items) && giftOrder.items.map((item: any, index: number) => (
                    <div key={index} className="flex justify-between text-sm">
                      <span>{item.quantity}x {item.name}</span>
                      <span>{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Notice */}
            <div className="bg-amber-50 dark:bg-amber-950 p-3 rounded-lg text-sm">
              <p className="font-medium text-amber-800 dark:text-amber-200">Important</p>
              <p className="text-amber-700 dark:text-amber-300 text-xs mt-1">
                Your funds will be held until the recipient responds. If they don't accept within 48 hours, your funds will be automatically released back to your wallet.
              </p>
            </div>
          </div>
        </ScrollArea>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={onClose} disabled={isConfirming} data-testid="button-cancel-gift">
            Cancel
          </Button>
          <Button
            onClick={handleConfirm}
            disabled={!selectedFriend || !hasSufficientFunds || isConfirming}
            className="gap-2"
            data-testid="button-confirm-gift"
          >
            {isConfirming ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Gift className="h-4 w-4" />
            )}
            {isConfirming ? 'Sending...' : `Send Gift ${formatCurrency(giftTotal)}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
