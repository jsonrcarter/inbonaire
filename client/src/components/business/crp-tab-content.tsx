import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  HeartHandshake,
  Settings,
  Users,
  Trophy,
  Star,
  Gift,
  TrendingUp,
  Loader2,
  Save,
  Stamp,
  Award,
  Crown,
  Medal,
} from "lucide-react";

interface CRPTabContentProps {
  businessAccount: any;
}

const DEFAULT_TIERS = {
  bronze: { minPoints: 0, rewards: [{ type: 'DISCOUNT_PERCENT', value: 5, label: '5% off your order' }] },
  silver: { minPoints: 500, rewards: [{ type: 'DISCOUNT_PERCENT', value: 10, label: '10% off your order' }] },
  gold: { minPoints: 1500, rewards: [{ type: 'DISCOUNT_PERCENT', value: 15, label: '15% off your order' }] },
};

const DEFAULT_PUNCH_CONFIG = {
  enabled: false,
  punchesRequired: 10,
  rewardDescription: 'Free item on us!',
  rewardType: 'FREE_ITEM',
  rewardValue: 0,
};

export function CRPTabContent({ businessAccount }: CRPTabContentProps) {
  const { toast } = useToast();
  const businessId = businessAccount?.businessId;

  const { data: program, isLoading: programLoading } = useQuery({
    queryKey: ['/api/loyalty/program', businessId],
    queryFn: () => fetch(`/api/loyalty/program/${businessId}`).then(r => r.json()),
    enabled: !!businessId,
  });

  const { data: dashboard, isLoading: dashboardLoading } = useQuery({
    queryKey: ['/api/loyalty/dashboard', businessId],
    queryFn: () => fetch(`/api/loyalty/dashboard/${businessId}`, { credentials: 'include' }).then(r => r.json()),
    enabled: !!businessId,
  });

  const [enabled, setEnabled] = useState(false);
  const [programType, setProgramType] = useState<string>('POINTS');
  const [pointsPerDollar, setPointsPerDollar] = useState(1);
  const [tiers, setTiers] = useState(DEFAULT_TIERS);
  const [punchConfig, setPunchConfig] = useState(DEFAULT_PUNCH_CONFIG);

  useEffect(() => {
    if (program) {
      setEnabled(program.enabled ?? false);
      setProgramType(program.programType || 'POINTS');
      setPointsPerDollar(program.pointsPerDollar || 1);
      setTiers(program.tiers || DEFAULT_TIERS);
      setPunchConfig(program.punchCardConfig || DEFAULT_PUNCH_CONFIG);
    }
  }, [program, businessId]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('POST', '/api/loyalty/program', {
        businessId,
        enabled,
        programType,
        pointsPerDollar,
        tiers,
        punchCardConfig: punchConfig,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/loyalty/program', businessId] });
      queryClient.invalidateQueries({ queryKey: ['/api/loyalty/dashboard', businessId] });
      toast({ title: "Loyalty program saved", description: "Your loyalty program settings have been updated." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save loyalty program.", variant: "destructive" });
    },
  });

  if (!businessId) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          Please set up your business account first.
        </CardContent>
      </Card>
    );
  }

  if (programLoading) {
    return (
      <Card>
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <HeartHandshake className="h-5 w-5 text-primary" />
                Customer Loyalty Program
              </CardTitle>
              <CardDescription>
                Reward repeat customers with points, tiered rewards, and digital punch cards.
              </CardDescription>
            </div>
            <div className="flex items-center gap-3">
              <Label htmlFor="crp-enabled" className="text-sm font-medium">
                {enabled ? 'Active' : 'Inactive'}
              </Label>
              <Switch
                id="crp-enabled"
                checked={enabled}
                onCheckedChange={setEnabled}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {enabled && (
        <Tabs defaultValue="settings" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="settings" className="gap-1">
              <Settings className="h-3.5 w-3.5" />
              Configure
            </TabsTrigger>
            <TabsTrigger value="dashboard" className="gap-1">
              <TrendingUp className="h-3.5 w-3.5" />
              Dashboard
            </TabsTrigger>
          </TabsList>

          <TabsContent value="settings">
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Program Type</CardTitle>
                </CardHeader>
                <CardContent>
                  <Select value={programType} onValueChange={setProgramType}>
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="POINTS">Points System</SelectItem>
                      <SelectItem value="PUNCH_CARD">Punch Card Only</SelectItem>
                      <SelectItem value="BOTH">Points + Punch Card</SelectItem>
                    </SelectContent>
                  </Select>
                </CardContent>
              </Card>

              {(programType === 'POINTS' || programType === 'BOTH') && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Star className="h-4 w-4 text-yellow-500" />
                      Points Configuration
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <Label>Points per dollar spent</Label>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        value={pointsPerDollar}
                        onChange={(e) => setPointsPerDollar(parseInt(e.target.value) || 1)}
                        className="max-w-[120px]"
                      />
                      <p className="text-xs text-muted-foreground">
                        Customers earn {pointsPerDollar} point{pointsPerDollar > 1 ? 's' : ''} for every $1 spent.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <Label className="text-sm font-semibold">Reward Tiers</Label>
                      <div className="grid gap-4">
                        {(['bronze', 'silver', 'gold'] as const).map((tierKey) => {
                          const tierData = tiers[tierKey];
                          const icons = { bronze: Medal, silver: Award, gold: Crown };
                          const colors = { bronze: 'text-amber-700', silver: 'text-slate-400', gold: 'text-yellow-500' };
                          const TierIcon = icons[tierKey];
                          return (
                            <Card key={tierKey} className="border-border/50">
                              <CardContent className="pt-4 space-y-3">
                                <div className="flex items-center gap-2">
                                  <TierIcon className={`h-4 w-4 ${colors[tierKey]}`} />
                                  <span className="font-medium capitalize">{tierKey}</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                  <div>
                                    <Label className="text-xs">Min Points</Label>
                                    <Input
                                      type="number"
                                      min={0}
                                      value={tierData.minPoints}
                                      onChange={(e) => {
                                        const updated = { ...tiers };
                                        updated[tierKey] = { ...tierData, minPoints: parseInt(e.target.value) || 0 };
                                        setTiers(updated);
                                      }}
                                    />
                                  </div>
                                  <div>
                                    <Label className="text-xs">Discount %</Label>
                                    <Input
                                      type="number"
                                      min={0}
                                      max={100}
                                      value={tierData.rewards[0]?.value || 0}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value) || 0;
                                        const updated = { ...tiers };
                                        updated[tierKey] = {
                                          ...tierData,
                                          rewards: [{ type: 'DISCOUNT_PERCENT', value: val, label: `${val}% off your order` }],
                                        };
                                        setTiers(updated);
                                      }}
                                    />
                                  </div>
                                  <div>
                                    <Label className="text-xs">Reward Label</Label>
                                    <Input
                                      value={tierData.rewards[0]?.label || ''}
                                      onChange={(e) => {
                                        const updated = { ...tiers };
                                        updated[tierKey] = {
                                          ...tierData,
                                          rewards: [{ ...tierData.rewards[0], label: e.target.value }],
                                        };
                                        setTiers(updated);
                                      }}
                                    />
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              )}

              {(programType === 'PUNCH_CARD' || programType === 'BOTH') && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Stamp className="h-4 w-4 text-primary" />
                      Digital Punch Card
                    </CardTitle>
                    <CardDescription>
                      Simple "buy X get 1 free" card for your customers.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={punchConfig.enabled}
                        onCheckedChange={(val) => setPunchConfig({ ...punchConfig, enabled: val })}
                      />
                      <Label>{punchConfig.enabled ? 'Punch Card Active' : 'Punch Card Inactive'}</Label>
                    </div>
                    {punchConfig.enabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label>Punches Required</Label>
                          <Input
                            type="number"
                            min={2}
                            max={50}
                            value={punchConfig.punchesRequired}
                            onChange={(e) => setPunchConfig({ ...punchConfig, punchesRequired: parseInt(e.target.value) || 10 })}
                          />
                          <p className="text-xs text-muted-foreground">
                            After {punchConfig.punchesRequired} purchases, customer earns the reward.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Label>Reward Description</Label>
                          <Input
                            value={punchConfig.rewardDescription}
                            onChange={(e) => setPunchConfig({ ...punchConfig, rewardDescription: e.target.value })}
                            placeholder="e.g., Free coffee on us!"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label>Reward Type</Label>
                          <Select
                            value={punchConfig.rewardType}
                            onValueChange={(val) => setPunchConfig({ ...punchConfig, rewardType: val })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="FREE_ITEM">Free Item</SelectItem>
                              <SelectItem value="DISCOUNT_PERCENT">Discount %</SelectItem>
                              <SelectItem value="DISCOUNT_FIXED">Fixed Discount ($)</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        {punchConfig.rewardType !== 'FREE_ITEM' && (
                          <div className="space-y-2">
                            <Label>Reward Value</Label>
                            <Input
                              type="number"
                              min={0}
                              value={punchConfig.rewardValue}
                              onChange={(e) => setPunchConfig({ ...punchConfig, rewardValue: parseFloat(e.target.value) || 0 })}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              <div className="flex justify-end">
                <Button
                  onClick={() => saveMutation.mutate()}
                  disabled={saveMutation.isPending}
                  className="gap-2"
                >
                  {saveMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Save Loyalty Program
                </Button>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="dashboard">
            <LoyaltyDashboard businessId={businessId} dashboard={dashboard} isLoading={dashboardLoading} />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function LoyaltyDashboard({ businessId, dashboard, isLoading }: { businessId: number; dashboard: any; isLoading: boolean }) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  const stats = dashboard || { memberCount: 0, totalPointsIssued: 0, totalRedemptions: 0, topCustomers: [] };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.memberCount}</p>
                <p className="text-xs text-muted-foreground">Active Members</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900/30">
                <Star className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalPointsIssued.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Points Issued</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                <Gift className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{stats.totalRedemptions}</p>
                <p className="text-xs text-muted-foreground">Rewards Redeemed</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Trophy className="h-4 w-4 text-primary" />
            Top Loyal Customers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.topCustomers.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No loyalty members yet. Customers will appear here as they earn points.
            </p>
          ) : (
            <div className="space-y-3">
              {stats.topCustomers.map((customer: any, index: number) => {
                const tierColors: Record<string, string> = {
                  BRONZE: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
                  SILVER: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
                  GOLD: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400',
                };
                return (
                  <div key={customer.userId} className="flex items-center justify-between p-3 rounded-lg border bg-card/50">
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-muted-foreground w-6 text-right">#{index + 1}</span>
                      <div>
                        <p className="font-medium text-sm">{customer.fullName || customer.username}</p>
                        <p className="text-xs text-muted-foreground">{customer.totalPointsEarned.toLocaleString()} lifetime points</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className={tierColors[customer.tier] || ''}>
                        {customer.tier}
                      </Badge>
                      <span className="text-sm font-semibold">{customer.points.toLocaleString()} pts</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}