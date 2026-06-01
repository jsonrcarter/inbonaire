import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { 
  Megaphone, 
  LayoutDashboard, 
  Tag, 
  Beer, 
  Image as ImageIcon, 
  Sparkles,
  Coins,
  TrendingUp,
  Plus,
  Trophy,
  MessageSquare,
  Loader2,
  CreditCard,
  DollarSign,
  Wallet,
  TicketPercent,
  AlertTriangle,
  RefreshCw,
  Clock,
} from "lucide-react";
import { SpecialOffersManager } from "./special-offers-manager";
import { HappyHourManagementTab } from "./happy-hour-management-tab";
import { PosterMaker } from "./poster-maker";
import { BusinessChallengesTab } from "./business-challenges-tab";
import { PromoCodeManager } from "./promo-code-manager";
import { CardPaymentForm, type CardPaymentExtra } from "@/components/ui/card-payment-form";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { SectionErrorBoundary } from "@/components/section-error-boundary";

const PROMOTIONAL_BANNER_DURATION = 30;

interface AdsTabProps {
  businessId: number;
  businessAccount: any;
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
}

export function AdsTab({ businessId, businessAccount, businessType }: AdsTabProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");

  const { data: currentUser } = useQuery<any>({
    queryKey: ['/api/user'],
  });
  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
  const [showBannerDialog, setShowBannerDialog] = useState(false);
  const [bannerPaymentMethod, setBannerPaymentMethod] = useState<'card' | 'wallet'>('card');
  const [selectedBannerTier, setSelectedBannerTier] = useState<'daily' | '15' | '30'>('30');
  const [showBuyCreditsDialog, setShowBuyCreditsDialog] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState("10");

  const { data: adPricingData } = useQuery<any>({
    queryKey: ['/api/config/ad-pricing'],
  });
  const PROMOTIONAL_BANNER_DAILY = adPricingData?.promotionalBannerDaily ?? 3.50;
  const PROMOTIONAL_BANNER_15 = adPricingData?.promotionalBanner15 ?? 40;
  const PROMOTIONAL_BANNER_30 = adPricingData?.promotionalBanner30 ?? 80;

  const purchaseCreditsMutation = useMutation({
    mutationFn: async (amount: string) => {
      const res = await apiRequest("POST", "/api/ads/credits/purchase", {
        businessId,
        amount
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/credits", businessId] });
      toast({
        title: "Credits Purchased",
        description: `Successfully purchased $${parseFloat(purchaseAmount).toFixed(2)} in advertisement credits.`,
      });
      setShowBuyCreditsDialog(false);
    },
    onError: (error: any) => {
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to purchase credits. Check your wallet balance.",
        variant: "destructive",
      });
    }
  });

  const activateBannerMutation = useMutation({
    mutationFn: async (opts: { paymentMethod: 'card' | 'wallet'; paymentToken?: string; billingAddress?: any; payerAuth?: any; binCountry?: string }) => {
      const category = businessType === "RESTAURANT" ? "FOOD" : businessType === "SHOP" ? "SHOPPING" : "SERVICES";
      const durationDays = selectedBannerTier === 'daily' ? 1 : selectedBannerTier === '15' ? 15 : 30;
      const planId = selectedBannerTier === 'daily' ? 'promotional_banner_daily' : selectedBannerTier === '15' ? 'promotional_banner_15' : 'promotional_banner_30';
      const res = await apiRequest("POST", "/api/ads/banner", {
        businessId,
        planId,
        durationDays,
        category,
        paymentMethod: opts.paymentMethod,
        paymentToken: opts.paymentToken,
        billingAddress: opts.billingAddress,
        payerAuth: opts.payerAuth,
        binCountry: opts.binCountry,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/credits", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "advertisements"] });
      const label = selectedBannerTier === 'daily' ? '1 day' : selectedBannerTier === '15' ? '15 days' : '30 days';
      toast({
        title: "Promotional Banner Activated",
        description: `Your promotional banner has been successfully activated for ${label}.`,
      });
      setShowBannerDialog(false);
    },
    onError: (error: any) => {
      toast({
        title: "Activation Failed",
        description: error.message || "Failed to activate banner.",
        variant: "destructive",
      });
    }
  });

  const { data: creditInfo } = useQuery({
    queryKey: ['/api/business/credits', businessId],
    queryFn: async () => {
      const response = await fetch(`/api/business/credits/${businessId}`, {
        credentials: 'include'
      });
      if (!response.ok) return { balance: 0 };
      return response.json();
    },
    enabled: !!businessId && businessId > 0,
  });

  const { data: deals = [] } = useQuery<any[]>({
    queryKey: ["/api/businesses", businessId, "deals"],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/deals`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  const { data: ads = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses', businessId, 'advertisements'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/advertisements`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  const activeBannerAds = ads.filter(ad => ad.status === 'ACTIVE' || ad.isActive).length;
  const totalImpressions = ads.reduce((sum, ad) => sum + (ad.impressions || 0), 0);
  const activeSpecialOffers = deals.filter(d => d.isActive && d.paymentStatus === 'PAID').length;
  const balance = creditInfo?.balance || 0;

  const handleBannerCardPayment = (token: string, _saveCard?: boolean, extra?: CardPaymentExtra) => {
    activateBannerMutation.mutate({
      paymentMethod: 'card',
      paymentToken: token,
      billingAddress: extra?.billingAddress,
      payerAuth: extra?.payerAuth,
      binCountry: extra?.binCountry,
    });
  };

  const handleBannerWalletPayment = () => {
    activateBannerMutation.mutate({ paymentMethod: 'wallet' });
  };

  return (
    <div className="space-y-6">
      <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 dark:from-yellow-950 dark:to-amber-950 border-yellow-200 dark:border-yellow-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-yellow-100 dark:bg-yellow-900">
                <Coins className="h-8 w-8 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-muted-foreground">Advertisement Credits</p>
                <p className="text-3xl font-bold text-yellow-600">${Number(balance).toFixed(2)}</p>
              </div>
            </div>
            <Button 
              className="bg-yellow-600 hover:bg-yellow-700 text-white gap-2"
              onClick={() => setShowBuyCreditsDialog(true)}
            >
              <Plus className="h-4 w-4" />
              Buy Credits
            </Button>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="flex w-full overflow-x-auto h-auto p-1 gap-1 bg-muted/50">
          <TabsTrigger value="overview" className="flex items-center gap-2 py-2 shrink-0">
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden md:inline">Overview</span>
          </TabsTrigger>
          <TabsTrigger value="special-offers" className="flex items-center gap-2 py-2 shrink-0">
            <Tag className="h-4 w-4" />
            <span className="hidden md:inline">Special Offers</span>
          </TabsTrigger>
          <TabsTrigger value="promo-codes" className="flex items-center gap-2 py-2 shrink-0">
            <TicketPercent className="h-4 w-4" />
            <span className="hidden md:inline">Promo Codes</span>
          </TabsTrigger>
          {businessType === "RESTAURANT" && (
            <TabsTrigger value="happy-hours" className="flex items-center gap-2 py-2 shrink-0">
              <Beer className="h-4 w-4" />
              <span className="hidden md:inline">Happy Hours</span>
            </TabsTrigger>
          )}
          <TabsTrigger value="promotional-banners" className="flex items-center gap-2 py-2 shrink-0">
            <Megaphone className="h-4 w-4" />
            <span className="hidden md:inline">Promo Banners</span>
          </TabsTrigger>
          <TabsTrigger value="challenges" className="flex items-center gap-2 py-2 shrink-0">
            <Trophy className="h-4 w-4" />
            <span className="hidden md:inline">Challenges</span>
          </TabsTrigger>
          <TabsTrigger value="poster-maker" className="flex items-center gap-2 py-2 shrink-0 text-violet-600">
            <Sparkles className="h-4 w-4" />
            <span className="hidden md:inline">Poster Maker</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6 space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Tag className="h-4 w-4" />
                  Active Special Offers
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeSpecialOffers}</div>
                <p className="text-xs text-muted-foreground mt-1">Pricing based on duration</p>
                <Button variant="link" className="px-0 h-auto text-xs" onClick={() => setActiveTab("special-offers")}>
                  Manage Offers →
                </Button>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Megaphone className="h-4 w-4" />
                  Promotional Banners
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeBannerAds}</div>
                <p className="text-xs text-muted-foreground mt-1">${PROMOTIONAL_BANNER_DAILY}/day, ${PROMOTIONAL_BANNER_15}/15d, ${PROMOTIONAL_BANNER_30}/30d</p>
                <Button variant="link" className="px-0 h-auto text-xs" onClick={() => setActiveTab("promotional-banners")}>
                  View Banners →
                </Button>
              </CardContent>
            </Card>

            <Card className="bg-violet-50 dark:bg-violet-950/20 border-violet-100 dark:border-violet-900">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-violet-600 dark:text-violet-400 flex items-center gap-2">
                  <Sparkles className="h-4 w-4" />
                  Poster Maker (AI)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground mb-3">Create professional ad posters in seconds with AI.</p>
                <Button 
                  size="sm" 
                  className="w-full bg-violet-600 hover:bg-violet-700 text-white"
                  onClick={() => setActiveTab("poster-maker")}
                >
                  Launch AI tool
                </Button>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
             <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Quick Actions</CardTitle>
                </CardHeader>
                <CardContent className="grid grid-cols-2 gap-3">
                  <Button variant="outline" className="h-auto py-4 flex-col gap-2" onClick={() => setActiveTab("special-offers")}>
                    <Tag className="h-5 w-5" />
                    New Offer
                  </Button>
                  <Button variant="outline" className="h-auto py-4 flex-col gap-2" onClick={() => setActiveTab("promotional-banners")}>
                    <Megaphone className="h-5 w-5" />
                    New Banner
                  </Button>
                  {businessType === "RESTAURANT" && (
                    <Button variant="outline" className="h-auto py-4 flex-col gap-2" onClick={() => setActiveTab("happy-hours")}>
                      <Beer className="h-5 w-5" />
                      Manage HH
                    </Button>
                  )}
                  <Button variant="outline" className="h-auto py-4 flex-col gap-2" onClick={() => setActiveTab("poster-maker")}>
                    <ImageIcon className="h-5 w-5" />
                    Design Poster
                  </Button>
                </CardContent>
             </Card>

             <Card>
                <CardHeader>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    Marketing Insights
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-col items-center justify-center py-6 text-center text-muted-foreground">
                  <div className="grid grid-cols-2 gap-4 w-full mb-4">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">{totalImpressions}</p>
                      <p className="text-xs">Impressions</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-primary">{ads.length}</p>
                      <p className="text-xs">Total Ads</p>
                    </div>
                  </div>
                  <p className="text-sm">
                    {ads.length > 0 
                      ? "Keep track of your campaign performance here." 
                      : "Insights will appear here once your ads have started running."}
                  </p>
                </CardContent>
             </Card>
          </div>

          <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/10">
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <Trophy className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-800 dark:text-green-200">Community Challenges — Free!</p>
                  <p className="text-xs text-green-700 dark:text-green-300">
                    Create interactive QR challenges to engage your customers at no cost.
                  </p>
                </div>
                <Button variant="outline" size="sm" className="ml-auto shrink-0" onClick={() => setActiveTab("challenges")}>
                  Get Started
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="special-offers" className="mt-6">
          <SpecialOffersManager businessId={businessId} />
        </TabsContent>

        <TabsContent value="promo-codes" className="mt-6">
          <PromoCodeManager businessId={businessId} />
        </TabsContent>

        {businessType === "RESTAURANT" && (
          <TabsContent value="happy-hours" className="mt-6">
            <HappyHourManagementTab business={businessAccount} businessAccount={businessAccount} />
          </TabsContent>
        )}

        <TabsContent value="promotional-banners" className="mt-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold">Promotional Banners</h3>
              <p className="text-sm text-muted-foreground">High-visibility banner ads — ${PROMOTIONAL_BANNER_DAILY}/day, ${PROMOTIONAL_BANNER_15}/15 days, ${PROMOTIONAL_BANNER_30}/30 days</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { tier: 'daily' as const, price: PROMOTIONAL_BANNER_DAILY, label: 'Daily', desc: '1 day' },
                { tier: '15' as const, price: PROMOTIONAL_BANNER_15, label: '15 Days', desc: 'Best value for short runs' },
                { tier: '30' as const, price: PROMOTIONAL_BANNER_30, label: '30 Days', desc: 'Maximum exposure' },
              ].map(({ tier, price, label, desc }) => (
                <Card key={tier} className={`relative overflow-hidden cursor-pointer transition-all ${selectedBannerTier === tier ? 'ring-2 ring-primary' : ''}`} onClick={() => { setSelectedBannerTier(tier); setShowBannerDialog(true); }}>
                  <CardHeader>
                    <CardTitle className="text-base">{label} Plan</CardTitle>
                    <div className="mt-1">
                      <span className="text-3xl font-bold">${price.toFixed(2)}</span>
                      <span className="text-sm text-muted-foreground ml-1">/ {desc}</span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <ul className="text-sm space-y-1.5">
                      {['Home page placement', 'Category page placement', 'Click tracking & analytics', 'Performance reporting'].map(f => (
                        <li key={f} className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-green-100 text-green-700 h-5 w-5 rounded-full p-0 flex items-center justify-center text-[10px]">✓</Badge>
                          {f}
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                  <div className="p-6 pt-0">
                    <Button className="w-full" onClick={(e) => { e.stopPropagation(); setSelectedBannerTier(tier); setShowBannerDialog(true); }}>
                      <CreditCard className="h-4 w-4 mr-2" />
                      Buy — ${price.toFixed(2)}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>

            {ads.length > 0 && (
              <div className="space-y-4">
                <h4 className="text-sm font-semibold">Your Campaigns</h4>
                {ads.map((ad: any) => {
                  const endDate = ad.endDate ? new Date(ad.endDate) : null;
                  const now = new Date();
                  const isExpiringSoon = endDate && (endDate.getTime() - now.getTime()) <= 24 * 60 * 60 * 1000 && endDate > now;
                  const isExpired = endDate && endDate <= now;
                  const hoursLeft = endDate ? Math.max(0, Math.round((endDate.getTime() - now.getTime()) / (1000 * 60 * 60))) : null;

                  return (
                    <Card key={ad.id} className={isExpiringSoon ? 'border-amber-400 bg-amber-50/50 dark:bg-amber-950/20' : ''}>
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-medium text-sm truncate">{ad.title}</p>
                              {(ad.status === 'ACTIVE' || ad.isActive) && !isExpired && (
                                <Badge variant="secondary" className="bg-green-100 text-green-700 text-[10px]">Active</Badge>
                              )}
                              {isExpired && (
                                <Badge variant="secondary" className="bg-gray-100 text-gray-600 text-[10px]">Expired</Badge>
                              )}
                              {isExpiringSoon && !isExpired && (
                                <Badge className="bg-amber-500 text-white text-[10px] border-none animate-pulse">
                                  <AlertTriangle className="h-3 w-3 mr-1" />
                                  Expiring Soon
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span>{ad.category}</span>
                              {endDate && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {isExpiringSoon && !isExpired
                                    ? `${hoursLeft}h left`
                                    : isExpired
                                      ? 'Ended'
                                      : `Ends ${endDate.toLocaleDateString()}`
                                  }
                                </span>
                              )}
                              {ad.impressions > 0 && <span>{ad.impressions} impressions</span>}
                            </div>
                          </div>
                          {(isExpiringSoon || isExpired) && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="shrink-0 text-amber-700 border-amber-300 hover:bg-amber-100"
                              onClick={() => {
                                setSelectedBannerTier('30');
                                setShowBannerDialog(true);
                              }}
                            >
                              <RefreshCw className="h-3 w-3 mr-1" />
                              Renew
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="challenges" className="mt-6">
          <BusinessChallengesTab
            businessId={businessId}
            businessName={businessAccount?.name || ""}
          />
        </TabsContent>

        <TabsContent value="poster-maker" className="mt-6">
          <SectionErrorBoundary sectionName="AI Poster Maker">
            <PosterMaker
              businessId={businessId}
              businessType={businessType}
              businessAccount={businessAccount}
              isSuperAdmin={isSuperAdmin}
            />
          </SectionErrorBoundary>
        </TabsContent>
      </Tabs>

      <Dialog open={showBannerDialog} onOpenChange={setShowBannerDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Purchase Promotional Banner</DialogTitle>
            <DialogDescription>
              Choose a promotional banner plan. Activate your banner and boost visibility.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Select Plan</Label>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant={selectedBannerTier === 'daily' ? 'default' : 'outline'}
                  className="flex-col gap-1 h-auto py-3"
                  onClick={() => setSelectedBannerTier('daily')}
                >
                  <span className="text-sm font-semibold">${PROMOTIONAL_BANNER_DAILY.toFixed(2)}</span>
                  <span className="text-xs">Per Day</span>
                </Button>
                <Button
                  variant={selectedBannerTier === '15' ? 'default' : 'outline'}
                  className="flex-col gap-1 h-auto py-3"
                  onClick={() => setSelectedBannerTier('15')}
                >
                  <span className="text-sm font-semibold">${PROMOTIONAL_BANNER_15.toFixed(2)}</span>
                  <span className="text-xs">15 Days</span>
                </Button>
                <Button
                  variant={selectedBannerTier === '30' ? 'default' : 'outline'}
                  className="flex-col gap-1 h-auto py-3"
                  onClick={() => setSelectedBannerTier('30')}
                >
                  <span className="text-sm font-semibold">${PROMOTIONAL_BANNER_30.toFixed(2)}</span>
                  <span className="text-xs">30 Days</span>
                </Button>
              </div>
            </div>
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
              <div className="space-y-1">
                <p className="text-sm font-medium">Banner Cost</p>
                <p className="text-2xl font-bold text-primary">${(selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30).toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{selectedBannerTier === 'daily' ? '1 day' : selectedBannerTier === '15' ? '15 days' : '30 days'}</p>
              </div>
              <Badge className="bg-blue-100 text-blue-700 border-blue-200">{selectedBannerTier === 'daily' ? 'Daily' : selectedBannerTier === '15' ? '15-Day' : '30-Day'} Plan</Badge>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">Payment Method</Label>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={bannerPaymentMethod === 'card' ? 'default' : 'outline'}
                  className="h-auto py-3 flex-col gap-1"
                  onClick={() => setBannerPaymentMethod('card')}
                >
                  <CreditCard className="h-5 w-5" />
                  <span className="text-xs">Card Payment</span>
                </Button>
                <Button
                  variant={bannerPaymentMethod === 'wallet' ? 'default' : 'outline'}
                  className="h-auto py-3 flex-col gap-1"
                  onClick={() => setBannerPaymentMethod('wallet')}
                >
                  <Wallet className="h-5 w-5" />
                  <span className="text-xs">Advertisement Credits (${Number(balance).toFixed(2)})</span>
                </Button>
              </div>
            </div>

            {bannerPaymentMethod === 'card' ? (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">
                  Pay securely with your card. Your banner will be activated immediately after payment.
                </p>
                <CardPaymentForm
                  onToken={handleBannerCardPayment}
                  amount={selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30}
                  buttonLabel={`Pay $${(selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30).toFixed(2)} — Activate Banner`}
                  isPending={activateBannerMutation.isPending}
                />
              </div>
            ) : (
              <div className="space-y-3">
                {balance < (selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30) && (
                  <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                    <p>Insufficient advertisement credits. You need ${((selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30) - Number(balance)).toFixed(2)} more.</p>
                  </div>
                )}
                <Button
                  className="w-full"
                  disabled={balance < (selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30) || activateBannerMutation.isPending}
                  onClick={handleBannerWalletPayment}
                >
                  {activateBannerMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  <DollarSign className="h-4 w-4 mr-1" />
                  Pay from Credits — ${(selectedBannerTier === 'daily' ? PROMOTIONAL_BANNER_DAILY : selectedBannerTier === '15' ? PROMOTIONAL_BANNER_15 : PROMOTIONAL_BANNER_30).toFixed(2)}
                </Button>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showBuyCreditsDialog} onOpenChange={setShowBuyCreditsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buy Advertisement Credits</DialogTitle>
            <DialogDescription>
              Purchase credits using your InWallet balance. Credits are used for promotional banners and special offers.
            </DialogDescription>
          </DialogHeader>
          <div className="py-6 space-y-6">
            <div className="flex flex-col items-center gap-4 text-center">
              <div className="p-4 rounded-full bg-yellow-100 dark:bg-yellow-900">
                <Coins className="h-10 w-10 text-yellow-600" />
              </div>
              <div className="w-full space-y-4 px-4 text-left">
                <div className="space-y-2">
                  <Label htmlFor="credit-amount">Amount to Buy ($)</Label>
                  <Input 
                    id="credit-amount"
                    type="number" 
                    min="10" 
                    step="1"
                    value={purchaseAmount}
                    onChange={(e) => setPurchaseAmount(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">Minimum purchase: $10.00</p>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBuyCreditsDialog(false)}>Cancel</Button>
            <Button 
              className="bg-yellow-600 hover:bg-yellow-700 text-white"
              disabled={parseFloat(purchaseAmount) < 10 || purchaseCreditsMutation.isPending}
              onClick={() => purchaseCreditsMutation.mutate(purchaseAmount)}
            >
              {purchaseCreditsMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Purchase
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
