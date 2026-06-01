import React, { useState, useEffect } from 'react';
import { getUserFriendlyErrorMessage } from "@/lib/error-utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CardPaymentForm, type CardPaymentExtra } from "@/components/ui/card-payment-form";
import { 
  Wallet, 
  CreditCard, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Plus, 
  Eye, 
  EyeOff,
  Shield,
  Fingerprint,
  Clock,
  CheckCircle,
  Landmark,
  Loader2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface WalletTransaction {
  id: string;
  type: 'PAYMENT' | 'REFUND' | 'TOP_UP' | 'TRANSFER';
  amount: number;
  description: string;
  timestamp: Date;
  status: 'COMPLETED' | 'PENDING' | 'FAILED';
  businessName?: string;
  orderId?: string;
}

interface WalletIntegrationProps {
  open: boolean;
  onClose: () => void;
  onBalanceUpdate?: (newBalance: number) => void;
}

export function WalletIntegration({ 
  open, 
  onClose, 
  onBalanceUpdate 
}: WalletIntegrationProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  // Wallet state
  const [balance, setBalance] = useState(0);
  const [isBalanceVisible, setIsBalanceVisible] = useState(true);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [selectedTopUpAmount, setSelectedTopUpAmount] = useState<number | null>(null);
  const [transferAmount, setTransferAmount] = useState('');
  const [transferRecipient, setTransferRecipient] = useState('');
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [topUpStep, setTopUpStep] = useState<'amount' | 'method'>('amount');
  const [selectedMethod, setSelectedMethod] = useState<'card' | 'bank' | null>(null);
  const [isWaitingForBank, setIsWaitingForBank] = useState(false);
  const [activeWalletTab, setActiveWalletTab] = useState('overview');
  
  // Quick top-up amounts
  const isBusinessAccount = user?.role === 'BUSINESS' || user?.role === 'MANAGER' || user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  const quickAmounts = isBusinessAccount ? [500, 1000, 5000, 10000] : [25, 50, 100, 500];

  // Fetch wallet balance
  const { data: walletData, isLoading: isLoadingWallet } = useQuery({
    queryKey: ['/api/wallet', user?.id],
    enabled: open && !!user?.id,
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Fetch wallet transactions
  const { data: transactions = [], isLoading: isLoadingTransactions } = useQuery<WalletTransaction[]>({
    queryKey: ['/api/wallet/transactions', user?.id],
    enabled: open && !!user?.id,
  });

  // Card top-up mutation
  const cardTopUpMutation = useMutation({
    mutationFn: async (data: { amount: number; paymentToken: string; saveCard: boolean; billingAddress?: any; payerAuth?: any; binCountry?: string }) => {
      const response = await apiRequest('POST', '/api/wallet/top-up/card', data);
      return response.json();
    },
    onSuccess: (data) => {
      setBalance(data.newBalance);
      onBalanceUpdate?.(data.newBalance);
      setTopUpAmount('');
      setSelectedTopUpAmount(null);
      setTopUpStep('amount');
      setSelectedMethod(null);
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Wallet Top-Up Successful",
        description: `$${data.amount} has been added to your wallet`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Top-Up Failed",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Bank top-up mutation
  const bankTopUpMutation = useMutation({
    mutationFn: async (amount: number) => {
      const response = await apiRequest('POST', '/api/wallet/top-up/bank', { amount });
      return response.json();
    },
    onSuccess: (data) => {
      if (data.paymentUrl) {
        setIsWaitingForBank(true);
        window.location.href = data.paymentUrl;
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Bank Top-Up Failed",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Transfer funds mutation
  const transferMutation = useMutation({
    mutationFn: async (transferData: { amount: number; recipient: string }) => {
      const response = await apiRequest('POST', '/api/wallet/transfer', transferData);
      return response.json();
    },
    onSuccess: (data) => {
      setBalance(data.newBalance);
      onBalanceUpdate?.(data.newBalance);
      setTransferAmount('');
      setTransferRecipient('');
      queryClient.invalidateQueries({ queryKey: ['/api/wallet'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
      toast({
        title: "Transfer Successful",
        description: `$${data.amount} sent to ${transferRecipient}`,
      });
    },
    onError: () => {
      toast({
        title: "Transfer Failed",
        description: "Unable to transfer funds. Please check recipient details.",
        variant: "destructive"
      });
    }
  });

  // Update balance when wallet data changes
  useEffect(() => {
    if (walletData && typeof walletData === 'object' && walletData !== null && 'balance' in (walletData as Record<string, unknown>)) {
      setBalance((walletData as any).balance as number);
    }
  }, [walletData]);

  const handleBiometricVerification = async () => {
    if (!window.PublicKeyCredential) {
      toast({
        title: "Biometric Not Supported",
        description: "Biometric verification is not supported on this device or browser. Use your PIN or password to authorize payments.",
      });
      return;
    }
    setIsProcessing(true);
    try {
      const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!available) {
        toast({
          title: "No Biometric Sensor",
          description: "No biometric authenticator found on this device. Use your PIN or password instead.",
        });
        setIsProcessing(false);
        return;
      }
      toast({
        title: "Biometric Ready",
        description: "Use your device fingerprint or face scan to authorize payments.",
      });
    } catch (err: any) {
      toast({
        title: "Verification Error",
        description: err.message || "Unable to access biometric authenticator.",
        variant: "destructive"
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle top-up
  const handleTopUp = () => {
    const amount = selectedTopUpAmount || parseFloat(topUpAmount);
    
    if (!amount || amount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount to add to your wallet",
        variant: "destructive"
      });
      return;
    }

    const isBusinessAccount = user?.role === 'BUSINESS' || user?.role === 'MANAGER' || user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
    const maxTopUp = isBusinessAccount ? 70000 : 35000;
    if (amount > maxTopUp) {
      toast({
        title: "Amount Too Large",
        description: `Maximum top-up amount is $${maxTopUp.toLocaleString()}`,
        variant: "destructive"
      });
      return;
    }

    if (user?.preferredPaymentMethod) {
      if (user.preferredPaymentMethod === 'card') {
        cardTopUpMutation.mutate({ amount, paymentToken: 'saved', saveCard: false });
      } else {
        bankTopUpMutation.mutate(amount);
      }
    } else {
      setTopUpStep('method');
    }
  };

  const handleCardToken = (token: string, saveCard: boolean, extra?: CardPaymentExtra) => {
    const amount = selectedTopUpAmount || parseFloat(topUpAmount);
    cardTopUpMutation.mutate({
      amount,
      paymentToken: token,
      saveCard,
      billingAddress: extra?.billingAddress,
      payerAuth: extra?.payerAuth,
      binCountry: extra?.binCountry,
    });
  };

  // Handle transfer
  const handleTransfer = () => {
    const amount = parseFloat(transferAmount);
    
    if (!amount || amount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount to transfer",
        variant: "destructive"
      });
      return;
    }

    if (amount > balance) {
      toast({
        title: "Insufficient Balance",
        description: "You don't have enough funds for this transfer",
        variant: "destructive"
      });
      return;
    }

    if (!transferRecipient) {
      toast({
        title: "Missing Recipient",
        description: "Please enter a recipient for the transfer",
        variant: "destructive"
      });
      return;
    }

    transferMutation.mutate({ amount, recipient: transferRecipient });
  };

  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  // Format transaction date
  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(date));
  };

  // Get transaction icon
  const getTransactionIcon = (type: string) => {
    switch (type) {
      case 'PAYMENT':
        return <ArrowUpRight className="w-4 h-4 text-red-500" />;
      case 'REFUND':
        return <ArrowDownLeft className="w-4 h-4 text-green-500" />;
      case 'TOP_UP':
        return <Plus className="w-4 h-4 text-blue-500" />;
      case 'TRANSFER':
        return <ArrowUpRight className="w-4 h-4 text-orange-500" />;
      default:
        return <Wallet className="w-4 h-4 text-gray-500" />;
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            inWallet
          </DialogTitle>
          <DialogDescription>
            Manage your digital wallet and transactions
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeWalletTab} onValueChange={setActiveWalletTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="topup">Top Up</TabsTrigger>
            <TabsTrigger value="transfer">Transfer</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            {/* Balance Card */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg">Current Balance</CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsBalanceVisible(!isBalanceVisible)}
                  >
                    {isBalanceVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {isLoadingWallet ? (
                    <div className="h-8 w-24 bg-muted rounded animate-pulse"></div>
                  ) : isBalanceVisible ? (
                    formatCurrency(balance)
                  ) : (
                    "••••••"
                  )}
                </div>
                <p className="text-sm text-muted-foreground mt-1">Available for spending</p>
              </CardContent>
            </Card>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-3">
              <Button className="h-12" onClick={() => setActiveWalletTab('topup')}>
                <Plus className="w-4 h-4 mr-2" />
                Add Funds
              </Button>
              <Button variant="outline" className="h-12" onClick={() => setActiveWalletTab('transfer')}>
                <ArrowUpRight className="w-4 h-4 mr-2" />
                Send Money
              </Button>
            </div>

            {/* Recent Transactions */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Recent Transactions</CardTitle>
              </CardHeader>
              <CardContent>
                {isLoadingTransactions ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map(i => (
                      <div key={i} className="flex items-center justify-between animate-pulse">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-muted rounded-full"></div>
                          <div>
                            <div className="h-4 w-24 bg-muted rounded mb-1"></div>
                            <div className="h-3 w-16 bg-muted rounded"></div>
                          </div>
                        </div>
                        <div className="h-4 w-16 bg-muted rounded"></div>
                      </div>
                    ))}
                  </div>
                ) : transactions.length === 0 ? (
                  <p className="text-center text-muted-foreground py-8">No transactions yet</p>
                ) : (
                  <div className="space-y-3">
                    {transactions.slice(0, 5).map(transaction => (
                      <div key={transaction.id} className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-muted rounded-full flex items-center justify-center">
                            {getTransactionIcon(transaction.type)}
                          </div>
                          <div>
                            <p className="font-medium text-sm">{transaction.description}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(transaction.timestamp)}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-medium text-sm ${
                            transaction.type === 'PAYMENT' || transaction.type === 'TRANSFER' 
                              ? 'text-red-600' 
                              : 'text-green-600'
                          }`}>
                            {transaction.type === 'PAYMENT' || transaction.type === 'TRANSFER' ? '-' : '+'}
                            {formatCurrency(transaction.amount)}
                          </p>
                          <Badge 
                            variant={transaction.status === 'COMPLETED' ? 'default' : 'secondary'}
                            className="text-xs"
                          >
                            {transaction.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Top Up Tab */}
          <TabsContent value="topup" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Add Funds to Wallet</CardTitle>
                <CardDescription>
                  {topUpStep === 'amount' 
                    ? "Add funds to your wallet with funds from your linked payment methods"
                    : "How would you like to pay securely?"}
                </CardDescription>
                {!isBusinessAccount && (
                  <div className="mt-2 p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg">
                    <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
                      Funds added to your wallet are non-refundable and can only be used for purchases within the inBonaire app.
                    </p>
                  </div>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                {isWaitingForBank ? (
                  <div className="flex flex-col items-center justify-center py-8 space-y-4">
                    <Loader2 className="w-12 h-12 animate-spin text-primary" />
                    <div className="text-center">
                      <h3 className="font-semibold text-lg">Waiting for bank confirmation...</h3>
                      <p className="text-sm text-muted-foreground">Please complete the payment in your banking app.</p>
                    </div>
                  </div>
                ) : topUpStep === 'amount' ? (
                  <>
                    {/* Quick Amount Selection */}
                    <div>
                      <Label className="text-base mb-3 block">Quick Amounts</Label>
                      <div className="grid grid-cols-2 gap-2">
                        {quickAmounts.map(amount => (
                          <Button
                            key={amount}
                            variant={selectedTopUpAmount === amount ? "default" : "outline"}
                            onClick={() => {
                              setSelectedTopUpAmount(amount);
                              setTopUpAmount('');
                            }}
                          >
                            {formatCurrency(amount)}
                          </Button>
                        ))}
                      </div>
                    </div>

                    <div className="relative">
                      <div className="absolute inset-0 flex items-center">
                        <span className="w-full border-t" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-background px-2 text-muted-foreground">Or enter custom amount</span>
                      </div>
                    </div>

                    {/* Custom Amount Input */}
                    <div className="space-y-2">
                      <Label htmlFor="top-up-amount">Custom Amount</Label>
                      <Input
                        id="top-up-amount"
                        type="number"
                        placeholder="0.00"
                        value={topUpAmount}
                        onChange={(e) => {
                          setTopUpAmount(e.target.value);
                          setSelectedTopUpAmount(null);
                        }}
                      />
                    </div>

                    {user?.preferredPaymentMethod && (
                      <div className="p-3 bg-muted/50 rounded-lg flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          {user.preferredPaymentMethod === 'card' ? <CreditCard className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
                          <span className="text-sm font-medium">
                            {user.preferredPaymentMethod === 'card' ? 'Saved Card' : 'Local Bank'}
                          </span>
                          <CheckCircle className="w-3 h-3 text-primary" />
                        </div>
                        <Button variant="link" size="sm" onClick={() => setTopUpStep('method')} className="h-auto p-0 text-xs">
                          Change
                        </Button>
                      </div>
                    )}

                    <Button 
                      className="w-full" 
                      onClick={handleTopUp}
                      disabled={cardTopUpMutation.isPending || bankTopUpMutation.isPending || (!selectedTopUpAmount && !topUpAmount)}
                    >
                      {cardTopUpMutation.isPending || bankTopUpMutation.isPending ? (
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      ) : null}
                      {user?.preferredPaymentMethod 
                        ? `Top Up ${formatCurrency(selectedTopUpAmount || parseFloat(topUpAmount) || 0)} by ${user.preferredPaymentMethod === 'card' ? 'Card' : 'Local Bank'}`
                        : "Next"}
                    </Button>
                  </>
                ) : (
                  <div className="space-y-4">
                    {!selectedMethod ? (
                      <div className="grid grid-cols-1 gap-3">
                        <Button
                          variant="outline"
                          className="h-20 flex flex-col items-center justify-center gap-2 border-2 hover:border-primary hover:bg-primary/5"
                          onClick={() => setSelectedMethod('card')}
                        >
                          <CreditCard className="w-6 h-6" />
                          <span className="font-semibold">Pay by Card</span>
                        </Button>
                        <Button
                          variant="outline"
                          className="h-20 flex flex-col items-center justify-center gap-2 border-2 hover:border-primary hover:bg-primary/5"
                          onClick={() => {
                            setSelectedMethod('bank');
                            bankTopUpMutation.mutate(selectedTopUpAmount || parseFloat(topUpAmount));
                          }}
                        >
                          <Landmark className="w-6 h-6" />
                          <span className="font-semibold">Pay by Local Bank</span>
                        </Button>
                        <p className="text-[10px] text-center text-muted-foreground mt-2">
                          Your choice is saved for future top-ups. You can change it anytime.
                        </p>
                      </div>
                    ) : selectedMethod === 'card' ? (
                      <CardPaymentForm 
                        onToken={handleCardToken} 
                        amount={selectedTopUpAmount || parseFloat(topUpAmount) || undefined}
                        buttonLabel={`Top Up ${formatCurrency(selectedTopUpAmount || parseFloat(topUpAmount) || 0)} Securely`}
                        isPending={cardTopUpMutation.isPending}
                      />
                    ) : null}

                    <Button variant="ghost" className="w-full mt-2" onClick={() => {
                      setTopUpStep('amount');
                      setSelectedMethod(null);
                    }}>
                      Back
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transfer Tab */}
          <TabsContent value="transfer" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Send Money</CardTitle>
                <CardDescription>
                  Transfer funds to another inWallet user
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="transfer-recipient">Recipient (Username or Phone)</Label>
                  <Input
                    id="transfer-recipient"
                    placeholder="john_doe or +1234567890"
                    value={transferRecipient}
                    onChange={(e) => setTransferRecipient(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="transfer-amount">Amount</Label>
                  <Input
                    id="transfer-amount"
                    type="number"
                    placeholder="0.00"
                    value={transferAmount}
                    onChange={(e) => setTransferAmount(e.target.value)}
                  />
                  <p className="text-xs text-muted-foreground">
                    Available balance: {formatCurrency(balance)}
                  </p>
                </div>

                <Button 
                  className="w-full" 
                  onClick={handleTransfer}
                  disabled={transferMutation.isPending || !transferAmount || !transferRecipient}
                >
                  {transferMutation.isPending ? "Processing..." : "Send Money"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Security Tab */}
          <TabsContent value="security" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="w-5 h-5" />
                  Security Settings
                </CardTitle>
                <CardDescription>
                  Manage your wallet security preferences
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Biometric Authentication */}
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center gap-3">
                    <Fingerprint className="w-5 h-5 text-blue-600" />
                    <div>
                      <p className="font-medium">Biometric Authentication</p>
                      <p className="text-sm text-muted-foreground">Use fingerprint or face ID for payments</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={isBiometricEnabled ? "default" : "secondary"}>
                      {isBiometricEnabled ? "Enabled" : "Disabled"}
                    </Badge>
                  </div>
                </div>

                {/* Transaction Limits */}
                <div className="space-y-3">
                  <Label className="text-base">Daily Transaction Limits</Label>
                  <div className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm">Daily spending limit</span>
                      <span className="text-sm font-medium">{formatCurrency(500)}</span>
                    </div>
                    <Progress value={20} className="h-2" />
                    <p className="text-xs text-muted-foreground">
                      {formatCurrency(100)} of {formatCurrency(500)} used today
                    </p>
                  </div>
                </div>

                {/* Verify Identity Button */}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleBiometricVerification}
                  disabled={isProcessing}
                >
                  {isProcessing ? (
                    <>
                      <Clock className="w-4 h-4 mr-2 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <Fingerprint className="w-4 h-4 mr-2" />
                      Verify Identity
                    </>
                  )}
                </Button>

                {/* Security Status */}
                <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-600" />
                    <span className="font-medium text-green-800 dark:text-green-200">
                      Wallet Secured
                    </span>
                  </div>
                  <p className="text-sm text-green-700 dark:text-green-300 mt-1">
                    Your wallet is protected with industry-standard security measures
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}