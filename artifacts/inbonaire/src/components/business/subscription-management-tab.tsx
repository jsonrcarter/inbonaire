import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { PRICING } from "@shared/pricing";
import {
  CreditCard,
  CheckCircle,
  ArrowUpCircle,
  ArrowDownCircle,
  Calendar,
  Loader2,
  Zap,
  Monitor,
  Package,
  AlertTriangle,
  Info,
  XCircle,
  Receipt,
} from "lucide-react";
import { format } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const DOWNGRADE_LOST_FEATURES: Record<string, string[]> = {
  INBONAIRE_TEAMS: [
    "Point-of-sale (POS) order management",
    "Staff clock-in/out QR codes & time tracking",
    "Employee schedule management",
    "Real-time order status updates for customers",
    "Inventory management",
    "inBonaire Teams portal access for staff",
  ],
};

interface SubscriptionDetails {
  subscriptionType: "BUSINESS_ACCOUNT" | "INBONAIRE_TEAMS" | null;
  isFreeTrial: boolean;
  trialEndsAt: string | null;
  nextBillingDate: string | null;
  monthlyAmount: number;
  status: string;
  happyHourClubActive?: boolean;
  happyHourClubCost?: number;
  totalMonthlyAmount?: number;
}

const PLAN_META = {
  BUSINESS_ACCOUNT: {
    label: "inBonaire Business",
    icon: Package,
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-200",
    badgeVariant: "secondary" as const,
    cost: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.monthlyCost,
    features: PRICING.SUBSCRIPTIONS.BUSINESS_ACCOUNT.features,
    description: "Core business presence — dashboard, analytics, menu & profile listing",
  },
  INBONAIRE_TEAMS: {
    label: "inBonaire Business Pro",
    icon: Monitor,
    color: "text-purple-600",
    bg: "bg-purple-50 border-purple-200",
    badgeVariant: "default" as const,
    cost: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.monthlyCost,
    features: PRICING.SUBSCRIPTIONS.INBONAIRE_TEAMS.features,
    description: "Full POS system, order management, staff tools & everything in the inBonaire Business plan",
  },
};

type PlanKey = keyof typeof PLAN_META;

interface Props {
  businessId?: number;
  businessType?: string;
}

export function SubscriptionManagementTab({ businessId, businessType }: Props) {
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [confirmDialog, setConfirmDialog] = useState<{ open: boolean; targetPlan: PlanKey | null; action: "switch" | "cancel" }>({
    open: false,
    targetPlan: null,
    action: "switch",
  });

  const { data: subscription, isLoading } = useQuery<SubscriptionDetails | null>({
    queryKey: ["/api/subscriptions", businessId],
    queryFn: async () => {
      if (!businessId) return null;
      const res = await fetch(`/api/subscriptions/${businessId}`, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: !!businessId,
  });

  const { data: billingTransactions = [] } = useQuery<any[]>({
    queryKey: ["/api/business/credits", businessId, "transactions"],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/credits/${businessId}/transactions?limit=20`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const switchMutation = useMutation({
    mutationFn: async (newPlan: PlanKey) => {
      return apiRequest("POST", `/api/subscriptions/upgrade/${businessId}`, {
        newSubscriptionType: newPlan,
      });
    },
    onSuccess: (_, newPlan) => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business-accounts"] });
      toast({ title: `Switched to ${PLAN_META[newPlan].label}`, description: "Your subscription has been updated." });
      setConfirmDialog({ open: false, targetPlan: null, action: "switch" });
      navigate("/subscription-success");
    },
    onError: (err: any) => {
      toast({ title: "Switch failed", description: err?.message || "Could not update subscription.", variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/subscriptions/cancel/${businessId}`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business-accounts"] });
      toast({ title: "Subscription canceled", description: "Your subscription has been canceled." });
      setConfirmDialog({ open: false, targetPlan: null, action: "switch" });
    },
    onError: (err: any) => {
      toast({ title: "Cancel failed", description: err?.message || "Could not cancel subscription.", variant: "destructive" });
    },
  });

  const joinHappyHourMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/subscriptions/${businessId}/happy-hour-club/join`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business-accounts"] });
      toast({ title: "Joined Happy Hour Club", description: "Happy Hour Club add-on is now active." });
    },
    onError: (err: any) => {
      toast({ title: "Failed to join", description: err?.message || "Could not join Happy Hour Club.", variant: "destructive" });
    },
  });

  const cancelHappyHourMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/subscriptions/${businessId}/happy-hour-club/cancel`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/subscriptions", businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business-accounts"] });
      toast({ title: "Happy Hour Club canceled", description: "Happy Hour Club add-on has been deactivated." });
    },
    onError: (err: any) => {
      toast({ title: "Cancel failed", description: err?.message || "Could not cancel Happy Hour Club.", variant: "destructive" });
    },
  });

  const currentPlan = subscription?.subscriptionType as PlanKey | null | undefined;
  const isActive = subscription?.status === "active";
  const isInTrial = subscription?.isFreeTrial;
  const happyHourActive = subscription?.happyHourClubActive || false;
  const isRestaurant = businessType === "RESTAURANT";

  const handleConfirm = () => {
    if (confirmDialog.action === "cancel") {
      cancelMutation.mutate();
    } else if (confirmDialog.targetPlan) {
      switchMutation.mutate(confirmDialog.targetPlan);
    }
  };

  const isPending = switchMutation.isPending || cancelMutation.isPending;
  const isHappyHourPending = joinHappyHourMutation.isPending || cancelHappyHourMutation.isPending;

  const displayedMonthlyCost = subscription?.totalMonthlyAmount ?? subscription?.monthlyAmount ?? 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Current Plan Banner */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="h-5 w-5" />
            Current Subscription
          </CardTitle>
          <CardDescription>Your active plan and billing status</CardDescription>
        </CardHeader>
        <CardContent>
          {currentPlan && PLAN_META[currentPlan] ? (
            <div className={`rounded-lg border p-5 ${PLAN_META[currentPlan].bg}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {(() => {
                    const Icon = PLAN_META[currentPlan].icon;
                    return <Icon className={`h-8 w-8 ${PLAN_META[currentPlan].color}`} />;
                  })()}
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold">{PLAN_META[currentPlan].label}</h3>
                      {isInTrial && (
                        <Badge variant="secondary" className="text-xs">Free Trial</Badge>
                      )}
                      <Badge variant={isActive ? "default" : "destructive"} className="text-xs capitalize">
                        {subscription?.status || "unknown"}
                      </Badge>
                      {happyHourActive && (
                        <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-300">
                          <Zap className="h-3 w-3 mr-1" />
                          Happy Hour Club
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-0.5">{PLAN_META[currentPlan].description}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold">${displayedMonthlyCost}</p>
                  <p className="text-xs text-muted-foreground">/month{happyHourActive ? " (incl. Happy Hour Club)" : ""}</p>
                  {happyHourActive && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      ${PLAN_META[currentPlan].cost} base + ${PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost} add-on
                    </p>
                  )}
                </div>
              </div>

              {(subscription?.nextBillingDate || subscription?.trialEndsAt) && (
                <div className="mt-4 pt-4 border-t border-current/10 flex flex-wrap gap-4 text-sm">
                  {isInTrial && subscription.trialEndsAt && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>Trial ends: <strong>{format(new Date(subscription.trialEndsAt), "MMM d, yyyy")}</strong></span>
                    </div>
                  )}
                  {subscription.nextBillingDate && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      <span>Next billing: <strong>{format(new Date(subscription.nextBillingDate), "MMM d, yyyy")}</strong></span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed p-6 text-center text-muted-foreground">
              <Info className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="font-medium">No active subscription</p>
              <p className="text-sm mt-1">Choose a plan below to get started.</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Plan Options */}
      <div>
        <h3 className="text-base font-semibold mb-4">Available Plans</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(PLAN_META) as PlanKey[]).map((planKey) => {
            const meta = PLAN_META[planKey];
            const Icon = meta.icon;
            const isCurrent = currentPlan === planKey;
            const isUpgrade =
              (currentPlan === "BUSINESS_ACCOUNT" && planKey === "INBONAIRE_TEAMS") ||
              (!currentPlan);
            const isDowngrade =
              (currentPlan === "INBONAIRE_TEAMS" && planKey === "BUSINESS_ACCOUNT");

            return (
              <Card key={planKey} className={`flex flex-col relative ${isCurrent ? "ring-2 ring-primary" : ""}`}>
                {isCurrent && (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <Badge className="text-xs px-2 py-0.5">Current Plan</Badge>
                  </div>
                )}
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`h-5 w-5 ${meta.color}`} />
                    <CardTitle className="text-base">{meta.label}</CardTitle>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold">${meta.cost}</span>
                    <span className="text-sm text-muted-foreground">/month</span>
                  </div>
                  <p className="text-xs text-green-600 font-medium">First month free</p>
                  <CardDescription className="text-xs mt-1">{meta.description}</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <ul className="space-y-1.5 flex-1 mb-4">
                    {meta.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <Button variant="outline" disabled className="w-full">
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Active
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      variant={isDowngrade ? "outline" : "default"}
                      disabled={isPending}
                      onClick={() => setConfirmDialog({ open: true, targetPlan: planKey, action: "switch" })}
                    >
                      {isUpgrade ? (
                        <><ArrowUpCircle className="h-4 w-4 mr-2" />Upgrade</>
                      ) : isDowngrade ? (
                        <><ArrowDownCircle className="h-4 w-4 mr-2" />Downgrade</>
                      ) : (
                        <><ArrowUpCircle className="h-4 w-4 mr-2" />Switch</>
                      )}
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Happy Hour Club Add-On (Restaurant only) */}
      {isRestaurant && (
        <Card className="border-orange-200">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-orange-500" />
              Happy Hour Club Add-On
            </CardTitle>
            <CardDescription>
              Premium promotional visibility in the Happy Hour Club section — available exclusively for restaurants
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className={`rounded-lg border p-5 ${happyHourActive ? "bg-orange-50 border-orange-300" : "bg-muted/30 border-muted"}`}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-bold">Happy Hour Club</h3>
                    {happyHourActive && (
                      <Badge variant="outline" className="text-xs bg-orange-100 text-orange-700 border-orange-300">
                        Active
                      </Badge>
                    )}
                  </div>
                  <ul className="space-y-1.5 mb-3">
                    {PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <CheckCircle className="h-3.5 w-3.5 text-green-500 mt-0.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {happyHourActive && currentPlan && PLAN_META[currentPlan] && (
                    <p className="text-sm text-muted-foreground">
                      Monthly total: ${PLAN_META[currentPlan].cost} (base) + ${PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost} (add-on) = <strong>${displayedMonthlyCost}/mo</strong>
                    </p>
                  )}
                </div>
                <div className="text-right shrink-0">
                  <p className="text-2xl font-bold text-orange-600">+${PRICING.SUBSCRIPTIONS.HAPPY_HOUR_CLUB.monthlyCost}</p>
                  <p className="text-xs text-muted-foreground">/month add-on</p>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t">
                {happyHourActive ? (
                  <Button
                    variant="outline"
                    className="border-orange-300 text-orange-700 hover:bg-orange-50"
                    disabled={isHappyHourPending || !isActive}
                    onClick={() => cancelHappyHourMutation.mutate()}
                  >
                    {isHappyHourPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <XCircle className="h-4 w-4 mr-2" />}
                    Cancel Happy Hour Club
                  </Button>
                ) : (
                  <Button
                    className="bg-orange-500 hover:bg-orange-600 text-white"
                    disabled={isHappyHourPending || !isActive || !currentPlan}
                    onClick={() => joinHappyHourMutation.mutate()}
                  >
                    {isHappyHourPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Zap className="h-4 w-4 mr-2" />}
                    Join Happy Hour Club
                  </Button>
                )}
                {!isActive && !currentPlan && (
                  <p className="text-xs text-muted-foreground mt-2">You need an active subscription to join Happy Hour Club.</p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pricing Reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Info className="h-4 w-4" />
            Platform Transaction Fees
          </CardTitle>
          <CardDescription className="text-xs">These are deducted from your payout on each online order</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-3 text-sm">
            <div className="bg-muted/40 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">Under $15</p>
              <p className="text-xl font-bold">8%</p>
            </div>
            <div className="bg-muted/40 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">$15 – $39.99</p>
              <p className="text-xl font-bold">7.5%</p>
            </div>
            <div className="bg-muted/40 rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">$40+</p>
              <p className="text-xl font-bold">6.5%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Billing History Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Receipt className="h-4 w-4" />
            Billing History
          </CardTitle>
          <CardDescription className="text-xs">Recent billing activity for your subscription</CardDescription>
        </CardHeader>
        <CardContent>
          {billingTransactions.length === 0 ? (
            <div className="text-center py-6 text-muted-foreground">
              <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm">No billing history yet</p>
              <p className="text-xs mt-1">Charges will appear here once your subscription begins.</p>
            </div>
          ) : (
            <ScrollArea className="h-[220px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Type</TableHead>
                    <TableHead className="text-xs">Amount</TableHead>
                    <TableHead className="text-xs">Description</TableHead>
                    <TableHead className="text-xs">Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {billingTransactions.map((tx: any) => {
                    const amt = parseFloat(tx.amount || 0);
                    const isCredit = amt >= 0;
                    return (
                      <TableRow key={tx.id}>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] font-normal">
                            {tx.transactionType || 'charge'}
                          </Badge>
                        </TableCell>
                        <TableCell className={`text-sm font-semibold ${isCredit ? 'text-green-600' : 'text-red-600'}`}>
                          {isCredit ? '+' : ''}{amt.toFixed(2)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-[160px] truncate">
                          {tx.description || '-'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {tx.createdAt ? format(new Date(tx.createdAt), 'MMM d, yyyy') : '-'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      {/* Cancel Section */}
      {currentPlan && isActive && (
        <Card className="border-destructive/30">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-4 w-4" />
              Cancel Subscription
            </CardTitle>
            <CardDescription className="text-xs">
              Canceling will deactivate your business listing and features at the end of the current billing period.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              variant="destructive"
              size="sm"
              disabled={isPending}
              onClick={() => setConfirmDialog({ open: true, targetPlan: null, action: "cancel" })}
            >
              Cancel Subscription
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Confirm Dialog */}
      <Dialog open={confirmDialog.open} onOpenChange={(v) => !isPending && setConfirmDialog((d) => ({ ...d, open: v }))}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              {confirmDialog.action === "cancel" ? "Cancel Subscription?" : `Switch to ${confirmDialog.targetPlan ? PLAN_META[confirmDialog.targetPlan].label : ""}?`}
            </DialogTitle>
            <DialogDescription>
              {confirmDialog.action === "cancel"
                ? "Your subscription will remain active until the end of your current billing period, then your listing and features will be deactivated."
                : confirmDialog.targetPlan
                ? `You will be switched to the ${PLAN_META[confirmDialog.targetPlan].label} plan ($${PLAN_META[confirmDialog.targetPlan].cost}/month). This takes effect immediately.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          {confirmDialog.action === "switch" && confirmDialog.targetPlan && currentPlan && 
           confirmDialog.targetPlan !== currentPlan &&
           DOWNGRADE_LOST_FEATURES[currentPlan] && 
           !DOWNGRADE_LOST_FEATURES[confirmDialog.targetPlan] && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400 font-medium text-sm mb-2">
                <AlertTriangle className="h-4 w-4" />
                Features you will lose access to:
              </div>
              <ul className="space-y-1">
                {DOWNGRADE_LOST_FEATURES[currentPlan].map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-400">
                    <XCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <Separator />
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDialog((d) => ({ ...d, open: false }))} disabled={isPending}>
              Keep Current Plan
            </Button>
            <Button
              variant={
                confirmDialog.action === "cancel" ||
                (confirmDialog.action === "switch" && !!currentPlan && !!DOWNGRADE_LOST_FEATURES[currentPlan])
                  ? "destructive"
                  : "default"
              }
              onClick={handleConfirm}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              {confirmDialog.action === "cancel" ? "Yes, Cancel" : "Confirm Switch"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
