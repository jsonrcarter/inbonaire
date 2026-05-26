import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Gift, Wallet, AlertCircle, Check, User, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

interface GiftItem {
  id: number;
  name: string;
  price: string;
  imageUrl?: string;
  type: 'menu_item' | 'service' | 'product';
  quantity?: number;
  businessId?: number;
  businessName?: string;
}

interface SendGiftPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  item: GiftItem | null;
  preselectedFriendId?: number;
}

interface Friend {
  id: number;
  username: string;
  displayName?: string;
  
  photoUrl?: string;
}

export function SendGiftPopup({ open, onOpenChange, item, preselectedFriendId }: SendGiftPopupProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: friends = [], isLoading: friendsLoading } = useQuery<Friend[]>({
    queryKey: ["/api/friends"],
    enabled: open && !!user,
  });

  // Auto-select pre-specified friend when the list loads
  const [autoSelected, setAutoSelected] = useState(false);
  if (!autoSelected && preselectedFriendId && friends.length > 0) {
    const found = friends.find(f => f.id === preselectedFriendId);
    if (found) { setSelectedFriend(found); setAutoSelected(true); }
  }

  const { data: userData } = useQuery({
    queryKey: ["/api/user"],
    enabled: open && !!user,
  });

  const walletBalance = parseFloat((userData as any)?.walletBalance || "0");
  const itemPrice = parseFloat(item?.price || "0") * (item?.quantity || 1);
  const hasSufficientFunds = walletBalance >= itemPrice;

  const sendGiftMutation = useMutation({
    mutationFn: async (data: { friendId: number; giftType: string; giftValue: string; giftDescription: string; message?: string }) =>
      apiRequest('POST', '/api/friends/gift', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/gifts'] });
      toast({
        title: "Gift Sent!",
        description: `${item?.name} has been sent to ${selectedFriend?.displayName || selectedFriend?.username}`,
      });
      onOpenChange(false);
      setSelectedFriend(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to send gift. Please try again.",
        variant: "destructive"
      });
    }
  });

  const handleSendGift = () => {
    if (!selectedFriend || !item) return;
    
    if (!hasSufficientFunds) {
      toast({
        title: "Insufficient Funds",
        description: "Please top up your wallet to send this gift",
        variant: "destructive"
      });
      return;
    }

    sendGiftMutation.mutate({
      friendId: selectedFriend.id,
      giftType: item.type,
      giftValue: itemPrice.toFixed(2),
      giftDescription: `${item.name}${item.quantity && item.quantity > 1 ? ` x${item.quantity}` : ''}`,
    });
  };

  const filteredFriends = friends.filter(friend => {
    const searchLower = searchQuery.toLowerCase();
    return (
      friend.username?.toLowerCase().includes(searchLower) ||
      friend.displayName?.toLowerCase().includes(searchLower) ||
      String(friend.id).includes(searchQuery)
    );
  });

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            Send as Gift
          </DialogTitle>
          <DialogDescription>
            Send {item.name} to a friend
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Item Preview */}
          <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
            {item.imageUrl && (
              <img 
                src={item.imageUrl} 
                alt={item.name}
                className="w-16 h-16 object-cover rounded-lg"
              />
            )}
            <div className="flex-1">
              <h4 className="font-medium">{item.name}</h4>
              {item.quantity && item.quantity > 1 && (
                <p className="text-sm text-muted-foreground">Quantity: {item.quantity}</p>
              )}
            </div>
            <div className="text-lg font-bold text-primary">
              ${itemPrice.toFixed(2)}
            </div>
          </div>

          {/* Wallet Balance */}
          <div className={`flex items-center justify-between p-3 rounded-lg border ${hasSufficientFunds ? 'bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-800' : 'bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-800'}`}>
            <div className="flex items-center gap-2">
              <Wallet className={`h-5 w-5 ${hasSufficientFunds ? 'text-green-600' : 'text-red-600'}`} />
              <span className="font-medium">Your Wallet Balance</span>
            </div>
            <span className={`font-bold ${hasSufficientFunds ? 'text-green-600' : 'text-red-600'}`}>
              ${walletBalance.toFixed(2)}
            </span>
          </div>

          {!hasSufficientFunds && (
            <div className="flex items-center gap-2 p-3 bg-red-50 dark:bg-red-950/30 rounded-lg text-red-600 dark:text-red-400">
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
              <p className="text-sm">
                Insufficient funds. You need ${(itemPrice - walletBalance).toFixed(2)} more to send this gift.
              </p>
            </div>
          )}

          {/* Friend Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search friends..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Friend List */}
          <div className="max-h-48 overflow-y-auto space-y-2">
            {friendsLoading ? (
              <>
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </>
            ) : filteredFriends.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground">
                {searchQuery ? "No friends found matching your search" : "No friends yet. Add friends to send gifts!"}
              </div>
            ) : (
              filteredFriends.map(friend => (
                <div
                  key={friend.id}
                  className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                    selectedFriend?.id === friend.id 
                      ? 'bg-primary/10 border-2 border-primary' 
                      : 'bg-muted/30 hover:bg-muted/50 border-2 border-transparent'
                  }`}
                  onClick={() => setSelectedFriend(friend)}
                >
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={friend.photoUrl} />
                    <AvatarFallback>
                      <User className="h-5 w-5" />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-medium">{friend.displayName || friend.username}</p>
                    {friend.id !== undefined && (
                      <p className="text-xs text-muted-foreground">#{friend.id}</p>
                    )}
                  </div>
                  {selectedFriend?.id === friend.id && (
                    <Check className="h-5 w-5 text-primary" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              className="flex-1"
              onClick={handleSendGift}
              disabled={!selectedFriend || !hasSufficientFunds || sendGiftMutation.isPending}
            >
              {sendGiftMutation.isPending ? "Sending..." : "Send Gift"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
