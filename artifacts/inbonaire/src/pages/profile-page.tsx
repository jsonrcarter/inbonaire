import * as React from 'react';
import { CountdownTimer } from "@/components/countdown-timer";
import { FlashSaleTimer } from "@/components/flash-sale-timer";
import { useAuth } from "@/hooks/use-auth";
import { uploadToServer } from "@/lib/upload";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useFriends } from "@/hooks/use-friends";
import { useCartStore } from "@/lib/cart-store";
import { FriendRequests } from "@/components/friend-requests";
import { AddFriendDialog } from "@/components/add-friend-dialog";
import InWallet from "@/components/inwallet";
import { MyReviewsSection } from "@/components/reviews/MyReviewsSection";
import { ProfileView } from "@/components/profile-view";
import { ConsumerPoolWindow } from "@/components/consumer-pool-window";
import { MyLoyaltyPrograms } from "@/components/my-loyalty-programs";
import { QRScanner } from "@/components/qr-scanner";
import { isInBonaireAccount, InBonaireHeroVideo, InBonaireFeedbackForm, InBonaireMedia, InBonaireContentHub } from '@/components/inbonaire-profile';
import { EmployeeTimeOffSection } from '@/components/employee-time-off-section';
import { LegalFooterLinks } from "@/components/legal-footer-links";
import { format, formatDistanceToNow } from "date-fns";
import { QRCodeSVG } from "qrcode.react";
import {
  LayoutDashboard,
  User,
  Wallet,
  Settings,
  Heart,
  Star,
  Trophy,
  Calendar,
  Clock,
  ShoppingBag,
  Ticket,
  Gift,
  Users,
  UserPlus,
  Bell,
  ChevronDown,
  ChevronUp,
  Camera,
  Pencil,
  MapPin,
  Mail,
  Phone,
  Globe,
  LogOut,
  Trash2,
  Eye,
  EyeOff,
  Shield,
  Database,
  Store,
  MessageSquare,
  MessageCircle,
  AlertCircle,
  CheckCircle,
  Info,
  Loader2,
  ExternalLink,
  Lock,
  Search,
  XCircle,
  CreditCard,
  QrCode,
  HelpCircle,
  LifeBuoy,
  Send,
  Plus,
  Tag,
  X,
  Download,
  RefreshCw,
  Maximize2,
  Copy,
  Sparkles,
  Share2,
  Check,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  UserCheck,
  UserX,
  CalendarCheck,
  Target,
  Navigation,
  Flag,
  ScanLine,
} from "lucide-react";


function EmailVerificationCard({ email }: { email: string }) {
  const { toast } = useToast();
  const [status, setStatus] = React.useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [cooldown, setCooldown] = React.useState(0);
  const [attemptsUsed, setAttemptsUsed] = React.useState(0);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const intervalRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  React.useEffect(() => {
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, []);

  function startCooldown(seconds: number) {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setCooldown(seconds);
    intervalRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) { clearInterval(intervalRef.current!); intervalRef.current = null; return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  async function handleResend() {
    if (cooldown > 0 || status === 'sending') return;
    setStatus('sending');
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/resend-verification', { method: 'POST', credentials: 'include' });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setErrorMsg(data.error ?? 'Too many attempts. Please wait and try again.');
        setAttemptsUsed(data.attemptsUsed ?? 3);
        startCooldown(data.retryAfter ?? 60);
        setStatus('error');
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error ?? "Couldn't send the email. Please try again.");
        setStatus('error');
        return;
      }
      setAttemptsUsed(data.attemptsUsed ?? attemptsUsed + 1);
      setStatus('sent');
      startCooldown(60);
      toast({ title: 'Verification email sent', description: 'Check your inbox for the verification link.' });
    } catch {
      setErrorMsg('Network error. Please try again.');
      setStatus('error');
    }
  }

  const attemptsLeft = 3 - attemptsUsed;

  return (
    <Card className="border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
      <CardContent className="pt-6 space-y-3">
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-amber-100 dark:bg-amber-900/40 p-2 shrink-0">
            <Mail className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-amber-900 dark:text-amber-200 text-sm">Email not verified</p>
            <p className="text-amber-800 dark:text-amber-300 text-xs mt-0.5">
              {email ? (
                <>Verify <span className="font-medium break-all">{email}</span> to unlock all features.</>
              ) : (
                'Verify your email address to unlock all features.'
              )}
            </p>
            {errorMsg && (
              <p className="text-red-700 dark:text-red-300 text-xs mt-1">{errorMsg}</p>
            )}
            {status === 'sent' && (
              <p className="text-emerald-700 dark:text-emerald-300 text-xs mt-1">
                Email sent — check your inbox and spam folder.
              </p>
            )}
          </div>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleResend}
          disabled={cooldown > 0 || status === 'sending' || attemptsLeft <= 0}
          className="w-full border-amber-300 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-300 dark:hover:bg-amber-900/40 disabled:opacity-60"
        >
          {status === 'sending'
            ? 'Sending…'
            : cooldown > 0
            ? `Resend in ${cooldown}s`
            : attemptsLeft <= 0
            ? 'Hourly limit reached'
            : 'Resend verification email'}
        </Button>
        {attemptsUsed > 0 && attemptsLeft > 0 && (
          <p className="text-xs text-center text-amber-700 dark:text-amber-400">
            {attemptsLeft} resend{attemptsLeft !== 1 ? 's' : ''} remaining this hour
          </p>
        )}
      </CardContent>
    </Card>
  );
}

function GiftCardWallet() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [showPurchaseDialog, setShowPurchaseDialog] = React.useState(false);
  const [selectedDenomination, setSelectedDenomination] = React.useState<number>(25);
  const [selectedBusinessId, setSelectedBusinessId] = React.useState<number | null>(null);
  const [gcMessage, setGcMessage] = React.useState('');
  const [isPurchasing, setIsPurchasing] = React.useState(false);

  const [recipientSearch, setRecipientSearch] = React.useState('');
  const [selectedRecipient, setSelectedRecipient] = React.useState<{ id: number; displayName: string; username: string; profilePicture?: string } | null>(null);
  const [showRecipientResults, setShowRecipientResults] = React.useState(false);
  const recipientSearchRef = React.useRef<HTMLDivElement>(null);

  const [purchasedCard, setPurchasedCard] = React.useState<{ code: string; denomination: number; businessName: string; recipientName?: string } | null>(null);
  const [codeCopied, setCodeCopied] = React.useState(false);

  const { data: myGiftCards = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/gift-cards/my'],
  });

  const { data: allBusinesses = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses'],
    enabled: showPurchaseDialog,
  });

  const debouncedRecipientSearch = React.useMemo(() => {
    let timer: ReturnType<typeof setTimeout>;
    return (val: string) => {
      clearTimeout(timer);
      timer = setTimeout(() => setRecipientSearch(val), 300);
    };
  }, []);

  const [recipientInput, setRecipientInput] = React.useState('');

  const { data: recipientResults = [], isFetching: isSearchingRecipients } = useQuery<any[]>({
    queryKey: ['/api/users/search', recipientSearch],
    queryFn: async () => {
      if (!recipientSearch || recipientSearch.length < 2) return [];
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(recipientSearch)}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: recipientSearch.length >= 2 && !selectedRecipient,
  });

  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (recipientSearchRef.current && !recipientSearchRef.current.contains(e.target as Node)) {
        setShowRecipientResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePurchase = async () => {
    if (!selectedBusinessId) {
      toast({ title: t('profile.gc.selectBusiness', 'Select a business'), variant: "destructive" });
      return;
    }
    setIsPurchasing(true);
    try {
      const res = await apiRequest('POST', '/api/gift-cards/purchase', {
        businessId: selectedBusinessId,
        denomination: selectedDenomination,
        recipientUserId: selectedRecipient?.id || null,
        giftMessage: gcMessage || null,
        paymentMethod: 'wallet',
      });
      const result = await res.json();
      if (result.success) {
        const business = allBusinesses.find((b: any) => b.id === selectedBusinessId);
        setPurchasedCard({
          code: result.giftCard.code,
          denomination: selectedDenomination,
          businessName: business?.name || 'Business',
          recipientName: selectedRecipient?.displayName || selectedRecipient?.username,
        });
        queryClient.invalidateQueries({ queryKey: ['/api/gift-cards/my'] });
        queryClient.invalidateQueries({ queryKey: ['/api/user'] });
        setShowPurchaseDialog(false);
        setGcMessage('');
        setSelectedRecipient(null);
        setRecipientInput('');
        setRecipientSearch('');
      }
    } catch (error: any) {
      toast({ title: t('profile.gc.purchaseFailed', 'Purchase failed'), description: error.message || t('profile.gc.couldNotPurchase', 'Could not purchase gift card'), variant: "destructive" });
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCodeCopied(true);
      toast({ title: t('profile.gc.copied', 'Copied!'), description: t('profile.gc.codeCopied', 'Gift card code copied to clipboard') });
      setTimeout(() => setCodeCopied(false), 2000);
    }).catch(() => {
      toast({ title: t('profile.gc.copyFailed', 'Copy failed'), description: t('profile.gc.copyFailedDesc', 'Please copy the code manually'), variant: 'destructive' });
    });
  };

  const handleShareCode = (code: string, businessName: string, denomination: number) => {
    const shareText = `Here's a $${denomination} gift card for ${businessName}! Code: ${code}`;
    if (navigator.share) {
      navigator.share({ title: 'Gift Card', text: shareText }).catch(() => {
        navigator.clipboard.writeText(shareText).then(() => {
          toast({ title: t('profile.gc.copied', 'Copied!'), description: t('profile.gc.shareTextCopied', 'Share text copied to clipboard') });
        }).catch(() => {});
      });
    } else {
      navigator.clipboard.writeText(shareText).then(() => {
        toast({ title: t('profile.gc.copied', 'Copied!'), description: t('profile.gc.shareTextCopied', 'Share text copied to clipboard') });
      }).catch(() => {
        toast({ title: t('profile.gc.copyFailed', 'Copy failed'), variant: 'destructive' });
      });
    }
  };

  const getStatusBadge = (card: any) => {
    const balance = parseFloat(card.balance);
    if (card.status === 'FULLY_REDEEMED') return <Badge variant="secondary">{t('profile.gc.fullyRedeemed', 'Fully Redeemed')}</Badge>;
    if (card.status === 'EXPIRED') return <Badge variant="destructive">{t('profile.gc.expired', 'Expired')}</Badge>;
    if (card.status === 'CANCELLED') return <Badge variant="destructive">{t('profile.gc.cancelled', 'Cancelled')}</Badge>;
    if (card.status === 'PARTIALLY_REDEEMED') return <Badge className="bg-amber-500">{t('profile.gc.partial', 'Partial')} — ${balance.toFixed(2)} {t('profile.gc.left', 'left')}</Badge>;
    return <Badge className="bg-green-500">{t('profile.gc.active', 'Active')} — ${balance.toFixed(2)}</Badge>;
  };

  const pendingCards = myGiftCards.filter((c: any) => c.status === 'PENDING_ACCEPT' && c.isRecipient);
  const sentPendingCards = myGiftCards.filter((c: any) => c.status === 'PENDING_ACCEPT' && c.isPurchaser && !c.isRecipient);
  const activeCards = myGiftCards.filter((c: any) => c.status === 'ACTIVE' || c.status === 'PARTIALLY_REDEEMED');
  const inactiveCards = myGiftCards.filter((c: any) => c.status !== 'ACTIVE' && c.status !== 'PARTIALLY_REDEEMED' && c.status !== 'PENDING_ACCEPT');

  const acceptGiftCardMutation = useMutation({
    mutationFn: (cardId: number) => apiRequest('POST', `/api/gift-cards/${cardId}/accept`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/gift-cards/my'] });
      toast({ title: 'Gift card accepted!', description: 'The gift card is now in your wallet.' });
    },
    onError: () => toast({ title: 'Error', description: 'Could not accept gift card.', variant: 'destructive' }),
  });

  const declineGiftCardMutation = useMutation({
    mutationFn: (cardId: number) => apiRequest('POST', `/api/gift-cards/${cardId}/decline`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/gift-cards/my'] });
      toast({ title: 'Gift card declined', description: 'The amount has been refunded to the sender.' });
    },
    onError: () => toast({ title: 'Error', description: 'Could not decline gift card.', variant: 'destructive' }),
  });

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Gift className="h-6 w-6 text-purple-500" />
              <div>
                <CardTitle className="text-lg">{t('profile.giftCards', 'Gift Cards')}</CardTitle>
                <CardDescription>{t('profile.giftCardsDesc', 'Your purchased and received gift cards')}</CardDescription>
              </div>
            </div>
            <Button onClick={() => setShowPurchaseDialog(true)} size="sm">
              <Plus className="h-4 w-4 mr-1" />
              {t('profile.gc.buyGiftCard', 'Buy Gift Card')}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
            </div>
          ) : myGiftCards.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Gift className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p>{t('profile.gc.noCards', 'No gift cards yet')}</p>
              <p className="text-sm">{t('profile.gc.getStarted', 'Purchase a gift card to get started!')}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingCards.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-amber-600 flex items-center gap-1.5">
                    <Clock className="h-4 w-4" />
                    Pending Gift Cards ({pendingCards.length})
                  </p>
                  {pendingCards.map((card: any) => (
                    <div key={card.id} className="p-4 border border-amber-200 dark:border-amber-800 rounded-lg bg-amber-50 dark:bg-amber-950/30">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <p className="font-semibold text-lg">${parseFloat(card.balance).toFixed(2)}</p>
                            <Badge className="bg-amber-500">{t('profile.gc.pendingAccept', 'Awaiting Acceptance')}</Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">{card.businessName || 'Business'}</p>
                          {card.giftMessage && (
                            <p className="text-xs italic text-muted-foreground">"{card.giftMessage}"</p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            From: {card.purchaserName || 'Someone'}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Button
                          size="sm"
                          className="flex-1"
                          onClick={() => acceptGiftCardMutation.mutate(card.id)}
                          disabled={acceptGiftCardMutation.isPending}
                        >
                          {acceptGiftCardMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4 mr-1" />}
                          Accept Gift
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="flex-1"
                          onClick={() => declineGiftCardMutation.mutate(card.id)}
                          disabled={declineGiftCardMutation.isPending}
                        >
                          Decline
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {sentPendingCards.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-medium text-blue-600 flex items-center gap-1.5">
                    <Send className="h-4 w-4" />
                    Sent Gift Cards ({sentPendingCards.length})
                  </p>
                  {sentPendingCards.map((card: any) => (
                    <div key={card.id} className="p-3 border border-blue-200 dark:border-blue-800 rounded-lg bg-blue-50 dark:bg-blue-950/30 opacity-80">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">{card.businessName || 'Business'}</p>
                          <p className="text-xs text-muted-foreground">${parseFloat(card.denomination).toFixed(2)} — waiting for acceptance</p>
                        </div>
                        <Badge variant="outline" className="text-blue-600 border-blue-300">Pending</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {activeCards.map((card: any) => (
                <div key={card.id} className="p-4 border rounded-lg bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-950/30 dark:to-pink-950/30">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-lg">${parseFloat(card.balance).toFixed(2)}</p>
                        {getStatusBadge(card)}
                      </div>
                      <p className="text-sm text-muted-foreground">{card.businessName || 'Business'}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{card.code}</code>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => handleCopyCode(card.code)}>
                          <Copy className="h-3 w-3" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => handleShareCode(card.code, card.businessName, parseFloat(card.denomination))}>
                          <Share2 className="h-3 w-3" />
                        </Button>
                      </div>
                      {card.giftMessage && (
                        <p className="text-xs italic text-muted-foreground mt-1">"{card.giftMessage}"</p>
                      )}
                    </div>
                    <div className="text-right text-xs text-muted-foreground">
                      <p>{t('profile.gc.value', 'Value')}: ${parseFloat(card.denomination).toFixed(2)}</p>
                      {card.expiresAt && (
                        <p>{t('profile.gc.expires', 'Expires')}: {format(new Date(card.expiresAt), 'MMM dd, yyyy')}</p>
                      )}
                      <p className="mt-1">{card.isPurchaser ? t('profile.gc.purchased', 'Purchased') : t('profile.gc.received', 'Received')}</p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <QRCodeSVG value={card.code} size={64} className="mx-auto" />
                  </div>
                </div>
              ))}
              {inactiveCards.length > 0 && (
                <Collapsible>
                  <CollapsibleTrigger asChild>
                    <Button variant="ghost" size="sm" className="w-full">
                      <ChevronDown className="h-4 w-4 mr-1" />
                      {inactiveCards.length} {t('profile.gc.usedExpired', 'used/expired cards')}
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-2 mt-2">
                    {inactiveCards.map((card: any) => (
                      <div key={card.id} className="p-3 border rounded-lg opacity-60">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm font-medium">{card.businessName || 'Business'}</p>
                            <code className="text-xs font-mono">{card.code}</code>
                          </div>
                          <div className="text-right">
                            {getStatusBadge(card)}
                            <p className="text-xs text-muted-foreground mt-1">
                              ${parseFloat(card.denomination).toFixed(2)} {t('profile.gc.value', 'value')}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showPurchaseDialog} onOpenChange={(open) => {
        setShowPurchaseDialog(open);
        if (!open) {
          setSelectedRecipient(null);
          setRecipientInput('');
          setRecipientSearch('');
          setShowRecipientResults(false);
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-purple-500" />
              {t('profile.gc.purchaseTitle', 'Purchase Gift Card')}
            </DialogTitle>
            <DialogDescription>{t('profile.gc.purchaseDesc', 'Buy a gift card for yourself or someone else')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-sm font-medium">{t('profile.gc.selectBusiness', 'Select Business')}</Label>
              <Select value={selectedBusinessId?.toString() || ''} onValueChange={(v) => setSelectedBusinessId(parseInt(v))}>
                <SelectTrigger>
                  <SelectValue placeholder={t('profile.gc.chooseBusiness', 'Choose a business')} />
                </SelectTrigger>
                <SelectContent>
                  {allBusinesses.map((b: any) => (
                    <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-sm font-medium">{t('profile.gc.denomination', 'Denomination')}</Label>
              <div className="grid grid-cols-4 gap-2 mt-1">
                {[10, 25, 50, 100].map((d) => (
                  <Button
                    key={d}
                    variant={selectedDenomination === d ? 'default' : 'outline'}
                    onClick={() => setSelectedDenomination(d)}
                    className="text-lg font-bold"
                  >
                    ${d}
                  </Button>
                ))}
              </div>
            </div>

            <div ref={recipientSearchRef}>
              <Label className="text-sm font-medium">{t('profile.gc.recipient', 'Recipient')} ({t('common.optional', 'optional')})</Label>
              {selectedRecipient ? (
                <div className="flex items-center gap-3 mt-1 p-3 border rounded-lg bg-green-50 dark:bg-green-950/30">
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={selectedRecipient.profilePicture} />
                    <AvatarFallback>{(selectedRecipient.displayName || selectedRecipient.username)?.[0]?.toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{selectedRecipient.displayName || selectedRecipient.username}</p>
                    <p className="text-xs text-muted-foreground">@{selectedRecipient.username}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="h-6 w-6 p-0" onClick={() => {
                    setSelectedRecipient(null);
                    setRecipientInput('');
                    setRecipientSearch('');
                  }}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="relative mt-1">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder={t('profile.gc.searchRecipient', 'Search by name or profile number...')}
                      value={recipientInput}
                      onChange={(e) => {
                        setRecipientInput(e.target.value);
                        debouncedRecipientSearch(e.target.value);
                        setShowRecipientResults(true);
                      }}
                      onFocus={() => setShowRecipientResults(true)}
                      className="pl-9"
                    />
                  </div>
                  {showRecipientResults && recipientInput.length >= 2 && (
                    <div className="absolute z-50 w-full mt-1 bg-background border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                      {isSearchingRecipients ? (
                        <div className="p-3 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          {t('profile.gc.searching', 'Searching...')}
                        </div>
                      ) : recipientResults.length === 0 ? (
                        <div className="p-3 text-sm text-muted-foreground text-center">
                          {t('profile.gc.noUsersFound', 'No users found')}
                        </div>
                      ) : (
                        recipientResults.map((u: any) => (
                          <button
                            key={u.id}
                            className="w-full flex items-center gap-3 px-3 py-2 hover:bg-muted transition-colors text-left"
                            onClick={() => {
                              setSelectedRecipient({
                                id: u.id,
                                displayName: u.displayName || u.fullName,
                                username: u.username,
                                profilePicture: u.profilePicture,
                              });
                              setShowRecipientResults(false);
                              setRecipientInput('');
                              setRecipientSearch('');
                            }}
                          >
                            <Avatar className="h-7 w-7">
                              <AvatarImage src={u.profilePicture} />
                              <AvatarFallback className="text-xs">{(u.displayName || u.username)?.[0]?.toUpperCase()}</AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                              <p className="text-sm font-medium truncate">{u.displayName || u.fullName || u.username}</p>
                              <p className="text-xs text-muted-foreground">@{u.username} · #{u.id}</p>
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                {t('profile.gc.recipientHint', 'Leave empty to keep the gift card for yourself or share the code later')}
              </p>
            </div>

            <div>
              <Label className="text-sm font-medium">{t('profile.gc.giftMessage', 'Gift Message')} ({t('common.optional', 'optional')})</Label>
              <Input
                placeholder={t('profile.gc.messagePlaceholder', 'Add a personal message...')}
                value={gcMessage}
                onChange={(e) => setGcMessage(e.target.value)}
              />
            </div>
            <Button onClick={handlePurchase} disabled={isPurchasing || !selectedBusinessId} className="w-full">
              {isPurchasing ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />{t('profile.gc.processing', 'Processing...')}</>
              ) : (
                <>{t('profile.gc.purchaseBtn', `Purchase $${selectedDenomination} Gift Card`)}</>
              )}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              {t('profile.gc.walletDeduction', 'Payment will be deducted from your inWallet balance')}
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!purchasedCard} onOpenChange={(open) => { if (!open) { setPurchasedCard(null); setCodeCopied(false); } }}>
        <DialogContent className="max-w-sm">
          <div className="text-center space-y-4 py-2">
            <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
              <Check className="h-8 w-8 text-green-600" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">{t('profile.gc.purchaseSuccess', 'Gift Card Purchased!')}</h3>
              <p className="text-sm text-muted-foreground mt-1">
                ${purchasedCard?.denomination} {t('profile.gc.forBusiness', 'for')} {purchasedCard?.businessName}
                {purchasedCard?.recipientName && (
                  <> — {t('profile.gc.sentTo', 'sent to')} {purchasedCard.recipientName}</>
                )}
              </p>
            </div>

            <div className="bg-muted/50 rounded-lg p-4 space-y-3">
              <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{t('profile.gc.yourCode', 'Your Gift Card Code')}</Label>
              <p className="text-2xl font-mono font-bold tracking-widest">{purchasedCard?.code}</p>
              <div className="flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => purchasedCard && handleCopyCode(purchasedCard.code)}
                  className="gap-1"
                >
                  {codeCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {codeCopied ? t('profile.gc.copied', 'Copied!') : t('profile.gc.copyCode', 'Copy Code')}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => purchasedCard && handleShareCode(purchasedCard.code, purchasedCard.businessName, purchasedCard.denomination)}
                  className="gap-1"
                >
                  <Share2 className="h-3 w-3" />
                  {t('profile.gc.share', 'Share')}
                </Button>
              </div>
            </div>

            {!purchasedCard?.recipientName && (
              <p className="text-xs text-muted-foreground">
                {t('profile.gc.shareHint', 'Share this code with the recipient so they can redeem it at checkout')}
              </p>
            )}

            <Button onClick={() => { setPurchasedCard(null); setCodeCopied(false); }} className="w-full">
              {t('common.done', 'Done')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function KnowledgeBaseSection() {
  const [open, setOpen] = React.useState(false);
  const [expandedId, setExpandedId] = React.useState<number | null>(null);
  const [rated, setRated] = React.useState<Record<number, 'helpful' | 'not_helpful'>>(() => {
    try { return JSON.parse(localStorage.getItem('kb_ratings') || '{}'); } catch { return {}; }
  });

  const { data: articles = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/knowledge-base/articles'],
    enabled: open,
    staleTime: 5 * 60_000,
  });

  const rateMutation = useMutation({
    mutationFn: async ({ id, helpful }: { id: number; helpful: boolean }) => {
      const res = await apiRequest('POST', `/api/support/knowledge-base/${id}/rate`, { helpful });
      return res.json();
    },
    onSuccess: (_, vars) => {
      const updated: Record<number, 'helpful' | 'not_helpful'> = { ...rated, [vars.id]: vars.helpful ? 'helpful' : 'not_helpful' };
      setRated(updated);
      try { localStorage.setItem('kb_ratings', JSON.stringify(updated)); } catch {}
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base/articles'] });
    },
  });

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" className="w-full justify-between text-left">
          <span className="flex items-center gap-2">
            <BookOpen className="h-4 w-4" />
            Browse Help Articles
          </span>
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2 space-y-2">
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : articles.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-3">No help articles available yet.</p>
        ) : (
          articles.map((article: any) => (
            <div key={article.id} className="rounded-lg border overflow-hidden">
              <button
                className="w-full text-left p-3 flex items-center justify-between hover:bg-muted/50 transition-colors"
                onClick={() => setExpandedId(expandedId === article.id ? null : article.id)}
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{article.title}</p>
                  <p className="text-xs text-muted-foreground">{article.category}</p>
                </div>
                {expandedId === article.id ? <ChevronUp className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" /> : <ChevronDown className="h-4 w-4 text-muted-foreground flex-shrink-0 ml-2" />}
              </button>
              {expandedId === article.id && (
                <div className="px-3 pb-3 border-t bg-muted/20">
                  <p className="text-sm leading-relaxed pt-3 whitespace-pre-wrap">{article.content}</p>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t">
                    <span className="text-xs text-muted-foreground">Was this helpful?</span>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant={rated[article.id] === 'helpful' ? 'default' : 'outline'}
                        className="h-7 gap-1 text-xs"
                        disabled={!!rated[article.id] || rateMutation.isPending}
                        onClick={() => rateMutation.mutate({ id: article.id, helpful: true })}
                      >
                        <ThumbsUp className="h-3 w-3" /> Yes
                      </Button>
                      <Button
                        size="sm"
                        variant={rated[article.id] === 'not_helpful' ? 'destructive' : 'outline'}
                        className="h-7 gap-1 text-xs"
                        disabled={!!rated[article.id] || rateMutation.isPending}
                        onClick={() => rateMutation.mutate({ id: article.id, helpful: false })}
                      >
                        <ThumbsDown className="h-3 w-3" /> No
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

function AgentAvailabilityBadge() {
  const { data: agents = [] } = useQuery<any[]>({
    queryKey: ['/api/support/agent-status'],
    staleTime: 60_000,
  });
  const onlineCount = agents.filter((a: any) => a.agentStatus === 'online').length;
  const hasOnline = onlineCount > 0;
  return (
    <div className={`flex items-center gap-2 text-xs rounded-md px-3 py-2 border ${hasOnline ? 'border-green-200 bg-green-50 text-green-700 dark:border-green-800 dark:bg-green-950 dark:text-green-300' : 'border-yellow-200 bg-yellow-50 text-yellow-700 dark:border-yellow-800 dark:bg-yellow-950 dark:text-yellow-300'}`}>
      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${hasOnline ? 'bg-green-500' : 'bg-yellow-500'}`} />
      {hasOnline
        ? `${onlineCount} support agent${onlineCount !== 1 ? 's' : ''} online — we'll respond shortly`
        : 'All agents are currently away — we\'ll respond as soon as possible'}
    </div>
  );
}

export default function ProfilePage() {
  const { user, logoutMutation, isLoading } = useAuth();
  const [location, navigate] = useLocation();

  const isInBonaireUser = isInBonaireAccount(user);
  const { toast } = useToast();
  const { t } = useLanguage();
  const { language: currentLanguage, setLanguage } = useLanguage();
  const { addItem, clearBusinessItems } = useCartStore();
  const { 
    friends, 
    isLoadingFriends, 
    pendingRequests,
    sentRequests,
    cancelFriendRequest,
    declineFriendRequest,
    isDeclining: isCancelling,
    acceptFriendRequest,
    isAccepting: isAcceptingFriendRequest,
  } = useFriends();

  // Get tab from URL query params
  const getTabFromUrl = React.useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('tab') || 'myprofile';
  }, []);
  
  const [activeTab, setActiveTab] = React.useState(getTabFromUrl);
  const [actioningFriendRequestId, setActioningFriendRequestId] = React.useState<{ id: number; action: 'accept' | 'decline' } | null>(null);

  // Report user state
  const [reportingRequesterId, setReportingRequesterId] = React.useState<number | null>(null);
  const [reportDialogOpen, setReportDialogOpen] = React.useState(false);
  const [reportReason, setReportReason] = React.useState('spam');
  const [reportDetails, setReportDetails] = React.useState('');
  const [reportedUserIds, setReportedUserIds] = React.useState<Set<number>>(new Set());
  
  // Sync activeTab from URL when location changes (handles redirects and navigation)
  React.useEffect(() => {
    const urlTab = getTabFromUrl();
    if (urlTab !== activeTab) {
      setActiveTab(urlTab);
    }
  }, [location, getTabFromUrl]);

  // Auto-open ConsumerPoolWindow when redirected from notification bell after accepting a pool invite
  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('openPool') === 'true') {
      setShowConsumerPoolWindow(true);
      // Strip the flag from the URL without triggering another navigation event
      params.delete('openPool');
      const qs = params.toString();
      window.history.replaceState({}, '', `/profile${qs ? '?' + qs : ''}`);
    }
  }, [location]);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const section = params.get('section');
    if (section) {
      const timer = setTimeout(() => {
        const el = document.querySelector(`[data-testid="${section}"]`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.classList.add('ring-2', 'ring-primary', 'ring-offset-2');
          setTimeout(() => {
            el.classList.remove('ring-2', 'ring-primary', 'ring-offset-2');
          }, 2000);
        }
      }, 300);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [location]);
  
  // Update URL when tab changes via UI using Wouter's navigate
  const handleTabChange = React.useCallback((newTab: string) => {
    setActiveTab(newTab);
    // Use Wouter navigate with replace to keep router in sync
    navigate(`/profile?tab=${newTab}`, { replace: true });
  }, [navigate]);

  // For inBonaire user: redirect away from tabs that are hidden (wallet)
  React.useEffect(() => {
    if (isInBonaireUser && activeTab === 'wallet') {
      handleTabChange('myprofile');
    }
  }, [isInBonaireUser, activeTab, handleTabChange]);

  // State for dialogs
  const [showAddFriendDialog, setShowAddFriendDialog] = React.useState(false);
  const [showQrScannerDialog, setShowQrScannerDialog] = React.useState(false);
  const [showInWallet, setShowInWallet] = React.useState(false);
  const [walletSubTab, setWalletSubTab] = React.useState('overview');
  const [showProfileEditor, setShowProfileEditor] = React.useState(false);
  const [showBioEditor, setShowBioEditor] = React.useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = React.useState(false);
  
  // State for security dialogs
  const [showChangePasswordDialog, setShowChangePasswordDialog] = React.useState(false);
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = React.useState(false);
  const [securityStep, setSecurityStep] = React.useState<'password' | 'email_code' | 'new_password'>('password');
  const [deleteStep, setDeleteStep] = React.useState<'password' | 'email_code'>('password');
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [emailCode, setEmailCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmNewPassword, setConfirmNewPassword] = React.useState('');
  const [isVerifyingPassword, setIsVerifyingPassword] = React.useState(false);
  const [isSendingCode, setIsSendingCode] = React.useState(false);
  const [isVerifyingCode, setIsVerifyingCode] = React.useState(false);
  const [isChangingPassword, setIsChangingPassword] = React.useState(false);
  const [resendCooldown, setResendCooldown] = React.useState(0);

  React.useEffect(() => {
    let timer: NodeJS.Timeout;
    if (resendCooldown > 0) {
      timer = setInterval(() => {
        setResendCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // State for detail dialogs
  const [selectedFavorite, setSelectedFavorite] = React.useState<any>(null);
  const [selectedWishlistItem, setSelectedWishlistItem] = React.useState<any>(null);
  const [selectedChallenge, setSelectedChallenge] = React.useState<any>(null);
  const [showFavoriteDialog, setShowFavoriteDialog] = React.useState(false);
  const [showWishlistDialog, setShowWishlistDialog] = React.useState(false);
  const [showChallengeDialog, setShowChallengeDialog] = React.useState(false);
  const [wishlistNote, setWishlistNote] = React.useState('');
  const [wishlistPriority, setWishlistPriority] = React.useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');

  // State for expandable sections
  const [favoritesExpanded, setFavoritesExpanded] = React.useState(false);
  const [friendsExpanded, setFriendsExpanded] = React.useState(false);
  const [wishlistExpanded, setWishlistExpanded] = React.useState(false);
  const [challengesExpanded, setChallengesExpanded] = React.useState(false);
  const [challengeFilter, setChallengeFilter] = React.useState<'ALL' | 'ACTIVE' | 'COMPLETED' | 'UPCOMING'>('ALL');
  const [eventsExpanded, setEventsExpanded] = React.useState(false);

  // State for profile enhancements
  const [showFavoritesPopup, setShowFavoritesPopup] = React.useState(false);
  const [showWishlistPopup, setShowWishlistPopup] = React.useState(false);
  const [showChallengesPopup, setShowChallengesPopup] = React.useState(false);
  const [showConfirmedEventsPopup, setShowConfirmedEventsPopup] = React.useState(false);
  const [showPoolSharePopup, setShowPoolSharePopup] = React.useState(false);
  const [poolPopupTab, setPoolPopupTab] = React.useState<'active' | 'history'>('active');
  const [showConsumerPoolWindow, setShowConsumerPoolWindow] = React.useState(false);
  const [showPoolDetailPopup, setShowPoolDetailPopup] = React.useState(false);
  const [selectedPool, setSelectedPool] = React.useState<any>(null);
  const [poolContributionAmount, setPoolContributionAmount] = React.useState('');
  const [showTicketsPopup, setShowTicketsPopup] = React.useState(false);
  const [showTicketDetailPopup, setShowTicketDetailPopup] = React.useState(false);
  const [showGiftedTickets, setShowGiftedTickets] = React.useState(false);
  const [showBookingDetailDialog, setShowBookingDetailDialog] = React.useState(false);
  const [selectedBookingDetail, setSelectedBookingDetail] = React.useState<any>(null);
  const [showAddressDialog, setShowAddressDialog] = React.useState(false);
  const [selectedAddress, setSelectedAddress] = React.useState<any>(null);
  const [selectedTicket, setSelectedTicket] = React.useState<any>(null);
  // Derived: true when the logged-in user owns the currently selected ticket.
  // Tickets on this page are always the authenticated user's own (filtered by userId in the API),
  // so this is structurally always true — but we derive it from real data to avoid hardcoding.
  const isTicketOwner = !selectedTicket || selectedTicket.userId === user?.id;
  const [showTicketConversationDialog, setShowTicketConversationDialog] = React.useState(false);
  const [ticketReply, setTicketReply] = React.useState('');
  const [ticketAttachmentUrl, setTicketAttachmentUrl] = React.useState('');
  const [isUploadingTicketAttachment, setIsUploadingTicketAttachment] = React.useState(false);
  const ticketAttachmentInputRef = React.useRef<HTMLInputElement>(null);
  const [ticketNewAttachmentUrl, setTicketNewAttachmentUrl] = React.useState('');
  const [isUploadingNewTicketAttachment, setIsUploadingNewTicketAttachment] = React.useState(false);
  const ticketNewAttachmentInputRef = React.useRef<HTMLInputElement>(null);
  
  const { data: ticketMessages = [], refetch: refetchTicketMessages, isLoading: loadingTicketMessages } = useQuery<any[]>({
    queryKey: ["/api/support/tickets", selectedTicket?.id, "messages"],
    enabled: !!selectedTicket?.id && showTicketConversationDialog
  });

  const sendTicketReplyMutation = useMutation({
    mutationFn: async ({ message, attachmentUrl }: { message: string; attachmentUrl?: string }) => {
      if (!selectedTicket) return;
      const payload: any = { message };
      if (attachmentUrl) payload.attachmentUrl = attachmentUrl;
      const res = await apiRequest('POST', `/api/support/tickets/${selectedTicket.id}/messages`, payload);
      return res.json();
    },
    onSuccess: () => {
      setTicketReply('');
      setTicketAttachmentUrl('');
      refetchTicketMessages();
      toast({ title: t('support.replySent', 'Reply Sent'), description: t('support.replySentDesc', 'Your reply has been sent to our support team.') });
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('support.replyError', 'Failed to send reply. Please try again.'), variant: "destructive" });
    }
  });

  const handleTicketAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: t('common.error', 'Error'), description: 'Only image files are supported.', variant: 'destructive' });
      return;
    }
    setIsUploadingTicketAttachment(true);
    try {
      const url = await uploadToServer(file, 'support-attachments');
      setTicketAttachmentUrl(url);
      toast({ title: t('support.photoAttached', 'Photo Attached'), description: t('support.photoAttachedDesc', 'Your photo will be sent with the next reply.') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: 'Failed to upload photo. Please try again.', variant: 'destructive' });
    } finally {
      setIsUploadingTicketAttachment(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleNewTicketAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: t('common.error', 'Error'), description: 'Only image files are supported.', variant: 'destructive' });
      return;
    }
    setIsUploadingNewTicketAttachment(true);
    try {
      const url = await uploadToServer(file, 'support-attachments');
      setTicketNewAttachmentUrl(url);
      toast({ title: t('support.photoAttached', 'Photo attached'), description: t('support.photoAttachedNewTicket', 'Photo will be included with your ticket.') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: 'Failed to upload photo. Please try again.', variant: 'destructive' });
    } finally {
      setIsUploadingNewTicketAttachment(false);
      if (e.target) e.target.value = '';
    }
  };

  const [ticketQrExpanded, setTicketQrExpanded] = React.useState(false);
  const { data: ticketAttendeeData } = useQuery<{ count: number }>({
    queryKey: ["/api/events", selectedTicket?.eventId, "attendee-count"],
    queryFn: async () => {
      const res = await fetch(`/api/events/${selectedTicket!.eventId}/attendee-count`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: showTicketDetailPopup && !!selectedTicket?.eventId,
    refetchInterval: 30000,
    staleTime: 20000,
  });
  const [isEditingDisplayName, setIsEditingDisplayName] = React.useState(false);
  const [editedDisplayName, setEditedDisplayName] = React.useState((user as any)?.displayName || user?.fullName || '');
  const [editedFullName, setEditedFullName] = React.useState(user?.fullName || '');
  const [editedBio, setEditedBio] = React.useState(user?.bio || '');
  const [editedEmail, setEditedEmail] = React.useState(user?.email || '');
  const [editedPhone, setEditedPhone] = React.useState((user as any)?.phoneNumber || (user as any)?.phone || '');
  const [editedDOB, setEditedDOB] = React.useState((user as any)?.dateOfBirth ? format(new Date((user as any).dateOfBirth), 'yyyy-MM-dd') : '');

  const [showSupportDialog, setShowSupportDialog] = React.useState(false);
  const [ticketSubject, setTicketSubject] = React.useState('');
  const [ticketCategory, setTicketCategory] = React.useState('GENERAL');
  const [ticketMessage, setTicketMessage] = React.useState('');

  // Bio editor state
  const [bio, setBio] = React.useState(user?.bio || '');
  const BIO_MAX_LENGTH = 200;

  // Privacy settings state (synced with database)
  const [showFavorites, setShowFavorites] = React.useState(user?.shareFavorites ?? true);
  const [showWishlist, setShowWishlist] = React.useState(user?.shareWishlist ?? true);
  const [allowGifts, setAllowGifts] = React.useState(user?.allowGiftsFromFriends ?? true);
  const [showChallenges, setShowChallenges] = React.useState((user as any)?.shareChallenges ?? true);
  const [showConfirmedEvents, setShowConfirmedEvents] = React.useState((user as any)?.shareConfirmedEvents ?? true);
  const [profileVisibility, setProfileVisibility] = React.useState<'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE'>((user as any)?.profileVisibility ?? 'PUBLIC');

  // Fetch user's favorites
  const { data: favorites = [], isLoading: loadingFavorites } = useQuery<any[]>({
    queryKey: ["/api/favorites"],
    enabled: !!user
  });

  // Fetch user's orders
  const { data: ordersData, isLoading: loadingOrders } = useQuery<any[]>({
    queryKey: ["/api/orders/my"],
    enabled: !!user,
    refetchInterval: 60000,
  });
  const orders = Array.isArray(ordersData) ? ordersData : [];

  // Fetch user's tickets (Event Tickets)
  const { data: tickets = [], isLoading: loadingTickets } = useQuery<any[]>({
    queryKey: ["/api/tickets/my"],
    enabled: !!user,
    refetchInterval: 30000,
  });

  const { data: myWaitlistEntries = [] } = useQuery<any[]>({
    queryKey: ["/api/waitlist/my"],
    enabled: !!user,
  });

  const leaveWaitlistMutation = useMutation({
    mutationFn: async (eventId: number) => {
      const res = await apiRequest("DELETE", `/api/events/${eventId}/waitlist`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/waitlist/my"] });
      toast({ title: "Removed from waitlist" });
    },
    onError: () => toast({ title: "Failed to leave waitlist", variant: "destructive" }),
  });

  // Fetch challenges
  const { data: challenges = [], isLoading: loadingChallenges } = useQuery<any[]>({
    queryKey: ["/api/challenges/my"],
    enabled: !!user,
    retry: false,
    staleTime: 60000,
    refetchInterval: 60000,
  });

  // Fetch events
  const { data: allEvents = [], isLoading: loadingEvents } = useQuery<any[]>({
    queryKey: ["/api/events"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Filter only confirmed events (those with purchased tickets)
  const confirmedEvents = tickets
    .filter((t: any) => t.status === 'ACTIVE' || t.status === 'CONFIRMED')
    .map((t: any) => t.event)
    .filter(Boolean);

  // Returns true when a ticket is ACTIVE but its event has already concluded
  const isTicketEventEnded = (tk: any): boolean => {
    if (tk?.status !== 'ACTIVE') return false;
    const end = tk?.event?.endDate ? new Date(tk.event.endDate) : null;
    const start = tk?.event?.startDate ? new Date(tk.event.startDate) : null;
    const ref = end ?? start;
    return ref !== null && ref < new Date();
  };

  // Returns display label and custom class for any ticket status
  const getTicketStatusBadge = (tk: any): { label: string; className: string } => {
    const status = isTicketEventEnded(tk) ? 'ENDED' : tk?.status;
    switch (status) {
      case 'ACTIVE':
        return { label: 'Active', className: 'bg-green-600 text-white hover:bg-green-600/80' };
      case 'ENDED':
        return { label: 'Ended', className: 'bg-gray-500 text-white hover:bg-gray-500/80' };
      case 'USED':
        return { label: 'Used', className: 'bg-amber-500 text-white hover:bg-amber-500/80' };
      case 'REFUNDED':
        return { label: 'Refunded', className: 'bg-purple-600 text-white hover:bg-purple-600/80' };
      case 'REFUND_REQUESTED':
        return { label: 'Refund Pending', className: 'border-yellow-500 text-yellow-700 dark:text-yellow-300' };
      case 'CANCELLED':
        return { label: 'Cancelled', className: 'bg-red-600 text-white hover:bg-red-600/80' };
      case 'GIFTED':
        return { label: 'Gifted', className: 'bg-secondary text-secondary-foreground' };
      default:
        return { label: status || 'Active', className: 'bg-secondary text-secondary-foreground' };
    }
  };

  // Fetch user's wishlist
  const { data: wishlistItems = [], isLoading: loadingWishlist } = useQuery<any[]>({
    queryKey: ["/api/wishlists"],
    enabled: !!user
  });

  // Fetch all notifications (uncapped, for the Notifications tab)
  const { data: allNotificationsData = [] } = useQuery<any[]>({
    queryKey: ["/api/user/notifications"],
    enabled: !!user,
  });
  const profileMarkReadMutation = useMutation({
    mutationFn: (id: number) => apiRequest('PATCH', `/api/user/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/user/notifications"] }),
  });
  const profileMarkAllReadMutation = useMutation({
    mutationFn: () => apiRequest('PATCH', '/api/user/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/user/notifications"] }),
  });

  // Fetch challenge steps for popup
  const [selectedPopupChallenge, setSelectedPopupChallenge] = React.useState<any>(null);
  const { data: challengeSteps = [] } = useQuery<any[]>({
    queryKey: ["/api/challenges", selectedPopupChallenge?.id, "steps"],
    enabled: !!selectedPopupChallenge?.id
  });

  // Fetch challenge steps for the Challenge Details dialog (keyed to selectedChallenge)
  const { data: challengeDialogSteps = [] } = useQuery<any[]>({
    queryKey: ["/api/challenges", selectedChallenge?.id, "steps"],
    enabled: !!selectedChallenge?.id
  });

  // Fetch pending gifts received
  const { data: pendingGifts = [] } = useQuery<any[]>({
    queryKey: ["/api/gifts/pending"],
    enabled: !!user
  });

  // Fetch sent gifts
  const { data: sentGifts = [] } = useQuery<any[]>({
    queryKey: ["/api/gifts/sent"],
    enabled: !!user
  });

  const giftRequests = React.useMemo(() => {
    return {
      received: pendingGifts.map((gift: any) => ({
        id: gift.id,
        from: gift.senderName || gift.sender?.username || 'Someone',
        type: gift.giftType || 'Gift',
        description: gift.giftDescription || gift.description || 'Gift item',
        status: gift.status || 'PENDING'
      })),
      sent: sentGifts.map((gift: any) => ({
        id: gift.id,
        to: gift.receiverName || gift.receiver?.username || 'Someone',
        type: gift.giftType || 'Gift',
        description: gift.giftDescription || gift.description || 'Gift item',
        status: gift.status || 'PENDING',
        businessName: gift.businessName,
        total: gift.total,
      }))
    };
  }, [pendingGifts, sentGifts]);

  const { data: supportTickets = [], isLoading: loadingSupportTickets } = useQuery<any[]>({
    queryKey: ["/api/support/my-tickets"],
    enabled: !!user
  });

  const submitTicketMutation = useMutation({
    mutationFn: async (data: { subject: string; category: string; message: string; attachmentUrl?: string }) => {
      const res = await apiRequest('POST', '/api/support/tickets', {
        subject: data.subject,
        category: data.category,
        message: data.message,
      });
      const ticket = await res.json();
      if (data.attachmentUrl && ticket?.id) {
        try {
          await apiRequest('POST', `/api/support/tickets/${ticket.id}/messages`, {
            message: data.message,
            attachmentUrl: data.attachmentUrl,
          });
        } catch {
        }
      }
      return ticket;
    },
    onSuccess: () => {
      toast({ title: "Ticket Submitted", description: "Your support ticket has been submitted successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/support/my-tickets"] });
      setShowSupportDialog(false);
      setTicketSubject('');
      setTicketCategory('GENERAL');
      setTicketMessage('');
      setTicketNewAttachmentUrl('');
      handleTabChange('myprofile');
      setTimeout(() => {
        const el = document.querySelector('[data-testid="events-card"]');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.classList.add('ring-2', 'ring-primary', 'ring-offset-2');
          setTimeout(() => {
            el.classList.remove('ring-2', 'ring-primary', 'ring-offset-2');
          }, 2000);
        }
      }, 300);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to submit support ticket. Please try again.", variant: "destructive" });
    }
  });

  // Fetch active pool shares
  const { data: addresses = [], isLoading: loadingAddresses } = useQuery<any[]>({
    queryKey: ["/api/addresses"],
    enabled: !!user
  });

  const createAddressMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/addresses', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/addresses"] });
      setShowAddressDialog(false);
      toast({ title: t('profile.addressAdded', 'Address Added'), description: t('profile.addressAddedDesc', 'Your new address has been saved.') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('profile.addressAddError', 'Failed to add address.'), variant: "destructive" });
    }
  });

  const updateAddressMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number, data: any }) => {
      const res = await apiRequest('PATCH', `/api/addresses/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/addresses"] });
      setShowAddressDialog(false);
      toast({ title: t('profile.addressUpdated', 'Address Updated'), description: t('profile.addressUpdatedDesc', 'Your address has been updated.') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('profile.addressUpdateError', 'Failed to update address.'), variant: "destructive" });
    }
  });

  const deleteAddressMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/addresses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/addresses"] });
      toast({ title: t('profile.addressDeleted', 'Address Deleted') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('profile.addressDeleteError', 'Failed to delete address.'), variant: "destructive" });
    }
  });

  const setDefaultAddressMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('PATCH', `/api/addresses/${id}/default`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/addresses"] });
      toast({ title: t('profile.defaultAddressSet', 'Default Address Set') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('profile.addressDefaultError', 'Failed to set default address.'), variant: "destructive" });
    }
  });

  // Fetch active pool shares
  const { data: poolShares = [], isLoading: loadingPools } = useQuery<any[]>({
    queryKey: ["/api/pool-shares"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Fetch pool share history (settled/closed/cancelled/ordering)
  const { data: poolHistory = [], isLoading: loadingPoolHistory } = useQuery<any[]>({
    queryKey: ["/api/pool-shares/history"],
    enabled: !!user && showPoolSharePopup && poolPopupTab === 'history',
    refetchInterval: 60000,
  });

  // Fetch pending pool invites
  const { data: poolInvites = [] } = useQuery<any[]>({
    queryKey: ["/api/pool-invites"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Fetch pending event invites
  const { data: eventInvites = [] } = useQuery<any[]>({
    queryKey: ["/api/event-invites"],
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Fetch user's bookings (confirmations for dashboard)
  const { data: myBookings = [], isLoading: loadingBookings } = useQuery<any[]>({
    queryKey: ["/api/bookings/customer", user?.id],
    enabled: !!user?.id,
    refetchInterval: 30000,
  });

  // Fetch business account data (for business users)
  const { data: myBusinessData } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });
  const myBusinessId = myBusinessData?.business?.id;
  const myBusinessType = myBusinessData?.business?.businessType;

  // InBonaire-specific: fetch events created by this user
  const { data: inBonaireEvents = [], isLoading: loadingInBonaireEvents } = useQuery<any[]>({
    queryKey: ['/api/events', { createdBy: user?.id }],
    queryFn: async () => {
      const res = await fetch(`/api/events?createdBy=${user?.id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && isInBonaireUser,
    staleTime: 60000,
  });

  // InBonaire-specific: fetch challenges created by InBonaire's business.
  // When businessId is known, fetch by businessId for precise filtering.
  // Fallback: fetch all challenges when businessId is unavailable (InBonaire is the platform
  // organizer and all public challenges are InBonaire-owned).
  const { data: inBonaireChallenges = [], isLoading: loadingInBonaireChallenges } = useQuery<any[]>({
    queryKey: ['/api/challenges', { businessId: myBusinessId, forInBonaire: true }],
    queryFn: async () => {
      if (myBusinessId) {
        const res = await fetch(`/api/challenges?businessId=${myBusinessId}`);
        if (!res.ok) return [];
        return res.json();
      }
      // Fallback: fetch all challenges — InBonaire is the platform organizer so all
      // challenges are associated with InBonaire when business linkage is unavailable.
      const res = await fetch('/api/challenges');
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!user && isInBonaireUser,
    staleTime: 60000,
  });

  const { data: myMenuItems = [], isLoading: loadingMenuItems } = useQuery<any[]>({
    queryKey: ['/api/menu-items', myBusinessId],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${myBusinessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!myBusinessId && myBusinessType === 'RESTAURANT',
  });

  const { data: myServices = [], isLoading: loadingServices } = useQuery<any[]>({
    queryKey: ['/api/business', myBusinessId, 'services'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${myBusinessId}/services`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!myBusinessId && myBusinessType === 'SERVICE',
  });

  const { data: myProducts = [], isLoading: loadingProducts } = useQuery<any[]>({
    queryKey: ['/api/business', myBusinessId, 'products'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${myBusinessId}/products`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!myBusinessId && myBusinessType === 'SHOP',
  });

  // Filter confirmed and upcoming bookings
  const upcomingBookings = React.useMemo(() => {
    const now = new Date();
    return myBookings
      .filter((b: any) => 
        (b.status === 'CONFIRMED' || b.status === 'PENDING') && 
        new Date(b.startTime || b.bookingDate) > now
      )
      .sort((a: any, b: any) => 
        new Date(a.startTime || a.bookingDate).getTime() - new Date(b.startTime || b.bookingDate).getTime()
      );
  }, [myBookings]);

  // Booking reminder state and effect - 12 hours before notification
  const [showBookingReminder, setShowBookingReminder] = React.useState(false);
  const [reminderBooking, setReminderBooking] = React.useState<any>(null);
  const [dismissedReminders, setDismissedReminders] = React.useState<Set<number>>(new Set());

  React.useEffect(() => {
    if (!upcomingBookings.length) return;
    
    const now = new Date();
    const twelveHoursFromNow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
    
    // Find booking within 12 hours that hasn't been dismissed
    const upcomingSoon = upcomingBookings.find((booking: any) => {
      const bookingTime = new Date(booking.startTime || booking.bookingDate);
      return bookingTime <= twelveHoursFromNow && 
             bookingTime > now && 
             !dismissedReminders.has(booking.id);
    });
    
    if (upcomingSoon && !showBookingReminder) {
      setReminderBooking(upcomingSoon);
      setShowBookingReminder(true);
    }
  }, [upcomingBookings, dismissedReminders, showBookingReminder]);

  const dismissBookingReminder = () => {
    if (reminderBooking) {
      setDismissedReminders(prev => new Set(Array.from(prev).concat(reminderBooking.id)));
    }
    setShowBookingReminder(false);
    setReminderBooking(null);
  };

  // Friend requests from the useFriends hook (real data)
  // The useFriends hook already provides friend request data

  // Redirect if not logged in
  React.useEffect(() => {
    if (!isLoading && !user) {
      navigate('/auth');
    }
  }, [user, isLoading, navigate]);

  // Update bio state when user loads
  React.useEffect(() => {
    if (user?.bio) {
      setBio(user.bio);
    }
  }, [user?.bio]);

  const getInitials = () => {
    if (user?.fullName) {
      return user.fullName.split(' ').map(n => n[0]).join('').toUpperCase();
    }
    return user?.username?.substring(0, 2).toUpperCase() || 'U';
  };

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSuccess: () => {
        navigate('/');
      }
    });
  };

  // Handle account deletion
  const handleDeleteAccount = async () => {
    setDeleteStep('password');
    setShowDeleteAccountDialog(true);
  };

  // Security: Verify current password
  const handleVerifyPassword = async (forAction: 'change_password' | 'delete_account') => {
    if (!currentPassword.trim()) {
      toast({ title: "Error", description: "Please enter your current password.", variant: "destructive" });
      return;
    }
    
    setIsVerifyingPassword(true);
    try {
      const response = await fetch('/api/user/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ password: currentPassword }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Password verification failed');
      }
      
      // Password verified - now send email verification code
      setIsSendingCode(true);
      const codeResponse = await fetch('/api/user/send-verification-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: forAction }),
      });
      
      if (!codeResponse.ok) {
        const error = await codeResponse.json();
        throw new Error(error.message || 'Failed to send verification code');
      }
      
      toast({ title: "Code Sent", description: "A verification code has been sent to your email." });
      setResendCooldown(60);
      
      if (forAction === 'change_password') {
        setSecurityStep('email_code');
      } else {
        setDeleteStep('email_code');
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingPassword(false);
      setIsSendingCode(false);
    }
  };

  // Security: Verify email code and proceed
  const handleVerifyEmailCode = async (forAction: 'change_password' | 'delete_account') => {
    if (!emailCode.trim() || emailCode.length !== 6) {
      toast({ title: "Error", description: "Please enter the 6-digit verification code.", variant: "destructive" });
      return;
    }
    
    setIsVerifyingCode(true);
    try {
      const response = await fetch('/api/user/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: emailCode, action: forAction }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Invalid verification code');
      }
      
      if (forAction === 'change_password') {
        setSecurityStep('new_password');
      } else {
        // Proceed with account deletion
        await handleDeleteAccountConfirmed();
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Code verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingCode(false);
    }
  };

  // Security: Complete password change
  const handleChangePassword = async () => {
    if (!newPassword.trim() || newPassword.length < 8) {
      toast({ title: "Error", description: "New password must be at least 8 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast({ title: "Error", description: "Passwords do not match.", variant: "destructive" });
      return;
    }
    
    setIsChangingPassword(true);
    try {
      const response = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ newPassword }),
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to change password');
      }
      
      toast({ title: "Success", description: "Your password has been changed successfully." });
      resetSecurityDialogs();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to change password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  // Security: Delete account after verification
  const handleDeleteAccountConfirmed = async () => {
    setIsDeletingAccount(true);
    try {
      const response = await fetch('/api/user/delete-confirmed', {
        method: 'DELETE',
        credentials: 'include',
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete account');
      }
      
      toast({
        title: "Account Deleted",
        description: "Your account has been permanently deleted.",
        variant: "default",
      });
      
      queryClient.clear();
      setTimeout(() => {
        window.location.href = '/auth';
      }, 500);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to delete account. Please try again.",
        variant: "destructive",
      });
      setIsDeletingAccount(false);
    }
  };

  // Reset security dialog states
  const resetSecurityDialogs = () => {
    setShowChangePasswordDialog(false);
    setShowDeleteAccountDialog(false);
    setSecurityStep('password');
    setDeleteStep('password');
    setCurrentPassword('');
    setEmailCode('');
    setNewPassword('');
    setConfirmNewPassword('');
  };

  // Save bio mutation
  const saveBioMutation = useMutation({
    mutationFn: async (newBio: string) => {
      const res = await apiRequest('PATCH', '/api/user/profile', { bio: newBio });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Bio updated", description: "Your bio has been saved." });
      setShowBioEditor(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save bio.", variant: "destructive" });
    }
  });

  // Save display name mutation
  const saveDisplayNameMutation = useMutation({
    mutationFn: async (displayName: string) => {
      const res = await apiRequest('PATCH', '/api/user/profile', { displayName });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Display name updated" });
      setIsEditingDisplayName(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update display name.", variant: "destructive" });
    }
  });

  // Update wishlist item mutation
  const updateWishlistMutation = useMutation({
    mutationFn: async ({ itemId, updates }: { itemId: number; updates: any }) => {
      const res = await apiRequest('PATCH', `/api/wishlists/${itemId}`, updates);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
      toast({ title: "Wishlist item updated" });
      setShowWishlistDialog(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update wishlist item.", variant: "destructive" });
    }
  });

  // Remove wishlist item mutation
  const removeWishlistMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const res = await apiRequest('DELETE', `/api/wishlists/${itemId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wishlists'] });
      toast({ title: "Removed from wishlist" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove from wishlist.", variant: "destructive" });
    }
  });

  // Save privacy settings mutation
  const savePrivacyMutation = useMutation({
    mutationFn: async (settings: any) => {
      const res = await apiRequest('PATCH', '/api/user/privacy', settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Privacy settings updated" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update privacy settings.", variant: "destructive" });
    }
  });

  // Handle privacy toggle changes (all database-backed settings)
  const handlePrivacyChange = (setting: 'favorites' | 'wishlist' | 'gifts' | 'challenges' | 'events' | 'visibility', value: boolean | string) => {
    const settings: any = {};
    
    if (setting === 'favorites') {
      setShowFavorites(value as boolean);
      settings.shareFavorites = value;
    } else if (setting === 'wishlist') {
      setShowWishlist(value as boolean);
      settings.shareWishlist = value;
    } else if (setting === 'gifts') {
      setAllowGifts(value as boolean);
      settings.allowGiftsFromFriends = value;
    } else if (setting === 'challenges') {
      setShowChallenges(value as boolean);
      settings.shareChallenges = value;
    } else if (setting === 'events') {
      setShowConfirmedEvents(value as boolean);
      settings.shareConfirmedEvents = value;
    } else if (setting === 'visibility') {
      setProfileVisibility(value as 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE');
      settings.profileVisibility = value;
    }
    
    savePrivacyMutation.mutate(settings);
  };

  // Remove favorite mutation
  const removeFavoriteMutation = useMutation({
    mutationFn: async (businessId: number) => {
      const res = await apiRequest('DELETE', `/api/favorites/${businessId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/favorites'] });
      toast({ title: "Removed from favorites" });
      setShowFavoriteDialog(false);
      setSelectedFavorite(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to remove from favorites.", variant: "destructive" });
    }
  });

  // Leave challenge mutation
  const leaveChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const res = await apiRequest('POST', `/api/challenges/${challengeId}/leave`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/challenges/active'] });
      toast({ title: "Left challenge" });
      setShowChallengeDialog(false);
      setSelectedChallenge(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to leave challenge.", variant: "destructive" });
    }
  });

  // Pool invite response mutation
  const poolInviteResponseMutation = useMutation({
    mutationFn: async ({ inviteId, accept }: { inviteId: number; accept: boolean }) => {
      const res = await apiRequest('POST', `/api/pool-invites/${inviteId}/respond`, { accept });
      return res.json();
    },
    onSuccess: (_, { accept }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-invites'] });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: accept ? "Joined pool" : "Declined invite" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to respond to invite.", variant: "destructive" });
    }
  });

  const handlePoolInviteResponse = (inviteId: number, accept: boolean) => {
    poolInviteResponseMutation.mutate({ inviteId, accept });
  };

  // Event invite response mutation
  const eventInviteResponseMutation = useMutation({
    mutationFn: async ({ inviteId, accept }: { inviteId: number; accept: boolean }) => {
      const res = await apiRequest('POST', `/api/event-invites/${inviteId}/respond`, { accept });
      return res.json();
    },
    onSuccess: (_, { accept }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/event-invites'] });
      toast({ title: accept ? "You're going!" : "Invite declined" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to respond to event invite.", variant: "destructive" });
    }
  });

  const handleEventInviteResponse = (inviteId: number, accept: boolean) => {
    eventInviteResponseMutation.mutate({ inviteId, accept });
  };

  // Pool contribution mutation
  const poolContributeMutation = useMutation({
    mutationFn: async ({ poolId, amount }: { poolId: number; amount: string }) => {
      const res = await apiRequest('POST', `/api/pool-shares/${poolId}/contribute`, { amount });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Contribution successful!" });
      setPoolContributionAmount('');
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to contribute.", variant: "destructive" });
    }
  });

  const handlePoolContribute = () => {
    if (!selectedPool || !poolContributionAmount) return;
    const amount = parseFloat(poolContributionAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Invalid amount", variant: "destructive" });
      return;
    }
    poolContributeMutation.mutate({ poolId: selectedPool.id, amount: poolContributionAmount });
  };

  // Gift Accept/Redeem mutation
  const redeemGiftMutation = useMutation({
    mutationFn: async (giftId: number) => {
      const res = await apiRequest('POST', `/api/gifts/${giftId}/redeem`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Gift redeemed successfully!" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to redeem gift.", variant: "destructive" });
    }
  });

  const handleRedeemGift = (giftId: number) => {
    redeemGiftMutation.mutate(giftId);
  };

  const respondGiftMutation = useMutation({
    mutationFn: async ({ giftId, response }: { giftId: number; response: 'ACCEPT' | 'REJECT' }) => {
      const res = await apiRequest('POST', `/api/gifts/${giftId}/respond`, { response });
      return res.json();
    },
    onSuccess: (_, { response }) => {
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/pending'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/gifts'] });
      toast({
        title: response === 'ACCEPT' ? t('profile.giftAccepted', 'Gift accepted!') : t('profile.giftDeclined', 'Gift declined'),
        description: response === 'ACCEPT'
          ? t('profile.giftAcceptedDesc', 'The order is being prepared for you.')
          : t('profile.giftDeclinedDesc', 'The gift has been declined.'),
      });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error?.message || t('profile.giftRespondError', 'Failed to respond to gift.'), variant: 'destructive' });
    }
  });

  const cancelSentGiftMutation = useMutation({
    mutationFn: async (giftId: number) => {
      const res = await apiRequest('POST', `/api/gifts/${giftId}/cancel`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/gifts/sent'] });
      toast({ title: t('profile.giftCancelled', 'Gift cancelled'), description: t('profile.giftCancelledDesc', 'Your gift request has been cancelled.') });
    },
    onError: () => {
      toast({ title: t('common.error', 'Error'), description: t('profile.giftCancelError', 'Could not cancel this gift at this time.'), variant: 'destructive' });
    }
  });

  // Unfriend mutation
  const { removeFriend } = useFriends();
  const [unfriendTarget, setUnfriendTarget] = React.useState<any>(null);
  const handleUnfriend = (friend: any) => {
    setUnfriendTarget(friend);
  };
  const confirmUnfriend = () => {
    if (unfriendTarget) {
      removeFriend(unfriendTarget.friendshipId);
      setUnfriendTarget(null);
    }
  };

  const handleReorder = (order: any) => {
    const items = order.items || order.orderItems || [];
    
    if (!items || items.length === 0) {
      toast({ 
        title: t('orders.unableToReorder', 'Unable to reorder'), 
        description: t('orders.noItemsToReorder', 'This order has no items to add to your cart.'), 
        variant: "destructive" 
      });
      return;
    }
    
    clearBusinessItems(order.businessId);
    
    // Auto-populate cart with items from the order
    for (const item of items) {
      addItem({
        menuItemId: item.menuItemId || item.id,
        name: item.name,
        price: parseFloat(item.price) || 0,
        quantity: item.quantity || 1,
        businessId: order.businessId,
        businessName: order.businessName || 'Restaurant',
        imageUrl: item.imageUrl,
        modifiers: item.modifiers || [],
        notes: item.notes || item.specialInstructions || ''
      });
    }
    
    toast({ title: t('orders.itemsAddedToCart', 'Items added to cart'), description: `${items.length} ${t('orders.itemsReadyForCheckout', 'item(s) from your previous order are ready for checkout.')}` });
    
    navigate(`/business/${order.businessId}`);
  };

  // Profile update mutation (including DOB, email, phone)
  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('PATCH', '/api/user/profile', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Profile updated successfully!" });
      setShowProfileEditor(false);
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error?.message || "Failed to update profile.", variant: "destructive" });
    }
  });

  const [showQrExpanded, setShowQrExpanded] = React.useState(false);
  const [showRegenerateConfirm, setShowRegenerateConfirm] = React.useState(false);

  const profileQrQuery = useQuery<{ profileQrToken: string }>({
    queryKey: ['/api/profile/qr-token'],
    queryFn: async () => {
      const res = await apiRequest('POST', '/api/profile/qr-token');
      return res.json();
    },
    enabled: !!user && user.role === 'CUSTOMER',
    staleTime: Infinity,
  });

  const regenerateQrMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/profile/qr-token/regenerate');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/profile/qr-token'] });
      toast({ title: "QR code regenerated", description: "Your old QR code has been invalidated." });
      setShowRegenerateConfirm(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to regenerate QR code.", variant: "destructive" });
    }
  });

  const handleDownloadQr = () => {
    const svg = document.getElementById('profile-qr-svg');
    if (!svg) return;
    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    img.onload = () => {
      ctx?.drawImage(img, 0, 0, 512, 512);
      const link = document.createElement('a');
      link.download = 'my-profile-qr.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = 'data:image/svg+xml;base64,' + btoa(svgData);
  };

  // Handler functions for detail dialogs
  const openFavoriteDetails = (fav: any) => {
    setSelectedFavorite(fav);
    setShowFavoriteDialog(true);
  };

  const openWishlistDetails = (item: any) => {
    setSelectedWishlistItem(item);
    setWishlistNote(item.notes || '');
    setWishlistPriority(item.priority || 'MEDIUM');
    setShowWishlistDialog(true);
  };

  const openChallengeDetails = (challenge: any) => {
    setSelectedChallenge(challenge);
    setShowChallengeDialog(true);
  };

  const pendingGiftsCount = giftRequests.received.length + giftRequests.sent.length;
  const activePools = poolShares.filter((p: any) => p.status === 'OPEN' || p.status === 'COLLECTING');

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader />
        <div className="container mx-auto px-4 py-6">
          <div className="animate-pulse space-y-4">
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      </div>
    );
  }

  // Not logged in
  if (!user) {
    return (
      <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
        <AppHeader />
        <div className="container mx-auto px-4 py-6 flex flex-col items-center justify-center">
          <div className="mt-10 text-center max-w-md mx-auto">
            <Avatar className="h-24 w-24 mx-auto mb-6 bg-muted">
              <User className="h-12 w-12 text-muted-foreground" />
            </Avatar>
            <h2 className="text-2xl font-bold mb-2">{t('auth.signInToInBonaire')}</h2>
            <p className="text-muted-foreground mb-8">
              {t('auth.signInToAccessProfile')}
            </p>
            <Button className="w-full h-12" onClick={() => navigate('/auth')}>
              {t('auth.signInOrCreateAccount')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader />

      <div className="container mx-auto px-4 py-6 max-w-7xl">
        {/* Profile Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <Avatar className="h-16 w-16 ring-2 ring-primary">
                {user?.profilePicture ? (
                  <AvatarImage src={user.profilePicture} alt={(user as any).displayName || user.fullName || user.username} />
                ) : (
                  <AvatarFallback className="bg-primary text-primary-foreground text-xl">
                    {getInitials()}
                  </AvatarFallback>
                )}
              </Avatar>
              {user?.profilePicture && (
                <button
                  onClick={() => updateProfileMutation.mutate({ profilePicture: null })}
                  disabled={updateProfileMutation.isPending}
                  title="Remove profile photo"
                  className="absolute -top-1 -right-1 h-5 w-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center shadow-md"
                  data-testid="button-remove-profile-photo"
                >
                  <XCircle className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold">{(user as any)?.displayName || user?.fullName || user?.username}</h1>
              <p className="text-sm text-muted-foreground">@{user?.username}</p>
              <p className="text-xs text-muted-foreground">Account ID: #{user?.id === -1 ? '01' : user?.id === -2 ? '02' : user?.id}</p>
            </div>
          </div>
          {(user?.role === 'SUPERADMIN' || user?.role === 'ADMIN') && (
            <div className="flex gap-1.5">
              <Button
                onClick={() => navigate('/admin-dashboard')}
                variant="outline"
                size="icon"
                className="h-8 w-8 border-amber-500 text-amber-600 hover:bg-amber-50"
                title="Control Center"
                data-testid="button-admin-control-center"
              >
                <LayoutDashboard className="h-4 w-4" />
              </Button>
              <Button
                onClick={() => navigate('/admin/credits')}
                variant="outline"
                size="icon"
                className="h-8 w-8 border-emerald-500 text-emerald-600 hover:bg-emerald-50"
                title="Credits"
                data-testid="button-admin-credits"
              >
                <CreditCard className="h-4 w-4" />
              </Button>
              <Button
                onClick={() => navigate('/business-dashboard')}
                variant="outline"
                size="icon"
                className="h-8 w-8 border-teal-500 text-teal-600 hover:bg-teal-50"
                title="Business Dashboard"
                data-testid="button-admin-business-dashboard"
              >
                <Store className="h-4 w-4" />
              </Button>
            </div>
          )}
          {user?.role === 'SUPPORT' && (
            <div className="flex gap-2">
              <Button
                onClick={() => navigate('/support-dashboard')}
                variant="outline"
                size="sm"
                className="flex items-center gap-2 border-blue-500 text-blue-600 hover:bg-blue-50"
                data-testid="button-support-dashboard"
              >
                <LayoutDashboard className="h-4 w-4" />
                Support Dashboard
              </Button>
            </div>
          )}
        </div>

        {/* QR Code Expanded Dialog */}
        <Dialog open={showQrExpanded} onOpenChange={setShowQrExpanded}>
          <DialogContent className="max-w-sm">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                My Profile QR Code
              </DialogTitle>
              <DialogDescription>
                Show this to the business — they will scan it to look you up
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col items-center gap-3 py-2">
              {profileQrQuery.data?.profileQrToken && (
                <div className="p-5 bg-white rounded-2xl shadow-md border border-gray-100">
                  <QRCodeSVG
                    value={profileQrQuery.data.profileQrToken}
                    size={280}
                    level="H"
                    includeMargin={false}
                  />
                </div>
              )}
              {user?.fullName && (
                <p className="font-semibold text-base text-center">{user.fullName}</p>
              )}
              {user?.id !== undefined && (
                <Badge variant="secondary" className="font-mono text-sm px-3 py-1">
                  #{user.id === -1 ? '01' : user.id === -2 ? '02' : user.id}
                </Badge>
              )}
              <p className="text-xs text-muted-foreground text-center mt-1">
                Increase your screen brightness for best scanning results
              </p>
            </div>
          </DialogContent>
        </Dialog>

        {/* Regenerate Confirmation Dialog */}
        <AlertDialog open={showRegenerateConfirm} onOpenChange={setShowRegenerateConfirm}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Regenerate QR Code?</AlertDialogTitle>
              <AlertDialogDescription>
                This will create a new QR code and immediately invalidate your current one. Any previously shared or printed QR codes will no longer work.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => regenerateQrMutation.mutate()}
                disabled={regenerateQrMutation.isPending}
                data-testid="qr-regenerate-confirm"
              >
                {regenerateQrMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <RefreshCw className="h-4 w-4 mr-2" />
                )}
                Regenerate
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Tab Navigation */}
        <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
          <TabsList className="grid w-full h-auto grid-cols-5">
            <TabsTrigger value="myprofile" data-testid="tab-myprofile" className="flex flex-col sm:flex-row items-center gap-1 py-2">
              <User className="h-4 w-4" />
              <span className="text-xs sm:text-sm">{t('navigation.profile', 'Profile')}</span>
            </TabsTrigger>
            <TabsTrigger value="dashboard" data-testid="tab-dashboard" className="flex flex-col sm:flex-row items-center gap-1 py-2">
              <LayoutDashboard className="h-4 w-4" />
              <span className="text-xs sm:text-sm">{t('profile.dashboard', 'Dashboard')}</span>
            </TabsTrigger>
            {isInBonaireUser ? (
              <TabsTrigger value="content-hub" data-testid="tab-content-hub" className="flex flex-col sm:flex-row items-center gap-1 py-2 text-teal-600 data-[state=active]:text-teal-700">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs sm:text-sm">{t('profile.contentHub', 'Content Hub')}</span>
              </TabsTrigger>
            ) : (
              <TabsTrigger value="wallet" data-testid="tab-wallet" className="flex flex-col sm:flex-row items-center gap-1 py-2">
                <Wallet className="h-4 w-4" />
                <span className="text-xs sm:text-sm">{t('profile.inWallet', 'inWallet')}</span>
              </TabsTrigger>
            )}
            <TabsTrigger value="notifications" data-testid="tab-notifications" className="flex flex-col sm:flex-row items-center gap-1 py-2">
              <Bell className="h-4 w-4" />
              <span className="text-xs sm:text-sm">{t('profile.notifications', 'Alerts')}</span>
            </TabsTrigger>
            <TabsTrigger value="settings" data-testid="tab-settings" className="flex flex-col sm:flex-row items-center gap-1 py-2">
              <Settings className="h-4 w-4" />
              <span className="text-xs sm:text-sm">{t('profile.settings', 'Settings')}</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            {/* Quick Stats Row */}
            <div className={`grid gap-4 ${isInBonaireUser ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
              {!isInBonaireUser && (
              <Card 
                className="p-4 text-center cursor-pointer hover:bg-muted/50 transition-colors" 
                data-testid="stat-favorites"
                onClick={() => setShowFavoritesPopup(true)}
              >
                <Heart className="h-6 w-6 mx-auto mb-2 text-red-500" />
                <p className="text-2xl font-bold">{favorites.length}</p>
                <p className="text-xs text-muted-foreground">{t('profile.favorites')}</p>
                <Button variant="link" size="sm" className="mt-2 p-0 h-auto text-xs" onClick={(e) => { e.stopPropagation(); setShowFavoritesPopup(true); }}>
                  {t('profile.favorites', 'Favorites')}
                </Button>
              </Card>
              )}
              {!isInBonaireUser && (
              <Card 
                className="p-4 text-center cursor-pointer hover:bg-muted/50 transition-colors" 
                data-testid="stat-wishlist"
                onClick={() => setShowWishlistPopup(true)}
              >
                <Star className="h-6 w-6 mx-auto mb-2 text-amber-500" />
                <p className="text-2xl font-bold">{wishlistItems.length}</p>
                <p className="text-xs text-muted-foreground">{t('navigation.wishlist', 'Wishlist')}</p>
                <Button variant="link" size="sm" className="mt-2 p-0 h-auto text-xs" onClick={(e) => { e.stopPropagation(); setShowWishlistPopup(true); }}>
                  {t('navigation.wishlist', 'Wishlist')}
                </Button>
              </Card>
              )}
              <Card 
                className="p-4 text-center cursor-pointer hover:bg-muted/50 transition-colors" 
                data-testid="stat-challenges"
                onClick={() => setShowChallengesPopup(true)}
              >
                <Trophy className="h-6 w-6 mx-auto mb-2 text-yellow-500" />
                <p className="text-2xl font-bold">{challenges.length}</p>
                <p className="text-xs text-muted-foreground">{t('events.challenges', 'Challenges')}</p>
                <Button variant="link" size="sm" className="mt-2 p-0 h-auto text-xs" onClick={(e) => { e.stopPropagation(); setShowChallengesPopup(true); }}>
                  {t('events.challenges', 'Challenges')}
                </Button>
              </Card>
              <Card 
                className="p-4 text-center cursor-pointer hover:bg-muted/50 transition-colors" 
                data-testid="stat-events"
                onClick={() => setShowConfirmedEventsPopup(true)}
              >
                <Calendar className="h-6 w-6 mx-auto mb-2 text-green-500" />
                <p className="text-2xl font-bold">{confirmedEvents.length}</p>
                <p className="text-xs text-muted-foreground">{t('events.upcomingEvents', 'Confirmed Events')}</p>
                <Button variant="link" size="sm" className="mt-2 p-0 h-auto text-xs" onClick={(e) => { e.stopPropagation(); setShowConfirmedEventsPopup(true); }}>
                  {t('events.upcomingEvents', 'View Events')}
                </Button>
              </Card>
            </div>

            {/* Invites & Requests Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Gift & Invite Requests */}
              <Card data-testid="gift-requests-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <Gift className="h-6 w-6 text-pink-500" />
                        {pendingGiftsCount > 0 && (
                          <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                            {pendingGiftsCount}
                          </Badge>
                        )}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{t('profile.giftRequests', 'Gift & Invite Requests')}</CardTitle>
                        <CardDescription>{pendingGiftsCount} {t('orders.pending', 'pending')}</CardDescription>
                      </div>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {/* Incoming Gift Requests */}
                    {giftRequests.received.length > 0 ? (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('profile.incomingGifts', 'Incoming')}</p>
                        {giftRequests.received.slice(0, 2).map((gift: any) => (
                          <div key={gift.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg text-sm gap-2">
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-medium truncate">
                                {gift.from ? `${t('profile.giftFrom', 'Gift from')} ${gift.from}` : `Gift #${gift.id}`}
                              </span>
                              <span className="text-xs text-muted-foreground">{gift.type || 'Gift'} • {gift.status || 'Pending'}</span>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <Button
                                size="sm"
                                className="h-7 px-2 text-xs bg-green-600 hover:bg-green-700"
                                onClick={() => respondGiftMutation.mutate({ giftId: gift.id, response: 'ACCEPT' })}
                                disabled={respondGiftMutation.isPending}
                              >
                                {respondGiftMutation.isPending && respondGiftMutation.variables?.giftId === gift.id && respondGiftMutation.variables?.response === 'ACCEPT'
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : t('common.accept', 'Accept')}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs border-red-200 text-red-600 hover:bg-red-50"
                                onClick={() => respondGiftMutation.mutate({ giftId: gift.id, response: 'REJECT' })}
                                disabled={respondGiftMutation.isPending}
                              >
                                {respondGiftMutation.isPending && respondGiftMutation.variables?.giftId === gift.id && respondGiftMutation.variables?.response === 'REJECT'
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : t('common.decline', 'Decline')}
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-2">
                        <p className="text-sm text-muted-foreground mb-2">{t('profile.noPendingGifts', 'No pending gift requests')}</p>
                        <div className="flex justify-center gap-2">
                          <Button size="sm" variant="outline" onClick={() => navigate('/food')}>
                            <ShoppingBag className="h-3 w-3 mr-1" />
                            {t('profile.browseFood', 'Browse Food')}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => navigate('/shopping')}>
                            <Gift className="h-3 w-3 mr-1" />
                            {t('profile.browseShopping', 'Browse Shopping')}
                          </Button>
                        </div>
                      </div>
                    )}

                    {/* Sent Gift Requests */}
                    {giftRequests.sent.length > 0 && (
                      <div className="space-y-2 pt-1 border-t">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide pt-1">{t('profile.sentGiftRequests', 'Sent Gifts')}</p>
                        {giftRequests.sent.slice(0, 3).map((gift: any) => {
                          const isAccepted = gift.status === 'ACCEPTED';
                          const isPending = gift.status === 'PENDING' || gift.status === 'PENDING_RECIPIENT';
                          return (
                            <div
                              key={gift.id}
                              className={`flex items-center justify-between p-2 rounded-lg text-sm gap-2 ${isAccepted ? 'bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800' : 'bg-muted/50'}`}
                            >
                              <div className="flex flex-col min-w-0 flex-1">
                                <span className={`font-medium truncate ${isAccepted ? 'text-green-700 dark:text-green-300' : ''}`}>
                                  {gift.to ? `${t('profile.giftTo', 'To')} ${gift.to}` : `Gift #${gift.id}`}
                                  {isAccepted && <span className="ml-1 text-xs">{t('profile.giftAcceptedLabel', '✓ Accepted')}</span>}
                                </span>
                                <span className="text-xs text-muted-foreground">
                                  {gift.businessName || gift.type || 'Gift'} • {isAccepted ? t('profile.accepted', 'Accepted') : t('orders.pending', 'Pending')}
                                </span>
                              </div>
                              {isPending && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-xs border-red-200 text-red-600 hover:bg-red-50 shrink-0"
                                  onClick={() => cancelSentGiftMutation.mutate(gift.id)}
                                  disabled={cancelSentGiftMutation.isPending && cancelSentGiftMutation.variables === gift.id}
                                >
                                  {cancelSentGiftMutation.isPending && cancelSentGiftMutation.variables === gift.id
                                    ? <Loader2 className="h-3 w-3 animate-spin" />
                                    : t('common.cancel', 'Cancel')}
                                </Button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Friend Requests — consolidated */}
              <Card data-testid="friend-requests-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <UserPlus className="h-6 w-6 text-orange-500" />
                      {(pendingRequests.length + sentRequests.length) > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                          {pendingRequests.length + sentRequests.length}
                        </Badge>
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-lg">{t('profile.friendRequests', 'Friend Requests')}</CardTitle>
                      <CardDescription>
                        {pendingRequests.length} {t('orders.pending', 'pending')} · {sentRequests.length} {t('profile.sent', 'sent')}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="max-h-72 overflow-y-auto space-y-3 pr-1">
                    {/* Received sub-section */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('profile.received', 'Received')}</p>
                      {pendingRequests.length > 0 ? (
                        pendingRequests.map((req: any) => (
                          <div key={req.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg gap-2">
                            <div
                              className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer"
                              onClick={() => navigate(`/profile/${req.requesterId}`)}
                            >
                              <Avatar className="h-8 w-8 shrink-0">
                                {req.requesterProfilePicture ? (
                                  <img src={req.requesterProfilePicture} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                ) : (
                                  <AvatarFallback className="text-xs">
                                    {(req.requesterFullName || req.requesterUsername || 'U').split(' ').map((n: string) => n[0]).join('')}
                                  </AvatarFallback>
                                )}
                              </Avatar>
                              <div className="min-w-0">
                                <p className="text-sm font-medium truncate hover:underline">{req.requesterFullName || req.requesterUsername}</p>
                                <p className="text-xs text-muted-foreground">
                                  {req.requestedAt ? new Date(req.requestedAt).toLocaleDateString() : t('common.recently', 'Recently')}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <Button
                                size="sm"
                                className="h-7 w-7 p-0 bg-green-600 hover:bg-green-700"
                                onClick={() => {
                                  setActioningFriendRequestId({ id: req.id, action: 'accept' });
                                  acceptFriendRequest(req.id, {
                                    onSettled: () => setActioningFriendRequestId(null),
                                  });
                                }}
                                disabled={actioningFriendRequestId !== null}
                                title={t('common.accept', 'Accept')}
                              >
                                {actioningFriendRequestId !== null && actioningFriendRequestId.id === req.id && actioningFriendRequestId.action === 'accept'
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : <UserCheck className="h-3 w-3" />}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 w-7 p-0 border-red-200 text-red-600 hover:bg-red-50"
                                onClick={() => {
                                  setActioningFriendRequestId({ id: req.id, action: 'decline' });
                                  declineFriendRequest(req.id, {
                                    onSettled: () => setActioningFriendRequestId(null),
                                  });
                                }}
                                disabled={actioningFriendRequestId !== null}
                                title={t('common.decline', 'Decline')}
                              >
                                {actioningFriendRequestId !== null && actioningFriendRequestId.id === req.id && actioningFriendRequestId.action === 'decline'
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : <UserX className="h-3 w-3" />}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                                disabled={reportedUserIds.has(req.requesterId)}
                                title={reportedUserIds.has(req.requesterId) ? t('profile.userReported', 'User reported') : t('common.report', 'Report')}
                                onClick={() => {
                                  setReportingRequesterId(req.requesterId);
                                  setReportReason('spam');
                                  setReportDetails('');
                                  setReportDialogOpen(true);
                                }}
                              >
                                <Flag className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-2">{t('profile.noPendingFriendRequests', 'No pending friend requests')}</p>
                      )}
                    </div>

                    {/* Sent sub-section */}
                    <div className="space-y-2 border-t pt-3">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">{t('profile.sent', 'Sent')}</p>
                      {sentRequests.length > 0 ? (
                        sentRequests.map((req: any) => (
                          <div key={req.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg gap-2">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <Avatar className="h-8 w-8 shrink-0">
                                {req.addresseeProfilePicture ? (
                                  <img src={req.addresseeProfilePicture} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                ) : (
                                  <AvatarFallback className="text-xs">
                                    {(req.addresseeFullName || req.addresseeUsername || 'U').split(' ').map((n: string) => n[0]).join('')}
                                  </AvatarFallback>
                                )}
                              </Avatar>
                              <span className="text-sm font-medium truncate">{req.addresseeFullName || req.addresseeUsername}</span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs text-destructive hover:text-destructive hover:bg-destructive/10 shrink-0"
                              onClick={() => cancelFriendRequest(req.id)}
                              disabled={isCancelling}
                            >
                              {isCancelling ? <Loader2 className="h-3 w-3 animate-spin" /> : t('common.cancel', 'Cancel')}
                            </Button>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground text-center py-2">{t('profile.noSentFriendRequests', 'No sent friend requests')}</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Report User Dialog */}
            <Dialog open={reportDialogOpen} onOpenChange={(open) => { if (!open) { setReportDialogOpen(false); setReportingRequesterId(null); } }}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <Flag className="h-4 w-4 text-destructive" />
                    {t('profile.reportUser', 'Report User')}
                  </DialogTitle>
                  <DialogDescription>{t('profile.reportUserDesc', 'Help us understand what is wrong with this user.')}</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">{t('common.reason', 'Reason')}</Label>
                    <Select value={reportReason} onValueChange={setReportReason}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="spam">{t('report.spam', 'Spam')}</SelectItem>
                        <SelectItem value="inappropriate">{t('report.inappropriate', 'Inappropriate')}</SelectItem>
                        <SelectItem value="fake_account">{t('report.fakeAccount', 'Fake account')}</SelectItem>
                        <SelectItem value="other">{t('common.other', 'Other')}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">{t('common.details', 'Details')} ({t('common.optional', 'optional')})</Label>
                    <Textarea
                      placeholder={t('profile.reportDetailsPlaceholder', 'Add any additional details...')}
                      value={reportDetails}
                      onChange={(e) => setReportDetails(e.target.value)}
                      rows={3}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => { setReportDialogOpen(false); setReportingRequesterId(null); }}>
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={async () => {
                      if (!reportingRequesterId) return;
                      try {
                        const res = await apiRequest('POST', `/api/users/${reportingRequesterId}/report`, { reason: reportReason, details: reportDetails || undefined });
                        if (res.ok) {
                          setReportedUserIds(prev => new Set(prev).add(reportingRequesterId));
                          toast({ title: t('profile.userReported', 'User reported'), description: t('profile.userReportedDesc', 'Thank you for your report.') });
                        } else {
                          const data = await res.json().catch(() => ({}));
                          toast({ title: t('common.error', 'Error'), description: data.error || t('profile.reportFailed', 'Could not submit report.'), variant: 'destructive' });
                        }
                      } catch {
                        toast({ title: t('common.error', 'Error'), description: t('profile.reportFailed', 'Could not submit report.'), variant: 'destructive' });
                      } finally {
                        setReportDialogOpen(false);
                        setReportingRequesterId(null);
                      }
                    }}
                  >
                    {t('common.submit', 'Submit')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Event Invites */}
            {eventInvites.length > 0 && (
              <Card data-testid="event-invites-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <CalendarCheck className="h-6 w-6 text-emerald-500" />
                      <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                        {eventInvites.length}
                      </Badge>
                    </div>
                    <div>
                      <CardTitle className="text-lg">{t('profile.eventInvites', 'Event Invitations')}</CardTitle>
                      <CardDescription>{eventInvites.length} {t('orders.pending', 'pending')}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {eventInvites.map((invite: any) => (
                      <div key={invite.id} className="p-3 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-lg space-y-2" data-testid={`event-invite-${invite.id}`}>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm truncate max-w-[60%]">{invite.event?.title || 'Event Invitation'}</p>
                          <Badge variant="outline" className="text-emerald-600 border-emerald-400 text-xs shrink-0">Invited</Badge>
                        </div>
                        {invite.event?.startDate && (
                          <p className="text-xs text-muted-foreground">
                            {new Date(invite.event.startDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground">{t('profile.invitedBy', 'Invited by')}: {invite.inviterName}</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                            onClick={() => handleEventInviteResponse(invite.id, true)}
                            disabled={eventInviteResponseMutation.isPending}
                          >
                            {t('common.accept', 'Accept')}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handleEventInviteResponse(invite.id, false)}
                            disabled={eventInviteResponseMutation.isPending}
                          >
                            {t('common.decline', 'Decline')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Active Pool Shares */}
            <Card data-testid="pool-shares-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <Users className="h-6 w-6 text-primary" />
                      {poolInvites.length > 0 && (
                        <Badge className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs">
                          {poolInvites.length}
                        </Badge>
                      )}
                    </div>
                    <div>
                      <CardTitle className="text-lg">{t('profile.activePoolShares', 'Active Pool Shares')}</CardTitle>
                      <CardDescription>{activePools.length} active pools{poolInvites.length > 0 ? `, ${poolInvites.length} pending invite${poolInvites.length > 1 ? 's' : ''}` : ''}</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowPoolSharePopup(true)}>
                    {t('common.viewAll', 'View All')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingPools ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : activePools.length === 0 && poolInvites.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">{t('profile.noActivePools', 'No active pools')}</p>
                    <p className="text-xs mt-1">{t('profile.startPoolHint', 'Create a pool to split payments with friends!')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Pool Invites */}
                    {poolInvites.slice(0, 2).map((invite: any) => (
                      <div key={invite.id} className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg space-y-2" data-testid={`pool-invite-${invite.id}`}>
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{invite.business?.name || 'Pool Invitation'}</p>
                          <Badge variant="outline" className="text-yellow-600 border-yellow-400">Invited</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">From: {invite.inviterName}</p>
                        <div className="flex gap-2">
                          <Button size="sm" className="h-7 text-xs" onClick={() => handlePoolInviteResponse(invite.id, true)}>{t('common.accept', 'Accept')}</Button>
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => handlePoolInviteResponse(invite.id, false)}>{t('common.decline', 'Decline')}</Button>
                        </div>
                      </div>
                    ))}
                    {/* Active Pools */}
                    {activePools.slice(0, 2).map((pool: any) => {
                      const totalAmount = parseFloat(pool.totalAmount || '0');
                      const collectedAmount = parseFloat(pool.collectedAmount || '0');
                      const progress = totalAmount > 0 ? (collectedAmount / totalAmount) * 100 : 0;
                      return (
                        <div 
                          key={pool.id} 
                          className="p-3 bg-muted/50 rounded-lg space-y-2 cursor-pointer hover:bg-muted/70 transition-colors" 
                          data-testid={`pool-item-${pool.id}`}
                          onClick={() => {
                            setSelectedPool(pool);
                            setShowPoolDetailPopup(true);
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <p className="font-medium text-sm">{pool.customName || pool.business?.name || 'Pool Share'}</p>
                            <Badge>{pool.status === 'COLLECTING' ? 'Collecting' : 'Open'}</Badge>
                          </div>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{pool.participants?.length || 0} participant{(pool.participants?.length || 0) !== 1 ? 's' : ''}</span>
                            <span>${collectedAmount.toFixed(2)} / ${totalAmount.toFixed(2)}</span>
                          </div>
                          {totalAmount > 0 && <Progress value={progress} className="h-2" />}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Orders */}
            <Card data-testid="recent-orders-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ShoppingBag className="h-6 w-6 text-blue-500" />
                    <div>
                      <CardTitle className="text-lg">{t('profile.recentActivity', 'Recent Orders')}</CardTitle>
                      <CardDescription>{orders.length} {t('navigation.orders', 'orders')}</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/orders')}>
                    {t('profile.viewAllOrders', 'View All')}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingOrders ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : orders.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">{t('orders.noOrders', 'No orders yet')}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {orders.slice(0, 3).map((order: any, idx: number) => (
                      <div key={order.id || idx} className="p-3 bg-muted/50 rounded-lg" data-testid={`order-item-${idx}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium text-sm">{order.businessName || 'Order'}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              ${order.total?.toFixed(2) || '0.00'}
                            </p>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <Badge variant="outline">{order.status}</Badge>
                            {order.paymentStatus === 'PARTIAL' && (
                              <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 text-xs">
                                Partially refunded — ${parseFloat(order.refundAmount || '0').toFixed(2)}
                              </Badge>
                            )}
                            {order.paymentStatus === 'REFUNDED' && (
                              <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300 text-xs">
                                Refunded
                              </Badge>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-7 text-[10px] gap-1 px-2"
                              onClick={() => handleReorder(order)}
                            >
                              <Plus className="h-3 w-3" />
                              {t('orders.reorder', 'Reorder')}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Tickets */}
            {myWaitlistEntries.length > 0 && (
              <Card data-testid="waitlist-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Clock className="h-6 w-6 text-amber-500" />
                    <div>
                      <CardTitle className="text-lg">Waitlisted Events</CardTitle>
                      <CardDescription>{myWaitlistEntries.length} event{myWaitlistEntries.length !== 1 ? 's' : ''}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {myWaitlistEntries.map((entry: any) => (
                      <div key={entry.id} className="p-3 bg-muted/50 rounded-lg flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          {entry.event?.imageUrl ? (
                            <img src={entry.event.imageUrl} alt={entry.event.title} className="h-10 w-10 rounded object-cover flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          ) : (
                            <div className="h-10 w-10 rounded bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center flex-shrink-0">
                              <Clock className="h-5 w-5 text-amber-500" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-medium text-sm truncate">{entry.event?.title || 'Event'}</p>
                            {entry.event?.startDate && (
                              <p className="text-xs text-muted-foreground">{format(new Date(entry.event.startDate), 'PPP')}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <Badge variant={entry.status === 'NOTIFIED' ? 'default' : 'secondary'}>
                            {entry.status === 'NOTIFIED' ? 'Spot Available!' : `#${entry.displayPosition}`}
                          </Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                            onClick={() => leaveWaitlistMutation.mutate(entry.eventId)}
                            disabled={leaveWaitlistMutation.isPending}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* My Challenges */}
            <Card data-testid="challenges-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-6 w-6 text-yellow-500" />
                    <div>
                      <CardTitle className="text-lg">{t('events.challenges', 'My Challenges')}</CardTitle>
                      <CardDescription>{challenges.length} {challenges.length === 1 ? 'challenge' : 'challenges'}</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => navigate('/events?tab=challenges')}>
                    {t('common.browse', 'Browse')}
                  </Button>
                </div>
                {challenges.length > 0 && (
                  <div className="flex gap-1.5 mt-3 flex-wrap">
                    {(['ALL', 'ACTIVE', 'UPCOMING', 'COMPLETED'] as const).map((filter) => {
                      const count = filter === 'ALL' ? challenges.length
                        : filter === 'COMPLETED'
                          ? challenges.filter((c: any) => c.participationStatus === 'COMPLETED' || c.challengeStatus === 'COMPLETED').length
                          : challenges.filter((c: any) => c.challengeStatus === filter).length;
                      return (
                        <button
                          key={filter}
                          onClick={() => setChallengeFilter(filter)}
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors ${
                            challengeFilter === filter
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-muted text-muted-foreground hover:bg-muted/80'
                          }`}
                        >
                          {filter === 'ALL' ? 'All' : filter.charAt(0) + filter.slice(1).toLowerCase()}
                          {count > 0 ? ` (${count})` : ''}
                        </button>
                      );
                    })}
                  </div>
                )}
              </CardHeader>
              <CardContent>
                {loadingChallenges ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : (() => {
                  const filtered = challengeFilter === 'ALL' ? challenges
                    : challengeFilter === 'COMPLETED'
                      ? challenges.filter((c: any) => c.participationStatus === 'COMPLETED' || c.challengeStatus === 'COMPLETED')
                      : challenges.filter((c: any) => c.challengeStatus === challengeFilter);
                  const visible = challengesExpanded ? filtered : filtered.slice(0, 4);

                  if (filtered.length === 0) {
                    return (
                      <div className="text-center py-4 text-muted-foreground">
                        <Trophy className="h-8 w-8 mx-auto mb-2 opacity-30" />
                        <p className="text-sm">
                          {challengeFilter === 'ALL'
                            ? t('profile.noActiveChallenges', 'No challenges yet — join one to get started!')
                            : `No ${challengeFilter.toLowerCase()} challenges`}
                        </p>
                        {challengeFilter === 'ALL' && (
                          <Button size="sm" variant="link" className="mt-2" onClick={() => navigate('/events?tab=challenges')}>
                            Browse challenges
                          </Button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {visible.map((challenge: any, idx: number) => {
                          const progress = challenge.progress ?? 0;
                          const isCompleted = challenge.participationStatus === 'COMPLETED' || challenge.challengeStatus === 'COMPLETED';
                          const isUpcoming = challenge.challengeStatus === 'UPCOMING';
                          return (
                            <div
                              key={challenge.id || idx}
                              className="p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted/70 transition-colors"
                              data-testid={`challenge-item-${idx}`}
                              onClick={() => openChallengeDetails(challenge)}
                            >
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {challenge.type === 'PHOTO_CONTEST' ? <Camera className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   challenge.type === 'CHECK_IN' ? <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   challenge.type === 'PURCHASE_GOAL' ? <Target className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   challenge.type === 'TRIVIA' ? <Star className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   challenge.type === 'SOCIAL_SHARE' ? <Share2 className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   challenge.type === 'SCAVENGER_HUNT' ? <Gift className="h-3 w-3 shrink-0 text-muted-foreground" /> :
                                   <Trophy className="h-3 w-3 shrink-0 text-muted-foreground" />}
                                  <p className="font-medium text-sm leading-tight truncate">{challenge.title}</p>
                                </div>
                                <Badge
                                  variant={isCompleted ? 'default' : isUpcoming ? 'outline' : 'secondary'}
                                  className={`shrink-0 text-[10px] ${isCompleted ? 'bg-green-500 hover:bg-green-500' : isUpcoming ? 'border-blue-400 text-blue-600' : ''}`}
                                >
                                  {isCompleted ? 'Completed' : isUpcoming ? 'Upcoming' : 'Active'}
                                </Badge>
                              </div>
                              {challenge.description && (
                                <p className="text-[11px] text-muted-foreground line-clamp-1 mb-1">{challenge.description}</p>
                              )}
                              {!isUpcoming && (
                                <div className="mt-1 space-y-1">
                                  <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground">{t('profile.progress', 'Progress')}</span>
                                    <span>{progress}%</span>
                                  </div>
                                  <Progress value={progress} className="h-1.5" />
                                </div>
                              )}
                              <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground flex-wrap">
                                {challenge.prizeDescription && (
                                  <span className="flex items-center gap-1">
                                    <Trophy className="h-3 w-3 text-yellow-500" />
                                    {challenge.prizeDescription}
                                  </span>
                                )}
                                {challenge.endDate && !isCompleted && (
                                  <FlashSaleTimer endTime={challenge.endDate} variant="badge" icon={Trophy} hideOnExpire />
                                )}
                                {(challenge.currentParticipants ?? 0) > 0 && (
                                  <span className="flex items-center gap-1">
                                    <Users className="h-3 w-3" />
                                    {challenge.currentParticipants}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      {filtered.length > 4 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full mt-3"
                          onClick={() => setChallengesExpanded(!challengesExpanded)}
                        >
                          {challengesExpanded
                            ? <><ChevronUp className="h-4 w-4 mr-1" /> Show less</>
                            : <><ChevronDown className="h-4 w-4 mr-1" /> Show all {filtered.length} challenges</>
                          }
                        </Button>
                      )}
                    </>
                  );
                })()}
              </CardContent>
            </Card>

            {/* Upcoming Events */}
            <Card data-testid="addresses-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <MapPin className="h-6 w-6 text-orange-500" />
                    <div>
                      <CardTitle className="text-lg">{t('profile.deliveryAddresses', 'Delivery Addresses')}</CardTitle>
                      <CardDescription>{addresses.length} saved addresses</CardDescription>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => {
                      setSelectedAddress(null);
                      setShowAddressDialog(true);
                    }}
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {loadingAddresses ? (
                  <div className="space-y-2">
                    {[1, 2].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : addresses.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <p className="text-sm">{t('profile.noAddresses', 'No saved addresses')}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {addresses.map((address: any, idx: number) => (
                      <div key={address.id || idx} className="p-3 bg-muted/50 rounded-lg border border-transparent">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-sm">{address.nickname || 'Address'}</p>
                              {address.isDefault && (
                                <Badge variant="default" className="text-[10px] h-4 px-1 bg-orange-500">
                                  Default
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {address.addressLine1}
                              {address.addressLine2 && `, ${address.addressLine2}`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {address.city}{address.state ? `, ${address.state}` : ''} {address.postalCode}
                            </p>
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([address.addressLine1, address.addressLine2, address.city, address.postalCode].filter(Boolean).join(', '))}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MapPin className="h-3 w-3" />
                              {t('profile.viewOnMap', 'View on Map')}
                            </a>
                          </div>
                          <div className="flex items-center gap-1">
                            {!address.isDefault && (
                              <Button 
                                size="sm" 
                                variant="ghost" 
                                className="h-8 w-8 p-0"
                                onClick={() => setDefaultAddressMutation.mutate(address.id)}
                                disabled={setDefaultAddressMutation.isPending}
                                title="Set as default"
                              >
                                <Star className="h-4 w-4" />
                              </Button>
                            )}
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-8 w-8 p-0"
                              onClick={() => {
                                setSelectedAddress(address);
                                setShowAddressDialog(true);
                              }}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button 
                              size="sm" 
                              variant="ghost" 
                              className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                              onClick={() => deleteAddressMutation.mutate(address.id)}
                              disabled={deleteAddressMutation.isPending}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* My Tickets (confirmed ticket-based events) */}
            {confirmedEvents.length > 0 && (
              <Card data-testid="events-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Ticket className="h-6 w-6 text-green-500" />
                    <div>
                      <CardTitle className="text-lg">{t('profile.myTickets', 'My Tickets')}</CardTitle>
                      <CardDescription>{confirmedEvents.length} {t('profile.confirmedTickets', 'confirmed tickets')}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                    {confirmedEvents.map((event: any, idx: number) => {
                      const matchingTicket = tickets.find((tk: any) => tk.event?.id === event.id);
                      const isPast = event.startDate && new Date(event.startDate) <= new Date();
                      const attendeeCount = matchingTicket?.event?.attendeeCount ?? event.attendeeCount;
                      return (
                        <div
                          key={`event-${idx}`}
                          className={cn(
                            "p-3 rounded-lg cursor-pointer hover:bg-green-500/20 transition-colors flex items-center gap-3",
                            matchingTicket?.isGift && matchingTicket?.receiverId === user?.id
                              ? "bg-pink-50 dark:bg-pink-900/10 ring-2 ring-pink-500 dark:ring-pink-500"
                              : "bg-green-500/10"
                          )}
                          data-testid={`confirmed-event-${idx}`}
                          onClick={() => {
                            if (matchingTicket) {
                              setSelectedTicket(matchingTicket);
                              setShowTicketDetailPopup(true);
                            }
                          }}
                        >
                          {event.imageUrl && (
                            <img src={event.imageUrl} alt={event.title} className="h-10 w-10 rounded object-cover flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="font-medium text-sm truncate">{event.title}</p>
                              {matchingTicket?.status && (
                                <Badge
                                  className={getTicketStatusBadge(matchingTicket).className + " text-[10px] shrink-0"}
                                >
                                  {getTicketStatusBadge(matchingTicket).label}
                                </Badge>
                              )}
                            </div>
                            {event.startDate && (
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {format(new Date(event.startDate), 'MMM d, yyyy h:mm a')}
                              </p>
                            )}
                            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                              {!isPast && event.startDate && (
                                <>
                                  <FlashSaleTimer endTime={event.startDate} variant="badge" icon={Calendar} hideOnExpire />
                                  <CountdownTimer targetDate={event.startDate} />
                                </>
                              )}
                              {attendeeCount != null && attendeeCount > 0 && (
                                <span className="text-xs text-red-500 flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  {attendeeCount}
                                </span>
                              )}
                            </div>
                          </div>
                          <Ticket className="h-4 w-4 text-green-600 opacity-60 flex-shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* My Bookings */}
            {!isInBonaireUser && (
              <Card data-testid="bookings-card">
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <CalendarCheck className="h-6 w-6 text-teal-500" />
                    <div>
                      <CardTitle className="text-lg">{t('profile.myBookings', 'My Bookings')}</CardTitle>
                      <CardDescription>{upcomingBookings.length} {t('profile.upcomingBookings', 'upcoming')}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {upcomingBookings.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <CalendarCheck className="h-10 w-10 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">{t('profile.noBookings', 'No upcoming bookings')}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {upcomingBookings.slice(0, 3).map((booking: any, idx: number) => {
                        const bookingDate = new Date(booking.startTime || booking.bookingDate);
                        const isWithin12Hours = bookingDate.getTime() - Date.now() <= 12 * 60 * 60 * 1000;
                        return (
                          <div
                            key={`booking-${idx}`}
                            className={`p-3 rounded-lg border cursor-pointer transition-colors ${isWithin12Hours ? 'bg-teal-50 dark:bg-teal-900/20 border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/30' : 'bg-muted/50 border-transparent hover:bg-muted/70'}`}
                            data-testid={`upcoming-booking-${idx}`}
                            onClick={() => {
                              setSelectedBookingDetail(booking);
                              setShowBookingDetailDialog(true);
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <p className="font-medium text-sm">{booking.businessName || booking.serviceName || 'Booking'}</p>
                              <Badge variant={booking.status === 'CONFIRMED' ? 'default' : 'secondary'} className={booking.status === 'CONFIRMED' ? 'bg-teal-500 text-xs' : 'text-xs'}>
                                {booking.status}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {booking.serviceName && `${booking.serviceName} • `}
                              {format(bookingDate, 'MMM d, yyyy h:mm a')}
                            </p>
                            {bookingDate > new Date() && (
                              <CountdownTimer targetDate={bookingDate} className="mt-0.5" />
                            )}
                            {isWithin12Hours && (
                              <div className="mt-1 flex items-center gap-1 text-xs text-teal-600 dark:text-teal-400">
                                <Clock className="h-3 w-3" />
                                <span>{t('profile.comingUpSoon', 'Coming up soon!')}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* My Reviews Section */}
            {user && (
              <div data-testid="reviews-card">
                <MyReviewsSection 
                  userId={user.id} 
                  isOwnProfile={true}
                />
              </div>
            )}

            {/* Scan QR Code — consumer scanner */}
            {user && user.role === 'CUSTOMER' && (
              <Button
                variant="outline"
                className="w-full flex items-center gap-2 border-dashed"
                onClick={() => setShowQrScannerDialog(true)}
              >
                <ScanLine className="h-4 w-4 text-primary" />
                Scan a QR Code
              </Button>
            )}

            {/* Friend Circle */}
            <Card data-testid="friend-circle-card">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Users className="h-6 w-6 text-indigo-500" />
                    <div>
                      <CardTitle className="text-lg">Friend Circle</CardTitle>
                      <CardDescription>{friends.length} {friends.length === 1 ? 'friend' : 'friends'}</CardDescription>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => setShowAddFriendDialog(true)}>
                    <UserPlus className="h-4 w-4 mr-1" />
                    Add Friend
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {pendingRequests.length > 0 && (
                  <div className="mb-4">
                    <h3 className="text-sm font-semibold flex items-center gap-2 mb-2">
                      <UserPlus className="h-4 w-4 text-orange-500" />
                      Friend Requests ({pendingRequests.length})
                    </h3>
                    <FriendRequests />
                  </div>
                )}
                {isLoadingFriends ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : friends.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground">
                    <Users className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">{t('profile.noFriendsYet', 'No friends yet')}</p>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => setShowAddFriendDialog(true)}>
                      <UserPlus className="h-4 w-4 mr-1" />
                      Add Your First Friend
                    </Button>
                  </div>
                ) : (
                  <div>
                    <ScrollArea className="max-h-[340px]">
                      <div className="space-y-2 pr-2">
                        {friends.map((friend: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg" data-testid={`friend-item-${idx}`}>
                            <div className="flex items-center gap-2">
                              <Avatar className="h-8 w-8 cursor-pointer" onClick={() => navigate(`/profile/${friend.id}`)}>
                                <AvatarImage src={friend.profilePicture} />
                                <AvatarFallback className="text-xs">
                                  {friend.fullName?.[0]?.toUpperCase() || friend.username?.[0]?.toUpperCase() || 'U'}
                                </AvatarFallback>
                              </Avatar>
                              <span className="text-sm font-medium">{friend.fullName || friend.username}</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button size="sm" variant="ghost" onClick={() => navigate(`/messages?user=${friend.id}`)}>
                                <MessageSquare className="h-4 w-4" />
                              </Button>
                              <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleUnfriend(friend)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}
              </CardContent>
            </Card>

            <MyLoyaltyPrograms />

            {/* Universal Profile QR — one code for friends and businesses */}
            {user?.role === 'CUSTOMER' && (
              <Card className="border-dashed" data-testid="profile-qr-section">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base flex items-center gap-2">
                    <QrCode className="h-4 w-4" />
                    My Profile QR
                  </CardTitle>
                  <CardDescription className="text-xs">
                    For friends and businesses to find your profile
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col items-center gap-3">
                  {profileQrQuery.isLoading ? (
                    <div className="flex items-center justify-center w-[160px] h-[160px] bg-muted rounded-lg">
                      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                  ) : profileQrQuery.data?.profileQrToken ? (
                    <>
                      <button
                        onClick={() => setShowQrExpanded(true)}
                        className="p-3 bg-white rounded-lg shadow-sm border cursor-pointer hover:shadow-md transition-shadow relative group"
                        data-testid="qr-code-expand-button"
                      >
                        <QRCodeSVG
                          id="profile-qr-svg"
                          value={profileQrQuery.data.profileQrToken}
                          size={160}
                          level="H"
                        />
                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/5 rounded-lg">
                          <Maximize2 className="h-6 w-6 text-gray-600" />
                        </div>
                      </button>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={handleDownloadQr} data-testid="qr-download-button">
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setShowRegenerateConfirm(true)}
                          data-testid="qr-regenerate-button"
                        >
                          <RefreshCw className="h-4 w-4 mr-1" />
                          Regenerate
                        </Button>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">Failed to load QR code</p>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Consumer QR Scanner Dialog */}
            <Dialog open={showQrScannerDialog} onOpenChange={setShowQrScannerDialog}>
              <DialogContent className="max-w-md p-4">
                <DialogHeader className="pb-2">
                  <DialogTitle className="flex items-center gap-2 text-base">
                    <ScanLine className="h-5 w-5 text-primary" />
                    Scan QR Code
                  </DialogTitle>
                  <p className="text-sm text-muted-foreground">
                    Point the camera at any inBonaire QR code — event tickets open the event page.
                  </p>
                </DialogHeader>
                <QRScanner
                  onClose={() => setShowQrScannerDialog(false)}
                  showFeedback={true}
                  onEventTicketScanned={(eventId, eventTitle) => {
                    setShowQrScannerDialog(false);
                    navigate(`/events?highlight=${eventId}`);
                  }}
                  onScanSuccess={() => {
                    setTimeout(() => setShowQrScannerDialog(false), 2000);
                  }}
                />
              </DialogContent>
            </Dialog>

            {/* My Work — schedule, leave balance, and bookings for staff members */}
            <EmployeeTimeOffSection />
          </TabsContent>

          {/* TAB 2: MY PROFILE (Personal Info + Favorites + Wishlist + Challenges + Events) */}
          <TabsContent value="myprofile" className="space-y-6">
            {/* Profile View with Banner (X.com style) */}
            <Card className="overflow-hidden">
              <ProfileView
                userId={user?.id || 0}
                displayName={(user as any)?.displayName || user?.fullName || null}
                fullName={user?.fullName || null}
                email={user?.email || null}
                phoneNumber={(user as any)?.phoneNumber || (user as any)?.phone || null}
                username={user?.username || ''}
                profilePicture={user?.profilePicture || null}
                bannerImage={(user as any)?.bannerImage || null}
                bio={(user as any)?.bio || null}
                dateOfBirth={(user as any)?.dateOfBirth || null}
                shareBirthday={(user as any)?.shareBirthday !== false}
                isOwner={true}
                onProfileUpdate={() => queryClient.invalidateQueries({ queryKey: ['/api/user'] })}
              />
            </Card>

            {/* inBonaire Hero Video — at the top, before listings */}
            {isInBonaireUser && (
              <InBonaireHeroVideo isOwner={true} />
            )}

            {/* My Listings — shown only for business account users */}
            {myBusinessData?.business && (() => {
              const business = myBusinessData.business;
              const listingTitle =
                myBusinessType === 'RESTAURANT' ? t('profile.myMenu', 'My Menu') :
                myBusinessType === 'SERVICE' ? t('profile.myServices', 'My Services') :
                t('profile.myProducts', 'My Products');
              const rawListings =
                myBusinessType === 'RESTAURANT' ? myMenuItems :
                myBusinessType === 'SERVICE' ? myServices :
                myProducts;
              const listings = rawListings.filter((item: any) =>
                item.isActive !== false && item.status !== 'INACTIVE' && item.status !== 'inactive'
              );
              const isLoadingListings =
                myBusinessType === 'RESTAURANT' ? loadingMenuItems :
                myBusinessType === 'SERVICE' ? loadingServices :
                loadingProducts;

              return (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Store className="h-5 w-5 text-primary" />
                        <div>
                          <CardTitle className="text-lg">{listingTitle}</CardTitle>
                          <p className="text-sm text-muted-foreground">{business.name}</p>
                        </div>
                        <Badge variant="secondary">{listings.length}</Badge>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate('/business-profile')}
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        {t('profile.manageBusiness', 'Manage')}
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {isLoadingListings ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {[1, 2, 3].map((i) => (
                          <Skeleton key={i} className="h-32 w-full rounded-lg" />
                        ))}
                      </div>
                    ) : listings.length === 0 ? (
                      <div className="text-center py-6 text-muted-foreground">
                        <Store className="h-10 w-10 mx-auto mb-2 opacity-20" />
                        <p className="text-sm font-medium">{t('profile.noListingsYet', 'No listings yet')}</p>
                        <p className="text-xs mt-1">{t('profile.addListingsPrompt', 'Visit your business profile to add some.')}</p>
                        <Button
                          size="sm"
                          variant="link"
                          className="mt-2"
                          onClick={() => navigate('/business-profile')}
                        >
                          {t('profile.viewBusinessProfile', 'View Business Profile')}
                        </Button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {listings.map((item: any) => (
                          <div
                            key={item.id}
                            className="flex flex-col rounded-lg border bg-muted/30 overflow-hidden hover:bg-muted/50 transition-colors"
                          >
                            <div className="h-24 bg-muted flex items-center justify-center overflow-hidden">
                              {item.imageUrl || item.image ? (
                                <img
                                  src={item.imageUrl || item.image}
                                  alt={item.name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    const parent = e.currentTarget.parentElement;
                                    if (parent) {
                                      const fallback = parent.querySelector('.listing-icon-fallback') as HTMLElement;
                                      if (fallback) fallback.style.display = 'flex';
                                    }
                                  }}
                                />
                              ) : null}
                              <div
                                className={cn(
                                  "listing-icon-fallback items-center justify-center w-full h-full text-muted-foreground",
                                  item.imageUrl || item.image ? "hidden" : "flex"
                                )}
                              >
                                <Store className="h-8 w-8 opacity-30" />
                              </div>
                            </div>
                            <div className="p-2 flex flex-col gap-0.5">
                              <p className="font-medium text-xs truncate">{item.name}</p>
                              {(item.price !== undefined && item.price !== null) && (
                                <p className="text-xs text-primary font-semibold">
                                  ${typeof item.price === 'number' ? item.price.toFixed(2) : item.price}
                                </p>
                              )}
                              {item.description && (
                                <p className="text-xs text-muted-foreground line-clamp-2">{item.description}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

            {/* Favorites */}
            {!isInBonaireUser && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Heart className="h-5 w-5 text-red-500" />
                    <CardTitle className="text-lg">{t('profile.favorites', 'Favorites')}</CardTitle>
                    <Badge variant="secondary">{favorites.length}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loadingFavorites ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : favorites.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <Heart className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">{t('favorites.noFavorites', 'No favorites yet')}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {favorites.map((fav: any, idx: number) => (
                      <div 
                        key={idx} 
                        className="flex items-center justify-between p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors" 
                        data-testid={`favorite-${idx}`}
                        onClick={() => navigate(`/business/${fav.id}`)}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                            {fav.imageUrl ? (
                              <img
                                src={fav.imageUrl}
                                alt={fav.name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                  const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
                                  if (fallback) (fallback as HTMLElement).style.display = 'flex';
                                }}
                              />
                            ) : null}
                            <div className={cn(
                              "fallback-icon items-center justify-center w-full h-full bg-muted text-muted-foreground",
                              fav.imageUrl ? "hidden" : "flex"
                            )}>
                              <Store className="h-6 w-6" />
                            </div>
                          </div>
                          <div>
                            <p className="font-medium text-sm">{fav.name || 'Business'}</p>
                            <div className="flex items-center gap-1 mt-1">
                              <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                              <span className="text-xs text-muted-foreground">{fav.avgRating ? Number(fav.avgRating).toFixed(1) : 'N/A'}</span>
                            </div>
                            {fav.categories?.[0] && (
                              <p className="text-xs text-muted-foreground">{fav.categories[0]}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            onClick={(e) => { e.stopPropagation(); navigate(`/business/${fav.id}`); }}
                            data-testid={`button-view-business-${idx}`}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Button>
                          <Button 
                            size="sm" 
                            variant="ghost" 
                            className="text-destructive hover:text-destructive"
                            onClick={(e) => { e.stopPropagation(); removeFavoriteMutation.mutate(fav.id); }}
                            data-testid={`button-remove-favorite-${idx}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
            )}

            {/* Wishlist */}
            {!isInBonaireUser && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Star className="h-5 w-5 text-yellow-500" />
                    <CardTitle className="text-lg">{t('navigation.wishlist', 'Wishlist')}</CardTitle>
                    <Badge variant="secondary">{wishlistItems.length}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {loadingWishlist ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : wishlistItems.length === 0 ? (
                  <div className="text-center py-4 text-muted-foreground">
                    <Star className="h-10 w-10 mx-auto mb-2 opacity-20" />
                    <p className="text-sm">{t('profile.noWishlistItems', 'No wishlist items yet')}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(() => {
                      // Group items by businessId, sorted by business name then item name
                      const grouped = (wishlistItems as any[]).reduce(
                        (acc: Record<string, { businessId: number | null; businessName: string; businessLogoUrl: string | null; items: any[] }>, item: any) => {
                          const key = item.businessId != null ? String(item.businessId) : '__other__';
                          if (!acc[key]) {
                            acc[key] = {
                              businessId: item.businessId ?? null,
                              businessName: item.businessName || (item.businessId ? `Store #${item.businessId}` : t('profile.otherItems', 'Other')),
                              businessLogoUrl: item.businessLogoUrl ?? null,
                              items: [],
                            };
                          }
                          acc[key].items.push(item);
                          return acc;
                        },
                        {}
                      );

                      type WishlistGroup = { businessId: number | null; businessName: string; businessLogoUrl: string | null; items: any[] };
                      const sortedGroups = (Object.values(grouped) as WishlistGroup[]).sort((a, b) =>
                        a.businessName.localeCompare(b.businessName)
                      );

                      return sortedGroups.map((group) => (
                        <div key={group.businessId ?? '__other__'} className="space-y-1">
                          {/* Store header */}
                          <div className="flex items-center gap-2 py-1 px-1">
                            <div className="w-7 h-7 rounded-full bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                              {group.businessLogoUrl ? (
                                <img
                                  src={group.businessLogoUrl}
                                  alt={group.businessName}
                                  className="w-full h-full object-cover"
                                  onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                              ) : (
                                <Store className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide truncate">
                              {group.businessName}
                            </span>
                            <Badge variant="secondary" className="ml-auto text-xs shrink-0">{group.items.length}</Badge>
                          </div>

                          {/* Items under this store */}
                          <div className="space-y-1 pl-1">
                            {group.items.map((item: any) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors"
                                data-testid={`wishlist-${item.id}`}
                                onClick={() => openWishlistDetails(item)}
                              >
                                <div className="w-12 h-12 rounded bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                                  {item.itemImageUrl ? (
                                    <img
                                      src={item.itemImageUrl}
                                      alt={item.itemName}
                                      className="w-full h-full object-cover"
                                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                    />
                                  ) : (
                                    <ShoppingBag className="h-5 w-5 text-muted-foreground" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm truncate">{item.itemName}</p>
                                  <p className="text-xs text-muted-foreground">{item.itemType || ''}</p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {item.itemPrice != null && (
                                    <p className="text-sm font-medium text-primary">${Number(item.itemPrice).toFixed(2)}</p>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive hover:text-destructive"
                                    onClick={(e) => { e.stopPropagation(); removeWishlistMutation.mutate(item.id); }}
                                    data-testid={`button-remove-wishlist-${item.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </CardContent>
            </Card>
            )}

            {/* Challenges Section — InBonaire sees created challenges in a grid; others see joined challenges */}
            {isInBonaireUser ? (
              (loadingInBonaireChallenges || inBonaireChallenges.length > 0) && (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <Trophy className="h-5 w-5 text-yellow-500" />
                      <CardTitle className="text-lg">{t('events.challenges', 'Challenges')}</CardTitle>
                      {!loadingInBonaireChallenges && <Badge variant="secondary">{inBonaireChallenges.length}</Badge>}
                    </div>
                    <CardDescription>Challenges created by inBonaire</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loadingInBonaireChallenges ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40 w-full rounded-lg" />)}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {inBonaireChallenges.slice(0, 12).map((challenge: any, idx: number) => {
                          const statusColor: Record<string, string> = {
                            ACTIVE: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                            UPCOMING: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
                            COMPLETED: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
                            DRAFT: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
                            CANCELLED: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                          };
                          const status = challenge.status || 'DRAFT';
                          const startDate = challenge.startDate ? new Date(challenge.startDate) : null;
                          const endDate = challenge.endDate ? new Date(challenge.endDate) : null;
                          return (
                            <div
                              key={challenge.id || idx}
                              className="flex flex-col rounded-lg border bg-muted/30 overflow-hidden hover:bg-muted/50 transition-colors"
                              data-testid={`inbonaire-challenge-${idx}`}
                            >
                              <div className="h-24 bg-muted flex items-center justify-center overflow-hidden relative">
                                {challenge.imageUrl ? (
                                  <img
                                    src={challenge.imageUrl}
                                    alt={challenge.title}
                                    className="w-full h-full object-cover"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                  />
                                ) : (
                                  <Trophy className="h-8 w-8 text-muted-foreground opacity-30" />
                                )}
                                <span className={cn('absolute top-1.5 right-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full', statusColor[status] || statusColor.DRAFT)}>
                                  {status}
                                </span>
                              </div>
                              <div className="p-2 flex flex-col gap-1 flex-1">
                                <p className="font-medium text-xs truncate leading-tight">{challenge.title}</p>
                                {challenge.type && (
                                  <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 w-fit">{challenge.type.replace(/_/g, ' ')}</Badge>
                                )}
                                {startDate && endDate && (
                                  <p className="text-[10px] text-muted-foreground">
                                    {format(startDate, 'MMM d')} – {format(endDate, 'MMM d, yyyy')}
                                  </p>
                                )}
                                {challenge.currentParticipants !== undefined && (
                                  <p className="text-[10px] text-muted-foreground">
                                    {challenge.currentParticipants}{challenge.maxParticipants ? `/${challenge.maxParticipants}` : ''} participants
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Trophy className="h-5 w-5 text-yellow-500" />
                    <CardTitle className="text-lg">{t('events.challenges', 'Challenges')}</CardTitle>
                    <Badge variant="secondary">{challenges.length}</Badge>
                  </div>
                </CardHeader>
                <CardContent>
                  {loadingChallenges ? (
                    <Skeleton className="h-24 w-full" />
                  ) : challenges.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <p className="text-sm">{t('profile.noChallengesJoined', 'No challenges joined')}</p>
                    </div>
                  ) : (() => {
                    const activeChallenges = challenges.filter((c: any) => {
                      const progress = c.progress ?? c.progressPercentage ?? 0;
                      return progress < 100 && c.participationStatus !== 'COMPLETED';
                    });
                    const completedChallenges = challenges.filter((c: any) => {
                      const progress = c.progress ?? c.progressPercentage ?? 0;
                      return progress >= 100 || c.participationStatus === 'COMPLETED';
                    });
                    return (
                      <div className="space-y-4">
                        {activeChallenges.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Active</p>
                            {activeChallenges.map((challenge: any, idx: number) => {
                              const progress = challenge.progress ?? challenge.progressPercentage ?? 0;
                              const totalSteps = challenge.steps?.length || challenge.totalSteps || 0;
                              const completedSteps = challenge.userProgress?.completedSteps?.length ?? challenge.completedSteps ?? 0;
                              return (
                                <div 
                                  key={challenge.id || idx} 
                                  className="p-3 bg-muted/50 rounded-lg hover:bg-muted/70 cursor-pointer transition-colors" 
                                  data-testid={`my-challenge-${idx}`}
                                  onClick={() => openChallengeDetails(challenge)}
                                >
                                  <div className="flex items-center justify-between mb-2">
                                    <p className="font-medium text-sm">{challenge.title}</p>
                                    <div className="flex items-center gap-2">
                                      <Badge variant="secondary">In Progress</Badge>
                                      <Button 
                                        size="sm" 
                                        variant="ghost" 
                                        className="text-destructive hover:text-destructive h-7 w-7 p-0"
                                        onClick={(e) => { e.stopPropagation(); leaveChallengeMutation.mutate(challenge.id); }}
                                        data-testid={`button-leave-challenge-${idx}`}
                                      >
                                        <XCircle className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  </div>
                                  <Progress value={progress} className="h-2" />
                                  <p className="text-xs text-muted-foreground mt-1 flex items-center justify-between">
                                    <span>{challenge.businessName || ''}</span>
                                    <span>{totalSteps > 0 ? `${completedSteps}/${totalSteps} steps` : `${progress}%`}</span>
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        {completedChallenges.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Completed</p>
                            {completedChallenges.map((challenge: any, idx: number) => (
                              <div 
                                key={challenge.id || idx} 
                                className="p-3 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-800 rounded-lg hover:bg-green-100 dark:hover:bg-green-950/50 cursor-pointer transition-colors" 
                                data-testid={`my-challenge-completed-${idx}`}
                                onClick={() => openChallengeDetails(challenge)}
                              >
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Trophy className="h-4 w-4 text-yellow-500" />
                                    <p className="font-medium text-sm">{challenge.title}</p>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <Badge className="bg-green-500 text-white text-xs">Completed</Badge>
                                    <Button 
                                      size="sm" 
                                      variant="ghost" 
                                      className="text-muted-foreground hover:text-destructive h-7 w-7 p-0"
                                      onClick={(e) => { e.stopPropagation(); leaveChallengeMutation.mutate(challenge.id); }}
                                      data-testid={`button-dismiss-challenge-${idx}`}
                                      title="Dismiss"
                                    >
                                      <XCircle className="h-4 w-4" />
                                    </Button>
                                  </div>
                                </div>
                                {challenge.businessName && (
                                  <p className="text-xs text-muted-foreground mt-1">{challenge.businessName}</p>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>
            )}

            {/* Confirmed Events Section — InBonaire sees created events in a grid; others see purchased ticket events */}
            {isInBonaireUser ? (
              (loadingInBonaireEvents || inBonaireEvents.length > 0) && (
                <Card>
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-5 w-5 text-teal-500" />
                      <CardTitle className="text-lg">Events</CardTitle>
                      {!loadingInBonaireEvents && <Badge variant="secondary">{inBonaireEvents.length}</Badge>}
                    </div>
                    <CardDescription>Events created by inBonaire</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {loadingInBonaireEvents ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-40 w-full rounded-lg" />)}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                        {inBonaireEvents.slice(0, 12).map((event: any, idx: number) => {
                          const eventStatus = event.status || 'active';
                          const statusColor: Record<string, string> = {
                            active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
                            upcoming: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
                            completed: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
                            cancelled: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
                            inactive: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
                          };
                          return (
                            <div
                              key={event.id || idx}
                              className="flex flex-col rounded-lg border bg-muted/30 overflow-hidden hover:bg-muted/50 transition-colors"
                              data-testid={`inbonaire-event-${idx}`}
                            >
                              <div className="h-24 bg-muted flex items-center justify-center overflow-hidden relative">
                                {event.imageUrl ? (
                                  <img
                                    src={event.imageUrl}
                                    alt={event.title}
                                    className="w-full h-full object-cover"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                  />
                                ) : (
                                  <Calendar className="h-8 w-8 text-muted-foreground opacity-30" />
                                )}
                                <span className={cn('absolute top-1.5 right-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full capitalize', statusColor[eventStatus] || statusColor.active)}>
                                  {eventStatus}
                                </span>
                              </div>
                              <div className="p-2 flex flex-col gap-1 flex-1">
                                <p className="font-medium text-xs truncate leading-tight">{event.title}</p>
                                {event.startDate && (
                                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                    <Calendar className="h-2.5 w-2.5 flex-shrink-0" />
                                    <span>{format(new Date(event.startDate), 'MMM d, yyyy')}</span>
                                  </div>
                                )}
                                {event.location && (
                                  <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                    <MapPin className="h-2.5 w-2.5 flex-shrink-0" />
                                    <span className="truncate">{event.location}</span>
                                  </div>
                                )}
                                <div className="flex items-center justify-between gap-1">
                                  {event.price !== undefined && event.price !== null && (
                                    <p className="text-[10px] font-semibold text-primary">
                                      {Number(event.price) === 0 ? 'Free' : `$${Number(event.price).toFixed(2)}`}
                                    </p>
                                  )}
                                  {event.ticketsAvailable === false ? (
                                    <span className="text-[10px] text-red-600 font-medium">Sold Out</span>
                                  ) : (
                                    <span className="text-[10px] text-green-600 font-medium">Tickets</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-green-500" />
                    <CardTitle className="text-lg">{t('events.upcomingEvents', 'Confirmed Events')}</CardTitle>
                    <Badge variant="secondary">{confirmedEvents.length}</Badge>
                  </div>
                  <CardDescription>{t('profile.onlyPurchasedTickets', 'Only shows events with purchased tickets')}</CardDescription>
                </CardHeader>
                <CardContent>
                  {confirmedEvents.length === 0 ? (
                    <div className="text-center py-4 text-muted-foreground">
                      <p className="text-sm">{t('profile.noConfirmedEvents', 'No confirmed events')}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {confirmedEvents.map((event: any, idx: number) => {
                        const matchingTicket = tickets.find((t: any) => t.event?.id === event.id);
                        return (
                          <div
                            key={idx}
                            className={cn(
                              "p-3 rounded-lg cursor-pointer hover:bg-green-500/20 transition-colors",
                              matchingTicket?.isGift && matchingTicket?.receiverId === user?.id
                                ? "bg-pink-50 dark:bg-pink-900/10 ring-2 ring-pink-500 dark:ring-pink-500"
                                : "bg-green-500/10"
                            )}
                            data-testid={`my-event-${idx}`}
                            onClick={() => {
                              if (matchingTicket) {
                                setSelectedTicket(matchingTicket);
                                setShowTicketDetailPopup(true);
                              }
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <p className="font-medium text-sm">{event.title}</p>
                              <Ticket className="h-4 w-4 text-green-600 opacity-60" />
                            </div>
                            {event.startDate && (
                              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                <span>{format(new Date(event.startDate), 'MMM d, yyyy')}</span>
                                <Clock className="h-3 w-3 ml-2" />
                                <span>{format(new Date(event.startDate), 'h:mm a')}</span>
                              </div>
                            )}
                            {event.location && (
                              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                                <MapPin className="h-3 w-3" />
                                <span>{event.location}</span>
                              </div>
                            )}
                            {event.startDate && new Date(event.startDate) > new Date() && (
                              <div className="mt-1">
                                <FlashSaleTimer endTime={event.startDate} variant="badge" icon={Calendar} hideOnExpire />
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* inBonaire Media — after events */}
            {isInBonaireUser && (
              <InBonaireMedia isOwner={true} />
            )}

            {/* My Work moved to the Dashboard tab */}

            {/* inBonaire Feedback — at the bottom */}
            {isInBonaireUser && (
              <InBonaireFeedbackForm currentUser={user} />
            )}
          </TabsContent>

          {/* SETTINGS */}
          <TabsContent value="settings" className="space-y-6">
            {/* Email verification banner for unverified accounts */}
            {user && !user.emailVerified && (
              <EmailVerificationCard email={user.email ?? ''} />
            )}

            {/* Profile Visibility */}
            <Card>
              <CardHeader>
                <CardTitle>{t('settings.profileVisibility', 'Profile Visibility')}</CardTitle>
                <CardDescription>{t('profile.controlVisibility', 'Control who can find and view your profile')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant={profileVisibility === 'PUBLIC' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'PUBLIC')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-public"
                  >
                    <Globe className="h-5 w-5" />
                    <span className="text-xs">{t('settings.public', 'Public')}</span>
                  </Button>
                  <Button
                    variant={profileVisibility === 'FRIENDS_ONLY' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'FRIENDS_ONLY')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-friends"
                  >
                    <Users className="h-5 w-5" />
                    <span className="text-xs">{t('settings.friendsOnly', 'Friends Only')}</span>
                  </Button>
                  <Button
                    variant={profileVisibility === 'PRIVATE' ? 'default' : 'outline'}
                    onClick={() => handlePrivacyChange('visibility', 'PRIVATE')}
                    className="flex flex-col items-center gap-1 h-auto py-3"
                    data-testid="button-visibility-private"
                  >
                    <Lock className="h-5 w-5" />
                    <span className="text-xs">{t('settings.private', 'Private')}</span>
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {profileVisibility === 'PUBLIC' && t('profile.visibilityPublicDesc', 'Anyone can find and view your profile')}
                  {profileVisibility === 'FRIENDS_ONLY' && t('profile.visibilityFriendsDesc', 'Only friends can view your profile')}
                  {profileVisibility === 'PRIVATE' && t('profile.visibilityPrivateDesc', 'No one can view your profile except you')}
                </p>
              </CardContent>
            </Card>

            {/* Privacy Settings Section */}
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.privacySettings', 'Privacy Settings')}</CardTitle>
                <CardDescription>{t('profile.managePrivacyDesc', 'Choose what information you share with others')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>{t('profile.shareFavorites', 'Share Favorites')}</Label>
                    <p className="text-xs text-muted-foreground">{t('profile.shareFavoritesDesc', 'Allow friends to see your favorite businesses')}</p>
                  </div>
                  <Switch 
                    checked={showFavorites} 
                    onCheckedChange={(checked) => handlePrivacyChange('favorites', checked)} 
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>{t('profile.shareWishlist', 'Share Wishlist')}</Label>
                    <p className="text-xs text-muted-foreground">{t('profile.shareWishlistDesc', 'Allow friends to see items on your wishlist')}</p>
                  </div>
                  <Switch 
                    checked={showWishlist} 
                    onCheckedChange={(checked) => handlePrivacyChange('wishlist', checked)} 
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>{t('profile.allowGifts', 'Allow Gifts')}</Label>
                    <p className="text-xs text-muted-foreground">{t('profile.allowGiftsDesc', 'Allow friends to send you gifts and invites')}</p>
                  </div>
                  <Switch 
                    checked={allowGifts} 
                    onCheckedChange={(checked) => handlePrivacyChange('gifts', checked)} 
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>{t('profile.shareChallenges', 'Share Challenges')}</Label>
                    <p className="text-xs text-muted-foreground">{t('profile.shareChallengesDesc', 'Allow friends to see your challenge progress')}</p>
                  </div>
                  <Switch 
                    checked={showChallenges} 
                    onCheckedChange={(checked) => handlePrivacyChange('challenges', checked)} 
                  />
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label>{t('profile.shareEvents', 'Share Confirmed Events')}</Label>
                    <p className="text-xs text-muted-foreground">{t('profile.shareEventsDesc', 'Allow friends to see events you are attending')}</p>
                  </div>
                  <Switch 
                    checked={showConfirmedEvents} 
                    onCheckedChange={(checked) => handlePrivacyChange('events', checked)} 
                  />
                </div>
              </CardContent>
            </Card>

            {/* Language Settings */}
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.language', 'Language')}</CardTitle>
                <CardDescription>{t('profile.chooseLanguage', 'Choose your preferred language')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Select value={currentLanguage} onValueChange={(lang: any) => setLanguage(lang)}>
                  <SelectTrigger className="w-full" data-testid="select-language">
                    <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4" />
                      <SelectValue placeholder={t('settings.locationSettings', 'Language Settings')} />
                    </div>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="nl">Nederlands</SelectItem>
                    <SelectItem value="es">Español</SelectItem>
                    <SelectItem value="pap">Papiamento</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Notifications */}
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.notifications', 'Notifications')}</CardTitle>
                <CardDescription>{t('profile.manageNotifications', 'Manage your notification preferences')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => navigate('/settings/notifications')}
                  data-testid="button-notification-settings"
                >
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4" />
                    <span>{t('settings.notificationSettings', 'Notification Settings')}</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>
              </CardContent>
            </Card>

            {/* Plans & Pricing */}
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.plansAndPricing', 'Plans & Pricing')}</CardTitle>
                <CardDescription>{t('profile.plansAndPricingDesc', 'View subscription plans and compare pricing options')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => navigate('/pricing')}
                  data-testid="button-pricing"
                >
                  <div className="flex items-center gap-2">
                    <Tag className="h-4 w-4" />
                    <span>{t('profile.viewPlansAndPricing', 'View Plans & Pricing')}</span>
                  </div>
                  <span className="text-primary">→</span>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LifeBuoy className="h-5 w-5" />
                  {t('profile.help', 'Help & Support')}
                </CardTitle>
                <CardDescription>{t('profile.submitOrViewTickets', 'Submit a support ticket or view your existing tickets')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <KnowledgeBaseSection />
                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={() => setShowSupportDialog(true)}
                  data-testid="button-submit-ticket"
                >
                  <HelpCircle className="mr-2 h-4 w-4" />
                  {t('profile.submitSupportTicket', 'Submit Support Ticket')}
                </Button>

                {loadingSupportTickets ? (
                  <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-12 w-full" />
                  </div>
                ) : supportTickets.length > 0 ? (
                  <div className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">{t('profile.tickets', 'My Tickets')}</h4>
                    {supportTickets.map((ticket: any) => (
                      <div 
                        key={ticket.id} 
                        className="flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-accent transition-colors"
                        onClick={() => {
                          setSelectedTicket(ticket);
                          setShowTicketConversationDialog(true);
                        }}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{ticket.subject || ticket.message?.substring(0, 50)}</p>
                          <p className="text-xs text-muted-foreground">
                            {ticket.category && <span className="mr-2">{ticket.category}</span>}
                            {ticket.createdAt && format(new Date(ticket.createdAt), 'MMM d, yyyy')}
                          </p>
                        </div>
                        <Badge variant={
                          ticket.status === 'OPEN' ? 'default' :
                          ticket.status === 'IN_PROGRESS' ? 'secondary' :
                          ticket.status === 'RESOLVED' ? 'outline' :
                          'destructive'
                        }>
                          {ticket.status === 'IN_PROGRESS' ? 'In Progress' : ticket.status?.charAt(0) + ticket.status?.slice(1).toLowerCase()}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-2">{t('profile.noTicketsSubmitted', 'No tickets submitted yet')}</p>
                )}
              </CardContent>
            </Card>

            <Dialog open={showSupportDialog} onOpenChange={setShowSupportDialog}>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>{t('profile.submitSupportTicket', 'Submit Support Ticket')}</DialogTitle>
                  <DialogDescription>{t('profile.supportTicketDesc', "Describe your issue and we'll get back to you as soon as possible.")}</DialogDescription>
                </DialogHeader>
                <AgentAvailabilityBadge />
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="ticket-subject">{t('profile.subject', 'Subject')}</Label>
                    <Input
                      id="ticket-subject"
                      placeholder="Brief description of your issue"
                      value={ticketSubject}
                      onChange={(e) => setTicketSubject(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ticket-category">{t('profile.category', 'Category')}</Label>
                    <Select value={ticketCategory} onValueChange={setTicketCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GENERAL">General</SelectItem>
                        <SelectItem value="ORDERS">Orders</SelectItem>
                        <SelectItem value="PAYMENTS">Payments</SelectItem>
                        <SelectItem value="ACCOUNT">Account</SelectItem>
                        <SelectItem value="BUSINESSES">Businesses</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ticket-message">{t('navigation.messages', 'Message')}</Label>
                    <Textarea
                      id="ticket-message"
                      placeholder="Describe your issue in detail..."
                      rows={4}
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      maxLength={500}
                    />
                    <p className="text-xs text-muted-foreground text-right">{ticketMessage.length}/500</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t('support.attachPhoto', 'Attach Photo')} <span className="text-muted-foreground font-normal">{t('common.optional', '(optional)')}</span></Label>
                    <input
                      ref={ticketNewAttachmentInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleNewTicketAttachmentUpload}
                    />
                    {ticketNewAttachmentUrl ? (
                      <div className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg border">
                        <img
                          src={ticketNewAttachmentUrl}
                          alt="attachment preview"
                          className="h-14 w-14 object-cover rounded"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                        <p className="text-xs text-muted-foreground flex-1 truncate">{t('support.photoReadyToSend', 'Photo ready to send')}</p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-destructive hover:text-destructive/80"
                          onClick={() => setTicketNewAttachmentUrl('')}
                        >
                          <XCircle className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => ticketNewAttachmentInputRef.current?.click()}
                        disabled={isUploadingNewTicketAttachment}
                        className="w-full"
                      >
                        {isUploadingNewTicketAttachment
                          ? <Loader2 className="h-4 w-4 animate-spin mr-2" />
                          : <Camera className="h-4 w-4 mr-2" />}
                        {isUploadingNewTicketAttachment
                          ? t('common.uploading', 'Uploading...')
                          : t('support.attachPhoto', 'Attach a photo')}
                      </Button>
                    )}
                  </div>
                </div>
                <DialogFooter>
                  <Button
                    onClick={() => {
                      if (!ticketMessage.trim()) {
                        toast({ title: "Error", description: "Please enter a message.", variant: "destructive" });
                        return;
                      }
                      submitTicketMutation.mutate({
                        subject: ticketSubject.trim() || '',
                        category: ticketCategory,
                        message: ticketMessage,
                        attachmentUrl: ticketNewAttachmentUrl || undefined,
                      });
                    }}
                    disabled={submitTicketMutation.isPending || isUploadingNewTicketAttachment}
                  >
                    {submitTicketMutation.isPending ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="mr-2 h-4 w-4" />
                    )}
                    {t('common.submit', 'Submit Ticket')}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Ticket Conversation Dialog */}
            <Dialog open={showTicketConversationDialog} onOpenChange={setShowTicketConversationDialog}>
              <DialogContent className="max-w-md flex flex-col h-[80vh]">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <MessageSquare className="h-5 w-5" />
                    {selectedTicket?.subject || t('support.ticketDetails', 'Ticket Details')}
                  </DialogTitle>
                  <DialogDescription>
                    {t('support.ticketId', 'Ticket #')}{selectedTicket?.id} • {selectedTicket?.status}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex-1 overflow-hidden flex flex-col">
                  <ScrollArea className="flex-1 p-2 border rounded-md bg-muted/30">
                    <div className="space-y-4 p-2">
                      {/* Original Message */}
                      <div className="flex justify-start">
                        <div className="max-w-[85%] rounded-lg p-3 bg-muted">
                          <p className="text-xs font-semibold text-muted-foreground mb-1">{user?.fullName || user?.username}</p>
                          <p className="text-sm">{selectedTicket?.message}</p>
                          {selectedTicket?.createdAt && (
                            <p className="text-[10px] opacity-70 mt-1 text-right">
                              {format(new Date(selectedTicket.createdAt), 'MMM d, h:mm a')}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Messages List */}
                      {loadingTicketMessages ? (
                        <div className="flex justify-center py-4">
                          <Loader2 className="h-6 w-6 animate-spin text-primary" />
                        </div>
                      ) : ticketMessages.length > 0 ? (
                        ticketMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`flex ${msg.senderRole === 'AGENT' || msg.senderRole === 'SUPPORT' ? 'justify-start' : 'justify-end'}`}
                          >
                            <div className={`max-w-[85%] rounded-lg p-3 ${
                              msg.senderRole === 'AGENT' || msg.senderRole === 'SUPPORT'
                                ? 'bg-primary text-primary-foreground' 
                                : 'bg-muted'
                            }`}>
                              <p className="text-[10px] font-semibold mb-1 opacity-70">
                                {msg.senderRole === 'AGENT' || msg.senderRole === 'SUPPORT' ? t('support.agent', 'Support Agent') : (user?.fullName || user?.username)}
                              </p>
                              <p className="text-sm">{msg.message}</p>
                              {msg.attachmentUrl && (
                                <img src={msg.attachmentUrl} alt="attachment" className="mt-2 max-h-40 rounded-lg object-cover cursor-pointer" onClick={() => window.open(msg.attachmentUrl, '_blank')} onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                              )}
                              <p className="text-[10px] opacity-70 mt-1 text-right">
                                {format(new Date(msg.createdAt), 'h:mm a')}
                              </p>
                            </div>
                          </div>
                        ))
                      ) : null}
                    </div>
                  </ScrollArea>

                  {selectedTicket?.status !== 'CLOSED' && selectedTicket?.status !== 'RESOLVED' && (
                    <div className="mt-4 space-y-2">
                      <Textarea
                        placeholder={t('support.typeReply', 'Type your reply...')}
                        value={ticketReply}
                        onChange={(e) => setTicketReply(e.target.value)}
                        className="min-h-[80px] resize-none"
                      />
                      {ticketAttachmentUrl && (
                        <div className="flex items-center gap-2 bg-muted/50 rounded-lg px-3 py-2">
                          <img src={ticketAttachmentUrl} alt="attachment" className="h-10 w-10 object-cover rounded" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          <p className="text-xs text-muted-foreground flex-1 truncate">Photo attached</p>
                          <button onClick={() => setTicketAttachmentUrl('')} className="text-destructive hover:text-destructive/80">
                            <XCircle className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <div>
                          <input
                            ref={ticketAttachmentInputRef}
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleTicketAttachmentUpload}
                          />
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => ticketAttachmentInputRef.current?.click()}
                            disabled={isUploadingTicketAttachment}
                            className="text-muted-foreground"
                          >
                            {isUploadingTicketAttachment ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Camera className="h-4 w-4 mr-1" />}
                            {t('support.attachPhoto', 'Attach Photo')}
                          </Button>
                        </div>
                        <Button 
                          onClick={() => sendTicketReplyMutation.mutate({ message: ticketReply, attachmentUrl: ticketAttachmentUrl || undefined })}
                          disabled={!ticketReply.trim() || sendTicketReplyMutation.isPending}
                          size="sm"
                        >
                          {sendTicketReplyMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
                          {t('support.sendReply', 'Send Reply')}
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </DialogContent>
            </Dialog>

            {/* Session Card - Logout */}
            <Card>
              <CardHeader>
                <CardTitle>{t('profile.session', 'Session')}</CardTitle>
                <CardDescription>{t('profile.manageSession', 'Manage your current session')}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={handleLogout}
                  disabled={logoutMutation.isPending}
                  data-testid="button-logout"
                >
                  {logoutMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="mr-2 h-4 w-4" />
                  )}
                  {t('auth.logout', 'Log Out')}
                </Button>
              </CardContent>
            </Card>

            {/* Security & Account Card - Change Password and Delete Account */}
            <Card className="border-destructive/20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5" />
                  {t('settings.security', 'Security & Account')}
                </CardTitle>
                <CardDescription>{t('profile.securityDesc', 'Change password or delete your account')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    resetSecurityDialogs();
                    setShowChangePasswordDialog(true);
                  }}
                  data-testid="button-change-password"
                >
                  <Lock className="mr-2 h-4 w-4" />
                  {t('settings.changePassword', 'Change Password')}
                </Button>

                <Separator />

                <Button
                  variant="outline"
                  className="w-full justify-start text-left"
                  onClick={async () => {
                    try {
                      const res = await fetch('/api/users/me/data-export', { credentials: 'include' });
                      if (!res.ok) throw new Error('Export failed');
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `inbonaire-data-export-${Date.now()}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    } catch {
                      toast({ title: 'Export failed', description: 'Could not download your data. Please try again.', variant: 'destructive' });
                    }
                  }}
                  data-testid="button-data-export"
                >
                  <Download className="mr-2 h-4 w-4" />
                  {t('settings.downloadMyData', 'Download My Data')}
                </Button>

                <Separator />

                <Button
                  variant="destructive"
                  className="w-full justify-start text-left"
                  onClick={() => {
                    resetSecurityDialogs();
                    setShowDeleteAccountDialog(true);
                  }}
                  data-testid="button-delete-account"
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t('settings.deleteAccount', 'Delete Account')}
                </Button>
              </CardContent>
            </Card>

            {/* Legal Links */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ExternalLink className="h-4 w-4" />
                  {t('legal.footerTitle', 'Legal')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Link href="/terms" className="flex items-center justify-between w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                  <span>{t('legal.termsOfService', 'Terms of Service')}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-50" />
                </Link>
                <Separator />
                <Link href="/privacy" className="flex items-center justify-between w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                  <span>{t('legal.privacyPolicy', 'Privacy Policy')}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-50" />
                </Link>
                <Separator />
                <Link href="/cookies" className="flex items-center justify-between w-full py-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
                  <span>{t('legal.cookieNotice', 'Cookie Notice')}</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-50" />
                </Link>
                {user?.termsAcceptedAt && (
                  <>
                    <Separator />
                    <div className="py-2 text-xs text-muted-foreground space-y-0.5">
                      <p className="font-medium text-foreground/70">{t('legal.acceptanceRecord', 'Terms Acceptance Record')}</p>
                      <p>{t('legal.termsAcceptedOn', 'Accepted on')}: {format(new Date(user.termsAcceptedAt), 'PPP')}</p>
                      {user.termsVersionAccepted && (
                        <p>{t('legal.version', 'Version')}: {user.termsVersionAccepted}</p>
                      )}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="notifications" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Bell className="h-5 w-5" />
                All Notifications
                {allNotificationsData.filter((n: any) => !n.isRead).length > 0 && (
                  <Badge className="text-xs">
                    {allNotificationsData.filter((n: any) => !n.isRead).length} unread
                  </Badge>
                )}
              </h2>
              {allNotificationsData.some((n: any) => !n.isRead) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => profileMarkAllReadMutation.mutate()}
                  disabled={profileMarkAllReadMutation.isPending}
                >
                  Mark all read
                </Button>
              )}
            </div>
            {allNotificationsData.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center text-muted-foreground">
                <Bell className="h-12 w-12 opacity-20 mb-3" />
                <p>No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y border rounded-lg overflow-hidden">
                {allNotificationsData.map((notif: any) => {
                  const getNotifIcon = (type: string) => {
                    const nt = (type || '').toLowerCase();
                    if (nt === 'order' || nt.startsWith('order ')) return <ShoppingBag className="h-4 w-4 text-orange-500" />;
                    switch (nt) {
                      case 'message': return <MessageCircle className="h-4 w-4 text-blue-500" />;
                      case 'event': return <Calendar className="h-4 w-4 text-purple-500" />;
                      case 'gift': return <Gift className="h-4 w-4 text-pink-500" />;
                      case 'payment': return <CreditCard className="h-4 w-4 text-green-500" />;
                      case 'social': return <Users className="h-4 w-4 text-blue-400" />;
                      case 'review': return <Star className="h-4 w-4 text-yellow-500" />;
                      case 'alert': return <AlertCircle className="h-4 w-4 text-red-500" />;
                      case 'success': return <CheckCircle className="h-4 w-4 text-green-500" />;
                      case 'info': return <Info className="h-4 w-4 text-blue-400" />;
                      case 'pool_invite': return <Wallet className="h-4 w-4 text-purple-500" />;
                      default: return <Bell className="h-4 w-4 text-muted-foreground" />;
                    }
                  };
                  return (
                    <button
                      key={notif.id}
                      className={cn(
                        "w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50",
                        !notif.isRead && "bg-primary/5"
                      )}
                      onClick={() => {
                        if (!notif.isRead) profileMarkReadMutation.mutate(notif.id);
                        const link = notif.deepLink?.startsWith('/challenges/')
                          ? '/events?tab=challenges'
                          : notif.deepLink;
                        if (link) navigate(link);
                      }}
                    >
                      <div className={cn(
                        "mt-0.5 flex-shrink-0 h-9 w-9 rounded-full flex items-center justify-center",
                        !notif.isRead ? "bg-primary/10" : "bg-muted"
                      )}>
                        {notif.senderPhoto ? (
                          <img src={notif.senderPhoto} className="h-9 w-9 rounded-full object-cover" alt="" />
                        ) : (
                          getNotifIcon(notif.type)
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn(
                          "text-sm leading-snug line-clamp-2",
                          !notif.isRead ? "font-medium" : "text-muted-foreground"
                        )}>
                          {notif.senderName && (
                            <span className="font-semibold text-foreground">{notif.senderName} </span>
                          )}
                          {notif.details}
                        </p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {notif.createdAt ? formatDistanceToNow(new Date(notif.createdAt), { addSuffix: true }) : ''}
                        </p>
                      </div>
                      {!notif.isRead && (
                        <div className="mt-2 flex-shrink-0 h-2 w-2 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {!isInBonaireUser && (
          <TabsContent value="wallet" className="space-y-6">
            <InWallet onTabChange={setWalletSubTab} />
            {walletSubTab === 'overview' && <GiftCardWallet />}
          </TabsContent>
          )}


          {/* TAB 6: inBonaire Content Hub (only visible to inBonaire account owner) */}
          {isInBonaireUser && (
            <TabsContent value="content-hub" className="space-y-6">
              <InBonaireContentHub />
            </TabsContent>
          )}
        </Tabs>
      </div>

      {/* Add Friend Dialog */}
      <AddFriendDialog
        open={showAddFriendDialog}
        onOpenChange={setShowAddFriendDialog}
      />

      {/* InWallet Dialog (legacy support) */}
      <Dialog open={showInWallet} onOpenChange={setShowInWallet}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <InWallet />
        </DialogContent>
      </Dialog>

      {/* Favorite Details Dialog */}
      <Dialog open={showFavoriteDialog} onOpenChange={setShowFavoriteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              Favorite Details
            </DialogTitle>
          </DialogHeader>
          {selectedFavorite && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center overflow-hidden flex-shrink-0">
                  {selectedFavorite.business?.imageUrl ? (
                    <img
                      src={selectedFavorite.business.imageUrl}
                      alt={selectedFavorite.business?.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const fallback = e.currentTarget.parentElement?.querySelector('.fallback-icon');
                        if (fallback) (fallback as HTMLElement).style.display = 'flex';
                      }}
                    />
                  ) : null}
                  <div className={cn(
                    "fallback-icon items-center justify-center w-full h-full bg-muted text-muted-foreground",
                    selectedFavorite.business?.imageUrl ? "hidden" : "flex"
                  )}>
                    <Store className="h-10 w-10" />
                  </div>
                </div>
                <div>
                  <h3 className="font-semibold text-lg">{selectedFavorite.business?.name || 'Business'}</h3>
                  <div className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                    <span>{selectedFavorite.business?.avgRating || 'N/A'}</span>
                  </div>
                  <p className="text-sm text-muted-foreground mt-1">
                    {selectedFavorite.business?.businessType || 'Business'}
                  </p>
                </div>
              </div>
              
              {selectedFavorite.business?.description && (
                <p className="text-sm text-muted-foreground">
                  {selectedFavorite.business.description}
                </p>
              )}
              
              {selectedFavorite.business?.address && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="h-4 w-4 text-muted-foreground" />
                  <span>{selectedFavorite.business.address}</span>
                </div>
              )}
              
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1"
                  onClick={() => { navigate(`/business/${selectedFavorite.businessId}`); setShowFavoriteDialog(false); }}
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  View Business
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => removeFavoriteMutation.mutate(selectedFavorite.businessId)}
                  disabled={removeFavoriteMutation.isPending}
                >
                  {removeFavoriteMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Wishlist Details Dialog */}
      <Dialog open={showWishlistDialog} onOpenChange={setShowWishlistDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              {t('profile.wishlistItem', 'Wishlist Item')}
            </DialogTitle>
          </DialogHeader>
          {selectedWishlistItem && (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                {selectedWishlistItem.itemImageUrl && (
                  <img
                    src={selectedWishlistItem.itemImageUrl}
                    alt={selectedWishlistItem.itemName}
                    className="w-20 h-20 rounded-lg object-cover flex-shrink-0"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <div>
                  <h3 className="font-semibold text-lg">{selectedWishlistItem.itemName}</h3>
                  <p className="text-sm text-muted-foreground">{selectedWishlistItem.itemType || ''}</p>
                  {selectedWishlistItem.itemPrice != null && (
                    <p className="text-lg font-bold text-primary mt-1">${Number(selectedWishlistItem.itemPrice).toFixed(2)}</p>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>{t('profile.priority', 'Priority')}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(['LOW', 'MEDIUM', 'HIGH'] as const).map((level) => (
                    <Button
                      key={level}
                      variant={wishlistPriority === level ? 'default' : 'outline'}
                      size="sm"
                      onClick={() => setWishlistPriority(level)}
                      className={wishlistPriority === level ? '' : 'text-muted-foreground'}
                    >
                      {level}
                    </Button>
                  ))}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>{t('profile.notes', 'Notes')}</Label>
                <Textarea
                  placeholder="Add a note about this item..."
                  value={wishlistNote}
                  onChange={(e) => setWishlistNote(e.target.value)}
                  className="resize-none"
                  rows={3}
                />
              </div>
              
              <div className="flex gap-2 pt-2">
                <Button 
                  className="flex-1"
                  onClick={() => {
                    if (selectedWishlistItem) {
                      updateWishlistMutation.mutate({
                        itemId: selectedWishlistItem.id,
                        updates: { notes: wishlistNote, priority: wishlistPriority }
                      });
                    }
                  }}
                  disabled={updateWishlistMutation.isPending}
                >
                  {updateWishlistMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t('profile.saveChanges', 'Save Changes')}
                </Button>
                <Button 
                  variant="destructive"
                  onClick={() => {
                    if (selectedWishlistItem) {
                      removeWishlistMutation.mutate(selectedWishlistItem.id);
                      setShowWishlistDialog(false);
                    }
                  }}
                  disabled={removeWishlistMutation.isPending}
                >
                  {removeWishlistMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Challenge Details Dialog */}
      <Dialog open={showChallengeDialog} onOpenChange={setShowChallengeDialog}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto p-0">
          {selectedChallenge && (() => {
            const isCompleted = selectedChallenge.participationStatus === 'COMPLETED' || selectedChallenge.challengeStatus === 'COMPLETED';
            const isUpcoming = selectedChallenge.challengeStatus === 'UPCOMING';
            const progress = selectedChallenge.progress ?? 0;
            const prize = selectedChallenge.prizeDescription || selectedChallenge.reward;
            return (
              <>
                {/* Challenge Cover Photo */}
                {selectedChallenge.imageUrl ? (
                  <div className="w-full h-44 overflow-hidden rounded-t-lg">
                    <img
                      src={selectedChallenge.imageUrl}
                      alt={selectedChallenge.title}
                      className="w-full h-full object-cover"
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    />
                  </div>
                ) : (
                  <div className="w-full h-24 bg-gradient-to-br from-amber-400 to-orange-500 rounded-t-lg flex items-center justify-center">
                    <Trophy className="h-12 w-12 text-white/40" />
                  </div>
                )}

                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-muted-foreground shrink-0">
                        {selectedChallenge.type === 'PHOTO_CONTEST' ? <Camera className="h-5 w-5" /> :
                         selectedChallenge.type === 'CHECK_IN' ? <MapPin className="h-5 w-5" /> :
                         selectedChallenge.type === 'PURCHASE_GOAL' ? <Target className="h-5 w-5" /> :
                         selectedChallenge.type === 'TRIVIA' ? <Star className="h-5 w-5" /> :
                         selectedChallenge.type === 'SOCIAL_SHARE' ? <Share2 className="h-5 w-5" /> :
                         selectedChallenge.type === 'SCAVENGER_HUNT' ? <Gift className="h-5 w-5" /> :
                         <Trophy className="h-5 w-5 text-yellow-500" />}
                      </span>
                      <h3 className="font-semibold text-lg leading-tight">{selectedChallenge.title}</h3>
                    </div>
                    <Badge
                      variant={isCompleted ? 'default' : isUpcoming ? 'outline' : 'secondary'}
                      className={`shrink-0 ${isCompleted ? 'bg-green-500 hover:bg-green-500' : isUpcoming ? 'border-blue-400 text-blue-600' : ''}`}
                    >
                      {isCompleted ? 'Completed' : isUpcoming ? 'Upcoming' : 'Active'}
                    </Badge>
                  </div>

                  {selectedChallenge.businessName && (
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Store className="h-3 w-3" />
                      {selectedChallenge.businessName}
                    </p>
                  )}

                  {selectedChallenge.description && (
                    <p className="text-sm text-muted-foreground">
                      {selectedChallenge.description}
                    </p>
                  )}

                  {!isUpcoming && (
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>{t('profile.progress', 'Progress')}</span>
                        <span className="font-medium">
                          {selectedChallenge.completedSteps ?? 0}
                          {selectedChallenge.totalSteps ? ` / ${selectedChallenge.totalSteps} steps` : `%`}
                          {selectedChallenge.totalSteps ? ` (${progress}%)` : ''}
                        </span>
                      </div>
                      <Progress value={progress} className="h-3" />
                    </div>
                  )}

                  {/* Challenge Steps */}
                  {challengeDialogSteps.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-sm font-semibold">{t('profile.challengeSteps', 'Steps to Complete')}</p>
                      <div className="space-y-2">
                        {(challengeDialogSteps as any[]).map((step: any, i: number) => (
                          <div key={step.id || i} className="flex items-start gap-3 p-2.5 bg-muted/40 rounded-lg">
                            <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                              {step.stepNumber || i + 1}
                            </span>
                            <div className="min-w-0">
                              {step.title && <p className="text-sm font-medium">{step.title}</p>}
                              {step.description && <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {selectedChallenge.rules && (
                    <div className="p-3 bg-muted/40 rounded-lg border text-xs space-y-1">
                      <p className="font-semibold text-foreground text-sm">Rules</p>
                      <p className="text-muted-foreground whitespace-pre-line">{selectedChallenge.rules}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-sm">
                    {prize && (
                      <div className="p-2.5 bg-yellow-500/10 rounded-lg flex items-start gap-2">
                        <Trophy className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground">Prize</p>
                          <p className="font-medium text-xs">{prize}</p>
                        </div>
                      </div>
                    )}
                    {(selectedChallenge.currentParticipants ?? 0) > 0 && (
                      <div className="p-2.5 bg-muted/50 rounded-lg flex items-start gap-2">
                        <Users className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground">Participants</p>
                          <p className="font-medium text-xs">{selectedChallenge.currentParticipants}</p>
                        </div>
                      </div>
                    )}
                    {selectedChallenge.endDate && (
                      <div className="p-2.5 bg-muted/50 rounded-lg flex items-start gap-2">
                        <Calendar className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs text-muted-foreground">Ends</p>
                          <p className="font-medium text-xs">{format(new Date(selectedChallenge.endDate), 'MMM d, yyyy')}</p>
                        </div>
                      </div>
                    )}
                    {selectedChallenge.endDate && !isCompleted && (
                      <div className="p-2.5 bg-muted/50 rounded-lg flex items-center gap-2">
                        <Clock className="h-4 w-4 text-muted-foreground shrink-0" />
                        <p className="text-xs text-muted-foreground">Time left</p>
                        <FlashSaleTimer endTime={selectedChallenge.endDate} variant="badge" icon={Trophy} hideOnExpire />
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-2">
                    {selectedChallenge.businessId ? (
                      <Button
                        className="flex-1"
                        onClick={() => {
                          setShowChallengeDialog(false);
                          navigate(`/business/${selectedChallenge.businessId}`);
                        }}
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        {t('profile.visitHostPage', 'Visit Host Page')}
                      </Button>
                    ) : (
                      <Button
                        className="flex-1"
                        variant="outline"
                        onClick={() => { navigate('/events?tab=challenges'); setShowChallengeDialog(false); }}
                      >
                        {t('profile.viewAllChallenges', 'View All Challenges')}
                      </Button>
                    )}
                    {!isCompleted && (
                      <Button
                        variant="destructive"
                        onClick={() => leaveChallengeMutation.mutate(selectedChallenge.id)}
                        disabled={leaveChallengeMutation.isPending}
                      >
                        {leaveChallengeMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <XCircle className="h-4 w-4 mr-1" />
                            Leave
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog - Multi-step verification */}
      <Dialog open={showAddressDialog} onOpenChange={setShowAddressDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedAddress ? 'Edit Address' : 'Add New Address'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="nickname">Nickname (e.g., Home, Work)</Label>
              <Input
                id="nickname"
                value={selectedAddress?.nickname || ''}
                placeholder="Home"
                onChange={(e) => {
                  if (!selectedAddress) setSelectedAddress({ nickname: e.target.value });
                  else setSelectedAddress({ ...selectedAddress, nickname: e.target.value });
                }}
              />
            </div>
            {/* GPS Use Current Location */}
            {!selectedAddress?.id && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full text-sm gap-2"
                onClick={() => {
                  if (!navigator.geolocation) {
                    toast({ title: t('common.error', 'Error'), description: t('profile.gpsNotSupported', 'Geolocation is not supported by your browser.'), variant: 'destructive' });
                    return;
                  }
                  navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                      const { latitude, longitude } = pos.coords;
                      try {
                        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`, {
                          headers: { 'Accept-Language': 'en' }
                        });
                        const data = await res.json();
                        const addr = data.address || {};
                        setSelectedAddress((prev: any) => ({
                          ...(prev || {}),
                          addressLine1: [addr.road, addr.house_number].filter(Boolean).join(' ') || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
                          city: addr.city || addr.town || addr.village || addr.county || 'Kralendijk',
                          postalCode: addr.postcode || '',
                        }));
                        toast({ title: t('profile.locationDetected', 'Location detected'), description: t('profile.locationDetectedDesc', 'Address filled from your current location.') });
                      } catch {
                        toast({ title: t('common.error', 'Error'), description: t('profile.locationLookupFailed', 'Could not look up your address. Please enter it manually.'), variant: 'destructive' });
                      }
                    },
                    () => {
                      toast({ title: t('common.error', 'Error'), description: t('profile.locationDenied', 'Location access was denied. Please enter your address manually.'), variant: 'destructive' });
                    }
                  );
                }}
              >
                <Navigation className="h-4 w-4" />
                {t('profile.useCurrentLocation', 'Use current location')}
              </Button>
            )}
            <div className="space-y-2">
              <Label htmlFor="addressLine1">Address Line 1</Label>
              <Input
                id="addressLine1"
                value={selectedAddress?.addressLine1 || ''}
                placeholder="123 Kaya Grandi"
                onChange={(e) => {
                  if (!selectedAddress) setSelectedAddress({ addressLine1: e.target.value });
                  else setSelectedAddress({ ...selectedAddress, addressLine1: e.target.value });
                }}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressLine2">Address Line 2 (Optional)</Label>
              <Input
                id="addressLine2"
                value={selectedAddress?.addressLine2 || ''}
                placeholder="Apt 4"
                onChange={(e) => {
                  if (!selectedAddress) setSelectedAddress({ addressLine2: e.target.value });
                  else setSelectedAddress({ ...selectedAddress, addressLine2: e.target.value });
                }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  value={selectedAddress?.city || 'Kralendijk'}
                  placeholder="Kralendijk"
                  onChange={(e) => {
                    if (!selectedAddress) setSelectedAddress({ city: e.target.value });
                    else setSelectedAddress({ ...selectedAddress, city: e.target.value });
                  }}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="postalCode">Postal Code</Label>
                <Input
                  id="postalCode"
                  value={selectedAddress?.postalCode || ''}
                  placeholder="00000"
                  onChange={(e) => {
                    if (!selectedAddress) setSelectedAddress({ postalCode: e.target.value });
                    else setSelectedAddress({ ...selectedAddress, postalCode: e.target.value });
                  }}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="instructions">Delivery Instructions</Label>
              <Textarea
                id="instructions"
                value={selectedAddress?.instructions || ''}
                placeholder="Gate code, drop off point, etc."
                onChange={(e) => {
                  if (!selectedAddress) setSelectedAddress({ instructions: e.target.value });
                  else setSelectedAddress({ ...selectedAddress, instructions: e.target.value });
                }}
              />
            </div>
            <div className="flex items-center space-x-2">
              <Switch
                id="isDefault"
                checked={selectedAddress?.isDefault || false}
                onCheckedChange={(checked) => {
                  if (!selectedAddress) setSelectedAddress({ isDefault: checked });
                  else setSelectedAddress({ ...selectedAddress, isDefault: checked });
                }}
              />
              <Label htmlFor="isDefault">Set as default address</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddressDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                const data = {
                  nickname: selectedAddress?.nickname || 'Home',
                  addressLine1: selectedAddress?.addressLine1,
                  addressLine2: selectedAddress?.addressLine2,
                  city: selectedAddress?.city || 'Kralendijk',
                  postalCode: selectedAddress?.postalCode,
                  instructions: selectedAddress?.instructions,
                  isDefault: selectedAddress?.isDefault || false,
                  country: 'Caribbean Netherlands'
                };
                
                if (selectedAddress?.id) {
                  updateAddressMutation.mutate({ id: selectedAddress.id, data });
                } else {
                  createAddressMutation.mutate(data);
                }
              }}
              disabled={createAddressMutation.isPending || updateAddressMutation.isPending}
            >
              {(createAddressMutation.isPending || updateAddressMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Change Password Dialog - Multi-step verification */}
      <Dialog open={showChangePasswordDialog} onOpenChange={(open) => { if (!open) resetSecurityDialogs(); else setShowChangePasswordDialog(true); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5" />
              {t('settings.changePassword', 'Change Password')}
            </DialogTitle>
            <DialogDescription>
              {securityStep === 'password' && t('profile.enterCurrentPassword', 'Enter your current password to continue')}
              {securityStep === 'email_code' && t('profile.enterVerificationCode', 'Enter the verification code sent to your email')}
              {securityStep === 'new_password' && t('profile.createNewPassword', 'Create your new password')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {securityStep === 'password' && (
              <div className="space-y-2">
                <Label htmlFor="current-password">{t('profile.currentPassword', 'Current Password')}</Label>
                <PasswordInput
                  id="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t('profile.enterCurrentPassword', 'Enter your current password')}
                />
              </div>
            )}
            
            {securityStep === 'email_code' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email-code">{t('profile.verificationCode', 'Verification Code')}</Label>
                  <Input
                    id="email-code"
                    type="text"
                    maxLength={6}
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('profile.enter6DigitCode', 'Enter 6-digit code')}
                    className="text-center text-lg tracking-widest"
                  />
                  <p className="text-sm text-muted-foreground">
                    Check your email ({user?.email}) for the verification code.
                  </p>
                </div>
                <div className="flex justify-between items-center">
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 h-auto"
                    onClick={() => handleVerifyPassword('change_password')}
                    disabled={isSendingCode || resendCooldown > 0}
                  >
                    {isSendingCode ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : null}
                    {resendCooldown > 0 
                      ? `${t('profile.resendCode', 'Resend Code')} (${resendCooldown}s)` 
                      : t('profile.resendCode', 'Resend Code')}
                  </Button>
                </div>
              </div>
            )}
            
            {securityStep === 'new_password' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">{t('profile.newPassword', 'New Password')}</Label>
                  <PasswordInput
                    id="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder={t('profile.enterNewPassword', 'Enter new password (min. 8 characters)')}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">{t('profile.confirmNewPassword', 'Confirm New Password')}</Label>
                  <PasswordInput
                    id="confirm-password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder={t('profile.confirmNewPassword', 'Confirm new password')}
                  />
                </div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            {securityStep === 'email_code' && (
              <Button 
                variant="outline"
                onClick={() => setSecurityStep('password')}
                disabled={isVerifyingCode}
              >
                {t('common.back', 'Back')}
              </Button>
            )}
            <Button variant="outline" onClick={resetSecurityDialogs}>
              {t('common.cancel', 'Cancel')}
            </Button>
            {securityStep === 'password' && (
              <Button 
                onClick={() => handleVerifyPassword('change_password')} 
                disabled={isVerifyingPassword || isSendingCode}
              >
                {(isVerifyingPassword || isSendingCode) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('common.continue', 'Continue')}
              </Button>
            )}
            {securityStep === 'email_code' && (
              <Button 
                onClick={() => handleVerifyEmailCode('change_password')} 
                disabled={isVerifyingCode}
              >
                {isVerifyingCode && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('profile.verifyCode', 'Verify Code')}
              </Button>
            )}
            {securityStep === 'new_password' && (
              <Button 
                onClick={handleChangePassword} 
                disabled={isChangingPassword}
              >
                {isChangingPassword && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('settings.changePassword', 'Change Password')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Account Dialog - Multi-step verification */}
      <Dialog open={showDeleteAccountDialog} onOpenChange={(open) => { if (!open) resetSecurityDialogs(); else setShowDeleteAccountDialog(true); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Trash2 className="h-5 w-5" />
              {t('settings.deleteAccount', 'Delete Account')}
            </DialogTitle>
            <DialogDescription>
              {deleteStep === 'password' && t('profile.enterCurrentPassword', 'Enter your current password to continue')}
              {deleteStep === 'email_code' && t('profile.enterVerificationCodeDelete', 'Enter the verification code sent to your email to confirm deletion')}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            {deleteStep === 'password' && (
              <>
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <p className="text-sm text-destructive font-medium">
                    {t('profile.warningCannotUndo', 'Warning: This action cannot be undone!')}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('profile.deleteDataWarning', 'All your data, including orders, favorites, and wallet balance will be permanently deleted.')}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-password">{t('profile.currentPassword', 'Current Password')}</Label>
                  <PasswordInput
                    id="delete-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={t('profile.enterCurrentPassword', 'Enter your current password')}
                  />
                </div>
              </>
            )}
            
            {deleteStep === 'email_code' && (
              <div className="space-y-4">
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg">
                  <p className="text-sm text-destructive font-medium">
                    {t('profile.finalConfirmation', 'Final confirmation required')}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {t('profile.enterCodeToDelete', 'Enter the code we sent to confirm permanent account deletion.')}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="delete-email-code">{t('profile.verificationCode', 'Verification Code')}</Label>
                  <Input
                    id="delete-email-code"
                    type="text"
                    maxLength={6}
                    value={emailCode}
                    onChange={(e) => setEmailCode(e.target.value.replace(/\D/g, ''))}
                    placeholder={t('profile.enter6DigitCode', 'Enter 6-digit code')}
                    className="text-center text-lg tracking-widest"
                  />
                  <p className="text-sm text-muted-foreground">
                    Check your email ({user?.email}) for the verification code.
                  </p>
                </div>
                <div className="flex justify-between items-center">
                  <Button
                    variant="link"
                    size="sm"
                    className="p-0 h-auto text-destructive"
                    onClick={() => handleVerifyPassword('delete_account')}
                    disabled={isSendingCode || resendCooldown > 0}
                  >
                    {isSendingCode ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : null}
                    {resendCooldown > 0 
                      ? `${t('profile.resendCode', 'Resend Code')} (${resendCooldown}s)` 
                      : t('profile.resendCode', 'Resend Code')}
                  </Button>
                </div>
              </div>
            )}
          </div>
          
          <DialogFooter>
            {deleteStep === 'email_code' && (
              <Button 
                variant="outline"
                onClick={() => setDeleteStep('password')}
                disabled={isVerifyingCode || isDeletingAccount}
              >
                {t('common.back', 'Back')}
              </Button>
            )}
            <Button variant="outline" onClick={resetSecurityDialogs}>
              {t('common.cancel', 'Cancel')}
            </Button>
            {deleteStep === 'password' && (
              <Button 
                variant="destructive"
                onClick={() => handleVerifyPassword('delete_account')} 
                disabled={isVerifyingPassword || isSendingCode}
              >
                {(isVerifyingPassword || isSendingCode) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('common.continue', 'Continue')}
              </Button>
            )}
            {deleteStep === 'email_code' && (
              <Button 
                variant="destructive"
                onClick={() => handleVerifyEmailCode('delete_account')} 
                disabled={isVerifyingCode || isDeletingAccount}
              >
                {(isVerifyingCode || isDeletingAccount) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t('settings.deleteAccount', 'Delete My Account')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Favorites Popup */}
      <Dialog open={showFavoritesPopup} onOpenChange={setShowFavoritesPopup}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              {t('profile.favorites', 'My Favorites')}
            </DialogTitle>
            <DialogDescription>
              {t('profile.favoriteBusinesses', 'Your favorite businesses and listings')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {loadingFavorites ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
              </div>
            ) : favorites.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Heart className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('favorites.noFavorites', 'No favorites yet')}</p>
                <p className="text-sm mt-1">{t('profile.startExploring', 'Start exploring and save your favorite places!')}</p>
              </div>
            ) : (
              favorites.map((fav: any) => (
                <div key={fav.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      {fav.business?.logoUrl ? (
                        <AvatarImage src={fav.business.logoUrl} />
                      ) : (
                        <AvatarFallback>{fav.business?.name?.charAt(0) || 'B'}</AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{fav.business?.name || 'Business'}</p>
                      <p className="text-xs text-muted-foreground">{fav.business?.type || 'Business'}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeFavoriteMutation.mutate(fav.businessId)}
                    disabled={removeFavoriteMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Wishlist Popup */}
      <Dialog open={showWishlistPopup} onOpenChange={setShowWishlistPopup}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-amber-500" />
              {t('navigation.wishlist', 'My Wishlist')}
            </DialogTitle>
            <DialogDescription>
              {t('profile.wishlistDesc', 'Items you want to get or try')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {loadingWishlist ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
              </div>
            ) : wishlistItems.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Star className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('profile.noWishlistItems', 'Your wishlist is empty')}</p>
                <p className="text-sm mt-1">{t('profile.addItemsToWishlist', 'Add items from menus or products to your wishlist!')}</p>
              </div>
            ) : (
              wishlistItems.map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    {item.itemImageUrl ? (
                      <img src={item.itemImageUrl} alt={item.itemName} className="h-10 w-10 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    ) : (
                      <div className="h-10 w-10 rounded bg-muted flex items-center justify-center">
                        <Star className="h-5 w-5 text-amber-500" />
                      </div>
                    )}
                    <div>
                      <p className="font-medium text-sm">{item.itemName}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{item.itemType}</span>
                        {item.itemPrice && <span>${parseFloat(item.itemPrice).toFixed(2)}</span>}
                      </div>
                      {item.notes && <p className="text-xs text-muted-foreground italic">{item.notes}</p>}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:text-destructive"
                    onClick={() => removeWishlistMutation.mutate(item.id)}
                    disabled={removeWishlistMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Challenges Popup */}
      <Dialog open={showChallengesPopup} onOpenChange={(open) => {
        setShowChallengesPopup(open);
        if (!open) setSelectedPopupChallenge(null);
      }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-yellow-500" />
              {selectedPopupChallenge ? selectedPopupChallenge.title : t('events.challenges', 'My Challenges')}
            </DialogTitle>
            <DialogDescription>
              {selectedPopupChallenge ? t('profile.challengeDetailsProgress', 'Challenge details and progress') : t('profile.activeChallengesDesc', 'Active challenges you are participating in')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {selectedPopupChallenge ? (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedPopupChallenge(null)}
                  className="mb-2"
                >
                  ← {t('profile.backToChallenges', 'Back to challenges')}
                </Button>
                <div className="p-4 bg-muted/50 rounded-lg space-y-4">
                  <p className="text-sm">{selectedPopupChallenge.description}</p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span>Progress</span>
                      <span>{selectedPopupChallenge.progress || 0}%</span>
                    </div>
                    <Progress value={selectedPopupChallenge.progress || 0} className="h-2" />
                  </div>
                  <div className="space-y-2">
                    <p className="font-medium text-sm">{t('profile.challengeSteps', 'Challenge Steps:')}</p>
                    {challengeSteps.length > 0 ? (
                      challengeSteps.map((step: any, idx: number) => (
                        <div key={step.id || idx} className="flex items-center gap-2 p-2 rounded bg-background">
                          <div className={`h-5 w-5 rounded-full flex items-center justify-center text-xs ${step.completed ? 'bg-green-500 text-white' : 'bg-muted'}`}>
                            {step.completed ? '✓' : idx + 1}
                          </div>
                          <span className={`text-sm ${step.completed ? 'line-through text-muted-foreground' : ''}`}>
                            {step.title || step.description || `Step ${idx + 1}`}
                          </span>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No steps defined for this challenge.</p>
                    )}
                  </div>
                </div>
              </>
            ) : loadingChallenges ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
              </div>
            ) : challenges.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('profile.noActiveChallenges', 'No active challenges')}</p>
                <p className="text-sm mt-1">{t('profile.joinChallengeHint', 'Join a challenge to start earning rewards!')}</p>
                <Button className="mt-4" onClick={() => navigate('/events?tab=challenges')}>
                  {t('events.challenges', 'Browse Challenges')}
                </Button>
              </div>
            ) : (
              challenges.map((challenge: any) => (
                <div 
                  key={challenge.id} 
                  className="p-3 bg-muted/50 rounded-lg cursor-pointer hover:bg-muted transition-colors"
                  onClick={() => setSelectedPopupChallenge(challenge)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-sm">{challenge.title}</p>
                    <Badge variant="secondary">{challenge.progress || 0}%</Badge>
                  </div>
                  <Progress value={challenge.progress || 0} className="h-2" />
                  <p className="text-xs text-muted-foreground mt-2">{t('profile.tapToViewDetails', 'Tap to view steps and details')}</p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmed Events Popup */}
      <Dialog open={showConfirmedEventsPopup} onOpenChange={setShowConfirmedEventsPopup}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-green-500" />
              {t('events.upcomingEvents', 'Confirmed Events')}
            </DialogTitle>
            <DialogDescription>
              {t('profile.eventsWithTickets', 'Events you have tickets for')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {loadingTickets ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
              </div>
            ) : confirmedEvents.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('profile.noConfirmedEvents', 'No confirmed events')}</p>
                <p className="text-sm mt-1">{t('profile.purchaseTicketsHint', 'Purchase tickets to see your events here!')}</p>
                <Button className="mt-4" onClick={() => navigate('/events')}>
                  {t('events.upcomingEvents', 'Browse Events')}
                </Button>
              </div>
            ) : (
              confirmedEvents.map((event: any, idx: number) => {
                const matchingTicket = tickets.find((t: any) => t.event?.id === event.id);
                return (
                  <div
                    key={event?.id || idx}
                    className="p-4 bg-muted/50 rounded-lg space-y-2 cursor-pointer hover:bg-muted/70 transition-colors"
                    onClick={() => {
                      if (matchingTicket) {
                        setShowConfirmedEventsPopup(false);
                        setSelectedTicket(matchingTicket);
                        setShowTicketDetailPopup(true);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{event?.title || 'Event'}</p>
                        <p className="text-sm text-muted-foreground">{event?.description?.slice(0, 100) || ''}</p>
                      </div>
                      {event?.imageUrl && (
                        <img src={event.imageUrl} alt={event.title} className="h-12 w-12 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      )}
                    </div>
                    {event?.startDate && (
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="h-4 w-4 text-muted-foreground" />
                        <span>{format(new Date(event.startDate), 'PPP')}</span>
                      </div>
                    )}
                    {event?.location && (
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-4 w-4 text-muted-foreground" />
                        <span>{event.location}</span>
                      </div>
                    )}
                    {event?.startDate && new Date(event.startDate) > new Date() && (
                      <FlashSaleTimer endTime={event.startDate} variant="badge" icon={Calendar} hideOnExpire />
                    )}
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="w-full mt-2"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/events/${event?.id}`);
                      }}
                    >
                      {t('events.viewDetails', 'View Event Details')}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Pool Shares List Popup */}
      <Dialog open={showPoolSharePopup} onOpenChange={(open) => {
        setShowPoolSharePopup(open);
        if (!open) setPoolPopupTab('active');
      }}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-primary" />
              {t('profile.poolShares', 'Pool Shares')}
            </DialogTitle>
            <DialogDescription>
              {t('profile.splitPayments', 'Split payments with friends')}
            </DialogDescription>
          </DialogHeader>
          <Button
            variant="outline"
            className="w-full mb-2"
            onClick={() => {
              setShowPoolSharePopup(false);
              setShowConsumerPoolWindow(true);
            }}
          >
            <QrCode className="h-4 w-4 mr-2" />
            {t('profile.joinPoolByCode', 'Join Pool by Code')}
          </Button>

          {/* Active / History tabs */}
          <div className="flex gap-2 mb-2">
            <Button
              variant={poolPopupTab === 'active' ? 'default' : 'outline'}
              size="sm"
              className="flex-1"
              onClick={() => setPoolPopupTab('active')}
            >
              {t('profile.active', 'Active')}
            </Button>
            <Button
              variant={poolPopupTab === 'history' ? 'default' : 'outline'}
              size="sm"
              className="flex-1"
              onClick={() => setPoolPopupTab('history')}
            >
              {t('profile.history', 'History')}
            </Button>
          </div>

          <div className="space-y-3 py-2">
            {poolPopupTab === 'active' ? (
              <>
                {/* Pending Invites */}
                {poolInvites.length > 0 && (
                  <div className="mb-4">
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                      <Badge variant="outline">{poolInvites.length}</Badge>
                      {t('profile.pendingInvites', 'Pending Invites')}
                    </h4>
                    {poolInvites.map((invite: any) => (
                      <div key={invite.id} className="p-3 bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg space-y-2 mb-2">
                        <div className="flex items-center justify-between">
                          <p className="font-medium text-sm">{invite.business?.name || 'Pool Invitation'}</p>
                          <Badge variant="outline" className="text-yellow-600 border-yellow-400">Invited</Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">From: {invite.inviterName}</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handlePoolInviteResponse(invite.id, true)}
                            disabled={poolInviteResponseMutation.isPending}
                          >
                            {t('common.accept', 'Accept')}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => handlePoolInviteResponse(invite.id, false)}
                            disabled={poolInviteResponseMutation.isPending}
                          >
                            {t('common.decline', 'Decline')}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Active Pools */}
                {loadingPools ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
                  </div>
                ) : poolShares.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t('profile.noPoolShares', 'No pool shares')}</p>
                    <p className="text-sm mt-1">{t('profile.startPoolHint', 'Start a pool when ordering to split payments with friends!')}</p>
                  </div>
                ) : (
                  poolShares.map((pool: any) => {
                    const totalAmount = parseFloat(pool.totalAmount || '0');
                    const collectedAmount = parseFloat(pool.collectedAmount || '0');
                    const progress = totalAmount > 0 ? (collectedAmount / totalAmount) * 100 : 0;
                    return (
                      <div
                        key={pool.id}
                        className="p-4 bg-muted/50 rounded-lg space-y-3 cursor-pointer hover:bg-muted/70 transition-colors"
                        onClick={() => {
                          setSelectedPool(pool);
                          setShowPoolSharePopup(false);
                          setShowPoolDetailPopup(true);
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {pool.business?.logoUrl ? (
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={pool.business.logoUrl} />
                                <AvatarFallback>{pool.business?.name?.charAt(0) || 'P'}</AvatarFallback>
                              </Avatar>
                            ) : (
                              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users className="h-5 w-5 text-primary" />
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-sm">{pool.customName || pool.business?.name || 'Pool Share'}</p>
                              <p className="text-xs text-muted-foreground">
                                Code: {pool.poolCode}
                              </p>
                            </div>
                          </div>
                          <Badge variant={pool.status === 'COMPLETED' ? 'secondary' : 'default'}>
                            {pool.status === 'COLLECTING' ? 'Collecting' : pool.status === 'COMPLETED' ? 'Completed' : 'Open'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{pool.participants?.length || 0} participant{(pool.participants?.length || 0) !== 1 ? 's' : ''}</span>
                          <span>${collectedAmount.toFixed(2)} / ${totalAmount.toFixed(2)}</span>
                        </div>
                        {totalAmount > 0 && <Progress value={progress} className="h-2" />}
                      </div>
                    );
                  })
                )}
              </>
            ) : (
              /* History tab */
              <>
                {loadingPoolHistory ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
                  </div>
                ) : poolHistory.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                    <p>{t('profile.noCompletedPools', 'No completed pools yet')}</p>
                    <p className="text-sm mt-1">{t('profile.completedPoolsHint', 'Pools you settled, cancelled, or placed will appear here.')}</p>
                  </div>
                ) : (
                  poolHistory.map((pool: any) => {
                    const totalAmount = parseFloat(pool.totalAmount || '0');
                    const collectedAmount = parseFloat(pool.collectedAmount || '0');
                    const closedDate = pool.updatedAt ? format(new Date(pool.updatedAt), 'MMM d, yyyy') : '';
                    return (
                      <div
                        key={pool.id}
                        className="p-4 bg-muted/50 rounded-lg space-y-3 cursor-pointer hover:bg-muted/70 transition-colors"
                        onClick={() => {
                          setSelectedPool(pool);
                          setShowPoolSharePopup(false);
                          setShowConsumerPoolWindow(true);
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            {pool.business?.logoUrl ? (
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={pool.business.logoUrl} />
                                <AvatarFallback>{pool.business?.name?.charAt(0) || 'P'}</AvatarFallback>
                              </Avatar>
                            ) : (
                              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <Users className="h-5 w-5 text-primary" />
                              </div>
                            )}
                            <div>
                              <p className="font-medium text-sm">{pool.customName || pool.business?.name || 'Pool Share'}</p>
                              <p className="text-xs text-muted-foreground">
                                Code: {pool.poolCode}
                              </p>
                            </div>
                          </div>
                          <Badge
                            variant={
                              pool.status === 'SETTLED' ? 'default' :
                              pool.status === 'ORDERING' ? 'outline' :
                              pool.status === 'CANCELLED' ? 'destructive' :
                              'secondary'
                            }
                            className={pool.status === 'SETTLED' ? 'bg-green-600 text-white border-0' : ''}
                          >
                            {pool.status === 'SETTLED' ? 'Settled' :
                             pool.status === 'ORDERING' ? 'Ordering' :
                             pool.status === 'CANCELLED' ? 'Cancelled' :
                             'Closed'}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                          <span>{pool.participants?.length || 0} participant{(pool.participants?.length || 0) !== 1 ? 's' : ''}</span>
                          <span>${collectedAmount.toFixed(2)} / ${totalAmount.toFixed(2)}</span>
                        </div>
                        {closedDate && (
                          <p className="text-xs text-muted-foreground">
                            {pool.status === 'CANCELLED' ? t('profile.cancelledOn', 'Cancelled') : t('profile.closedOn', 'Closed')}: {closedDate}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Pool Detail Popup */}
      <Dialog open={showPoolDetailPopup} onOpenChange={(open) => {
        setShowPoolDetailPopup(open);
        if (!open) {
          setSelectedPool(null);
          setPoolContributionAmount('');
        }
      }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {selectedPool && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  {selectedPool.customName || selectedPool.business?.name || 'Pool Share'}
                </DialogTitle>
                <DialogDescription>
                  Pool Code: {selectedPool.poolCode}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4 py-4">
                {/* Pool Status & Progress */}
                <div className="p-4 bg-muted/50 rounded-lg space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{t('common.status', 'Status')}</span>
                    <Badge>{selectedPool.status}</Badge>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span>{t('profile.collected', 'Collected')}</span>
                      <span className="font-medium">
                        ${parseFloat(selectedPool.collectedAmount || '0').toFixed(2)} / ${parseFloat(selectedPool.totalAmount || '0').toFixed(2)}
                      </span>
                    </div>
                    <Progress 
                      value={parseFloat(selectedPool.totalAmount || '0') > 0 
                        ? (parseFloat(selectedPool.collectedAmount || '0') / parseFloat(selectedPool.totalAmount || '0')) * 100 
                        : 0
                      } 
                      className="h-2" 
                    />
                  </div>
                </div>

                {/* Participants */}
                <div>
                  <h4 className="font-medium text-sm mb-2">Participants ({selectedPool.participants?.length || 0})</h4>
                  <div className="space-y-2">
                    {selectedPool.participants?.map((participant: any) => (
                      <div key={participant.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-8 w-8">
                            {participant.profilePicture ? (
                              <AvatarImage src={participant.profilePicture} />
                            ) : (
                              <AvatarFallback className="text-xs">
                                {participant.displayName?.charAt(0)?.toUpperCase() || 'U'}
                              </AvatarFallback>
                            )}
                          </Avatar>
                          <span className="text-sm">{participant.displayName}</span>
                          {participant.userId === selectedPool.creatorId && (
                            <Badge variant="outline" className="text-xs">Creator</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">${parseFloat(participant.amountContributed || '0').toFixed(2)}</span>
                          {participant.isPaid && (
                            <Badge variant="secondary" className="text-xs">Paid</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Items */}
                {selectedPool.items?.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm mb-2">Items ({selectedPool.items.length})</h4>
                    <div className="space-y-2">
                      {selectedPool.items.map((item: any) => (
                        <div key={item.id} className="flex items-center justify-between p-2 bg-muted/30 rounded-lg">
                          <div>
                            <p className="text-sm font-medium">{item.itemName}</p>
                            <p className="text-xs text-muted-foreground">Added by {item.addedByDisplayName}</p>
                            {item.specialInstructions && (
                              <p className="text-xs italic text-muted-foreground">{item.specialInstructions}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-medium">${parseFloat(item.itemPrice || '0').toFixed(2)}</p>
                            {item.quantity > 1 && <p className="text-xs text-muted-foreground">x{item.quantity}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Contribute Section */}
                {(selectedPool.status === 'OPEN' || selectedPool.status === 'COLLECTING') && (
                  <div className="p-4 border rounded-lg space-y-3">
                    <h4 className="font-medium text-sm">{t('profile.contributeToPool', 'Contribute to Pool')}</h4>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                        <Input
                          type="number"
                          placeholder="0.00"
                          value={poolContributionAmount}
                          onChange={(e) => setPoolContributionAmount(e.target.value)}
                          className="pl-7"
                          min="0"
                          step="0.01"
                        />
                      </div>
                      <Button 
                        onClick={handlePoolContribute}
                        disabled={poolContributeMutation.isPending || !poolContributionAmount}
                      >
                        {poolContributeMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          t('common.pay', 'Pay')
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Your wallet balance: ${parseFloat(user?.walletBalance?.toString() || '0').toFixed(2)}
                    </p>
                  </div>
                )}

                {/* QR Code Section */}
                <div className="text-center p-4 border rounded-lg">
                  <p className="text-sm font-medium mb-2">{t('profile.sharePoolQR', 'Share Pool QR Code')}</p>
                  <div className="inline-block p-4 bg-white rounded-lg">
                    <QRCodeSVG 
                      value={selectedPool.qrCode || selectedPool.id?.toString() || ""} 
                      size={128}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">{t('profile.scanToJoinPool', 'Scan to join this pool')}</p>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setShowPoolDetailPopup(false)}>
                  {t('common.close', 'Close')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Tickets List Popup */}
      <Dialog open={showTicketsPopup} onOpenChange={setShowTicketsPopup}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ticket className="h-5 w-5 text-purple-500" />
              {t('profile.tickets', 'My Tickets')}
            </DialogTitle>
            <DialogDescription>
              {t('profile.yourEventTickets', 'Your event tickets')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-4">
            {loadingTickets ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}
              </div>
            ) : tickets.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Ticket className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>{t('profile.noTickets', 'No tickets yet')}</p>
                <p className="text-sm mt-1">{t('profile.purchaseTicketsHint', 'Purchase tickets to events to see them here!')}</p>
                <Button className="mt-4" onClick={() => { setShowTicketsPopup(false); navigate('/events'); }}>
                  {t('events.upcomingEvents', 'Browse Events')}
                </Button>
              </div>
            ) : (
              tickets.filter((t: any) => t.status !== 'GIFTED').map((ticket: any, idx: number) => (
                <div
                  key={idx}
                  className={cn(
                    "p-4 rounded-lg space-y-2 cursor-pointer transition-colors",
                    ticket.isGift && ticket.receiverId === user?.id
                      ? "ring-2 ring-pink-500 bg-muted/50 hover:bg-muted/70"
                      : "bg-muted/50 hover:bg-muted/70"
                  )}
                  onClick={() => {
                    setSelectedTicket(ticket);
                    setShowTicketsPopup(false);
                    setShowTicketDetailPopup(true);
                  }}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      {ticket.event?.imageUrl ? (
                        <img src={ticket.event.imageUrl} alt={ticket.event.title} className="h-12 w-12 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      ) : (
                        <div className="h-12 w-12 rounded bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                          <Ticket className="h-6 w-6 text-purple-500" />
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-sm">{ticket.event?.title || 'Event Ticket'}</p>
                        <p className="text-xs text-muted-foreground">#{ticket.ticketNumber}</p>
                        {ticket.event?.startDate && (
                          <p className="text-xs text-muted-foreground">{format(new Date(ticket.event.startDate), 'PPP')}</p>
                        )}
                        {ticket.event?.startDate && new Date(ticket.event.startDate) > new Date() && ticket.status === 'ACTIVE' && (
                          <div className="mt-1">
                            <FlashSaleTimer endTime={ticket.event.startDate} variant="badge" icon={Clock} hideOnExpire />
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge className={getTicketStatusBadge(ticket).className}>
                        {getTicketStatusBadge(ticket).label}
                      </Badge>
                      {(ticket.isGift || ticket.giftMessage) && (
                        <div className="flex items-center gap-1 text-pink-500">
                          <Gift className="h-3 w-3" />
                          <span className="text-xs">Gift</span>
                        </div>
                      )}
                    </div>
                  </div>
                  {ticket.giftMessage && (
                    <div className="flex items-start gap-2 mt-2 p-2 bg-pink-50 dark:bg-pink-900/20 rounded">
                      <Gift className="h-4 w-4 text-pink-500 flex-shrink-0 mt-0.5" />
                      <p className="text-xs text-pink-600 dark:text-pink-400 italic">"{ticket.giftMessage}"</p>
                    </div>
                  )}
                </div>
              ))
            )}
            {/* Gifted Tickets dropdown */}
            {(() => {
              const giftedTickets = tickets.filter((t: any) => t.status === 'GIFTED');
              if (giftedTickets.length === 0) return null;
              return (
                <div className="mt-4">
                  <Collapsible open={showGiftedTickets} onOpenChange={setShowGiftedTickets}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" className="w-full justify-between h-9 px-2">
                        <span className="text-sm font-medium">Gifted to Others</span>
                        <span className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[10px]">{giftedTickets.length}</Badge>
                          {showGiftedTickets ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </span>
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-2 mt-2">
                      {giftedTickets.map((ticket: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-3 bg-muted/40 rounded-lg space-y-2 opacity-70"
                          onClick={() => {
                            setSelectedTicket(ticket);
                            setShowTicketsPopup(false);
                            setShowTicketDetailPopup(true);
                          }}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              {ticket.event?.imageUrl ? (
                                <img src={ticket.event.imageUrl} alt={ticket.event.title} className="h-10 w-10 rounded object-cover opacity-60" />
                              ) : (
                                <div className="h-10 w-10 rounded bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                                  <Ticket className="h-5 w-5 text-purple-500 opacity-60" />
                                </div>
                              )}
                              <div>
                                <p className="font-medium text-sm">{ticket.event?.title || 'Event Ticket'}</p>
                                <p className="text-xs text-muted-foreground">#{ticket.ticketNumber}</p>
                                <Badge className="mt-1 text-[10px] bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300">Gifted Away</Badge>
                              </div>
                            </div>
                            <Gift className="h-4 w-4 text-pink-500 opacity-60" />
                          </div>
                        </div>
                      ))}
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>

      {/* Booking Detail Dialog */}
      <Dialog open={showBookingDetailDialog} onOpenChange={(open) => {
        setShowBookingDetailDialog(open);
        if (!open) setSelectedBookingDetail(null);
      }}>
        <DialogContent className="max-w-md">
          {selectedBookingDetail && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-teal-500" />
                  {selectedBookingDetail.businessName || selectedBookingDetail.serviceName || 'Booking'}
                </DialogTitle>
                <DialogDescription>
                  Booking details and confirmation
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-2">
                {selectedBookingDetail.serviceName && selectedBookingDetail.businessName && (
                  <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                    <Store className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium">{selectedBookingDetail.businessName}</p>
                      <p className="text-xs text-muted-foreground">{selectedBookingDetail.serviceName}</p>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                  <Clock className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">
                      {format(new Date(selectedBookingDetail.startTime || selectedBookingDetail.bookingDate), 'MMMM d, yyyy')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(selectedBookingDetail.startTime || selectedBookingDetail.bookingDate), 'h:mm a')}
                      {selectedBookingDetail.endTime && ` – ${format(new Date(selectedBookingDetail.endTime), 'h:mm a')}`}
                    </p>
                    {new Date(selectedBookingDetail.startTime || selectedBookingDetail.bookingDate) > new Date() && (
                      <div className="mt-1.5">
                        <CountdownTimer targetDate={new Date(selectedBookingDetail.startTime || selectedBookingDetail.bookingDate)} />
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                  <span className="text-sm font-medium">Status</span>
                  <Badge variant={selectedBookingDetail.status === 'CONFIRMED' ? 'default' : 'secondary'} className={selectedBookingDetail.status === 'CONFIRMED' ? 'bg-teal-500' : ''}>
                    {selectedBookingDetail.status}
                  </Badge>
                </div>
                {selectedBookingDetail.notes && (
                  <div className="p-3 bg-muted/50 rounded-lg">
                    <p className="text-xs text-muted-foreground mb-1">Notes</p>
                    <p className="text-sm">{selectedBookingDetail.notes}</p>
                  </div>
                )}

                {/* Staff member info */}
                {selectedBookingDetail.staffName && (
                  <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                      {selectedBookingDetail.staffPhoto ? (
                        <img src={selectedBookingDetail.staffPhoto} alt={selectedBookingDetail.staffName} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-lg">👤</span>
                      )}
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Your service provider</p>
                      <p className="text-sm font-medium">{selectedBookingDetail.staffName}</p>
                    </div>
                  </div>
                )}

                {/* QR Code for booking check-in */}
                <div className="text-center p-4 border-2 border-primary/20 rounded-xl bg-primary/5">
                  <p className="text-sm font-semibold mb-3 text-primary">Show this to your service provider on arrival</p>
                  <div className="inline-block p-4 bg-white rounded-xl shadow-md">
                    <QRCodeSVG
                      value={selectedBookingDetail.confirmationCode || `booking:${selectedBookingDetail.id}`}
                      size={160}
                      level="H"
                    />
                  </div>
                  {selectedBookingDetail.confirmationCode && (
                    <p className="text-xs text-muted-foreground mt-3 font-mono">{selectedBookingDetail.confirmationCode}</p>
                  )}
                </div>

                {selectedBookingDetail.businessId && (
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => {
                      setShowBookingDetailDialog(false);
                      navigate(`/business/${selectedBookingDetail.businessId}`);
                    }}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    {t('profile.visitBusiness', 'Visit Business')}
                  </Button>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Ticket Detail Popup with Expandable QR */}
      <Dialog open={showTicketDetailPopup} onOpenChange={(open) => {
        setShowTicketDetailPopup(open);
        if (!open) {
          setSelectedTicket(null);
          setTicketQrExpanded(false);
        }
      }}>
        <DialogContent className={cn(
          ticketQrExpanded ? "max-w-md" : "max-w-lg max-h-[90vh] overflow-y-auto",
          selectedTicket?.isGift && selectedTicket?.receiverId === user?.id && "ring-2 ring-pink-500"
        )}>
          {selectedTicket && (
            <>
              {ticketQrExpanded ? (
                <div className="flex flex-col items-center py-8">
                  {isTicketOwner ? (
                    <>
                      <div className="p-6 bg-white rounded-xl shadow-lg">
                        <QRCodeSVG 
                          value={selectedTicket.qrCode || `ticket:${selectedTicket.id}`} 
                          size={256}
                        />
                      </div>
                      <p className="text-sm font-medium mt-4">{selectedTicket.event?.title}</p>
                      <p className="text-xs text-muted-foreground">Ticket #{selectedTicket.ticketNumber}</p>
                    </>
                  ) : (
                    <div className="relative w-64 h-64 rounded-xl overflow-hidden">
                      <div className="w-full h-full blur-xl select-none pointer-events-none opacity-40 bg-gradient-to-br from-gray-300 to-gray-500" />
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                        <Lock className="h-8 w-8 text-muted-foreground" />
                        <p className="text-sm font-medium">
                          This is not your ticket. Only {selectedTicket.user?.displayName || selectedTicket.user?.fullName || selectedTicket.user?.username || 'the ticket holder'} can use this.
                        </p>
                      </div>
                    </div>
                  )}
                  <Button 
                    variant="outline" 
                    className="mt-6"
                    onClick={() => setTicketQrExpanded(false)}
                  >
                    {t('common.showDetails', 'Show Details')}
                  </Button>
                </div>
              ) : (
                <>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Ticket className="h-5 w-5 text-purple-500" />
                      {selectedTicket.event?.title || 'Event Ticket'}
                    </DialogTitle>
                    {isTicketOwner && (
                      <DialogDescription>
                        Ticket #{selectedTicket.ticketNumber}
                      </DialogDescription>
                    )}
                  </DialogHeader>
                  
                  <div className="space-y-4 py-4">
                    {/* Event Image */}
                    {selectedTicket.event?.imageUrl && (
                      <img 
                        src={selectedTicket.event.imageUrl} 
                        alt={selectedTicket.event.title} 
                        className="w-full h-40 object-cover rounded-lg" 
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}

                    {/* Host Business */}
                    {(selectedTicket.event?.businessId || selectedTicket.event?.businessName) && (
                      <a
                        href={`/business/${selectedTicket.event.businessId}`}
                        className="flex items-center gap-3 group"
                        onClick={() => setShowTicketDetailPopup(false)}
                      >
                        {selectedTicket.event.businessLogoUrl ? (
                          <img
                            src={selectedTicket.event.businessLogoUrl}
                            alt={selectedTicket.event.businessName || "Host"}
                            className="w-9 h-9 rounded-full object-cover border border-border flex-shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center flex-shrink-0 border border-border">
                            <span className="text-xs font-semibold text-muted-foreground">
                              {(selectedTicket.event.businessName || "H")[0].toUpperCase()}
                            </span>
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-sm font-medium group-hover:underline truncate">
                            {selectedTicket.event.businessName || "View Host"}
                          </p>
                          <p className="text-xs text-muted-foreground">Host Business</p>
                        </div>
                        <ExternalLink className="h-3.5 w-3.5 text-muted-foreground ml-auto flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </a>
                    )}

                    {/* Attendee Count */}
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Users className="h-4 w-4 flex-shrink-0" />
                      <span className="font-medium tabular-nums">
                        {(ticketAttendeeData?.count ?? selectedTicket.event?.attendeeCount ?? 0).toLocaleString()}
                      </span>
                      <span>{(ticketAttendeeData?.count ?? selectedTicket.event?.attendeeCount ?? 0) === 1 ? "attendee" : "attendees"}</span>
                    </div>

                    {/* Ticket Status — hidden for gifted-away tickets (gift section below explains it) */}
                    {selectedTicket.status !== 'GIFTED' && (
                      <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                        <span className="text-sm font-medium">{t('common.status', 'Status')}</span>
                        <Badge className={getTicketStatusBadge(selectedTicket).className}>
                          {getTicketStatusBadge(selectedTicket).label}
                        </Badge>
                      </div>
                    )}

                    {selectedTicket.status === 'REFUND_REQUESTED' && (
                      <div className="p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                        <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">Refund request is pending review</p>
                      </div>
                    )}

                    {selectedTicket.status === 'REFUNDED' && (
                      <div className="p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                        <p className="text-sm font-medium text-green-800 dark:text-green-200">Refund has been processed to your wallet</p>
                      </div>
                    )}

                    {/* Gift Message */}
                    {(selectedTicket.isGift || selectedTicket.giftMessage) && (
                      <div className="p-3 bg-pink-50 dark:bg-pink-900/20 border border-pink-200 dark:border-pink-800 rounded-lg">
                        <div className="flex items-center gap-2 mb-2">
                          <Gift className="h-4 w-4 text-pink-500" />
                          <span className="text-sm font-medium text-pink-600 dark:text-pink-400">{t('profile.giftTicket', 'This is a gift ticket!')}</span>
                        </div>
                        {selectedTicket.giftMessage && (
                          <p className="text-sm italic text-pink-600 dark:text-pink-400">"{selectedTicket.giftMessage}"</p>
                        )}
                        {selectedTicket.senderName && (
                          <div className="flex items-center gap-2 mt-2">
                            {selectedTicket.senderPhotoUrl ? (
                              <img src={selectedTicket.senderPhotoUrl} alt={selectedTicket.senderName} className="h-6 w-6 rounded-full object-cover border border-pink-200" />
                            ) : (
                              <div className="h-6 w-6 rounded-full bg-pink-200 dark:bg-pink-800 flex items-center justify-center text-[10px] font-bold text-pink-700 dark:text-pink-300">
                                {selectedTicket.senderName[0].toUpperCase()}
                              </div>
                            )}
                            <span className="text-xs font-medium text-pink-700 dark:text-pink-300">From {selectedTicket.senderName}</span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Event Details */}
                    <div className="space-y-2">
                      {selectedTicket.event?.startDate && (
                        <div className="flex items-center gap-2 text-sm">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <span>{format(new Date(selectedTicket.event.startDate), 'PPP p')}</span>
                        </div>
                      )}
                      {selectedTicket.event?.startDate && new Date(selectedTicket.event.startDate) > new Date() && (
                        <div className="flex items-center gap-1.5 text-sm">
                          <FlashSaleTimer endTime={selectedTicket.event.startDate} variant="badge" icon={Clock} hideOnExpire />
                        </div>
                      )}
                      {selectedTicket.event?.location && (
                        <div className="flex items-center gap-2 text-sm">
                          <MapPin className="h-4 w-4 text-muted-foreground" />
                          <span>{selectedTicket.event.location}</span>
                        </div>
                      )}
                    </div>

                    {/* QR Code - Expandable */}
                    {isTicketOwner ? (
                      <div 
                        className="text-center p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => setTicketQrExpanded(true)}
                      >
                        <p className="text-sm font-medium mb-2">{t('profile.tapToExpandQR', 'Tap to expand QR code')}</p>
                        <div className="inline-block p-3 bg-white rounded-lg shadow">
                          <QRCodeSVG 
                            value={selectedTicket.qrCode || `ticket:${selectedTicket.id}`} 
                            size={96}
                          />
                        </div>
                        <p className="text-xs text-muted-foreground mt-2">{t('profile.showAtEntrance', 'Show this at the entrance')}</p>
                      </div>
                    ) : (
                      <div className="relative rounded-lg overflow-hidden p-4 border">
                        <div className="absolute inset-0 backdrop-blur-xl bg-muted/30 blur-xl" />
                        <div className="relative flex flex-col items-center gap-2 py-4 text-center">
                          <Lock className="h-8 w-8 text-muted-foreground" />
                          <p className="text-sm font-medium">
                            This is not your ticket. Only {selectedTicket.user?.displayName || selectedTicket.user?.fullName || selectedTicket.user?.username || 'the ticket holder'} can use this.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Ticket Info */}
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>Ticket Type: {selectedTicket.ticketType?.name || 'Standard'}</p>
                      {selectedTicket.purchasedAt && (
                        <p>Purchased: {format(new Date(selectedTicket.purchasedAt), 'PPP')}</p>
                      )}
                    </div>
                  </div>

                  <DialogFooter>
                    <Button onClick={() => setShowTicketDetailPopup(false)}>
                      {t('common.close', 'Close')}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Booking Reminder Popup - Persists until tapped */}
      <Dialog open={showBookingReminder} onOpenChange={(open) => {
        if (!open) dismissBookingReminder();
      }}>
        <DialogContent className="max-w-sm">
          {reminderBooking && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-teal-500 animate-pulse" />
                  {t('profile.bookingReminder', 'Booking Reminder')}
                </DialogTitle>
                <DialogDescription>
                  {t('profile.bookingReminderDesc', 'Your upcoming booking is in less than 12 hours!')}
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4 py-4">
                <div className="p-4 bg-teal-50 dark:bg-teal-900/20 border border-teal-200 dark:border-teal-800 rounded-lg">
                  <h3 className="font-medium text-lg">{reminderBooking.businessName || reminderBooking.serviceName || 'Your Booking'}</h3>
                  {reminderBooking.serviceName && reminderBooking.businessName && (
                    <p className="text-sm text-muted-foreground">{reminderBooking.serviceName}</p>
                  )}
                  <div className="flex items-center gap-2 mt-3 text-sm">
                    <Calendar className="h-4 w-4 text-teal-600" />
                    <span className="font-medium">
                      {format(new Date(reminderBooking.startTime || reminderBooking.bookingDate), 'EEEE, MMMM d, yyyy')}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-sm">
                    <Clock className="h-4 w-4 text-teal-600" />
                    <span className="font-medium">
                      {format(new Date(reminderBooking.startTime || reminderBooking.bookingDate), 'h:mm a')}
                    </span>
                  </div>
                </div>
                
                <p className="text-xs text-center text-muted-foreground">
                  {t('profile.tapToDismiss', 'Tap below to dismiss this reminder')}
                </p>
              </div>

              <DialogFooter>
                <Button 
                  className="w-full bg-teal-500 hover:bg-teal-600"
                  onClick={dismissBookingReminder}
                >
                  {t('common.gotIt', 'Got it, thanks!')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Unfriend Confirmation Dialog */}
      <AlertDialog open={!!unfriendTarget} onOpenChange={(open) => { if (!open) setUnfriendTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('profile.removeFriend', 'Remove Friend?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('profile.removeFriendConfirm', `Are you sure you want to remove ${unfriendTarget?.fullName || unfriendTarget?.username || ''} from your friends?`)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={confirmUnfriend}>{t('common.remove', 'Remove')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Consumer Pool Window for Join by Code */}
      <ConsumerPoolWindow
        open={showConsumerPoolWindow}
        onClose={() => setShowConsumerPoolWindow(false)}
        pool={selectedPool || undefined}
      />
      <div className="mt-4">
        <LegalFooterLinks />
      </div>
    </div>
  );
}
