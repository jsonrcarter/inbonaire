import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { 
  Coins, 
  Plus, 
  TrendingUp, 
  TrendingDown,
  Clock,
  CheckCircle,
  Pause,
  Play,
  Calendar,
  Target,
  Eye,
  MousePointer,
  ShoppingCart,
  CreditCard,
  History,
  Sparkles
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { Progress } from "@/components/ui/progress";

interface QreditManagementProps {
  businessId: number;
  businessAccount: any;
}

interface CreditInfo {
  hasCredit: boolean;
  balance: number;
  creditType: string;
  lastUpdated: string | null;
}

interface CreditTransaction {
  id: number;
  amount: string;
  transactionType: string;
  origin: string;
  description: string | null;
  createdAt: string;
}

interface Campaign {
  id: number;
  name: string;
  budget: number;
  spent: number;
  status: 'ACTIVE' | 'PAUSED' | 'ENDED';
  startDate: string;
  endDate: string;
  impressions: number;
  clicks: number;
  conversions: number;
}

const CREDIT_PACKAGES = [
  { amount: 25, price: 25, bonus: 0 },
  { amount: 50, price: 50, bonus: 5 },
  { amount: 100, price: 100, bonus: 15 },
  { amount: 250, price: 250, bonus: 50 },
  { amount: 500, price: 500, bonus: 125 },
];

export function QreditManagement({ businessId, businessAccount }: QreditManagementProps) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("overview");
  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false);
  const [selectedPackage, setSelectedPackage] = useState<typeof CREDIT_PACKAGES[0] | null>(null);
  const [campaignDialogOpen, setCampaignDialogOpen] = useState(false);
  const [campaignForm, setCampaignForm] = useState({
    name: "",
    budget: "",
    startDate: "",
    endDate: "",
    targetAudience: "all"
  });

  const { data: creditInfo, isLoading: creditLoading } = useQuery<CreditInfo>({
    queryKey: ['/api/business/credits', businessId],
    queryFn: async () => {
      const response = await fetch(`/api/business/credits/${businessId}`, {
        credentials: 'include'
      });
      if (!response.ok) {
        if (response.status === 404) {
          return { hasCredit: false, balance: 0, creditType: 'AD_ONLY', lastUpdated: null };
        }
        throw new Error('Failed to fetch credit info');
      }
      return response.json();
    }
  });

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery<CreditTransaction[]>({
    queryKey: ['/api/business/credits', businessId, 'transactions'],
    queryFn: async () => {
      const response = await fetch(`/api/business/credits/${businessId}/transactions?limit=20`, {
        credentials: 'include'
      });
      if (!response.ok) {
        if (response.status === 404) return [];
        throw new Error('Failed to fetch transactions');
      }
      return response.json();
    }
  });

  const campaigns: Campaign[] = [
    {
      id: 1,
      name: "Summer Sale Promotion",
      budget: 100,
      spent: 45,
      status: 'ACTIVE',
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      impressions: 1250,
      clicks: 85,
      conversions: 12
    },
    {
      id: 2,
      name: "Weekend Special",
      budget: 50,
      spent: 50,
      status: 'ENDED',
      startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      endDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
      impressions: 890,
      clicks: 62,
      conversions: 8
    }
  ];

  const balance = creditInfo?.balance || 0;

  const handlePurchase = () => {
    if (!selectedPackage) return;
    
    toast({
      title: t("business.dashboard.advertisementCredits.purchaseSuccess"),
      description: `${selectedPackage.amount + selectedPackage.bonus} Advertisement Credits added to your account`,
    });
    setPurchaseDialogOpen(false);
    setSelectedPackage(null);
    queryClient.invalidateQueries({ queryKey: ['/api/business/credits', businessId] });
  };

  const handleCreateCampaign = () => {
    toast({
      title: t("business.dashboard.advertisementCredits.campaignCreated"),
      description: `Campaign "${campaignForm.name}" has been created`,
    });
    setCampaignDialogOpen(false);
    setCampaignForm({ name: "", budget: "", startDate: "", endDate: "", targetAudience: "all" });
  };

  const formatTransactionType = (type: string) => {
    return type === 'CREDIT' ? '+' : '-';
  };

  const formatOrigin = (origin: string) => {
    const origins: Record<string, string> = {
      'SIGNUP_BONUS': t("business.dashboard.advertisementCredits.origins.signupBonus"),
      'PROMOTION': t("business.dashboard.advertisementCredits.origins.promotion"),
      'REFUND': t("business.dashboard.advertisementCredits.origins.refund"),
      'MANUAL': t("business.dashboard.advertisementCredits.origins.manual"),
      'PURCHASE': t("business.dashboard.advertisementCredits.origins.purchase"),
      'AD_SPEND': t("business.dashboard.advertisementCredits.origins.adSpend")
    };
    return origins[origin] || origin;
  };

  const getCampaignStatusColor = (status: Campaign['status']) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-500';
      case 'PAUSED': return 'bg-yellow-500';
      case 'ENDED': return 'bg-gray-500';
      default: return 'bg-gray-500';
    }
  };

  if (creditLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Coins className="h-8 w-8 animate-pulse text-yellow-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">{t("business.dashboard.advertisementCredits.title")}</h2>
          <p className="text-muted-foreground">{t("business.dashboard.advertisementCredits.description")}</p>
        </div>
        <Dialog open={purchaseDialogOpen} onOpenChange={setPurchaseDialogOpen}>
          <DialogTrigger asChild>
            <Button className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              {t("business.dashboard.advertisementCredits.purchase")}
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{t("business.dashboard.advertisementCredits.purchase")}</DialogTitle>
              <DialogDescription>
                {t("business.dashboard.advertisementCredits.purchaseDesc")}
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-3 py-4">
              {CREDIT_PACKAGES.map((pkg) => (
                <div
                  key={pkg.amount}
                  onClick={() => setSelectedPackage(pkg)}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition-all ${
                    selectedPackage?.amount === pkg.amount
                      ? 'border-primary bg-primary/5'
                      : 'border-muted hover:border-primary/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-full bg-yellow-100 dark:bg-yellow-900">
                        <Coins className="h-5 w-5 text-yellow-600" />
                      </div>
                      <div>
                        <p className="font-medium">{pkg.amount} {t('business.dashboard.advertisementCredits.credits', 'Advertisement Credits')}</p>
                        {pkg.bonus > 0 && (
                          <p className="text-sm text-green-600">+{pkg.bonus} {t('business.dashboard.advertisementCredits.bonus', 'bonus!')}</p>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold">${pkg.price}</p>
                      {pkg.bonus > 0 && (
                        <p className="text-xs text-muted-foreground">
                          {(pkg.amount + pkg.bonus)} {t('business.dashboard.advertisementCredits.total', 'total')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setPurchaseDialogOpen(false)}>
                {t("common.cancel")}
              </Button>
              <Button onClick={handlePurchase} disabled={!selectedPackage}>
                <CreditCard className="h-4 w-4 mr-2" />
                {t("business.dashboard.advertisementCredits.confirmPurchase")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-gradient-to-br from-yellow-50 to-amber-50 dark:from-yellow-950 dark:to-amber-950 border-yellow-200 dark:border-yellow-800">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.advertisementCredits.balance")}</p>
                <p className="text-3xl font-bold text-yellow-600">${balance.toFixed(2)}</p>
              </div>
              <div className="p-3 rounded-full bg-yellow-100 dark:bg-yellow-900">
                <Coins className="h-8 w-8 text-yellow-600" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.advertisementCredits.activeCampaigns")}</p>
                <p className="text-2xl font-bold">{campaigns.filter(c => c.status === 'ACTIVE').length}</p>
              </div>
              <Sparkles className="h-8 w-8 text-blue-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.advertisementCredits.impressions")}</p>
                <p className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.impressions, 0).toLocaleString()}</p>
              </div>
              <Eye className="h-8 w-8 text-purple-600" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.advertisementCredits.conversions")}</p>
                <p className="text-2xl font-bold">{campaigns.reduce((sum, c) => sum + c.conversions, 0)}</p>
              </div>
              <ShoppingCart className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="overview" className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            {t("business.dashboard.advertisementCredits.analytics")}
          </TabsTrigger>
          <TabsTrigger value="campaigns" className="flex items-center gap-2">
            <Target className="h-4 w-4" />
            {t("business.dashboard.advertisementCredits.campaigns")}
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <History className="h-4 w-4" />
            {t("business.dashboard.advertisementCredits.history")}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-4">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("business.dashboard.advertisementCredits.performanceOverview")}</CardTitle>
                <CardDescription>{t("business.dashboard.advertisementCredits.last30Days")}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{t("business.dashboard.advertisementCredits.impressions")}</span>
                      <span className="font-medium">2,140</span>
                    </div>
                    <Progress value={75} className="h-2" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{t("business.dashboard.advertisementCredits.clicks")}</span>
                      <span className="font-medium">147</span>
                    </div>
                    <Progress value={45} className="h-2" />
                  </div>
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span>{t("business.dashboard.advertisementCredits.conversions")}</span>
                      <span className="font-medium">20</span>
                    </div>
                    <Progress value={25} className="h-2" />
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t grid grid-cols-2 gap-4 text-center">
                  <div>
                    <p className="text-2xl font-bold text-green-600">6.9%</p>
                    <p className="text-xs text-muted-foreground">{t("business.dashboard.advertisementCredits.clickRate")}</p>
                  </div>
                  <div>
                    <p className="text-2xl font-bold text-blue-600">13.6%</p>
                    <p className="text-xs text-muted-foreground">{t("business.dashboard.advertisementCredits.conversionRate")}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("business.dashboard.advertisementCredits.recentActivity")}</CardTitle>
                <CardDescription>{t("business.dashboard.advertisementCredits.latestTransactions")}</CardDescription>
              </CardHeader>
              <CardContent>
                {transactions.length === 0 ? (
                  <div className="text-center py-8">
                    <History className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">{t("business.dashboard.advertisementCredits.noTransactions")}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {transactions.slice(0, 5).map((transaction) => (
                      <div key={transaction.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <div className="flex items-center gap-3">
                          <div className={`p-2 rounded-full ${
                            transaction.transactionType === 'CREDIT' 
                              ? 'bg-green-100 dark:bg-green-900' 
                              : 'bg-red-100 dark:bg-red-900'
                          }`}>
                            {transaction.transactionType === 'CREDIT' ? (
                              <TrendingUp className="h-4 w-4 text-green-600" />
                            ) : (
                              <TrendingDown className="h-4 w-4 text-red-600" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{formatOrigin(transaction.origin)}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(transaction.createdAt), { addSuffix: true })}
                            </p>
                          </div>
                        </div>
                        <p className={`font-bold ${
                          transaction.transactionType === 'CREDIT' ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {formatTransactionType(transaction.transactionType)}${parseFloat(transaction.amount).toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="campaigns" className="mt-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t("business.dashboard.advertisementCredits.campaigns")}</CardTitle>
                <CardDescription>{t("business.dashboard.advertisementCredits.manageCampaigns")}</CardDescription>
              </div>
              <Dialog open={campaignDialogOpen} onOpenChange={setCampaignDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    {t("business.dashboard.advertisementCredits.createCampaign")}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t("business.dashboard.advertisementCredits.createCampaign")}</DialogTitle>
                    <DialogDescription>
                      {t("business.dashboard.advertisementCredits.createCampaignDesc")}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="campaignName">{t("business.dashboard.advertisementCredits.campaignName")}</Label>
                      <Input
                        id="campaignName"
                        value={campaignForm.name}
                        onChange={(e) => setCampaignForm({ ...campaignForm, name: e.target.value })}
                        placeholder={t("business.qredit.campaignNamePlaceholder", "Summer Sale Promotion")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="budget">{t("business.dashboard.advertisementCredits.budget")}</Label>
                      <Input
                        id="budget"
                        type="number"
                        value={campaignForm.budget}
                        onChange={(e) => setCampaignForm({ ...campaignForm, budget: e.target.value })}
                        placeholder="100"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="startDate">{t("business.dashboard.advertisementCredits.startDate")}</Label>
                        <Input
                          id="startDate"
                          type="date"
                          value={campaignForm.startDate}
                          onChange={(e) => setCampaignForm({ ...campaignForm, startDate: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="endDate">{t("business.dashboard.advertisementCredits.endDate")}</Label>
                        <Input
                          id="endDate"
                          type="date"
                          value={campaignForm.endDate}
                          onChange={(e) => setCampaignForm({ ...campaignForm, endDate: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="targetAudience">{t("business.dashboard.advertisementCredits.targetAudience")}</Label>
                      <Select
                        value={campaignForm.targetAudience}
                        onValueChange={(value) => setCampaignForm({ ...campaignForm, targetAudience: value })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t("business.dashboard.advertisementCredits.allUsers")}</SelectItem>
                          <SelectItem value="locals">{t("business.dashboard.advertisementCredits.locals")}</SelectItem>
                          <SelectItem value="tourists">{t("business.dashboard.advertisementCredits.tourists")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setCampaignDialogOpen(false)}>
                      {t("common.cancel")}
                    </Button>
                    <Button onClick={handleCreateCampaign} disabled={!campaignForm.name || !campaignForm.budget}>
                      {t("business.dashboard.advertisementCredits.createCampaign")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {campaigns.length === 0 ? (
                <div className="text-center py-12">
                  <Target className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">{t("business.dashboard.advertisementCredits.noCampaigns")}</h3>
                  <p className="text-muted-foreground mb-4">{t("business.dashboard.advertisementCredits.noCampaignsDesc")}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {campaigns.map((campaign) => (
                    <div key={campaign.id} className="p-4 rounded-lg border">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium">{campaign.name}</h4>
                            <Badge className={`${getCampaignStatusColor(campaign.status)} text-white text-xs`}>
                              {t(`business.dashboard.advertisementCredits.${campaign.status.toLowerCase()}`)}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {format(new Date(campaign.startDate), 'MMM d')} - {format(new Date(campaign.endDate), 'MMM d, yyyy')}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {campaign.status === 'ACTIVE' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                toast({
                                  title: t("business.dashboard.advertisementCredits.campaignPaused") || "Campaign Paused",
                                  description: `Campaign "${campaign.name}" has been paused`,
                                });
                              }}
                            >
                              <Pause className="h-4 w-4" />
                            </Button>
                          )}
                          {campaign.status === 'PAUSED' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                toast({
                                  title: t("business.dashboard.advertisementCredits.campaignResumed") || "Campaign Resumed",
                                  description: `Campaign "${campaign.name}" has been resumed`,
                                });
                              }}
                            >
                              <Play className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="mb-4">
                        <div className="flex justify-between text-sm mb-1">
                          <span>{t("business.dashboard.advertisementCredits.budgetSpent")}</span>
                          <span className="font-medium">${campaign.spent} / ${campaign.budget}</span>
                        </div>
                        <Progress value={(campaign.spent / campaign.budget) * 100} className="h-2" />
                      </div>

                      <div className="grid grid-cols-3 gap-4 text-center">
                        <div>
                          <p className="text-lg font-bold">{campaign.impressions.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{t("business.dashboard.advertisementCredits.impressions")}</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold">{campaign.clicks}</p>
                          <p className="text-xs text-muted-foreground">{t("business.dashboard.advertisementCredits.clicks")}</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold">{campaign.conversions}</p>
                          <p className="text-xs text-muted-foreground">{t("business.dashboard.advertisementCredits.conversions")}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle>{t("business.dashboard.advertisementCredits.history")}</CardTitle>
              <CardDescription>{t("business.dashboard.advertisementCredits.allTransactions")}</CardDescription>
            </CardHeader>
            <CardContent>
              {transactions.length === 0 ? (
                <div className="text-center py-12">
                  <History className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">{t("business.dashboard.advertisementCredits.noTransactions")}</h3>
                  <p className="text-muted-foreground">{t("business.dashboard.advertisementCredits.noTransactionsDesc")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {transactions.map((transaction) => (
                    <div key={transaction.id} className="flex items-center justify-between p-4 rounded-lg border">
                      <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-full ${
                          transaction.transactionType === 'CREDIT' 
                            ? 'bg-green-100 dark:bg-green-900' 
                            : 'bg-red-100 dark:bg-red-900'
                        }`}>
                          {transaction.transactionType === 'CREDIT' ? (
                            <TrendingUp className="h-5 w-5 text-green-600" />
                          ) : (
                            <TrendingDown className="h-5 w-5 text-red-600" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{formatOrigin(transaction.origin)}</p>
                          <p className="text-sm text-muted-foreground">
                            {transaction.description || '-'}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(transaction.createdAt), 'PPp')}
                          </p>
                        </div>
                      </div>
                      <p className={`text-lg font-bold ${
                        transaction.transactionType === 'CREDIT' ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {formatTransactionType(transaction.transactionType)}${parseFloat(transaction.amount).toFixed(2)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
