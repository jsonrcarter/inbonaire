import { useState, useEffect } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Gift, Search, Loader2, Check, User, ChevronRight } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { GiftCardVisual } from './gift-card';
import type { GiftCardData } from './gift-card';

interface Friend {
  id: number;
  username: string;
  displayName?: string;
  fullName?: string;
  avatarUrl?: string | null;
  profileImageUrl?: string | null;
}

interface SendGiftCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: number;
  businessName: string;
  businessImageUrl?: string | null;
  denomination?: number;
  templateItemId?: number;
  backgroundImageUrl?: string | null;
  previewCard?: GiftCardData | null;
}

export function SendGiftCardModal({
  isOpen,
  onClose,
  businessId,
  businessName,
  denomination,
  templateItemId,
  backgroundImageUrl,
  previewCard,
}: SendGiftCardModalProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [step, setStep] = useState<'recipient' | 'message' | 'confirm' | 'success'>('recipient');
  const [search, setSearch] = useState('');
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [message, setMessage] = useState('');
  const [sentCard, setSentCard] = useState<GiftCardData | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setStep('recipient');
      setSearch('');
      setSelectedFriend(null);
      setMessage('');
      setSentCard(null);
    }
  }, [isOpen]);

  const { data: friends = [], isLoading: loadingFriends } = useQuery<Friend[]>({
    queryKey: ['/api/friends'],
    queryFn: async () => {
      const res = await fetch('/api/friends');
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen,
  });

  const filteredFriends = friends.filter(f => {
    const q = search.toLowerCase();
    return (
      f.username?.toLowerCase().includes(q) ||
      f.displayName?.toLowerCase().includes(q) ||
      f.fullName?.toLowerCase().includes(q)
    );
  });

  const sendMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/gift-cards/send', {
        businessId,
        denomination: denomination || Number(previewCard?.denomination),
        recipientUserId: selectedFriend?.id,
        giftMessage: message || null,
        templateRef: templateItemId || previewCard?.templateRef || null,
        backgroundImageUrl: backgroundImageUrl || previewCard?.backgroundImageUrl || null,
      });
    },
    onSuccess: async (res: Response) => {
      const data = await res.json();
      if (data.giftCard) {
        setSentCard({
          ...data.giftCard,
          businessName,
          backgroundImageUrl: backgroundImageUrl || previewCard?.backgroundImageUrl || null,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/gift-cards/my'] });
      setStep('success');
    },
    onError: async (err: any) => {
      let msg = 'Failed to send gift card';
      try {
        const res = err?.response || err;
        if (res && typeof res.json === 'function') {
          const d = await res.json();
          msg = d.message || msg;
        }
      } catch {}
      toast({ title: 'Error', description: msg, variant: 'destructive' });
    },
  });

  const amount = denomination || Number(previewCard?.denomination) || 0;

  const previewCardData: GiftCardData = previewCard || {
    id: 0,
    code: 'GC-XXXX-XXXX',
    denomination: amount,
    balance: amount,
    status: 'PENDING_ACCEPT',
    businessName,
    backgroundImageUrl: backgroundImageUrl || null,
  };

  return (
    <Dialog open={isOpen} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            Send Gift Card
          </DialogTitle>
          <DialogDescription>
            {step === 'recipient' && 'Choose a friend to send this gift card to.'}
            {step === 'message' && 'Add a personal message (optional).'}
            {step === 'confirm' && 'Review and confirm the gift.'}
            {step === 'success' && 'Your gift has been sent!'}
          </DialogDescription>
        </DialogHeader>

        {step === 'recipient' && (
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search friends..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1 rounded-md border p-1">
              {loadingFriends ? (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : filteredFriends.length === 0 ? (
                <div className="py-6 text-center text-sm text-muted-foreground">
                  {friends.length === 0 ? 'No friends found. Connect with users to send gifts.' : 'No matching users.'}
                </div>
              ) : (
                filteredFriends.map(friend => (
                  <button
                    key={friend.id}
                    type="button"
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-left transition-colors ${
                      selectedFriend?.id === friend.id
                        ? 'bg-primary/10 border border-primary/30'
                        : 'hover:bg-muted/60'
                    }`}
                    onClick={() => setSelectedFriend(selectedFriend?.id === friend.id ? null : friend)}
                  >
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={friend.profileImageUrl || friend.avatarUrl || undefined} />
                      <AvatarFallback>
                        <User className="h-4 w-4" />
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {friend.displayName || friend.fullName || friend.username}
                      </div>
                      <div className="text-xs text-muted-foreground">@{friend.username}</div>
                    </div>
                    {selectedFriend?.id === friend.id && (
                      <Check className="h-4 w-4 text-primary flex-shrink-0" />
                    )}
                  </button>
                ))
              )}
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/40 text-sm">
              <span className="text-muted-foreground">Gift amount</span>
              <span className="font-bold text-base">${amount.toFixed(2)}</span>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={onClose}>Cancel</Button>
              <Button disabled={!selectedFriend} onClick={() => setStep('message')} className="gap-1">
                Next <ChevronRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'message' && (
          <div className="space-y-4">
            <div>
              <Label htmlFor="gift-message" className="mb-1.5 block">
                Personal message <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Textarea
                id="gift-message"
                placeholder="Write a heartfelt message..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                rows={3}
                maxLength={200}
              />
              <p className="text-xs text-muted-foreground mt-1">{message.length}/200</p>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/40">
              <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                <Gift className="h-4 w-4 text-primary" />
              </div>
              <div>
                <div className="text-sm font-medium">To: {selectedFriend?.displayName || selectedFriend?.fullName || selectedFriend?.username}</div>
                <div className="text-xs text-muted-foreground">${amount.toFixed(2)} gift card · {businessName}</div>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('recipient')}>Back</Button>
              <Button onClick={() => setStep('confirm')} className="gap-1">
                Review <ChevronRight className="h-4 w-4" />
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'confirm' && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <GiftCardVisual card={previewCardData} />
            </div>

            <div className="space-y-2 rounded-lg border p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">To</span>
                <span className="font-medium">{selectedFriend?.displayName || selectedFriend?.fullName || selectedFriend?.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-bold">${amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Business</span>
                <span>{businessName}</span>
              </div>
              {message && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Message</span>
                  <span className="text-right max-w-40 truncate italic">"{message}"</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2">
                <span className="text-muted-foreground">Paid from</span>
                <span>Wallet</span>
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setStep('message')}>Back</Button>
              <Button
                onClick={() => sendMutation.mutate()}
                disabled={sendMutation.isPending}
                className="gap-1.5"
              >
                {sendMutation.isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Sending...</>
                ) : (
                  <><Gift className="h-4 w-4" /> Send Gift</>
                )}
              </Button>
            </DialogFooter>
          </div>
        )}

        {step === 'success' && sentCard && (
          <div className="space-y-4">
            <div className="text-center py-2">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-green-100 dark:bg-green-950/40 mb-3">
                <Check className="h-7 w-7 text-green-600" />
              </div>
              <h3 className="font-semibold text-base">Gift sent!</h3>
              <p className="text-sm text-muted-foreground mt-1">
                {selectedFriend?.displayName || selectedFriend?.fullName || selectedFriend?.username} will receive a notification to accept.
              </p>
            </div>

            <div className="flex justify-center">
              <GiftCardVisual card={sentCard} />
            </div>

            <div className="rounded-lg bg-muted/40 p-3 text-sm text-center text-muted-foreground">
              The recipient will receive a notification and can accept or decline the gift card.
            </div>

            <DialogFooter>
              <Button className="w-full" onClick={onClose}>Done</Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
