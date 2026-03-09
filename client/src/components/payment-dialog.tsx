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
import { CreditCard, Banknote, QrCode, Wallet, Fingerprint, Mail, Printer, Check, Loader2, Users, Gift, Plus, Minus, Info, MessageCircle, Phone, Copy, RefreshCw, X, ScanLine, Clock } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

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
  tableNumber?: string;
  amount: number;
  tip: number;
  total: number;
  transactionFee: number;
  transactionFeeRate?: string;
  transactionFeePaidBy?: 'consumer' | 'business';
  change?: number;
  cardLastFour?: string;
  receiptType: 'email' | 'print' | 'none';
  receiptEmail?: string;
  timestamp: Date;
  transactionId: string;
  inviteCode?: string;
  poolMembers?: PoolMember[];
}

interface TableInfo {
  tableNumber: string;
  numberOfPeople: number;
}

interface OrderInfo {
  orderId: string;
  customerName?: string;
  phoneNumber?: string;
}

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onPaymentComplete: (paymentData: PaymentData) => void;
  items: PaymentItem[];
  subtotal: number;
  businessName?: string;
  businessLogo?: string;
  businessContact?: string;
  businessEmail?: string;
  businessId?: number;
  orderId?: string;
  tableInfo?: TableInfo;
  orderInfo?: OrderInfo;
  tipSuggestions?: number[];
  serviceFee?: number;
  isOnlineOrder?: boolean;
  isGiftOrder?: boolean;
  orderType?: 'dine-in' | 'takeout' | 'retail' | 'rental';
  onTabOpened?: (poolId: number) => void;
}

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
};

const generateTransactionId = (): string => {
  return `TXN-${Date.now()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
};

const generateWalletTransactionId = (): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'WB-';
  for (let i = 0; i < 5; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const generateInviteCode = (): string => {
  const digits = Math.floor(1000 + Math.random() * 9000).toString();
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter1 = letters.charAt(Math.floor(Math.random() * letters.length));
  const letter2 = letters.charAt(Math.floor(Math.random() * letters.length));
  return `${digits}${letter1}${letter2}`;
};

const calculateTransactionFee = (amount: number, isOnline: boolean): { fee: number; rate: string } => {
  if (isOnline) {
    const fee = Math.round((amount * 0.019 + 0.12) * 100) / 100;
    return { fee, rate: '1.9% + $0.12' };
  }
  const fee = Math.round((amount * 0.019 + 0.10) * 100) / 100;
  return { fee, rate: '1.9% + $0.10' };
};

export function PaymentDialog({
  open,
  onClose,
  onPaymentComplete,
  items,
  subtotal,
  businessName = "Business",
  businessLogo,
  businessContact = "+1 (555) 123-4567",
  businessEmail = "contact@business.com",
  businessId,
  orderId,
  tableInfo,
  orderInfo,
  tipSuggestions = [15, 18, 20],
  serviceFee = 0,
  isOnlineOrder = false,
  isGiftOrder = false,
  orderType = 'dine-in',
  onTabOpened,
}: PaymentDialogProps) {
  const { toast } = useToast();
  
  const [activeTab, setActiveTab] = useState('summary');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'cash' | 'qr' | 'wallet' | 'pool'>(isGiftOrder ? 'wallet' : 'card');
  
  useEffect(() => {
    if (isGiftOrder && paymentMethod !== 'wallet') {
      setPaymentMethod('wallet');
    }
  }, [isGiftOrder, paymentMethod]);
  
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTip, setCustomTip] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [cardLastFour, setCardLastFour] = useState('');
  const [emitReceipt, setEmitReceipt] = useState(true);
  const [receiptType, setReceiptType] = useState<'email' | 'print' | 'none'>('print');
  const [receiptEmail, setReceiptEmail] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const [biometricVerified, setBiometricVerified] = useState(false);
  
  const [splitBill, setSplitBill] = useState(false);
  const [splitParts, setSplitParts] = useState(2);
  
  const [poolPaymentMode, setPoolPaymentMode] = useState(false);
  const [previousPaymentMethod, setPreviousPaymentMethod] = useState<'card' | 'cash' | 'qr' | 'wallet'>('card');
  const [inviteCode, setInviteCode] = useState(generateInviteCode());
  const [walletTransactionId, setWalletTransactionId] = useState(generateWalletTransactionId());
  const [poolMembers, setPoolMembers] = useState<PoolMember[]>([
    { name: "Guest 1", contribution: 0, paid: false }
  ]);
  
  const [walletLookupMode, setWalletLookupMode] = useState<'scan' | 'id'>('scan');
  const [consumerProfileId, setConsumerProfileId] = useState('');
  const [consumerWalletInfo, setConsumerWalletInfo] = useState<{ 
    userId: number; 
    displayName: string; 
    profileNumber: string;
    walletBalance: number;
  } | null>(null);
  const [isLookingUpWallet, setIsLookingUpWallet] = useState(false);
  
  const [keepTabOpen, setKeepTabOpen] = useState(false);
  const [isCreatingTab, setIsCreatingTab] = useState(false);
  const [activePoolId, setActivePoolId] = useState<number | null>(null);
  
  const { data: walletData } = useQuery<{ totalBalance: number; availableBalance: number }>({
    queryKey: ['/api/wallet/balance'],
    enabled: open,
    staleTime: 10000
  });
  const walletBalance = walletData?.availableBalance ?? 0;
  const [showTopUpPrompt, setShowTopUpPrompt] = useState(false);
  
  const tipAmount = customTip 
    ? Number(customTip) || 0 
    : tipPercentage 
      ? subtotal * (tipPercentage / 100) 
      : 0;
  
  const baseTotal = subtotal + tipAmount + serviceFee;
  const { fee: transactionFee, rate: transactionFeeRate } = calculateTransactionFee(baseTotal, isOnlineOrder);
  const total = isOnlineOrder ? baseTotal + transactionFee : baseTotal;
  
  const perPersonAmount = splitBill && splitParts > 0 ? total / splitParts : total;
  
  const cashReceived = Number(cashAmount) || 0;
  const change = cashReceived > total ? cashReceived - total : 0;
  
  const totalPoolContributions = poolMembers.reduce((sum, m) => sum + m.contribution, 0);
  const remainingPoolAmount = Math.max(0, Math.round((total - totalPoolContributions) * 100) / 100);
  const poolProgress = total > 0 ? (totalPoolContributions / total) * 100 : 0;
  const paidMembersCount = poolMembers.filter(m => m.paid).length;
  const unpaidMembersCount = poolMembers.length - paidMembersCount;
  
  useEffect(() => {
    if (paymentMethod === 'cash') {
      setCashAmount(total.toFixed(2));
    }
  }, [paymentMethod, total]);
  
  useEffect(() => {
    if (open) {
      setActiveTab('summary');
      setPaymentMethod(isGiftOrder ? 'wallet' : 'card');
      setTipPercentage(null);
      setCustomTip('');
      setCashAmount('');
      setCardLastFour('');
      setEmitReceipt(true);
      setReceiptType('print');
      setReceiptEmail('');
      setIsProcessing(false);
      setBiometricVerified(false);
      setSplitBill(false);
      setSplitParts(2);
      setPoolPaymentMode(false);
      setPreviousPaymentMethod('card');
      setInviteCode(generateInviteCode());
      setWalletTransactionId(generateWalletTransactionId());
      setPoolMembers([{ name: "Guest 1", contribution: 0, paid: false }]);
      setShowTopUpPrompt(false);
      setWalletLookupMode('scan');
      setConsumerProfileId('');
      setConsumerWalletInfo(null);
      setIsLookingUpWallet(false);
      setKeepTabOpen(false);
      setIsCreatingTab(false);
      setActivePoolId(null);
    }
  }, [open, isGiftOrder]);

  const lookupConsumerWallet = async () => {
    if (!consumerProfileId.trim()) {
      toast({
        title: "Missing Profile ID",
        description: "Please enter a consumer profile ID or account number",
        variant: "destructive"
      });
      return;
    }
    
    setIsLookingUpWallet(true);
    try {
      const response = await fetch(`/api/pool-shares/lookup-consumer?accountNumber=${encodeURIComponent(consumerProfileId.trim())}`);
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Consumer not found');
      }
      const data = await response.json();
      setConsumerWalletInfo({
        userId: data.id,
        displayName: data.displayName || data.username,
        profileNumber: data.profileNumber,
        walletBalance: data.walletBalance || 0
      });
      toast({
        title: "Consumer Found",
        description: `${data.displayName || data.username} - Balance: ${formatCurrency(data.walletBalance || 0)}`,
      });
    } catch (error: any) {
      toast({
        title: "Lookup Failed",
        description: error.message || "Could not find consumer with that ID",
        variant: "destructive"
      });
      setConsumerWalletInfo(null);
    } finally {
      setIsLookingUpWallet(false);
    }
  };

  const handlePoolToggle = (enabled: boolean) => {
    if (enabled) {
      if (paymentMethod !== 'pool') {
        setPreviousPaymentMethod(paymentMethod as 'card' | 'cash' | 'qr' | 'wallet');
      }
      setPaymentMethod('pool');
    } else {
      setPaymentMethod(previousPaymentMethod);
    }
    setPoolPaymentMode(enabled);
  };

  const handleOpenTab = async () => {
    if (!businessId) {
      toast({
        title: "Error",
        description: "Business information is required to open a tab",
        variant: "destructive"
      });
      return;
    }

    setIsCreatingTab(true);
    try {
      const response = await apiRequest('POST', '/api/pools', {
        businessId,
        tableNumber: tableInfo?.tableNumber || null,
        name: orderInfo?.customerName || null
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to open tab');
      }

      const pool = await response.json();
      setActivePoolId(pool.id);

      // If we have an orderId, add it to the pool
      const currentOrderId = orderId || orderInfo?.orderId;
      if (currentOrderId) {
        const orderIdNum = typeof currentOrderId === 'string' ? parseInt(currentOrderId) : currentOrderId;
        if (!isNaN(orderIdNum)) {
          await apiRequest('POST', `/api/pools/${pool.id}/orders`, { orderId: orderIdNum });
        }
      }

      if (pool.alreadyExists) {
        toast({
          title: "Order Added to Tab",
          description: `Your order has been added to your open tab at ${businessName}.`,
        });
      } else {
        toast({
          title: "Tab Opened",
          description: `Your tab at ${businessName} is now open. Keep ordering!`,
        });
      }

      if (onTabOpened) {
        onTabOpened(pool.id);
      }

      queryClient.invalidateQueries({ queryKey: ['/api/pools/active'] });
      onClose();
    } catch (error: any) {
      toast({
        title: "Failed to Open Tab",
        description: error.message || "Could not open a tab at this time",
        variant: "destructive"
      });
    } finally {
      setIsCreatingTab(false);
    }
  };

  const getDialogSubtitle = (): string => {
    if (tableInfo) {
      return `Table ${tableInfo.tableNumber} • ${tableInfo.numberOfPeople} guests`;
    }
    if (orderInfo?.customerName) {
      return orderInfo.customerName;
    }
    if (orderId || orderInfo?.orderId) {
      return `Order #${orderId || orderInfo?.orderId}`;
    }
    return businessName;
  };

  const validatePayment = (): boolean => {
    if (paymentMethod === 'pool') {
      if (unpaidMembersCount > 0) {
        toast({
          title: "Pool Incomplete",
          description: `${unpaidMembersCount} member(s) still need to pay their portion`,
          variant: "destructive"
        });
        return false;
      }
      const currentPoolTotal = poolMembers.reduce((sum, m) => sum + m.contribution, 0);
      if (currentPoolTotal < total - 0.01) {
        toast({
          title: "Insufficient Pool Total",
          description: `Pool total is ${formatCurrency(currentPoolTotal)}, but bill is ${formatCurrency(total)}`,
          variant: "destructive"
        });
        return false;
      }
    } else if (paymentMethod === 'card') {
      // Card payment is handled via POS machine - last 4 digits are optional for receipt
    } else if (paymentMethod === 'cash') {
      if (cashReceived < total) {
        toast({
          title: "Insufficient Cash",
          description: "Cash amount must be at least " + formatCurrency(total),
          variant: "destructive"
        });
        return false;
      }
    } else if (paymentMethod === 'wallet') {
      if (!consumerWalletInfo) {
        toast({
          title: "No Consumer Selected",
          description: "Please scan a QR code or enter a consumer profile ID",
          variant: "destructive"
        });
        return false;
      }
      if (consumerWalletInfo.walletBalance < total) {
        toast({
          title: "Insufficient Balance",
          description: `Consumer wallet balance is ${formatCurrency(consumerWalletInfo.walletBalance)}`,
          variant: "destructive"
        });
        return false;
      }
    }
    
    if (emitReceipt && receiptType === 'email' && !receiptEmail.includes('@')) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address for the receipt.",
        variant: "destructive"
      });
      return false;
    }
    
    return true;
  };

  const handleProcessPayment = async () => {
    if (!validatePayment()) return;
    
    setIsProcessing(true);
    
    try {
      const finalPaymentMethod = poolPaymentMode ? 'pool' : paymentMethod;
      let transactionId = generateTransactionId();

      if (finalPaymentMethod === 'wallet') {
        if (!consumerWalletInfo) {
          throw new Error("No consumer selected for wallet payment");
        }

        const response = await apiRequest('POST', '/api/wallet/charge', {
          consumerId: consumerWalletInfo.userId,
          amount: total,
          description: `Payment to ${businessName}`
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || 'Wallet payment failed');
        }

        const result = await response.json();
        transactionId = result.transactionId;
      } else {
        // Keep the fake timer for non-digital payments (cash, card in POS)
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      const paymentData: PaymentData = {
        paymentMethod: finalPaymentMethod,
        orderId: orderId || orderInfo?.orderId,
        tableNumber: tableInfo?.tableNumber,
        amount: subtotal,
        tip: tipAmount,
        total,
        transactionFee,
        transactionFeeRate,
        transactionFeePaidBy: isOnlineOrder ? 'consumer' : 'business',
        change: paymentMethod === 'cash' ? change : undefined,
        cardLastFour: paymentMethod === 'card' ? cardLastFour : undefined,
        receiptType: emitReceipt ? receiptType : 'none',
        receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
        timestamp: new Date(),
        transactionId,
        inviteCode: poolPaymentMode ? inviteCode : undefined,
        poolMembers: poolPaymentMode ? poolMembers : undefined,
      };
      
      if (poolPaymentMode) {
        toast({
          title: "Pool Share Successful",
          description: `${poolMembers.length} members contributed ${formatCurrency(totalPoolContributions)}`,
        });
      } else if (paymentMethod === 'wallet') {
        toast({
          title: "Payment Successful",
          description: `${formatCurrency(total)} charged to ${consumerWalletInfo?.displayName}'s inWallet`,
        });
      } else {
        toast({
          title: "Payment Successful",
          description: `${formatCurrency(total)} paid via ${paymentMethod}`,
        });
      }
      
      onPaymentComplete(paymentData);
    } catch (error: any) {
      toast({
        title: "Payment Failed",
        description: error.message || "An error occurred while processing the payment",
        variant: "destructive"
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBiometricVerify = () => {
    setShowBiometricModal(false);
    setBiometricVerified(true);
    toast({
      title: "Verified",
      description: "Biometric authentication successful. Click Pay to continue.",
    });
  };

  const handleTopUp = (amount: number) => {
    toast({
      title: "Wallet Updated",
      description: `Added ${formatCurrency(amount)} to your wallet`,
    });
    setShowTopUpPrompt(false);
  };

  const updatePoolContribution = (index: number, amount: number) => {
    const updated = [...poolMembers];
    updated[index].contribution = amount;
    setPoolMembers(updated);
  };

  const updatePoolMemberName = (index: number, name: string) => {
    const updated = [...poolMembers];
    updated[index].name = name;
    setPoolMembers(updated);
  };

  const markMemberPaid = (index: number, method: string) => {
    const updated = [...poolMembers];
    updated[index].paid = true;
    updated[index].paymentMethod = method;
    setPoolMembers(updated);
    toast({
      title: "Payment Received",
      description: `${updated[index].name} paid ${formatCurrency(updated[index].contribution)} via ${method}`,
    });
  };

  const addPoolMember = () => {
    setPoolMembers([...poolMembers, { name: `Guest ${poolMembers.length + 1}`, contribution: 0, paid: false }]);
  };

  const removePoolMember = (index: number) => {
    if (poolMembers.length > 1) {
      const updated = poolMembers.filter((_, i) => i !== index);
      setPoolMembers(updated);
    }
  };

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

  const regenerateInviteCode = () => {
    setInviteCode(generateInviteCode());
    toast({
      title: "Code Regenerated",
      description: "New invite code generated",
    });
  };

  const copyInviteCode = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(inviteCode);
        toast({
          title: "Copied",
          description: "Invite code copied to clipboard",
        });
      } else {
        toast({
          title: "Copy Failed",
          description: `Code: ${inviteCode}`,
          variant: "destructive"
        });
      }
    } catch {
      toast({
        title: "Copy Failed",
        description: `Code: ${inviteCode}`,
        variant: "destructive"
      });
    }
  };

  const sendInviteViaChat = () => {
    toast({
      title: "Invite Sent",
      description: "Pool invite code sent to customer's chat",
    });
  };

  const sendInviteViaSMS = () => {
    if (!orderInfo?.phoneNumber) {
      toast({
        title: "Cannot Send SMS",
        description: "No phone number provided for this order",
        variant: "destructive"
      });
      return;
    }
    toast({
      title: "SMS Sent",
      description: `Pool invite code sent to ${orderInfo.phoneNumber}`,
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
        <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto" data-testid="payment-dialog">
          <DialogHeader>
            <DialogTitle data-testid="payment-dialog-title">Process Payment</DialogTitle>
            <DialogDescription>{getDialogSubtitle()}</DialogDescription>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="summary" data-testid="tab-summary">Summary</TabsTrigger>
              <TabsTrigger value="payment" data-testid="tab-payment">Payment</TabsTrigger>
              <TabsTrigger value="receipt" data-testid="tab-receipt">Receipt</TabsTrigger>
            </TabsList>

            {/* Summary Tab */}
            <TabsContent value="summary" className="space-y-4 mt-4">
              <div className="max-h-64 overflow-y-auto space-y-2">
                {items.map((item, index) => (
                  <div key={item.id || index} className="flex justify-between items-start text-sm py-2 border-b border-dashed last:border-0">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground">{item.quantity}×</span>
                        <span className="font-medium">{item.name}</span>
                        {item.discount && item.discount > 0 && (
                          <Badge variant="secondary" className="text-xs">{item.discount}% off</Badge>
                        )}
                      </div>
                      {item.note && <p className="text-xs text-muted-foreground mt-1">{item.note}</p>}
                    </div>
                    <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
              
              <Separator />
              
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                
                {serviceFee > 0 && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Service Fee</span>
                    <span>{formatCurrency(serviceFee)}</span>
                  </div>
                )}
                
                {tipAmount > 0 && (
                  <div className="flex justify-between text-sm text-muted-foreground">
                    <span>Tip {tipPercentage ? `(${tipPercentage}%)` : ''}</span>
                    <span>{formatCurrency(tipAmount)}</span>
                  </div>
                )}
                
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Transaction Fee ({transactionFeeRate})</span>
                  <span>{formatCurrency(transactionFee)}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isOnlineOrder ? 'Paid by customer' : 'Paid by business'}
                </p>
                
                <Separator />
                
                <div className="flex justify-between font-bold text-lg pt-1">
                  <span>Total</span>
                  <span>{formatCurrency(total)}</span>
                </div>
              </div>
              
              {!isOnlineOrder && (
                <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg flex items-start gap-2">
                  <Info className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                  <p className="text-sm text-amber-800 dark:text-amber-200">
                    A fee of {formatCurrency(transactionFee)} ({transactionFeeRate}) will be charged to your business account
                  </p>
                </div>
              )}
              
              <div className="bg-gray-50 dark:bg-gray-800 p-4 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="split-bill" className="font-medium">Split Bill</Label>
                  <Switch
                    id="split-bill"
                    checked={splitBill}
                    onCheckedChange={setSplitBill}
                    data-testid="switch-split-bill"
                  />
                </div>
                
                {splitBill && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Number of people</span>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        onClick={() => setSplitParts(Math.max(2, splitParts - 1))}
                        disabled={splitParts <= 2}
                        data-testid="button-split-decrease"
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-medium">{splitParts}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-8 w-8 rounded-full"
                        onClick={() => setSplitParts(Math.min(10, splitParts + 1))}
                        disabled={splitParts >= 10}
                        data-testid="button-split-increase"
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
                
                {splitBill && (
                  <div className="flex justify-between text-sm font-medium pt-2 border-t">
                    <span>Per Person</span>
                    <span>{formatCurrency(perPersonAmount)}</span>
                  </div>
                )}
              </div>
              
              <Button 
                className="w-full" 
                onClick={() => setActiveTab('payment')}
                data-testid="button-continue-payment"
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
              
              <div className="space-y-3">
                <Label className="text-base font-medium">Payment Method</Label>
                <RadioGroup value={paymentMethod} onValueChange={(v) => {
                  if (isGiftOrder) return;
                  const newMethod = v as typeof paymentMethod;
                  setPaymentMethod(newMethod);
                  if (newMethod !== 'wallet') {
                    setBiometricVerified(false);
                    setShowBiometricModal(false);
                    setShowTopUpPrompt(false);
                  }
                }}>
                  <Label
                    htmlFor="method-card"
                    className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                      isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    } ${paymentMethod === 'card' ? 'border-primary bg-primary/5' : 'border-muted'}`}
                    data-testid="payment-method-card"
                  >
                    <div className="flex items-center gap-3">
                      <CreditCard className="h-5 w-5 text-primary" />
                      <div>
                        <span className="font-medium">Card</span>
                        <p className="text-xs text-muted-foreground">Swipe/Tap on POS device</p>
                      </div>
                    </div>
                    <RadioGroupItem value="card" id="method-card" disabled={isGiftOrder} />
                  </Label>

                  <Label
                    htmlFor="method-cash"
                    className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                      isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    } ${paymentMethod === 'cash' ? 'border-primary bg-primary/5' : 'border-muted'}`}
                    data-testid="payment-method-cash"
                  >
                    <div className="flex items-center gap-3">
                      <Banknote className="h-5 w-5 text-primary" />
                      <span className="font-medium">Cash</span>
                    </div>
                    <RadioGroupItem value="cash" id="method-cash" disabled={isGiftOrder} />
                  </Label>

                  <Label
                    htmlFor="method-qr"
                    className={`flex items-center justify-between p-4 rounded-lg border-2 transition-colors ${
                      isGiftOrder ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    } ${paymentMethod === 'qr' ? 'border-primary bg-primary/5' : 'border-muted'}`}
                    data-testid="payment-method-qr"
                  >
                    <div className="flex items-center gap-3">
                      <QrCode className="h-5 w-5 text-primary" />
                      <span className="font-medium">QR Code</span>
                    </div>
                    <RadioGroupItem value="qr" id="method-qr" disabled={isGiftOrder} />
                  </Label>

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
                        <span className="font-medium">inWallet</span>
                        <p className="text-xs text-muted-foreground">Scan QR or enter profile ID</p>
                      </div>
                    </div>
                    <RadioGroupItem value="wallet" id="method-wallet" />
                  </Label>
                </RadioGroup>
              </div>

              {paymentMethod === 'card' && (
                <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-800 flex items-center justify-center">
                        <CreditCard className="h-6 w-6 text-blue-600 dark:text-blue-300" />
                      </div>
                      <div>
                        <p className="font-medium">Ready for Card Payment</p>
                        <p className="text-sm text-muted-foreground">Customer can swipe or tap card on POS device</p>
                      </div>
                    </div>
                    <Separator />
                    <div className="space-y-2">
                      <Label htmlFor="card-last-four" className="text-sm">Card Last 4 Digits (for receipt)</Label>
                      <Input
                        id="card-last-four"
                        placeholder="1234"
                        value={cardLastFour}
                        onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        maxLength={4}
                        data-testid="input-card-last-four"
                      />
                    </div>
                  </CardContent>
                </Card>
              )}

              {paymentMethod === 'cash' && (
                <div className="space-y-2">
                  <Label htmlFor="cash-amount">Cash Received</Label>
                  <Input
                    id="cash-amount"
                    type="number"
                    placeholder="0.00"
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                    data-testid="input-cash-amount"
                  />
                  {change > 0 && (
                    <Card className="bg-green-50 dark:bg-green-900/20 border-green-200">
                      <CardContent className="p-3 flex justify-between items-center">
                        <span className="text-sm font-medium text-green-800 dark:text-green-200">Change Due</span>
                        <span className="text-lg font-bold text-green-600">{formatCurrency(change)}</span>
                      </CardContent>
                    </Card>
                  )}
                </div>
              )}

              {paymentMethod === 'qr' && (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center p-6">
                    <div className="w-32 h-32 bg-white p-2 rounded-lg shadow-sm flex items-center justify-center">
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
                      </svg>
                    </div>
                    <p className="mt-3 text-sm text-muted-foreground">Scan to pay</p>
                    <p className="font-semibold text-lg">{formatCurrency(total)}</p>
                  </CardContent>
                </Card>
              )}

              {paymentMethod === 'wallet' && (
                <Card>
                  <CardContent className="p-4 space-y-4">
                    <div className="flex gap-2">
                      <Button
                        variant={walletLookupMode === 'scan' ? 'default' : 'outline'}
                        size="sm"
                        className="flex-1"
                        onClick={() => setWalletLookupMode('scan')}
                      >
                        <ScanLine className="h-4 w-4 mr-1" /> Scan QR
                      </Button>
                      <Button
                        variant={walletLookupMode === 'id' ? 'default' : 'outline'}
                        size="sm"
                        className="flex-1"
                        onClick={() => setWalletLookupMode('id')}
                      >
                        <Wallet className="h-4 w-4 mr-1" /> Profile ID
                      </Button>
                    </div>
                    
                    {walletLookupMode === 'scan' && (
                      <div className="text-center space-y-3">
                        <div className="w-40 h-40 mx-auto bg-gray-100 dark:bg-gray-800 rounded-lg flex items-center justify-center border-2 border-dashed border-gray-300">
                          <div className="text-center">
                            <ScanLine className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                            <p className="text-sm text-muted-foreground">Scan customer's</p>
                            <p className="text-sm text-muted-foreground">inWallet QR code</p>
                          </div>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Customer shows their inWallet QR code for you to scan
                        </p>
                      </div>
                    )}
                    
                    {walletLookupMode === 'id' && (
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label htmlFor="consumer-profile-id">Consumer Profile ID / Account Number</Label>
                          <div className="flex gap-2">
                            <Input
                              id="consumer-profile-id"
                              placeholder="Enter account number..."
                              value={consumerProfileId}
                              onChange={(e) => setConsumerProfileId(e.target.value)}
                              data-testid="input-consumer-profile-id"
                            />
                            <Button 
                              onClick={lookupConsumerWallet}
                              disabled={isLookingUpWallet}
                              data-testid="button-lookup-wallet"
                            >
                              {isLookingUpWallet ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                'Look Up'
                              )}
                            </Button>
                          </div>
                        </div>
                      </div>
                    )}
                    
                    {consumerWalletInfo && (
                      <Card className="bg-green-50 dark:bg-green-900/20 border-green-200">
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-center gap-2">
                            <Check className="h-4 w-4 text-green-600" />
                            <span className="font-medium text-green-700 dark:text-green-300">Consumer Connected</span>
                          </div>
                          <Separator />
                          <div className="flex justify-between text-sm">
                            <span>Name</span>
                            <span className="font-medium">{consumerWalletInfo.displayName}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span>Profile</span>
                            <span className="font-mono text-xs">{consumerWalletInfo.profileNumber}</span>
                          </div>
                          <div className="flex justify-between text-sm">
                            <span>Wallet Balance</span>
                            <span className={`font-medium ${consumerWalletInfo.walletBalance >= total ? 'text-green-600' : 'text-red-600'}`}>
                              {formatCurrency(consumerWalletInfo.walletBalance)}
                            </span>
                          </div>
                          {consumerWalletInfo.walletBalance < total && (
                            <p className="text-xs text-red-600">Insufficient balance for this payment</p>
                          )}
                          <div className="flex justify-between text-sm pt-1 border-t">
                            <span>Payment Amount</span>
                            <span className="font-bold">{formatCurrency(total)}</span>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </CardContent>
                </Card>
              )}

              <Separator />

              <div className="flex items-center justify-between">
                <Label htmlFor="pool-toggle" className="font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Pool Share
                </Label>
                <Switch
                  id="pool-toggle"
                  checked={poolPaymentMode}
                  onCheckedChange={handlePoolToggle}
                  disabled={isGiftOrder}
                  data-testid="switch-pool-payment"
                />
              </div>

              {poolPaymentMode && (
                <div className="space-y-4 border rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-medium">Pool Members</Label>
                    <Button variant="outline" size="sm" onClick={addPoolMember} data-testid="button-add-member">
                      <Plus className="h-4 w-4 mr-1" /> Add Member
                    </Button>
                  </div>

                  <div className="space-y-3 max-h-48 overflow-y-auto">
                    {poolMembers.map((member, index) => (
                      <Card key={index} className={member.paid ? 'bg-green-50 dark:bg-green-900/20' : ''}>
                        <CardContent className="p-3 space-y-2">
                          <div className="flex items-center justify-between">
                            <Input
                              placeholder="Guest name"
                              value={member.name}
                              onChange={(e) => updatePoolMemberName(index, e.target.value)}
                              className="w-32 h-8"
                              disabled={member.paid}
                              data-testid={`input-member-name-${index}`}
                            />
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                placeholder="0.00"
                                value={member.contribution || ''}
                                onChange={(e) => updatePoolContribution(index, Number(e.target.value) || 0)}
                                className="w-24 h-8"
                                disabled={member.paid}
                                data-testid={`input-pool-contribution-${index}`}
                              />
                              {poolMembers.length > 1 && !member.paid && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  onClick={() => removePoolMember(index)}
                                  data-testid={`button-remove-member-${index}`}
                                >
                                  <X className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                          
                          {!member.paid && member.contribution > 0 && (
                            <div className="grid grid-cols-3 gap-1">
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs"
                                onClick={() => markMemberPaid(index, 'card')}
                                data-testid={`button-pay-card-${index}`}
                              >
                                <CreditCard className="h-3 w-3 mr-1" /> Card
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs"
                                onClick={() => markMemberPaid(index, 'cash')}
                                data-testid={`button-pay-cash-${index}`}
                              >
                                <Banknote className="h-3 w-3 mr-1" /> Cash
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-xs"
                                onClick={() => markMemberPaid(index, 'wallet')}
                                data-testid={`button-pay-wallet-${index}`}
                              >
                                <Wallet className="h-3 w-3 mr-1" /> Wallet
                              </Button>
                            </div>
                          )}
                          
                          {member.paid && (
                            <Badge variant="default" className="bg-green-600">
                              <Check className="h-3 w-3 mr-1" /> Paid via {member.paymentMethod}
                            </Badge>
                          )}
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  <div className="flex justify-between text-sm border-t pt-2">
                    <span>Total Contributed</span>
                    <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Bill Total</span>
                    <span className="font-medium">{formatCurrency(total)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span>Difference</span>
                    <span className={`font-medium ${remainingPoolAmount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                      {remainingPoolAmount > 0 ? `-${formatCurrency(remainingPoolAmount)}` : formatCurrency(totalPoolContributions - total)}
                    </span>
                  </div>

                  <Card className="bg-gray-50 dark:bg-gray-800">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Pool Status</CardTitle>
                      <CardDescription className="text-xs">
                        Total bill: {formatCurrency(total)} • Pool: {formatCurrency(totalPoolContributions)}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      <Progress value={Math.min(poolProgress, 100)} className="h-2" />
                      <p className="text-xs text-center text-muted-foreground">{Math.round(poolProgress)}% collected</p>
                    </CardContent>
                  </Card>

                  <Button variant="outline" className="w-full" onClick={splitEvenly} data-testid="button-split-evenly">
                    Split Evenly
                  </Button>

                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-sm">Invite to Table Pot</CardTitle>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={regenerateInviteCode}>
                          <RefreshCw className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <div className="flex justify-center">
                        <div className="w-32 h-32 bg-white p-2 rounded-lg border flex items-center justify-center">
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
                          </svg>
                        </div>
                      </div>
                      <p className="text-xs text-center text-muted-foreground">Scan to join pool</p>
                      
                      <div className="flex items-center justify-center gap-2">
                        <span className="font-mono text-2xl font-bold tracking-wider">{inviteCode}</span>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={copyInviteCode}>
                          <Copy className="h-4 w-4" />
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" size="sm" onClick={sendInviteViaChat} data-testid="button-share-chat">
                          <MessageCircle className="h-4 w-4 mr-1" /> Send via Chat
                        </Button>
                        <Button variant="outline" size="sm" onClick={sendInviteViaSMS} data-testid="button-share-sms">
                          <Phone className="h-4 w-4 mr-1" /> Send via SMS
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}

              {/* Keep Tab Open - for dine-in orders */}
              {orderType === 'dine-in' && businessId && !isGiftOrder && !poolPaymentMode && (
                <>
                  <Separator />
                  <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-900/20">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="keep-tab-toggle" className="font-medium flex items-center gap-2">
                          <Clock className="h-4 w-4 text-blue-600" />
                          Keep Tab Open
                        </Label>
                        <Switch
                          id="keep-tab-toggle"
                          checked={keepTabOpen}
                          onCheckedChange={setKeepTabOpen}
                          data-testid="switch-keep-tab"
                        />
                      </div>
                      {keepTabOpen && (
                        <div className="space-y-2">
                          <p className="text-sm text-muted-foreground">
                            Add this order to your tab and keep ordering. Pay for everything when you're ready to leave.
                          </p>
                          <Button
                            className="w-full"
                            onClick={handleOpenTab}
                            disabled={isCreatingTab}
                            data-testid="button-open-tab"
                          >
                            {isCreatingTab ? (
                              <>
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                Opening Tab...
                              </>
                            ) : (
                              <>
                                <Clock className="h-4 w-4 mr-2" />
                                Add to Tab & Keep Ordering
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </>
              )}

              <Separator />

              <div className="space-y-3">
                <Label className="text-base font-medium">Add Tip</Label>
                <div className="grid grid-cols-3 gap-2">
                  {tipSuggestions.map((percentage) => (
                    <Button
                      key={percentage}
                      variant={tipPercentage === percentage ? "default" : "outline"}
                      className="h-16 flex flex-col"
                      onClick={() => {
                        setTipPercentage(percentage);
                        setCustomTip('');
                      }}
                      data-testid={`button-tip-${percentage}`}
                    >
                      <span className="font-bold text-lg">{percentage}%</span>
                      <span className="text-xs opacity-80">{formatCurrency(subtotal * percentage / 100)}</span>
                    </Button>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant={tipPercentage === 0 ? "default" : "outline"}
                    className="h-16 flex flex-col"
                    onClick={() => {
                      setTipPercentage(0);
                      setCustomTip('');
                    }}
                    data-testid="button-no-tip"
                  >
                    <span className="font-bold">No Tip</span>
                    <span className="text-xs opacity-80">$0.00</span>
                  </Button>
                  <div className="col-span-2">
                    <div className="relative h-16">
                      <Label className="absolute top-1 left-3 text-xs text-muted-foreground">Custom</Label>
                      <Input
                        type="number"
                        placeholder="0.00"
                        value={customTip}
                        onChange={(e) => {
                          setCustomTip(e.target.value);
                          setTipPercentage(null);
                        }}
                        className="h-full pt-5 text-lg font-medium"
                        data-testid="input-custom-tip"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </TabsContent>

            {/* Receipt Tab */}
            <TabsContent value="receipt" className="space-y-4 mt-4">
              <div className="flex items-center justify-between">
                <Label htmlFor="emit-receipt" className="font-medium">Emit Receipt</Label>
                <Switch
                  id="emit-receipt"
                  checked={emitReceipt}
                  onCheckedChange={setEmitReceipt}
                  data-testid="switch-emit-receipt"
                />
              </div>

              {emitReceipt && (
                <>
                  <RadioGroup value={receiptType} onValueChange={(v) => setReceiptType(v as typeof receiptType)}>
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
                  </RadioGroup>

                  {receiptType === 'email' && (
                    <div className="space-y-2">
                      <Label htmlFor="receipt-email-input">Email Address</Label>
                      <Input
                        id="receipt-email-input"
                        type="email"
                        placeholder="customer@example.com"
                        value={receiptEmail}
                        onChange={(e) => setReceiptEmail(e.target.value)}
                        data-testid="input-receipt-email"
                      />
                    </div>
                  )}

                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Receipt Preview</Label>
                    <Card className="bg-gray-50 dark:bg-gray-800 border-dashed border-t-4">
                      <CardContent className="p-4 space-y-3 text-sm">
                        <div className="text-center space-y-1">
                          {businessLogo ? (
                            <img src={businessLogo} alt={businessName} className="h-12 mx-auto" />
                          ) : (
                            <div className="h-12 w-12 bg-gray-200 rounded-full mx-auto flex items-center justify-center">
                              <span className="text-lg font-bold">{businessName.charAt(0)}</span>
                            </div>
                          )}
                          <p className="font-bold">{businessName}</p>
                          <p className="text-xs text-muted-foreground">{businessContact}</p>
                          <p className="text-xs text-muted-foreground">{businessEmail}</p>
                        </div>
                        
                        <Separator />
                        
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>Order</span>
                            <span>{tableInfo ? `Table ${tableInfo.tableNumber}` : orderId || orderInfo?.orderId || 'N/A'}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Date</span>
                            <span>{new Date().toLocaleDateString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Time</span>
                            <span>{new Date().toLocaleTimeString()}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Payment</span>
                            <span className="capitalize">{poolPaymentMode ? 'Pool' : paymentMethod}</span>
                          </div>
                        </div>
                        
                        <Separator />
                        
                        <div className="space-y-1 text-xs">
                          {items.map((item) => (
                            <div key={item.id} className="flex justify-between">
                              <span>{item.quantity}× {item.name}</span>
                              <span>{formatCurrency(item.price * item.quantity)}</span>
                            </div>
                          ))}
                        </div>
                        
                        <Separator />
                        
                        <div className="space-y-1 text-xs">
                          <div className="flex justify-between">
                            <span>Subtotal</span>
                            <span>{formatCurrency(subtotal)}</span>
                          </div>
                          {serviceFee > 0 && (
                            <div className="flex justify-between">
                              <span>Service Fee</span>
                              <span>{formatCurrency(serviceFee)}</span>
                            </div>
                          )}
                          {tipAmount > 0 && (
                            <div className="flex justify-between">
                              <span>Tip</span>
                              <span>{formatCurrency(tipAmount)}</span>
                            </div>
                          )}
                          <div className="flex justify-between">
                            <span>Transaction Fee ({transactionFeeRate})</span>
                            <span>{formatCurrency(transactionFee)}</span>
                          </div>
                          <p className="text-[10px] text-muted-foreground">
                            {isOnlineOrder ? 'Paid by customer' : 'Paid by business'}
                          </p>
                        </div>
                        
                        <Separator />
                        
                        <div className="flex justify-between font-bold">
                          <span>TOTAL</span>
                          <span>{formatCurrency(total)}</span>
                        </div>
                        
                        <div className="text-center pt-2 space-y-1">
                          <p className="text-xs">Thank you for dining with us!</p>
                          {poolPaymentMode && (
                            <p className="text-xs text-muted-foreground">Pool Code: {inviteCode}</p>
                          )}
                          <p className="text-[10px] text-muted-foreground">{new Date().toISOString()}</p>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </>
              )}
            </TabsContent>
          </Tabs>

          <DialogFooter className="gap-2 mt-4">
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
                'Process Payment'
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
              Verifying with FaceID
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
