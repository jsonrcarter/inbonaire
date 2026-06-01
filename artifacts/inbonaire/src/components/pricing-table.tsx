import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, DollarSign, TrendingUp, Zap } from "lucide-react";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { CardPaymentForm, type CardPaymentExtra } from "@/components/ui/card-payment-form";
import { run3dsSavedCard } from "@/lib/threeds";

interface PricingData {
  TRANSACTION_FEES: {
    IN_PERSON: {
      percentageFee: number;
      fixedFee: number;
      description: string;
    };
    ONLINE_ORDERS: {
      minimumFee: number;
      percentageFee: number;
      fixedFee: number;
      threshold: number;
      description: string;
    };
  };
  SUBSCRIPTIONS: {
    [key: string]: {
      monthlyCost: number;
      firstMonthFree: boolean;
      name: string;
      description: string;
      features: string[];
    };
  };
  ADVERTISING: {
    [key: string]: {
      cost: number;
      duration: number;
      durationLabel: string;
      name: string;
      description: string;
      features: string[];
    };
  };
}

interface SubscriptionDetails {
  subscriptionType: 'BUSINESS_ACCOUNT' | 'INBONAIRE_TEAMS' | 'HAPPY_HOUR_CLUB' | null;
  isFreeTrial: boolean;
  trialEndsAt: string | null;
  nextBillingDate: string | null;
  monthlyAmount: number;
  status: string;
}

interface PricingTableProps {
  businessId?: number;
  showSubscriptionActions?: boolean;
}

export function PricingTable({ businessId, showSubscriptionActions = false }: PricingTableProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);

  // Fetch pricing data
  const { data: pricingData } = useQuery<PricingData>({
    queryKey: ['/api/pricing'],
    enabled: true,
  });

  const { data: currentSubscription } = useQuery<SubscriptionDetails>({
    queryKey: ['/api/subscriptions', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/subscriptions/${businessId}`, { credentials: 'include' });
      if (res.status === 404) return null;
      if (!res.ok) throw new Error(`Failed to fetch subscription: ${res.status}`);
      return res.json();
    },
    enabled: !!businessId,
  });

  // Subscribe mutation
  const subscribeMutation = useMutation({
    mutationFn: async ({ subscriptionType, paymentToken, extra }: { subscriptionType: string, paymentToken?: string, extra?: CardPaymentExtra }) => {
      const response = await fetch(`/api/subscriptions/create/${businessId}`, {
        method: 'POST',
        credentials: 'include',
        body: JSON.stringify({
          subscriptionType,
          paymentToken,
          billingAddress: extra?.billingAddress,
          payerAuth: extra?.payerAuth,
          binCountry: extra?.binCountry,
        }),
        headers: { 'Content-Type': 'application/json' },
      });
      if (!response.ok) throw new Error(await response.text());
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/subscriptions', businessId] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Subscription created",
        description: "Your subscription has been activated successfully!",
      });
      setSelectedPlan(null);
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create subscription",
        variant: "destructive",
      });
    },
  });

  // Cancel mutation
  const cancelMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/subscriptions/cancel/${businessId}`, {
        method: 'POST',
      });
      if (!response.ok) throw new Error(await response.text());
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/subscriptions', businessId] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Subscription canceled",
        description: "Your subscription has been canceled.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to cancel subscription",
        variant: "destructive",
      });
    },
  });

  if (!pricingData) {
    return <div>Loading pricing information...</div>;
  }

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="space-y-8">
      {/* Transaction Fees Section */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Transaction Fees</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {/* In-Person Fees */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                In-Person Payments
              </CardTitle>
              <CardDescription>
                {pricingData.TRANSACTION_FEES.IN_PERSON.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-600">
                {pricingData.TRANSACTION_FEES.IN_PERSON.percentageFee}% + {formatCurrency(pricingData.TRANSACTION_FEES.IN_PERSON.fixedFee)}
              </div>
            </CardContent>
            </Card>

          {/* Online Order Fees */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5" />
                Online Orders
              </CardTitle>
              <CardDescription>
                {pricingData.TRANSACTION_FEES.ONLINE_ORDERS.description}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <div>
                <span className="text-sm text-muted-foreground">Orders under ${pricingData.TRANSACTION_FEES.ONLINE_ORDERS.threshold}:</span>
                <div className="text-2xl font-bold text-green-600">{formatCurrency(pricingData.TRANSACTION_FEES.ONLINE_ORDERS.minimumFee)}</div>
              </div>
              <div>
                <span className="text-sm text-muted-foreground">Orders ${pricingData.TRANSACTION_FEES.ONLINE_ORDERS.threshold}+:</span>
                <div className="text-2xl font-bold text-green-600">
                  {pricingData.TRANSACTION_FEES.ONLINE_ORDERS.percentageFee}% + {formatCurrency(pricingData.TRANSACTION_FEES.ONLINE_ORDERS.fixedFee)}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Subscription Plans Section */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Subscription Plans</h2>
        {currentSubscription && currentSubscription.subscriptionType && currentSubscription.subscriptionType !== ('NONE' as any) && (
          <div className="mb-4 p-4 border rounded-lg bg-muted">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">Current Plan: {currentSubscription.subscriptionType ? pricingData.SUBSCRIPTIONS[currentSubscription.subscriptionType as keyof typeof pricingData.SUBSCRIPTIONS]?.name : ''}</p>
                {currentSubscription.isFreeTrial && (
                  <Badge variant="secondary" className="mt-1">Free Trial</Badge>
                )}
              </div>
              {showSubscriptionActions && (
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => cancelMutation.mutate()}
                  disabled={cancelMutation.isPending}
                >
                  Cancel Subscription
                </Button>
              )}
            </div>
          </div>
        )}
        
        <div className="grid md:grid-cols-3 gap-4">
          {Object.entries(pricingData.SUBSCRIPTIONS).map(([key, plan]) => {
            const isCurrentPlan = currentSubscription?.subscriptionType === key;
            const isSelected = selectedPlan === key;
            
            return (
              <Card key={key} className={isCurrentPlan ? 'border-primary' : ''}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{plan.name}</CardTitle>
                    {plan.firstMonthFree && (
                      <Badge variant="secondary">1st Month Free!</Badge>
                    )}
                  </div>
                  <CardDescription>{plan.description}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <span className="text-4xl font-bold">{formatCurrency(plan.monthlyCost)}</span>
                    <span className="text-muted-foreground">/month</span>
                  </div>
                  
                  <ul className="space-y-2">
                    {plan.features.map((feature, index) => (
                      <li key={index} className="flex items-start gap-2">
                        <Check className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                        <span className="text-sm">{feature}</span>
                      </li>
                    ))}
                  </ul>

                  {showSubscriptionActions && !isCurrentPlan && (
                    <div className="space-y-4">
                      {isSelected ? (
                        <div className="space-y-4 pt-4 border-t">
                          {user?.cxpayVaultId ? (
                            <div className="space-y-3">
                              <p className="text-sm text-muted-foreground italic">
                                This will be charged to your saved card on file.
                              </p>
                              <Button 
                                className="w-full"
                                onClick={async () => {
                                  try {
                                    const extra = await run3dsSavedCard(plan.monthlyCost);
                                    subscribeMutation.mutate({ subscriptionType: key, extra });
                                  } catch (err: any) {
                                    toast({
                                      title: "Card authentication failed",
                                      description: err?.message || "Please try again or use a different card.",
                                      variant: "destructive",
                                    });
                                  }
                                }}
                                disabled={subscribeMutation.isPending}
                              >
                                {subscribeMutation.isPending ? "Subscribing..." : "Subscribe — charged to your saved card"}
                              </Button>
                              <Button 
                                variant="ghost" 
                                className="w-full text-xs"
                                onClick={() => setSelectedPlan(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          ) : (
                            <div className="space-y-4">
                              <h4 className="text-sm font-semibold">Set up monthly billing</h4>
                              <CardPaymentForm 
                                buttonLabel="Save card and subscribe"
                                amount={plan.monthlyCost}
                                onToken={(token, _saveCard, extra) => subscribeMutation.mutate({ subscriptionType: key, paymentToken: token, extra })}
                                isPending={subscribeMutation.isPending}
                              />
                              <Button 
                                variant="ghost" 
                                className="w-full text-xs"
                                onClick={() => setSelectedPlan(null)}
                              >
                                Cancel
                              </Button>
                            </div>
                          )}
                        </div>
                      ) : (
                        <Button 
                          className="w-full" 
                          onClick={() => setSelectedPlan(key)}
                        >
                          {currentSubscription ? 'Upgrade' : 'Subscribe'}
                        </Button>
                      )}
                    </div>
                  )}
                  
                  {isCurrentPlan && (
                    <Badge variant="outline" className="w-full justify-center py-2">
                      Current Plan
                    </Badge>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Advertising Options Section */}
      <div>
        <h2 className="text-2xl font-bold mb-4">Advertising Options</h2>
        <div className="grid md:grid-cols-2 gap-4">
          {Object.entries(pricingData.ADVERTISING).map(([key, ad]) => (
            <Card key={key}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Zap className="h-5 w-5" />
                  {ad.name}
                </CardTitle>
                <CardDescription>{ad.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <span className="text-3xl font-bold">{formatCurrency(ad.cost)}</span>
                  <span className="text-muted-foreground"> / {ad.durationLabel}</span>
                </div>
                
                <ul className="space-y-2">
                  {ad.features.map((feature, index) => (
                    <li key={index} className="flex items-start gap-2">
                      <Check className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                      <span className="text-sm">{feature}</span>
                    </li>
                  ))}
                </ul>

                {showSubscriptionActions && (
                  <Button className="w-full" variant="outline" onClick={() => {
                    toast({
                      title: "Ad Purchase",
                      description: `${ad.name} - ${ad.durationLabel} for ${formatCurrency(ad.cost)}. Contact support to complete your purchase.`,
                    });
                  }}>
                    Purchase Ad
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
