import { useState } from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Clock, CreditCard, Wallet, Banknote, ChevronRight, Loader2, Receipt, X, Users, ExternalLink } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { ConsumerPoolWindow } from "./consumer-pool-window";

interface PoolOrder {
  id: number;
  orderNumber: string;
  totalAmount: string;
  status: string;
  createdAt: string;
}

interface ActivePool {
  id: number;
  businessId: number;
  businessName?: string;
  businessLogo?: string;
  status: string;
  tableNumber?: string;
  name?: string;
  totalAmount: string;
  tipAmount: string;
  orderCount?: number;
  orders?: PoolOrder[];
  createdAt: string;
}

const formatCurrency = (amount: string | number): string => {
  const num = typeof amount === 'string' ? parseFloat(amount) : amount;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(num || 0);
};

const formatTime = (dateString: string): string => {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

export function ActiveTabsCard() {
  const { toast } = useToast();
  const [selectedPool, setSelectedPool] = useState<ActivePool | null>(null);
  const [showPayDialog, setShowPayDialog] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'card' | 'cash'>('wallet');
  const [isPaying, setIsPaying] = useState(false);
  const [showPoolWindow, setShowPoolWindow] = useState(false);
  const [poolWindowData, setPoolWindowData] = useState<any>(null);

  const { data: activePools, isLoading } = useQuery<ActivePool[]>({
    queryKey: ['/api/pools/active'],
    staleTime: 30000,
  });

  const payPoolMutation = useMutation({
    mutationFn: async ({ poolId, method }: { poolId: number; method: string }) => {
      const response = await apiRequest('POST', `/api/pools/${poolId}/pay`, {
        paymentMethod: method
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to pay');
      }
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Payment Complete",
        description: "Your tab has been paid successfully!",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pools/active'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/balance'] });
      setShowPayDialog(false);
      setSelectedPool(null);
    },
    onError: (error: any) => {
      toast({
        title: "Payment Failed",
        description: error.message || "Could not process payment",
        variant: "destructive"
      });
    }
  });

  const handlePayTab = async () => {
    if (!selectedPool) return;
    setIsPaying(true);
    try {
      await payPoolMutation.mutateAsync({ poolId: selectedPool.id, method: paymentMethod });
    } finally {
      setIsPaying(false);
    }
  };

  const handleCloseTab = async (poolId: number) => {
    try {
      const response = await apiRequest('POST', `/api/pools/${poolId}/cancel`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to close tab');
      }
      toast({
        title: "Tab Closed",
        description: "Your tab has been cancelled.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pools/active'] });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Could not close tab",
        variant: "destructive"
      });
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 flex items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!activePools || activePools.length === 0) {
    return null;
  }

  const grandTotal = (pool: ActivePool) => {
    return parseFloat(pool.totalAmount || '0') + parseFloat(pool.tipAmount || '0');
  };

  return (
    <>
      <Card className="border-blue-200 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600" />
            Open Tabs
          </CardTitle>
          <CardDescription>
            {activePools.length} active tab{activePools.length > 1 ? 's' : ''} - pay when you're ready
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {activePools.map((pool) => (
            <Card key={pool.id} className="cursor-pointer hover:shadow-md transition-shadow">
              <CardContent 
                className="p-4"
                onClick={() => setSelectedPool(pool)}
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{pool.businessName}</span>
                      {pool.tableNumber && (
                        <Badge variant="outline" className="text-xs">
                          Table {pool.tableNumber}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      <span>{pool.orderCount || 0} order{(pool.orderCount || 0) !== 1 ? 's' : ''}</span>
                      <span>•</span>
                      <span>Opened at {formatTime(pool.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-lg">{formatCurrency(grandTotal(pool))}</span>
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </CardContent>
      </Card>

      <Dialog open={!!selectedPool && !showPayDialog} onOpenChange={(open) => !open && setSelectedPool(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="h-5 w-5" />
              {selectedPool?.businessName}
            </DialogTitle>
            <DialogDescription>
              {selectedPool?.tableNumber ? `Table ${selectedPool.tableNumber}` : 'Your open tab'}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {selectedPool?.orders && selectedPool.orders.length > 0 ? (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {selectedPool.orders.map((order) => (
                  <Card key={order.id}>
                    <CardContent className="p-3 flex items-center justify-between">
                      <div>
                        <span className="font-medium">Order #{order.orderNumber}</span>
                        <p className="text-xs text-muted-foreground">
                          {formatTime(order.createdAt)}
                        </p>
                      </div>
                      <span className="font-medium">{formatCurrency(order.totalAmount)}</span>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">
                No orders yet. Keep ordering!
              </p>
            )}

            <Separator />

            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span>Subtotal</span>
                <span>{formatCurrency(selectedPool?.totalAmount || 0)}</span>
              </div>
              {parseFloat(selectedPool?.tipAmount || '0') > 0 && (
                <div className="flex justify-between text-sm">
                  <span>Tip</span>
                  <span>{formatCurrency(selectedPool?.tipAmount || 0)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-lg pt-2 border-t">
                <span>Total</span>
                <span>{formatCurrency(grandTotal(selectedPool!))}</span>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col gap-2 sm:flex-col">
            <Button 
              className="w-full" 
              size="lg"
              onClick={() => {
                setPoolWindowData(selectedPool);
                setShowPoolWindow(true);
                setSelectedPool(null);
              }}
            >
              <Users className="h-4 w-4 mr-2" />
              Manage Pool
            </Button>
            <Button 
              variant="secondary"
              className="w-full" 
              size="lg"
              onClick={() => setShowPayDialog(true)}
              disabled={grandTotal(selectedPool!) <= 0}
            >
              <CreditCard className="h-4 w-4 mr-2" />
              Pay Now
            </Button>
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => handleCloseTab(selectedPool!.id)}
            >
              <X className="h-4 w-4 mr-2" />
              Cancel Tab
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showPayDialog} onOpenChange={setShowPayDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Pay Your Tab</DialogTitle>
            <DialogDescription>
              Total: {formatCurrency(grandTotal(selectedPool!))}
            </DialogDescription>
          </DialogHeader>

          <RadioGroup value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
            <div className="space-y-3">
              <Label 
                htmlFor="pay-wallet" 
                className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent"
              >
                <RadioGroupItem value="wallet" id="pay-wallet" />
                <Wallet className="h-5 w-5 text-blue-600" />
                <span>Pay with Wallet</span>
              </Label>
              <Label 
                htmlFor="pay-card" 
                className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent"
              >
                <RadioGroupItem value="card" id="pay-card" />
                <CreditCard className="h-5 w-5 text-green-600" />
                <span>Pay with Card</span>
              </Label>
              <Label 
                htmlFor="pay-cash" 
                className="flex items-center gap-3 p-3 rounded-lg border cursor-pointer hover:bg-accent"
              >
                <RadioGroupItem value="cash" id="pay-cash" />
                <Banknote className="h-5 w-5 text-yellow-600" />
                <span>Pay with Cash</span>
              </Label>
            </div>
          </RadioGroup>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPayDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handlePayTab} disabled={isPaying}>
              {isPaying ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  Pay {formatCurrency(grandTotal(selectedPool!))}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConsumerPoolWindow
        open={showPoolWindow}
        onClose={() => {
          setShowPoolWindow(false);
          setPoolWindowData(null);
        }}
        pool={poolWindowData}
        initialPoolCode={poolWindowData?.poolCode}
      />
    </>
  );
}
