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
  Loader2
} from "lucide-react";
import { SpecialOffersManager } from "./special-offers-manager";
import { HappyHourManagementTab } from "./happy-hour-management-tab";
import { PosterMaker } from "./poster-maker";
import { BusinessChallengesTab } from "./business-challenges-tab";
import { useLanguage } from "@/hooks/use-language";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const BANNER_AD_PLANS = [
  { id: "daily", title: "Daily Spotlight", price: 5.50, duration: "1 Day", description: "Quick boost for events or daily specials" },
  { id: "weekly", title: "Weekly Featured", price: 17.50, duration: "7 Days", description: "Maintain steady visibility for a full week", save: "55%" },
  { id: "monthly", title: "Monthly Premier", price: 40.00, duration: "30 Days", description: "Best value for long-term brand awareness", save: "75%" },
];

interface AdsTabProps {
  businessId: number;
  businessAccount: any;
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
}

export function AdsTab({ businessId, businessAccount, businessType }: AdsTabProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedPlan, setSelectedPlan] = useState<typeof BANNER_AD_PLANS[0] | null>(null);
  const [showPlanDialog, setShowPlanDialog] = useState(false);
  const [showBuyCreditsDialog, setShowBuyCreditsDialog] = useState(false);
  const [purchaseAmount, setPurchaseAmount] = useState("10");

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

  const activatePlanMutation = useMutation({
    mutationFn: async (plan: typeof BANNER_AD_PLANS[0]) => {
      const category = businessType === "RESTAURANT" ? "FOOD" : businessType === "SHOP" ? "SHOPPING" : "SERVICES";
      const res = await apiRequest("POST", "/api/ads/banner", {
        businessId,
        planId: plan.id,
        category
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/credits", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/advertisements", { businessId }] });
      toast({
        title: "Banner Ad Activated",
        description: `The ${selectedPlan?.title} has been successfully activated.`,
      });
      setShowPlanDialog(false);
    },
    onError: (error: any) => {
      toast({
        title: "Activation Failed",
        description: error.message || "Failed to activate plan. Check your credit balance.",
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
    }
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
    queryKey: ['/api/advertisements', { businessId }],
    queryFn: async () => {
      const res = await fetch(`/api/advertisements?businessId=${businessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  const activeBannerAds = ads.filter(ad => ad.status === 'ACTIVE' || ad.isActive).length;
  const totalImpressions = ads.reduce((sum, ad) => sum + (ad.impressions || 0), 0);
  const activeSpecialOffers = deals.filter(d => d.isActive && d.paymentStatus === 'PAID').length;
  const balance = creditInfo?.balance || 0;

  const handleChoosePlan = (plan: typeof BANNER_AD_PLANS[0]) => {
    setSelectedPlan(plan);
    setShowPlanDialog(true);
  };

  return (
    <div className="space-y-6">
      {/* Qredit Balance Banner */}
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
        <TabsList className="grid w-full grid-cols-2 md:grid-cols-5 h-auto p-1 gap-1 bg-muted/50">
          <TabsTrigger value="overview" className="flex items-center gap-2 py-2">
            <LayoutDashboard className="h-4 w-4" />
            <span className="hidden md:inline">Overview</span>
          </TabsTrigger>
          <TabsTrigger value="special-offers" className="flex items-center gap-2 py-2">
            <Tag className="h-4 w-4" />
            <span className="hidden md:inline">Special Offers</span>
          </TabsTrigger>
          {businessType === "RESTAURANT" && (
            <TabsTrigger value="happy-hours" className="flex items-center gap-2 py-2">
              <Beer className="h-4 w-4" />
              <span className="hidden md:inline">Happy Hours</span>
            </TabsTrigger>
          )}
          <TabsTrigger value="banner-ads" className="flex items-center gap-2 py-2">
            <Megaphone className="h-4 w-4" />
            <span className="hidden md:inline">Banner Ads</span>
          </TabsTrigger>
          <TabsTrigger value="challenges" className="flex items-center gap-2 py-2">
            <Trophy className="h-4 w-4" />
            <span className="hidden md:inline">Challenges</span>
          </TabsTrigger>
          <TabsTrigger value="poster-maker" className="flex items-center gap-2 py-2 text-violet-600">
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
                <Button variant="link" className="px-0 h-auto text-xs" onClick={() => setActiveTab("special-offers")}>
                  Manage Offers →
                </Button>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                  <Megaphone className="h-4 w-4" />
                  Active Banner Ads
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{activeBannerAds}</div>
                <Button variant="link" className="px-0 h-auto text-xs" onClick={() => setActiveTab("banner-ads")}>
                  View Ads →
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
                  <Button variant="outline" className="h-auto py-4 flex-col gap-2" onClick={() => setActiveTab("banner-ads")}>
                    <Megaphone className="h-5 w-5" />
                    New Banner Ad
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
        </TabsContent>

        <TabsContent value="special-offers" className="mt-6">
          <SpecialOffersManager businessId={businessId} />
        </TabsContent>

        {businessType === "RESTAURANT" && (
          <TabsContent value="happy-hours" className="mt-6">
            <HappyHourManagementTab business={businessAccount} businessAccount={businessAccount} />
          </TabsContent>
        )}

        <TabsContent value="banner-ads" className="mt-6">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold">Featured Listings & Banner Ads</h3>
              <p className="text-sm text-muted-foreground">Boost your visibility with category banner ads</p>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {BANNER_AD_PLANS.map((plan) => {
                const price = plan.price;
                return (
                  <Card key={plan.title} className="relative overflow-hidden flex flex-col">
                    {plan.save && (
                      <div className="absolute top-0 right-0 bg-green-500 text-white text-[10px] font-bold px-2 py-1 rounded-bl-lg">
                        SAVE {plan.save}
                      </div>
                    )}
                    <CardHeader>
                      <CardTitle className="text-base">{plan.title}</CardTitle>
                      <div className="mt-2">
                        <span className="text-3xl font-bold">${price.toFixed(2)}</span>
                        <span className="text-sm text-muted-foreground ml-1">/ {plan.duration}</span>
                      </div>
                    </CardHeader>
                    <CardContent className="flex-1 space-y-4">
                      <p className="text-sm text-muted-foreground">{plan.description}</p>
                      <ul className="text-sm space-y-2">
                        <li className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-green-100 text-green-700 h-5 w-5 rounded-full p-0 flex items-center justify-center">✓</Badge>
                          Category tab placement
                        </li>
                        <li className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-green-100 text-green-700 h-5 w-5 rounded-full p-0 flex items-center justify-center">✓</Badge>
                          Mobile push notification
                        </li>
                      </ul>
                    </CardContent>
                    <div className="p-6 pt-0 mt-auto">
                      <Button className="w-full" onClick={() => handleChoosePlan(plan)}>Choose Plan</Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="challenges" className="mt-6">
          <BusinessChallengesTab
            businessId={businessId}
            businessName={businessAccount?.name || ""}
          />
        </TabsContent>

        <TabsContent value="poster-maker" className="mt-6">
          <PosterMaker
            businessId={businessId}
            businessType={businessType}
            businessAccount={businessAccount}
          />
        </TabsContent>
      </Tabs>

      {/* Plan Selection Dialog */}
      <Dialog open={showPlanDialog} onOpenChange={setShowPlanDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Activate {selectedPlan?.title}</DialogTitle>
            <DialogDescription>
              Activate this banner ad plan using your advertisement credits.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
              <div className="space-y-1">
                <p className="text-sm font-medium">Plan Cost</p>
                <p className="text-2xl font-bold text-primary">${selectedPlan?.price.toFixed(2)}</p>
              </div>
              <div className="text-right space-y-1">
                <p className="text-sm font-medium">Available Credits</p>
                <p className={`text-2xl font-bold ${balance < (selectedPlan?.price || 0) ? 'text-destructive' : 'text-green-600'}`}>
                  ${Number(balance).toFixed(2)}
                </p>
              </div>
            </div>
            
            {balance < (selectedPlan?.price || 0) && (
              <div className="p-3 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
                <p>Insufficient advertisement credits. Please buy more credits first.</p>
              </div>
            )}

            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                This ad will appear in the {businessType === "RESTAURANT" ? "Food" : businessType === "SHOP" ? "Shopping" : "Services"} tab for {selectedPlan?.duration}.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPlanDialog(false)}>Cancel</Button>
            <Button 
              disabled={balance < (selectedPlan?.price || 0) || activatePlanMutation.isPending}
              onClick={() => selectedPlan && activatePlanMutation.mutate(selectedPlan)}
            >
              {activatePlanMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm Activation
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Buy Credits Dialog */}
      <Dialog open={showBuyCreditsDialog} onOpenChange={setShowBuyCreditsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Buy Advertisement Credits</DialogTitle>
            <DialogDescription>
              Purchase credits using your InWallet balance. Credits are used for banner ads and special offers.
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
