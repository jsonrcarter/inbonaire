import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Banknote, QrCode, Wallet, Fingerprint, Mail, Printer, Check, Loader2, Users, Gift } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

// Types
export interface PaymentItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  discount?: number;
  note?: string;
}

export interface PoolMember {
  name: string;
  contribution: number;
  paid: boolean;
  paymentMethod?: string;
}

export interface PaymentData {
  paymentMethod: 'card' | 'cash' | 'qr' | 'wallet' | 'pool';
  orderId?: string;
  amount: number;
  tip: number;
  total: number;
  transactionFee: number;
  change?: number;
  cardLastFour?: string;
  receiptType: 'email' | 'print' | 'none';
  receiptEmail?: string;
  timestamp: Date;
  transactionId: string;
  poolMembers?: PoolMember[];
}

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onPaymentComplete: (paymentData: PaymentData) => void;
  items: PaymentItem[];
  subtotal: number;
  businessName?: string;
  orderId?: string;
  tipSuggestions?: number[];
  isOnlineOrder?: boolean;
  isGiftOrder?: boolean;
}

// Utility functions
const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

const generateTransactionId = (): string => {
  return `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
};

const generatePoolCode = (): string => {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
};

// Fee calculations (in-person vs online)
const calculateTransactionFee = (amount: number, isOnline: boolean): number => {
  if (isOnline) {
    return Math.round((amount * 0.029 + 0.30) * 100) / 100; // 2.9% + $0.30
  }
  return Math.round((amount * 0.015) * 100) / 100; // 1.5% in-person
};

export function PaymentDialog({
  open,
  onClose,
  onPaymentComplete,
  items,
  subtotal,
  businessName = "Business",
  orderId,
  tipSuggestions = [15, 18, 20, 25],
  isOnlineOrder = false,
  isGiftOrder = false,
}: PaymentDialogProps) {
  const { toast } = useToast();
  
  // State - auto-select wallet for gift orders
  const [activeTab, setActiveTab] = useState('summary');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash' | 'qr' | 'wallet' | 'pool'>(isGiftOrder ? 'wallet' : 'card');
  
  // Force wallet payment for gift orders
  useEffect(() => {
    if (isGiftOrder && paymentMethod !== 'wallet') {
      setPaymentMethod('wallet');
    }
  }, [isGiftOrder, paymentMethod]);
  
  // Handle tab change (no automatic payment method changes - radio controls method)
  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
  };
  
  const [tipPercentage, setTipPercentage] = useState<number | null>(18);
  const [customTip, setCustomTip] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [cardLastFour, setCardLastFour] = useState('');
  const [receiptType, setReceiptType] = useState<'email' | 'print' | 'none'>('none');
  const [receiptEmail, setReceiptEmail] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const [biometricVerified, setBiometricVerified] = useState(false);
  
  // Fetch real wallet balance from API
  const { data: walletData } = useQuery<{ totalBalance: number; availableBalance: number }>({
    queryKey: ['/api/wallet/balance'],
    enabled: open,
    staleTime: 10000
  });
  const walletBalance = walletData?.availableBalance ?? 0;
  
  // Pool payment state
  const [poolCode] = useState(generatePoolCode());
  const [poolMembers, setPoolMembers] = useState<PoolMember[]>([
    { name: "You", contribution: 0, paid: false }
  ]);
  
  // Calculations
  const tipAmount = customTip 
    ? Number(customTip) || 0 
    : tipPercentage 
      ? subtotal * (tipPercentage / 100) 
      : 0;
  
  const transactionFee = calculateTransactionFee(subtotal + tipAmount, isOnlineOrder);
  const total = subtotal + tipAmount + transactionFee;
  
  const cashReceived = Number(cashAmount) || 0;
  const change = cashReceived > total ? cashReceived - total : 0;
  
  // Use cents for pool calculations to avoid floating point issues
  const totalPoolContributions = poolMembers.reduce((sum, m) => sum + m.contribution, 0);
  const remainingPoolAmount = Math.max(0, Math.round((total - totalPoolContributions) * 100) / 100);
  
  // Auto-sync cash amount with total when cash is selected
  useEffect(() => {
    if (paymentMethod === 'cash') {
      setCashAmount(total.toFixed(2));
    }
  }, [paymentMethod, total]);
  
  // Reset state when dialog opens
  useEffect(() => {
    if (open) {
      setActiveTab('summary');
      setPaymentMethod('card');
      setTipPercentage(18);
      setCustomTip('');
      setCashAmount('');
      setCardLastFour('');
      setReceiptType('none');
      setReceiptEmail('');
      setIsProcessing(false);
      setBiometricVerified(false);
      setPoolMembers([{ name: "You", contribution: 0, paid: false }]);
    }
  }, [open]);

  // Validation
  const validatePayment = (): boolean => {
    if (paymentMethod === 'card' && cardLastFour.length !== 4) {
      toast({
        title: "Invalid Card",
        description: "Please enter the last 4 digits of your card.",
        variant: "destructive"
      });
      return false;
    }
    
    if (paymentMethod === 'cash' && cashReceived < total) {
      toast({
        title: "Insufficient Cash",
        description: "Cash amount must be at least " + formatCurrency(total),
        variant: "destructive"
      });
      return false;
    }
    
    if (paymentMethod === 'wallet') {
      if (!biometricVerified) {
        setShowBiometricModal(true);
        return false;
      }
      if (walletBalance < total) {
        toast({
          title: "Insufficient Balance",
          description: "Your wallet balance is " + formatCurrency(walletBalance),
          variant: "destructive"
        });
        return false;
      }
    }
    
    if (paymentMethod === 'pool') {
      // Recalculate synchronously to avoid stale state issues
      const currentPoolTotal = poolMembers.reduce((sum, m) => sum + m.contribution, 0);
      const currentRemaining = Math.round((total - currentPoolTotal) * 100) / 100;
      if (currentRemaining >= 0.01) {
        toast({
          title: "Pool Incomplete",
          description: `Pool needs ${formatCurrency(currentRemaining)} more. Use "Split Evenly" or "Cover Remaining".`,
          variant: "destructive"
        });
        return false;
      }
    }
    
    if (receiptType === 'email' && !receiptEmail.includes('@')) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address for the receipt.",
        variant: "destructive"
      });
      return false;
    }
    
    return true;
  };

  // Process payment
  const handleProcessPayment = async () => {
    if (!validatePayment()) return;
    
    setIsProcessing(true);
    
    // Simulate payment processing
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const paymentData: PaymentData = {
      paymentMethod,
      orderId,
      amount: subtotal,
      tip: tipAmount,
      total,
      transactionFee,
      change: paymentMethod === 'cash' ? change : undefined,
      cardLastFour: paymentMethod === 'card' ? cardLastFour : undefined,
      receiptType,
      receiptEmail: receiptType === 'email' ? receiptEmail : undefined,
      timestamp: new Date(),
      transactionId: generateTransactionId(),
      poolMembers: paymentMethod === 'pool' ? poolMembers : undefined,
    };
    
    setIsProcessing(false);
    
    toast({
      title: "Payment Successful!",
      description: `Transaction ID: ${paymentData.transactionId}`,
    });
    
    onPaymentComplete(paymentData);
  };

  // Biometric verification - close modal and set verified state
  const handleBiometricVerify = () => {
    setShowBiometricModal(false);
    setBiometricVerified(true);
    toast({
      title: "Verified",
      description: "Biometric authentication successful. Click Pay to continue.",
    });
  };

  // Update pool member contribution
  const updatePoolContribution = (index: number, amount: number) => {
    const updated = [...poolMembers];
    updated[index].contribution = amount;
    setPoolMembers(updated);
  };

  // Toggle pool member paid status
  const togglePoolMemberPaid = (index: number) => {
    const updated = [...poolMembers];
    updated[index].paid = !updated[index].paid;
    setPoolMembers(updated);
  };

  // Add pool member
  const addPoolMember = () => {
    setPoolMembers([...poolMembers, { name: `Guest ${poolMembers.length}`, contribution: 0, paid: false }]);
  };

  // Split bill evenly among pool members (ensure total covers exactly)
  const splitEvenly = () => {
    const count = poolMembers.length;
    const totalCents = Math.round(total * 100);
    const baseCents = Math.floor(totalCents / count);
    const remainder = totalCents % count;
    
    const updated = poolMembers.map((m, i) => ({
      ...m,
      contribution: (baseCents + (i < remainder ? 1 : 0)) / 100
    }));
    setPoolMembers(updated);
  };

  // Cover remaining amount (first member covers the rest)
  const coverRemaining = () => {
    if (remainingPoolAmount <= 0) return;
    const updated = [...poolMembers];
    // Add remaining to first member
    updated[0].contribution = Math.round((updated[0].contribution + remainingPoolAmount) * 100) / 100;
    setPoolMembers(updated);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" data-testid="payment-dialog">
          <DialogHeader>
            <DialogTitle data-testid="payment-dialog-title">Complete Payment</DialogTitle>
            <DialogDescription>
              {businessName} • Order Total: {formatCurrency(subtotal)}
            </DialogDescription>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={handleTabChange}>
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="summary" data-testid="tab-summary">Summary</TabsTrigger>
              <TabsTrigger value="payment" data-testid="tab-payment">Payment</TabsTrigger>
              <TabsTrigger value="tip" data-testid="tab-tip">Tip</TabsTrigger>
              <TabsTrigger value="pool" data-testid="tab-pool">Pool</TabsTrigger>
              <TabsTrigger value="receipt" data-testid="tab-receipt">Receipt</TabsTrigger>
            </TabsList>

            {/* Summary Tab */}
            <TabsContent value="summary" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Order Summary</CardTitle>
                  <CardDescription>{businessName}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {items.length > 0 ? (
                    <div className="space-y-2 max-h-[200px] overflow-y-auto">
                      {items.map((item, index) => (
                        <div key={item.id || index} className="flex justify-between items-center text-sm py-1 border-b border-dashed last:border-0">
                          <div className="flex-1">
                            <span className="font-medium">{item.name}</span>
                            {item.quantity > 1 && <span className="text-muted-foreground ml-1">×{item.quantity}</span>}
                            {item.note && <p className="text-xs text-muted-foreground">{item.note}</p>}
                          </div>
                          <span className="font-medium">
                            {formatCurrency(item.price * item.quantity)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No items in order</p>
                  )}
                  
                  <Separator />
                  
                  <div className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>Subtotal</span>
                      <span>{formatCurrency(subtotal)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Tip {customTip ? '(custom)' : tipPercentage ? `(${tipPercentage}%)` : '(none)'}</span>
                      <span>{formatCurrency(tipAmount)}</span>
                    </div>
                    <div className="flex justify-between text-sm text-muted-foreground">
                      <span>Transaction Fee</span>
                      <span>{formatCurrency(transactionFee)}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-bold text-lg pt-1">
                      <span>Total</span>
                      <span>{formatCurrency(total)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
              
              <Button 
                className="w-full" 
                onClick={() => setActiveTab('payment')}
              >
                Continue to Payment
              </Button>
            </TabsContent>

            {/* Payment Tab */}
            <TabsContent value="payment" className="space-y-4 mt-4">
              {isGiftOrder && (
                <div className="p-3 bg-primary/10 rounded-lg border border-primary/20 flex items-center gap-2">
                  <Gift className="h-4 w-4 text-primary" />
                  <span className="text-sm text-primary font-medium">Gift orders can only be paid with inWallet</span>
                </div>
              )}
              
              <RadioGroup value={paymentMethod} onValueChange={(v) => {
                if (isGiftOrder) return; // Prevent changing payment method for gift orders
                const newMethod = v as typeof paymentMethod;
                setPaymentMethod(newMethod);
                // Reset biometric state when switching away from wallet
                if (newMethod !== 'wallet') {
                  setBiometricVerified(false);
                  setShowBiometricModal(false);
                }
              }}>
                {/* Card Payment */}
                <Label
                  htmlFor="method-card"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                  } ${
                    paymentMethod === 'card' ? 'border-primary bg-primary/5' : 'border-muted'
                  }`}
                  data-testid="payment-method-card"
                >
                  <div className="flex items-center gap-3">
                    <CreditCard className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">Credit/Debit Card</p>
                      <p className="text-xs text-muted-foreground">Visa, Mastercard, Amex</p>
                    </div>
                  </div>
                  <RadioGroupItem value="card" id="method-card" disabled={isGiftOrder} />
                </Label>

                {/* Cash Payment */}
                <Label
                  htmlFor="method-cash"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                  } ${
                    paymentMethod === 'cash' ? 'border-primary bg-primary/5' : 'border-muted'
                  }`}
                  data-testid="payment-method-cash"
                >
                  <div className="flex items-center gap-3">
                    <Banknote className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">Cash</p>
                      <p className="text-xs text-muted-foreground">Pay with cash</p>
                    </div>
                  </div>
                  <RadioGroupItem value="cash" id="method-cash" disabled={isGiftOrder} />
                </Label>

                {/* QR Code Payment */}
                <Label
                  htmlFor="method-qr"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                  } ${
                    paymentMethod === 'qr' ? 'border-primary bg-primary/5' : 'border-muted'
                  }`}
                  data-testid="payment-method-qr"
                >
                  <div className="flex items-center gap-3">
                    <QrCode className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">QR Code</p>
                      <p className="text-xs text-muted-foreground">Scan to pay</p>
                    </div>
                  </div>
                  <RadioGroupItem value="qr" id="method-qr" disabled={isGiftOrder} />
                </Label>

                {/* inWallet Payment */}
                <Label
                  htmlFor="method-wallet"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 cursor-pointer transition-colors ${
                    paymentMethod === 'wallet' ? 'border-primary bg-primary/5' : 'border-muted'
                  }`}
                  data-testid="payment-method-wallet"
                >
                  <div className="flex items-center gap-3">
                    <Wallet className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">inWallet</p>
                      <p className="text-xs text-muted-foreground">Balance: {formatCurrency(walletBalance)}</p>
                    </div>
                  </div>
                  <RadioGroupItem value="wallet" id="method-wallet" />
                </Label>

                {/* Pool Payment */}
                <Label
                  htmlFor="method-pool"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                    isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                  } ${
                    paymentMethod === 'pool' ? 'border-primary bg-primary/5' : 'border-muted'
                  }`}
                  data-testid="payment-method-pool"
                >
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-primary" />
                    <div>
                      <p className="font-medium">Pool Payment</p>
                      <p className="text-xs text-muted-foreground">Split with friends</p>
                    </div>
                  </div>
                  <RadioGroupItem value="pool" id="method-pool" disabled={isGiftOrder} />
                </Label>
              </RadioGroup>

              {/* Payment method specific inputs */}
              {paymentMethod === 'card' && (
                <div className="space-y-2 mt-4">
                  <Label htmlFor="card-last-four">Last 4 digits of card</Label>
                  <Input
                    id="card-last-four"
                    placeholder="1234"
                    value={cardLastFour}
                    onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    maxLength={4}
                    data-testid="input-card-last-four"
                  />
                </div>
              )}

              {paymentMethod === 'cash' && (
                <div className="space-y-2 mt-4">
                  <Label htmlFor="cash-amount">Cash received</Label>
                  <Input
                    id="cash-amount"
                    type="number"
                    placeholder={total.toFixed(2)}
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    data-testid="input-cash-amount"
                  />
                  {change > 0 && (
                    <p className="text-sm text-green-600 font-medium" data-testid="text-change">
                      Change: {formatCurrency(change)}
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'qr' && (
                <Card className="mt-4">
                  <CardContent className="flex flex-col items-center justify-center p-6">
                    <div className="w-48 h-48 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
                      <svg viewBox="0 0 100 100" className="w-full h-full">
                        <rect x="0" y="0" width="100" height="100" fill="white"/>
                        <rect x="5" y="5" width="25" height="25" fill="black"/>
                        <rect x="10" y="10" width="15" height="15" fill="white"/>
                        <rect x="13" y="13" width="9" height="9" fill="black"/>
                        <rect x="70" y="5" width="25" height="25" fill="black"/>
                        <rect x="75" y="10" width="15" height="15" fill="white"/>
                        <rect x="78" y="13" width="9" height="9" fill="black"/>
                        <rect x="5" y="70" width="25" height="25" fill="black"/>
                        <rect x="10" y="75" width="15" height="15" fill="white"/>
                        <rect x="13" y="78" width="9" height="9" fill="black"/>
                        <rect x="35" y="35" width="30" height="30" fill="black"/>
                        <rect x="40" y="40" width="20" height="20" fill="white"/>
                        <rect x="45" y="45" width="10" height="10" fill="black"/>
                        <rect x="70" y="70" width="25" height="25" fill="black"/>
                        <rect x="75" y="75" width="15" height="15" fill="white"/>
                        <rect x="78" y="78" width="9" height="9" fill="black"/>
                      </svg>
                    </div>
                    <p className="mt-4 text-sm text-muted-foreground">Scan to pay</p>
                    <p className="font-semibold text-lg">{formatCurrency(total)}</p>
                    <p className="text-xs text-muted-foreground mt-2" data-testid="text-qr-payment-id">
                      Payment ID: QR-{generateTransactionId().slice(-8)}
                    </p>
                  </CardContent>
                </Card>
              )}

              {paymentMethod === 'wallet' && (
                <Card className="mt-4">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Available Balance</span>
                      <span className="font-medium">{formatCurrency(walletBalance)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-sm text-muted-foreground">Payment Amount</span>
                      <span className="font-medium">{formatCurrency(total)}</span>
                    </div>
                    <Separator />
                    <div className="flex items-center gap-2">
                      <Fingerprint className="h-5 w-5 text-primary" />
                      <span className="text-sm">
                        {biometricVerified ? (
                          <span className="text-green-600 flex items-center gap-1">
                            <Check className="h-4 w-4" /> Verified
                          </span>
                        ) : (
                          "Biometric verification required"
                        )}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* Tip Tab */}
            <TabsContent value="tip" className="space-y-4 mt-4">
              <div className="space-y-4">
                <Label className="text-base">Select tip amount</Label>
                <div className="grid grid-cols-4 gap-2">
                  {tipSuggestions.map((percentage) => (
                    <Button
                      key={percentage}
                      variant={tipPercentage === percentage ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setTipPercentage(percentage);
                        setCustomTip('');
                      }}
                      data-testid={`button-tip-${percentage}`}
                    >
                      {percentage}%
                    </Button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={tipPercentage === 0 ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setTipPercentage(0);
                      setCustomTip('');
                    }}
                    data-testid="button-no-tip"
                  >
                    No Tip
                  </Button>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="custom-tip">Custom tip amount ($)</Label>
                  <Input
                    id="custom-tip"
                    type="number"
                    placeholder="0.00"
                    value={customTip}
                    onChange={(e) => {
                      setCustomTip(e.target.value);
                      setTipPercentage(null);
                    }}
                    data-testid="input-custom-tip"
                  />
                </div>
                <div className="bg-muted p-3 rounded-lg">
                  <div className="flex justify-between text-sm">
                    <span>Tip Amount</span>
                    <span className="font-medium">{formatCurrency(tipAmount)}</span>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Pool Tab */}
            <TabsContent value="pool" className="space-y-4 mt-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Pool Code: {poolCode}</CardTitle>
                  <CardDescription>Share this code to split the bill</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" data-testid="button-share-chat">
                      Share via Chat
                    </Button>
                    <Button variant="outline" size="sm" data-testid="button-share-sms">
                      Share via SMS
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-base">Pool Members</Label>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={splitEvenly} data-testid="button-split-evenly">
                      Split Evenly
                    </Button>
                    <Button variant="outline" size="sm" onClick={addPoolMember} data-testid="button-add-member">
                      Add Member
                    </Button>
                  </div>
                </div>
                {poolMembers.map((member, index) => (
                  <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{member.name}</p>
                      <Input
                        type="number"
                        placeholder="0.00"
                        value={member.contribution || ''}
                        onChange={(e) => updatePoolContribution(index, Number(e.target.value) || 0)}
                        className="mt-1 w-24"
                        data-testid={`input-pool-contribution-${index}`}
                      />
                    </div>
                    <Badge 
                      variant={member.paid ? "default" : "secondary"}
                      className="cursor-pointer hover:opacity-80"
                      onClick={() => togglePoolMemberPaid(index)}
                      data-testid={`badge-pool-status-${index}`}
                    >
                      {member.paid ? "Paid" : "Pending"}
                    </Badge>
                  </div>
                ))}
              </div>

              <div className="bg-muted p-3 rounded-lg space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Pool Total</span>
                  <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Remaining</span>
                  <span className={`font-medium ${remainingPoolAmount > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                    {formatCurrency(remainingPoolAmount)}
                  </span>
                </div>
                <Progress value={total > 0 ? (totalPoolContributions / total) * 100 : 0} className="mt-2" />
                {remainingPoolAmount > 0.01 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full mt-2"
                    onClick={coverRemaining}
                    data-testid="button-cover-remaining"
                  >
                    Cover Remaining ({formatCurrency(remainingPoolAmount)})
                  </Button>
                )}
              </div>
            </TabsContent>

            {/* Receipt Tab */}
            <TabsContent value="receipt" className="space-y-4 mt-4">
              <RadioGroup value={receiptType} onValueChange={(v) => setReceiptType(v as typeof receiptType)}>
                <Label
                  htmlFor="receipt-none"
                  className={`flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer ${
                    receiptType === 'none' ? 'border-primary' : 'border-muted'
                  }`}
                  data-testid="receipt-option-none"
                >
                  <span>No Receipt</span>
                  <RadioGroupItem value="none" id="receipt-none" />
                </Label>
                <Label
                  htmlFor="receipt-email"
                  className={`flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer ${
                    receiptType === 'email' ? 'border-primary' : 'border-muted'
                  }`}
                  data-testid="receipt-option-email"
                >
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    <span>Email Receipt</span>
                  </div>
                  <RadioGroupItem value="email" id="receipt-email" />
                </Label>
                <Label
                  htmlFor="receipt-print"
                  className={`flex items-center justify-between p-3 rounded-lg border-2 cursor-pointer ${
                    receiptType === 'print' ? 'border-primary' : 'border-muted'
                  }`}
                  data-testid="receipt-option-print"
                >
                  <div className="flex items-center gap-2">
                    <Printer className="h-4 w-4" />
                    <span>Print Receipt</span>
                  </div>
                  <RadioGroupItem value="print" id="receipt-print" />
                </Label>
              </RadioGroup>

              {receiptType === 'email' && (
                <div className="space-y-2">
                  <Label htmlFor="receipt-email-input">Email Address</Label>
                  <Input
                    id="receipt-email-input"
                    type="email"
                    placeholder="your@email.com"
                    value={receiptEmail}
                    onChange={(e) => setReceiptEmail(e.target.value)}
                    data-testid="input-receipt-email"
                  />
                </div>
              )}
            </TabsContent>
          </Tabs>

          <Separator className="my-4" />

          {/* Order Summary */}
          <div className="space-y-2">
            <h4 className="font-medium">Order Summary</h4>
            <div className="space-y-1 text-sm">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between">
                  <span>{item.quantity}x {item.name}</span>
                  <span>{formatCurrency(item.price * item.quantity)}</span>
                </div>
              ))}
            </div>
            <Separator />
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tip</span>
                <span>{formatCurrency(tipAmount)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Transaction Fee</span>
                <span>{formatCurrency(transactionFee)}</span>
              </div>
              <Separator />
              <div className="flex justify-between font-bold text-lg">
                <span>Total</span>
                <span data-testid="text-total">{formatCurrency(total)}</span>
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={onClose} disabled={isProcessing} data-testid="button-cancel">
              Cancel
            </Button>
            <Button 
              onClick={handleProcessPayment} 
              disabled={isProcessing}
              className="min-w-[140px]"
              data-testid="button-pay"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                `Pay ${formatCurrency(total)}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Biometric Verification Modal */}
      <Dialog open={showBiometricModal} onOpenChange={setShowBiometricModal}>
        <DialogContent className="max-w-sm" data-testid="biometric-modal">
          <DialogHeader>
            <DialogTitle className="text-center">Verify Your Identity</DialogTitle>
            <DialogDescription className="text-center">
              Touch the fingerprint sensor to authorize this payment
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center py-8">
            <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Fingerprint className="h-12 w-12 text-primary animate-pulse" />
            </div>
            <Button onClick={handleBiometricVerify} data-testid="button-verify-biometric">
              Simulate Verification
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default PaymentDialog;
