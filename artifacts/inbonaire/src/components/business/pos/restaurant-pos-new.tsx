/**
 * Restaurant POS - Standalone Component
 * Adapted for InBonaire main app with useToast integration
 */

import { useState, useEffect, useMemo } from 'react';
import { usePosOffline } from "@/hooks/use-pos-offline";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter 
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TRANSACTION_FEES } from "@shared/pricing";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";
import { 
  CreditCard, 
  Banknote, 
  QrCode, 
  Wallet,
  Calendar,
  X,
  Plus,
  Minus,
  Loader2,
  Printer,
  CheckCircle,
  WifiOff,
  MoreHorizontal
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

interface RestaurantPOSProps {
  businessAccount: any;
  business: any;
}

interface Table {
  id: number;
  tableNumber: string;
  capacity: number;
  status: 'available' | 'occupied' | 'reserved';
}

interface InviteData {
  qrCode: string;
  inviteCode: string;
  orderId: string;
  tableNumber: string;
  reservationId?: string;
  expiresAt: Date;
}

interface Reservation {
  id: string;
  name: string;
  phone: string;
  email?: string;
  date: string;
  time: string;
  partySize: number;
  table?: Table;
  notes?: string;
  inviteCode?: string;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';
  createdAt: Date;
}

interface MenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
  description: string;
  imageUrl?: string;
  syncedFromMainApp?: boolean;
  lastSyncedAt?: Date;
}

interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  imageUrl?: string;
}

interface PaymentItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  discount?: number;
  note?: string;
}

export interface PaymentData {
  paymentMethod: string;
  orderId?: string;
  tableNumber?: string;
  amount: number;
  tip: number;
  total: number;
  change?: number;
  cardLastFour?: string;
  receiptType?: 'email' | 'print' | 'none';
  receiptEmail?: string;
  timestamp: Date;
  inviteCode?: string;
  qrCodeUrl?: string;
  poolMembers?: Array<{
    name: string;
    contribution: number;
    paid: boolean;
    paymentMethod?: string;
  }>;
  transactionFee?: number;
  transactionFeeRate?: string;
  transactionFeePaidBy?: 'consumer' | 'business';
}

interface PaymentDialogProps {
  open: boolean;
  onClose: () => void;
  onPaymentComplete: (paymentData: PaymentData) => void;
  tableInfo?: {
    tableNumber: string;
    numberOfPeople: number;
  };
  orderInfo?: {
    orderId: string;
    customerName?: string;
    phoneNumber?: string;
  };
  items: PaymentItem[];
  subtotal: number;
  taxRate?: number;
  tipSuggestions?: number[];
  serviceFee?: number;
  isOnlineOrder?: boolean;
  orderType?: 'dine-in' | 'takeout' | 'pickup' | 'retail' | 'rental';
  toast: ReturnType<typeof useToast>['toast'];
  businessId?: number;
  inline?: boolean;
}


// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const generateInviteCode = (): string => {
  return crypto.randomUUID().substring(0, 8).toUpperCase();
};

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

// ============================================================================
// PAYMENT DIALOG COMPONENT
// ============================================================================

function PaymentDialog({
  open,
  onClose,
  onPaymentComplete,
  tableInfo,
  orderInfo,
  items,
  subtotal,
  taxRate = 0,
  tipSuggestions = [15, 18, 20],
  serviceFee = 0,
  isOnlineOrder = false,
  orderType = 'dine-in',
  toast,
  businessId,
  inline = false
}: PaymentDialogProps) {
  const { t } = useLanguage();
  const [paymentMethod, setPaymentMethod] = useState<string>('card');
  const [promoCode, setPromoCode] = useState<string>('');
  const [discountAmount, setDiscountAmount] = useState<number>(0);
  const [isValidatingPromo, setIsValidatingPromo] = useState<boolean>(false);

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setIsValidatingPromo(true);
    try {
      const res = await apiRequest("POST", "/api/promo/validate", { 
        code: promoCode,
        businessId,
        amount: subtotal
      });
      if (res.ok) {
        const data = await res.json();
        setDiscountAmount(data.discount);
        toast({ title: t('pos.promoApplied', 'Promo Applied'), description: `${t('pos.discountOf', 'Discount of')} ${formatCurrency(data.discount)} ${t('pos.applied', 'applied')}` });
      } else {
        const data = await res.json();
        toast({ title: t('pos.invalidPromo', 'Invalid Promo'), description: data.message || t('pos.promoError', 'Could not validate promo code'), variant: "destructive" });
      }
    } catch (error) {
      toast({ title: t('pos.promoError', 'Error'), description: t('pos.failedToValidatePromo', 'Failed to validate promo code'), variant: "destructive" });
    } finally {
      setIsValidatingPromo(false);
    }
  };

  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTipAmount, setCustomTipAmount] = useState<string>('');
  const [cashAmount, setCashAmount] = useState<string>('');
  const [cardLastFour, setCardLastFour] = useState<string>('');
  const [emitReceipt, setEmitReceipt] = useState<boolean>(true);
  const [receiptType, setReceiptType] = useState<'email' | 'print'>('print');
  const [receiptEmail, setReceiptEmail] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [poolPaymentMode, setPoolPaymentMode] = useState<boolean>(false);
  const [inviteCode, setInviteCode] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('summary');
  const [showBiometricPrompt, setShowBiometricPrompt] = useState<boolean>(false);
  
  const [poolMembers, setPoolMembers] = useState<Array<{
    name: string;
    contribution: number;
    paid: boolean;
    paymentMethod?: string;
  }>>([]);

  const { data: walletData } = useQuery<{ balance: number }>({
    queryKey: ['/api/wallet/balance'],
  });
  const [walletBalance, setWalletBalance] = useState<number>(0);
  
  useEffect(() => {
    if (walletData?.balance !== undefined) {
      setWalletBalance(walletData.balance);
    }
  }, [walletData]);

  const taxRateValue = taxRate;
  const tax = subtotal * taxRateValue;
  const tipAmount = tipPercentage !== null 
    ? (subtotal * (tipPercentage / 100)) 
    : (customTipAmount ? parseFloat(customTipAmount) : 0);
  
  const inPersonFeePercent = TRANSACTION_FEES.IN_PERSON.percentageFee;
  const inPersonFeeFixed = TRANSACTION_FEES.IN_PERSON.fixedFee;
  const transactionFeePercentage = inPersonFeePercent / 100;
  const transactionFeeFixed = inPersonFeeFixed;
  const transactionFeeRate = `${inPersonFeePercent}% + $${inPersonFeeFixed.toFixed(2)}`;
  const transactionFeePaidBy = isOnlineOrder ? 'consumer' : 'business';
  
  const baseTotal = subtotal - discountAmount + tax + tipAmount + serviceFee;
  const transactionFee = Math.round(((baseTotal * transactionFeePercentage) + transactionFeeFixed) * 100) / 100;
  const total = isOnlineOrder ? Math.round((baseTotal + transactionFee) * 100) / 100 : Math.round(baseTotal * 100) / 100;
  
  const totalPoolContributions = poolMembers.reduce((sum, member) => sum + member.contribution, 0);
  const change = paymentMethod === 'cash' && cashAmount ? Math.max(0, parseFloat(cashAmount) - total) : 0;

  useEffect(() => {
    if (open) {
      const code = generateInviteCode();
      setInviteCode(code);
    }
  }, [open, tableInfo?.tableNumber, orderInfo?.orderId]);

  const handleProcessPayment = () => {
    if (paymentMethod === 'wallet') {
      if (walletBalance < total) {
        toast({ title: t('pos.insufficientWalletBalance', 'Insufficient Wallet Balance'), description: t('pos.addFundsOrOtherMethod', 'Please add funds or use another payment method'), variant: "destructive" });
        return;
      }
      setIsProcessing(true);
      
      apiRequest("POST", "/api/payments/process", {
        paymentMethod: 'wallet',
        amount: total,
        businessId,
        orderId: orderInfo?.orderId,
        tableNumber: tableInfo?.tableNumber,
      }).then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          const paymentData: PaymentData = {
            paymentMethod: 'wallet',
            orderId: orderInfo?.orderId,
            tableNumber: tableInfo?.tableNumber,
            amount: subtotal,
            tip: tipAmount,
            total,
            timestamp: new Date(),
            receiptType: emitReceipt ? receiptType : 'none',
            receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
            transactionFee,
            transactionFeeRate,
            transactionFeePaidBy,
          };
          onPaymentComplete(paymentData);
          toast({ title: t('pos.paymentSuccessful', 'Payment Successful'), description: `${formatCurrency(total)} ${t('pos.paidVia', 'paid via')} wallet` });
          onClose();
        } else {
          const error = await res.json();
          toast({ title: t('pos.paymentFailed', 'Payment Failed'), description: error.message || t('pos.failedToProcessWalletPayment', 'Failed to process wallet payment'), variant: "destructive" });
        }
      }).catch(() => {
        toast({ title: t('pos.paymentError', 'Error'), description: t('pos.errorProcessingPayment', 'An error occurred while processing payment'), variant: "destructive" });
      }).finally(() => {
        setIsProcessing(false);
      });
      return;
    }

    if (poolPaymentMode) {
      const unpaidMembers = poolMembers.filter(m => !m.paid);
      if (unpaidMembers.length > 0) {
        toast({ title: t('pos.poolShareIncomplete', 'Pool Share Incomplete'), description: `${unpaidMembers.length} ${t('pos.membersNeedToPay', 'member(s) still need to pay')}`, variant: "destructive" });
        return;
      }
      
      if (totalPoolContributions < total) {
        toast({ title: t('pos.insufficientPoolAmount', 'Insufficient Pool Amount'), description: `${t('pos.poolTotalIs', 'Pool total is')} ${formatCurrency(totalPoolContributions)}, ${t('pos.butBillIs', 'but bill is')} ${formatCurrency(total)}`, variant: "destructive" });
        return;
      }
      
      setIsProcessing(true);
      apiRequest("POST", "/api/payments/process", {
        paymentMethod: 'pool',
        amount: total,
        businessId,
        orderId: orderInfo?.orderId,
        tableNumber: tableInfo?.tableNumber,
        poolMembers: poolMembers,
      }).then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          const paymentData: PaymentData = {
            paymentMethod: 'pool',
            orderId: orderInfo?.orderId,
            tableNumber: tableInfo?.tableNumber,
            amount: subtotal,
            tip: tipAmount,
            total,
            timestamp: new Date(),
            receiptType: emitReceipt ? receiptType : 'none',
            receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
            poolMembers: poolMembers,
            inviteCode: orderInfo?.orderId ? `${orderInfo.orderId}-${inviteCode}` : inviteCode,
            transactionFee,
            transactionFeeRate,
            transactionFeePaidBy,
          };
          onPaymentComplete(paymentData);
          toast({ title: t('pos.poolShareSuccessful', 'Pool Share Successful'), description: `${poolMembers.length} ${t('pos.membersContributed', 'members contributed')} ${formatCurrency(totalPoolContributions)}` });
          onClose();
        } else {
          const error = await res.json();
          toast({ title: t('pos.paymentFailed', 'Payment Failed'), description: error.message || t('pos.failedToProcessPoolPayment', 'Failed to process pool payment'), variant: "destructive" });
        }
      }).catch(() => {
        toast({ title: t('pos.paymentError', 'Error'), description: t('pos.errorProcessingPayment', 'An error occurred while processing payment'), variant: "destructive" });
      }).finally(() => {
        setIsProcessing(false);
      });
      return;
    }

    if (paymentMethod === 'card' && !cardLastFour) {
      toast({ title: t('pos.cardInfoRequired', 'Card Information Required'), description: t('pos.enterLast4Digits', 'Please enter the last 4 digits of the card'), variant: "destructive" });
      return;
    }

    if (paymentMethod === 'cash' && (!cashAmount || parseFloat(cashAmount) < total)) {
      toast({ title: t('pos.invalidCashAmount', 'Invalid Cash Amount'), description: t('pos.enterCashCoveringTotal', 'Please enter a cash amount that covers the total'), variant: "destructive" });
      return;
    }

    if (emitReceipt && receiptType === 'email' && !receiptEmail) {
      toast({ title: t('pos.emailRequired', 'Email Required'), description: t('pos.enterEmailForReceipt', 'Please enter an email for the receipt'), variant: "destructive" });
      return;
    }

    setIsProcessing(true);
    apiRequest("POST", "/api/payments/process", {
      paymentMethod,
      amount: total,
      businessId,
      orderId: orderInfo?.orderId,
      tableNumber: tableInfo?.tableNumber,
      cardLastFour: paymentMethod === 'card' ? cardLastFour : undefined,
      cashAmount: paymentMethod === 'cash' ? cashAmount : undefined,
    }).then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        const paymentData: PaymentData = {
          paymentMethod,
          orderId: orderInfo?.orderId,
          tableNumber: tableInfo?.tableNumber,
          amount: subtotal,
          tip: tipAmount,
          total,
          timestamp: new Date(),
          receiptType: emitReceipt ? receiptType : 'none',
          receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
          transactionFee,
          transactionFeeRate,
          transactionFeePaidBy,
          change: paymentMethod === 'cash' ? change : undefined,
          cardLastFour: paymentMethod === 'card' ? cardLastFour : undefined,
        };

        onPaymentComplete(paymentData);
        toast({ title: t('pos.paymentSuccessful', 'Payment Successful'), description: `${formatCurrency(total)} ${t('pos.paidVia', 'paid via')} ${paymentMethod}` });
        onClose();
      } else {
        const error = await res.json();
        toast({ title: t('pos.paymentFailed', 'Payment Failed'), description: error.message || t('pos.failedToProcessPayment', 'Failed to process payment'), variant: "destructive" });
      }
    }).catch(() => {
      toast({ title: t('pos.paymentError', 'Error'), description: t('pos.errorProcessingPayment', 'An error occurred while processing payment'), variant: "destructive" });
    }).finally(() => {
      setIsProcessing(false);
    });
  };

  if (!open) return null;

  const paymentMethods = [
    { id: 'card', label: t('pos.card', 'Card'), icon: <CreditCard className="w-4 h-4" /> },
    { id: 'cash', label: t('pos.cash', 'Cash'), icon: <Banknote className="w-4 h-4" /> },
    { id: 'wallet', label: 'inWallet', icon: <Wallet className="w-4 h-4" /> },
    { id: 'qr', label: t('pos.qrCode', 'QR Code'), icon: <QrCode className="w-4 h-4" /> },
  ];

  const paymentContent = (
    <>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="summary">{t('pos.summary', 'Summary')}</TabsTrigger>
            <TabsTrigger value="payment">{t('pos.payment', 'Payment')}</TabsTrigger>
            <TabsTrigger value="receipt">{t('pos.receipt', 'Receipt')}</TabsTrigger>
          </TabsList>

          <TabsContent value="summary" className="space-y-4">
            <ScrollArea className="max-h-64">
              <div className="space-y-3">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between items-center">
                    <div className="flex-1">
                      <div className="flex items-center">
                        <span className="font-medium mr-2">{item.quantity}×</span>
                        <span>{item.name}</span>
                      </div>
                      {item.note && (
                        <p className="text-xs text-muted-foreground ml-6">{item.note}</p>
                      )}
                    </div>
                    <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
            </ScrollArea>
            
            <Separator />
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>{t('pos.subtotal', 'Subtotal')}</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-green-600 font-medium">
                  <span>{t('pos.discount', 'Discount')}</span>
                  <span>-{formatCurrency(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{t('pos.tax', 'Tax')} ({(taxRate * 100).toFixed(0)}%)</span>
                <span>{formatCurrency(tax)}</span>
              </div>
              {tipAmount > 0 && (
                <div className="flex justify-between">
                  <span>{t('pos.tip', 'Tip')} {tipPercentage ? `(${tipPercentage}%)` : ''}</span>
                  <span>{formatCurrency(tipAmount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-dashed">
                <div className="flex flex-col">
                  <span className="text-muted-foreground">{t('pos.transactionFee', 'Transaction Fee')} ({transactionFeeRate})</span>
                  <span className="text-xs text-muted-foreground">
                    {isOnlineOrder ? t('pos.paidByCustomerOnline', 'Paid by customer (online order)') : t('pos.paidByBusinessInPerson', 'Paid by business (in-person)')}
                  </span>
                </div>
                <span className={isOnlineOrder ? '' : 'text-muted-foreground'}>{formatCurrency(transactionFee)}</span>
              </div>
            </div>
            
            <Separator />
            
            <div className="flex justify-between font-semibold text-lg">
              <span>{t('pos.total', 'Total')}</span>
              <span>{formatCurrency(total)}</span>
            </div>
            
            {!isOnlineOrder && (
              <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg text-sm">
                <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                  <span className="font-medium">{t('pos.businessTransactionFee', 'Business Transaction Fee')}</span>
                </div>
                <p className="text-amber-600 dark:text-amber-500 mt-1">
                  {t('pos.feeChargedToBusiness', 'A fee of {fee} ({rate}) will be charged to your business account.').replace('{fee}', formatCurrency(transactionFee)).replace('{rate}', transactionFeeRate)}
                </p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="payment" className="space-y-6">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <p className="font-medium">{t('pos.poolShare', 'Pool Share')}</p>
                <p className="text-sm text-muted-foreground">{t('pos.splitBillAmongGuests', 'Split bill among multiple guests')}</p>
              </div>
              <Switch checked={poolPaymentMode} onCheckedChange={setPoolPaymentMode} />
            </div>

            {!poolPaymentMode && (
              <>
                <div className="space-y-2">
                  <Label>{t('pos.paymentMethod', 'Payment Method')}</Label>
                  <div className="grid grid-cols-2 gap-3">
                    {paymentMethods.map((method) => (
                      <button
                        key={method.id}
                        className={`p-4 border rounded-lg flex flex-col items-center gap-2 transition-colors ${
                          paymentMethod === method.id 
                            ? 'border-primary bg-primary/5' 
                            : 'border-border hover:border-primary/50'
                        }`}
                        onClick={() => setPaymentMethod(method.id)}
                      >
                        {method.icon}
                        <span className="capitalize">{method.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === 'card' && (
                  <div className="space-y-2">
                    <Label>{t('pos.cardLast4', 'Card Last 4 Digits')}</Label>
                    <Input
                      value={cardLastFour}
                      onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="1234"
                      maxLength={4}
                    />
                  </div>
                )}

                {paymentMethod === 'cash' && (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <Label>{t('pos.cashAmountReceived', 'Cash Amount Received')}</Label>
                      <Input
                        type="number"
                        step="0.01"
                        value={cashAmount}
                        onChange={(e) => setCashAmount(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                    {change > 0 && (
                      <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                        <p className="text-green-700 dark:text-green-400 font-medium">
                          {t('pos.changeDue', 'Change Due')}: {formatCurrency(change)}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'wallet' && (
                  <div className="border rounded-lg p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <span>{t('pos.inWalletBalance', 'inWallet Balance')}</span>
                      <span className="font-semibold">{formatCurrency(walletBalance)}</span>
                    </div>
                    {walletBalance < total && (
                      <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg text-sm text-red-600">
                        {t('pos.insufficientBalance', 'Insufficient balance. Need {amount} more.').replace('{amount}', formatCurrency(total - walletBalance))}
                      </div>
                    )}
                  </div>
                )}

                {paymentMethod === 'qr' && (
                  <div className="border rounded-lg p-4 text-center space-y-3">
                    <div className="w-32 h-32 mx-auto bg-muted rounded-lg flex items-center justify-center">
                      <QrCode className="w-16 h-16 text-muted-foreground" />
                    </div>
                    <p className="text-sm text-muted-foreground">{t('pos.scanQrToPay', 'Scan QR code to pay')} {formatCurrency(total)}</p>
                  </div>
                )}

                <div className="space-y-3">
                  <Label>{t('pos.promoCode', 'Promo Code')}</Label>
                  <div className="flex gap-2">
                    <Input 
                      placeholder={t('pos.enterPromoCode', 'Enter code')} 
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                    />
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={handleApplyPromo}
                      disabled={isValidatingPromo}
                    >
                      {isValidatingPromo ? <Loader2 className="h-4 w-4 animate-spin" /> : t('pos.apply', 'Apply')}
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  <Label>{t('pos.addTip', 'Add Tip')}</Label>
                  <div className="grid grid-cols-4 gap-2">
                    {tipSuggestions.map((percentage) => (
                      <button
                        key={percentage}
                        className={`p-3 border rounded-lg text-center ${
                          tipPercentage === percentage 
                            ? 'border-primary bg-primary/5' 
                            : 'border-border'
                        }`}
                        onClick={() => {
                          setTipPercentage(percentage);
                          setCustomTipAmount('');
                        }}
                      >
                        <div className="font-bold">{percentage}%</div>
                        <div className="text-xs text-muted-foreground">{formatCurrency(subtotal * (percentage / 100))}</div>
                      </button>
                    ))}
                    <button
                      className={`p-3 border rounded-lg text-center ${
                        tipPercentage === 0 
                          ? 'border-primary bg-primary/5' 
                          : 'border-border'
                      }`}
                      onClick={() => {
                        setTipPercentage(0);
                        setCustomTipAmount('');
                      }}
                    >
                      <div className="font-bold">{t('pos.noTip', 'No Tip')}</div>
                      <div className="text-xs text-muted-foreground">$0.00</div>
                    </button>
                  </div>
                  <Input
                    type="number"
                    placeholder={t('pos.customTipAmount', 'Custom tip amount')}
                    value={customTipAmount}
                    onChange={(e) => {
                      setCustomTipAmount(e.target.value);
                      setTipPercentage(null);
                    }}
                  />
                </div>
              </>
            )}

            {poolPaymentMode && (
              <div className="space-y-4">
                <div className="border rounded-md">
                  <div className="p-3 bg-muted border-b flex justify-between items-center">
                    <h3 className="font-medium">{t('pos.poolMembers', 'Pool Members')}</h3>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setPoolMembers([
                          ...poolMembers, 
                          { name: `${t('pos.guest', 'Guest')} ${poolMembers.length + 1}`, contribution: 0, paid: false }
                        ]);
                      }}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      {t('pos.addMember', 'Add Member')}
                    </Button>
                  </div>
                  <div className="divide-y">
                    {poolMembers.map((member, index) => (
                      <div key={index} className={`p-3 ${member.paid ? 'bg-green-50 dark:bg-green-900/20' : ''}`}>
                        <div className="flex justify-between items-center mb-2">
                          <div className="flex items-center gap-2">
                            <Input
                              value={member.name}
                              onChange={(e) => {
                                const newMembers = [...poolMembers];
                                newMembers[index].name = e.target.value;
                                setPoolMembers(newMembers);
                              }}
                              className="w-32 h-8 text-sm"
                              placeholder={t('pos.guestName', 'Guest name')}
                            />
                            <Input
                              type="number"
                              value={member.contribution || ''}
                              onChange={(e) => {
                                const newMembers = [...poolMembers];
                                newMembers[index].contribution = parseFloat(e.target.value) || 0;
                                setPoolMembers(newMembers);
                              }}
                              className="w-20 h-8 text-sm"
                              placeholder="0.00"
                            />
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:text-red-500"
                            onClick={() => {
                              const newMembers = [...poolMembers];
                              newMembers.splice(index, 1);
                              setPoolMembers(newMembers);
                            }}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                        
                        {!member.paid && (
                          <div className="flex justify-end gap-2">
                            {['card', 'cash', 'wallet'].map((method) => (
                              <Button
                                key={method}
                                variant="outline"
                                size="sm"
                                className="text-xs capitalize"
                                disabled={!member.contribution || member.contribution <= 0}
                                onClick={() => {
                                  if (!member.contribution || member.contribution <= 0) {
                                    toast({ title: t('pos.invalidAmount', 'Invalid Amount'), description: t('pos.enterValidContribution', 'Please enter a valid contribution amount first'), variant: "destructive" });
                                    return;
                                  }
                                  const newMembers = [...poolMembers];
                                  newMembers[index].paid = true;
                                  newMembers[index].paymentMethod = method;
                                  setPoolMembers(newMembers);
                                  toast({ title: t('pos.paymentReceived', 'Payment Received'), description: `${member.name} ${t('pos.paid', 'paid')} ${formatCurrency(member.contribution)} ${t('pos.via', 'via')} ${method}` });
                                }}
                              >
                                {method}
                              </Button>
                            ))}
                          </div>
                        )}
                        {member.paid && (
                          <span className="text-xs text-green-600">{t('pos.paidVia', 'Paid via')} {member.paymentMethod}</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 bg-muted border-t space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>{t('pos.totalContributed', 'Total Contributed')}:</span>
                      <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>{t('pos.billTotal', 'Bill Total')}:</span>
                      <span className="font-medium">{formatCurrency(total)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-medium">
                      <span className={totalPoolContributions < total ? 'text-red-500' : 'text-green-500'}>
                        {totalPoolContributions < total ? t('pos.shortage', 'Shortage') : t('pos.excess', 'Excess')}:
                      </span>
                      <span className={totalPoolContributions < total ? 'text-red-500' : 'text-green-500'}>
                        {formatCurrency(Math.abs(totalPoolContributions - total))}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border rounded-lg p-4">
                  <h4 className="font-medium mb-3">{t('pos.inviteToPool', 'Invite to Pool')}</h4>
                  <div className="flex items-center gap-2 mb-4">
                    <Input
                      value={inviteCode}
                      readOnly
                      className="font-mono text-lg text-center bg-muted"
                    />
                    <Button
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard.writeText(inviteCode);
                        toast({ title: t('pos.copied', 'Copied'), description: t('pos.inviteCodeCopied', 'Invite code copied to clipboard') });
                      }}
                    >
                      {t('pos.copy', 'Copy')}
                    </Button>
                  </div>
                  <div className="flex justify-center">
                    <div className="w-32 h-32 bg-muted rounded-lg flex items-center justify-center">
                      <QrCode className="w-16 h-16 text-muted-foreground" />
                    </div>
                  </div>
                  <p className="text-center text-sm text-muted-foreground mt-2">{t('pos.scanToJoinPool', 'Scan to join payment pool')}</p>
                </div>
              </div>
            )}
          </TabsContent>

          <TabsContent value="receipt" className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
              <div>
                <p className="font-medium">{t('pos.sendReceipt', 'Send Receipt')}</p>
                <p className="text-sm text-muted-foreground">{t('pos.emailOrPrintReceipt', 'Email or print receipt for customer')}</p>
              </div>
              <Switch checked={emitReceipt} onCheckedChange={setEmitReceipt} />
            </div>

            {emitReceipt && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className={`p-4 border rounded-lg text-center ${receiptType === 'print' ? 'border-primary bg-primary/5' : 'border-border'}`}
                    onClick={() => setReceiptType('print')}
                  >
                    <div className="font-medium">{t('pos.printReceipt', 'Print Receipt')}</div>
                  </button>
                  <button
                    className={`p-4 border rounded-lg text-center ${receiptType === 'email' ? 'border-primary bg-primary/5' : 'border-border'}`}
                    onClick={() => setReceiptType('email')}
                  >
                    <div className="font-medium">{t('pos.emailReceipt', 'Email Receipt')}</div>
                  </button>
                </div>

                {receiptType === 'email' && (
                  <div className="space-y-2">
                    <Label>{t('pos.emailAddress', 'Email Address')}</Label>
                    <Input
                      type="email"
                      value={receiptEmail}
                      onChange={(e) => setReceiptEmail(e.target.value)}
                      placeholder="customer@email.com"
                    />
                  </div>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>

        <div className="flex gap-2 pt-3 border-t">
          <Button variant="outline" className="flex-1" onClick={onClose} disabled={isProcessing}>{t('pos.cancel', 'Cancel')}</Button>
          <Button className="flex-1" onClick={handleProcessPayment} disabled={isProcessing}>
            {isProcessing ? t('pos.processing', 'Processing...') : `${t('pos.pay', 'Pay')} ${formatCurrency(total)}`}
          </Button>
        </div>

        {showBiometricPrompt && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-background rounded-lg p-6 max-w-sm w-full mx-4 text-center">
              <div className="h-16 w-16 mx-auto mb-4 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-600">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold">{t('pos.biometricVerification', 'Biometric Verification')}</h3>
              <p className="text-sm text-muted-foreground mt-1">{t('pos.verifyingIdentity', 'Verifying your identity...')}</p>
            </div>
          </div>
        )}
    </>
  );

  if (inline) {
    return paymentContent;
  }

  return (
    <Dialog open={open} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('pos.processPayment', 'Process Payment')}</DialogTitle>
          <DialogDescription>
            {tableInfo 
              ? `${t('pos.table', 'Table')} ${tableInfo.tableNumber} (${tableInfo.numberOfPeople} ${t('pos.guests', 'guests')})` 
              : orderInfo?.customerName 
                ? `${t('pos.orderFor', 'Order for')} ${orderInfo.customerName}`
                : `${t('pos.orderLabel', 'Order')} ${orderInfo?.orderId}`
            }
          </DialogDescription>
        </DialogHeader>
        {paymentContent}
      </DialogContent>
    </Dialog>
  );
}

// ============================================================================
// MAIN RESTAURANT POS COMPONENT
// ============================================================================

export function RestaurantPOS({ businessAccount, business }: RestaurantPOSProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const { isOnline, offlineQueue, syncingOffline, syncOfflineQueue, queueOfflineOrder } = usePosOffline(business?.id, 'restaurant-new');

  const { data: menuCategories = [] } = useQuery<any[]>({
    queryKey: ['/api/business/menu-categories', business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/business/${business?.id}/menu-categories`);
      if (!res.ok) throw new Error('Failed to fetch menu categories');
      return res.json();
    },
    enabled: !!business?.id
  });

  const { data: apiMenuItems, isLoading: isLoadingMenu } = useQuery<any[]>({
    queryKey: ['/api/business/menu-items', business?.id],
    enabled: !!business?.id,
  });
  
  const menuItems: MenuItem[] = (apiMenuItems || []).map(item => ({
    id: item.id,
    name: item.name,
    price: parseFloat(item.price) || 0,
    category: item.category || 'mains',
    description: item.description || '',
    imageUrl: item.imageUrl,
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  }));

  const { data: apiTables } = useQuery<any[]>({
    queryKey: ['/api/floor-plan/tables', business?.id],
    queryFn: () => fetch(`/api/floor-plan/tables/${business?.id}`).then(r => r.json()),
    enabled: !!business?.id,
  });

  const tables: Table[] = (apiTables || []).map((t: any) => ({
    id: t.id,
    tableNumber: t.tableNumber || String(t.id),
    capacity: t.capacity || 4,
    status: t.status || 'available',
  }));

  // Compute available POS order types from business settings.
  // Always include at least one type so the POS never gets stuck.
  const availablePosOrderTypes = useMemo<Array<'dine-in' | 'pickup'>>(() => {
    const dineInEnabled = business?.hasTableReservation ?? false;
    const pickupEnabled = (business?.pickupEnabled || business?.takeoutAvailable) ?? false;
    if (!dineInEnabled && !pickupEnabled) return ['dine-in', 'pickup'];
    const types: Array<'dine-in' | 'pickup'> = [];
    if (dineInEnabled) types.push('dine-in');
    if (pickupEnabled) types.push('pickup');
    return types;
  }, [business?.hasTableReservation, business?.pickupEnabled, business?.takeoutAvailable]);

  // State
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<'dine-in' | 'pickup'>('dine-in');

  // Keep orderType in sync when business settings change.
  useEffect(() => {
    if (!availablePosOrderTypes.includes(orderType)) {
      setOrderType(availablePosOrderTypes[0]);
    }
  }, [availablePosOrderTypes, orderType]);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [checkoutView, setCheckoutView] = useState<"cart" | "payment" | "receipt">("cart");
  const [lastPaymentData, setLastPaymentData] = useState<PaymentData | null>(null);
  const [showReservationDialog, setShowReservationDialog] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [inviteData, setInviteData] = useState<InviteData | null>(null);
  
  // Reservation form state
  const [reservationName, setReservationName] = useState('');
  const [reservationPhone, setReservationPhone] = useState('');
  const [reservationEmail, setReservationEmail] = useState('');
  const [reservationDate, setReservationDate] = useState('');
  const [reservationTime, setReservationTime] = useState('');
  const [reservationPartySize, setReservationPartySize] = useState(2);
  const [reservationTable, setReservationTable] = useState<Table | null>(null);
  const [reservationNotes, setReservationNotes] = useState('');
  const [reservations, setReservations] = useState<Reservation[]>([]);
  
  const [showCustomizeDialog, setShowCustomizeDialog] = useState(false);
  const [itemToCustomize, setItemToCustomize] = useState<MenuItem | null>(null);
  const [itemQuantity, setItemQuantity] = useState(1);
  const [itemNotes, setItemNotes] = useState('');
  const [showFloorPlanDialog, setShowFloorPlanDialog] = useState(false);
  const [activeCategory, setActiveCategory] = useState('all');

  const addToCart = (item: MenuItem) => {
    setItemToCustomize(item);
    setItemQuantity(1);
    setItemNotes('');
    setShowCustomizeDialog(true);
  };

  const handleAddCustomizedItem = () => {
    if (itemToCustomize) {
      const newItem: CartItem = {
        id: itemToCustomize.id,
        name: itemToCustomize.name,
        price: itemToCustomize.price,
        quantity: itemQuantity,
        notes: itemNotes
      };
      setCart([...cart, newItem]);
      setShowCustomizeDialog(false);
      toast({ title: t('pos.itemAdded', 'Item Added'), description: `${itemQuantity}x ${itemToCustomize.name} ${t('pos.addedToOrder', 'added to order')}` });
    }
  };

  const removeFromCart = (index: number) => {
    const newCart = [...cart];
    newCart.splice(index, 1);
    setCart(newCart);
  };

  const updateCartItemQuantity = (index: number, newQuantity: number) => {
    if (newQuantity < 1) return;
    const newCart = [...cart];
    newCart[index].quantity = newQuantity;
    setCart(newCart);
  };

  const calculateSubtotal = (): number => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const handleSelectTable = (table: Table) => {
    if (table.status === 'occupied') {
      toast({ title: t('pos.tableOccupied', 'Table Occupied'), description: `${t('pos.table', 'Table')} ${table.tableNumber} ${t('pos.isCurrentlyOccupied', 'is currently occupied.')}`, variant: "destructive" });
      return;
    }
    if (table.status === 'reserved') {
      toast({ title: t('pos.tableReserved', 'Table Reserved'), description: `${t('pos.table', 'Table')} ${table.tableNumber} ${t('pos.isCurrentlyReserved', 'is currently reserved.')}` });
    }
    setSelectedTable(table);
    setShowFloorPlanDialog(false);
  };

  const generateInviteCodes = (orderId: string, reservationId?: string) => {
    const qrCode = reservationId 
      ? `${window.location.origin}/join/reservation/${reservationId}` 
      : `${window.location.origin}/join/order/${orderId}`;
    const inviteCode = generateInviteCode();
    const prefixedInviteCode = orderId ? `${orderId}-${inviteCode}` : inviteCode;
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const newInviteData: InviteData = {
      qrCode,
      inviteCode: prefixedInviteCode,
      orderId,
      tableNumber: selectedTable?.tableNumber || '',
      reservationId,
      expiresAt
    };
    setInviteData(newInviteData);
    return newInviteData;
  };

  const createReservationMutation = useMutation({
    mutationFn: async (reservationData: any) => {
      const res = await fetch("/api/reservations", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reservationData),
      });
      if (!res.ok) {
        let message = "Failed to create reservation";
        try {
          const body = await res.json();
          if (body.message) message = body.message;
        } catch {
          // non-JSON body
        }
        throw new Error(JSON.stringify({ status: res.status, message }));
      }
      return res.json();
    },
    onSuccess: (data) => {
      const reservationId = data.id;
      const newReservation: Reservation = {
        id: reservationId,
        name: reservationName,
        phone: reservationPhone,
        email: reservationEmail || undefined,
        date: reservationDate,
        time: reservationTime,
        partySize: reservationPartySize,
        table: reservationTable as Table | undefined,
        notes: reservationNotes || undefined,
        status: 'confirmed',
        createdAt: new Date()
      };

      setReservations([...reservations, newReservation]);
      generateInviteCodes('', reservationId);
      setShowInviteDialog(true);
      setShowReservationDialog(false);
      toast({ 
        title: t('pos.reservationCreated', 'Reservation Created'), 
        description: `${t('pos.reservation', 'Reservation')} ${reservationId} ${t('pos.hasBeenCreatedFor', 'has been created for')} ${reservationName}` 
      });
    },
    onError: (error: Error) => {
      let isConflict = false;
      let description = error.message;
      try {
        const parsed = JSON.parse(error.message);
        if (parsed.status === 409) isConflict = true;
        if (parsed.message) description = parsed.message;
      } catch {
        // plain string error
      }
      if (isConflict) {
        toast({
          title: t('pos.slotFilledTitle', 'Slot no longer available'),
          description: t('pos.slotFilledDesc', 'Sorry, that slot just filled up — please choose another time.'),
          variant: "destructive",
        });
      } else {
        toast({
          title: t('pos.reservationError', 'Reservation Error'),
          description,
          variant: "destructive",
        });
      }
    }
  });

  const handleCreateReservation = () => {
    if (!reservationName || !reservationPhone || !reservationDate || !reservationTime) {
      toast({ title: t('pos.missingInformation', 'Missing Information'), description: t('pos.fillRequiredFields', 'Please fill in all required fields for the reservation.'), variant: "destructive" });
      return;
    }

    createReservationMutation.mutate({
      businessId: business.id,
      customerName: reservationName,
      customerPhone: reservationPhone,
      customerEmail: reservationEmail,
      reservationDate: reservationDate,
      reservationTime: reservationTime,
      partySize: reservationPartySize,
      tableId: reservationTable?.id,
      notes: reservationNotes,
      status: 'CONFIRMED'
    });
  };

  const createOrderMutation = useMutation({
    mutationFn: async (orderData: any) => {
      const res = await apiRequest("POST", "/api/orders", orderData);
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to create order");
      }
      return res.json();
    },
    onSuccess: (data, variables) => {
      const orderId = data.id;
      queryClient.invalidateQueries({ queryKey: ['/api/business/orders', business?.id] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      if (orderType === 'dine-in' && selectedTable) {
        generateInviteCodes(orderId);
        setShowInviteDialog(true);
      }

      toast({ 
        title: t('pos.orderCompleted', 'Order Completed'), 
        description: `${t('pos.order', 'Order')} ${orderId} ${t('pos.processedSuccessfully', 'has been processed successfully.')}` 
      });
      
      if (orderType !== 'dine-in' || !selectedTable) {
        resetOrder();
      }
    },
    onError: (error: Error) => {
      toast({ 
        title: t('pos.orderError', 'Order Error'), 
        description: error.message, 
        variant: "destructive" 
      });
    }
  });

  const handlePaymentComplete = (paymentData: PaymentData) => {
    setLastPaymentData(paymentData);
    
    const taxAmount = calculateSubtotal() * ((business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0);
    const tipAmount = paymentData.tip || 0;
    const totalAmountValue = (calculateSubtotal() + taxAmount + tipAmount).toFixed(2);

    const orderData = {
      businessId: business.id,
      customerId: selectedCustomer?.id || null,
      items: cart.map(item => ({
        itemId: item.id,
        name: item.name,
        price: item.price.toString(),
        quantity: item.quantity,
        notes: item.notes
      })),
      subtotal: calculateSubtotal().toFixed(2),
      tax: taxAmount.toFixed(2),
      tip: tipAmount.toFixed(2),
      totalAmount: totalAmountValue,
      paymentMethod: paymentData.paymentMethod,
      orderType: 'RESTAURANT_POS',
      customerName: customerName || null,
      customerPhone: customerPhone || null,
      tableNumber: selectedTable?.tableNumber || null,
      status: 'COMPLETED',
      locationId: business?.locationId || null
    };

    if (!isOnline) {
      const { offlineOrder } = queueOfflineOrder(orderData);
      toast({ title: t('pos.orderCompleted', 'Order Completed'), description: `Offline order saved — will sync when connection returns` });
      resetOrder();
      return;
    }
    createOrderMutation.mutate(orderData);
  };

  const resetOrder = () => {
    setCart([]);
    setOrderType(availablePosOrderTypes[0]);
    setSelectedTable(null);
    setCustomerName('');
    setCustomerPhone('');
  };

  const handleCheckout = () => {
    if (cart.length === 0) return;
    setShowPaymentDialog(true);
    setCheckoutView("payment");
  };

  return (
    <div className="space-y-6 p-6">
      <CustomerProfileLookup
        onCustomerSelect={(customer) => {
          setSelectedCustomer(customer);
          if (customer.fullName) setCustomerName(customer.fullName);
          if (customer.phone) setCustomerPhone(customer.phone);
        }}
        selectedCustomer={selectedCustomer}
        onClear={() => setSelectedCustomer(null)}
        compact
        placeholder="Enter customer's Inbonaire ID# for faster checkout"
      />
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-xl font-semibold">{t('pos.pointOfSale', 'Point of Sale')}</h1>
          </div>
          {!isOnline && (
            <Badge variant="destructive" className="flex items-center gap-1">
              <WifiOff className="h-3 w-3" />
              Offline
            </Badge>
          )}
          {offlineQueue.length > 0 && (
            <Badge variant={isOnline ? "secondary" : "outline"} className="flex items-center gap-1 cursor-pointer" onClick={() => isOnline && syncOfflineQueue()}>
              {syncingOffline ? "Syncing..." : `${offlineQueue.length} queued`}
            </Badge>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setShowReservationDialog(true)}>
              <Calendar className="h-4 w-4 mr-2" />
              {t('pos.createReservation', 'Create Reservation')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu Section */}
        <div className="lg:col-span-2 space-y-4">
          {/* Order Type Selection */}
          <div className="bg-card border rounded-lg p-4">
            {(!business?.hasTableReservation && !business?.pickupEnabled && !business?.takeoutAvailable) && (
              <p className="text-xs text-amber-600 mb-3">
                No order types are enabled in settings — showing all options as fallback. Enable Dine-In or Pickup in Order & Service Options to restrict this.
              </p>
            )}
            <div className="flex gap-6">
              {availablePosOrderTypes.map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="orderType"
                    checked={orderType === type}
                    onChange={() => setOrderType(type)}
                    className="w-4 h-4"
                  />
                  <span className="capitalize">{type === 'dine-in' ? t('pos.dineIn', 'Dine-in') : t('pos.pickup', 'Pickup')}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Customer/Table Info Section */}
          <div className="bg-card border rounded-lg p-4">
            {orderType === 'dine-in' ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="font-medium">{t('pos.tableSelection', 'Table Selection')}</h3>
                  <Button variant="outline" size="sm" onClick={() => setShowFloorPlanDialog(true)}>
                    {t('pos.floorPlan', 'Floor Plan')}
                  </Button>
                </div>

                {selectedTable ? (
                  <div className="bg-muted p-3 rounded-md flex justify-between items-center">
                    <div>
                      <div className="font-medium">{t('pos.table', 'Table')} {selectedTable.tableNumber}</div>
                      <div className="text-sm text-muted-foreground">{t('pos.capacity', 'Capacity')}: {selectedTable.capacity}</div>
                    </div>
                    <Badge variant={
                      selectedTable.status === 'available' ? 'default' :
                      selectedTable.status === 'reserved' ? 'secondary' : 'outline'
                    }>
                      {selectedTable.status === 'available' ? t('pos.available', 'Available') : selectedTable.status === 'reserved' ? t('pos.reserved', 'Reserved') : t('pos.occupied', 'Occupied')}
                    </Badge>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {tables.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t('pos.noTablesConfigured', 'No tables configured yet')}</p>
                    ) : tables.map(table => (
                      <Button
                        key={table.id}
                        variant={table.status === 'occupied' ? 'ghost' : 'outline'}
                        size="sm"
                        onClick={() => handleSelectTable(table)}
                        disabled={table.status === 'occupied'}
                        className={table.status === 'reserved' ? 'border-orange-300 text-orange-700' : ''}
                      >
                        {t('pos.table', 'Table')} {table.tableNumber}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-medium">{t('pos.customerInformation', 'Customer Information')}</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label className="text-muted-foreground">{t('pos.name', 'Name')}</Label>
                    <Input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={t('pos.customerName', 'Customer name')}
                    />
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('pos.phone', 'Phone')}</Label>
                    <Input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder={t('pos.phoneNumber', 'Phone number')}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Menu Items */}
          <div className="bg-card border rounded-lg">
            <div className="p-4 border-b">
              <h3 className="font-semibold">{t('pos.menuItems', 'Menu Items')}</h3>
            </div>
            <div className="p-4">
              {/* Categories */}
              <div className="flex flex-wrap gap-2 mb-4 pb-4 border-b sticky top-0 bg-card z-10">
                <Button
                  variant={activeCategory === 'all' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setActiveCategory('all')}
                >
                  {t('pos.all', 'All')}
                </Button>
                {menuCategories.map(category => (
                  <Button
                    key={category.id}
                    variant={activeCategory === category.id ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span className="mr-1">{category.icon}</span>
                    {t(`pos.menuCat_${category.id}`, category.name)}
                  </Button>
                ))}
              </div>

              {/* Menu Items Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[500px] overflow-y-auto">
                {menuItems
                  .filter(item => activeCategory === 'all' || item.category === activeCategory)
                  .map(item => (
                    <div
                      key={item.id}
                      className="border rounded-lg cursor-pointer hover:border-primary transition-colors overflow-hidden"
                      onClick={() => addToCart(item)}
                    >
                      {item.imageUrl && (
                        <div className="h-28 w-full overflow-hidden">
                          <img 
                            src={item.imageUrl} 
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      )}
                      <div className="p-2">
                        <div className="font-medium text-sm truncate">{item.name}</div>
                        <div className="mt-0.5 font-semibold text-sm text-primary">${item.price.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Order Section */}
        <div className="space-y-4">
          <div className="bg-card border rounded-lg flex flex-col lg:h-[calc(100vh-220px-var(--bottom-nav-height))] pb-nav-safe lg:pb-0">
            <div className="p-4 border-b">
              <div className="flex items-center justify-between">
                {checkoutView === "payment" ? (
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="h-6 w-6 -ml-1" onClick={() => { setCheckoutView("cart"); setShowPaymentDialog(false); }}>
                      <Minus className="h-4 w-4" />
                    </Button>
                    <h3 className="font-semibold">{t('pos.payment', 'Payment')}</h3>
                  </div>
                ) : checkoutView === "receipt" ? (
                  <h3 className="font-semibold text-green-600 flex items-center gap-2">
                    <CheckCircle className="h-4 w-4" />
                    {t('pos.orderComplete', 'Order Complete')}
                  </h3>
                ) : (
                  <div>
                    <h3 className="font-semibold">{t('pos.currentOrder', 'Current Order')}</h3>
                    <p className="text-sm text-muted-foreground">
                      {orderType === 'dine-in' 
                        ? selectedTable ? `${t('pos.table', 'Table')} ${selectedTable.tableNumber}` : t('pos.noTableSelected', 'No table selected')
                        : customerName ? `${t('pos.pickupFor', 'Pickup for')} ${customerName}` : t('pos.pickupOrder', 'Pickup order')
                      }
                    </p>
                  </div>
                )}
              </div>
            </div>

            {checkoutView === "receipt" ? (
              <div className="flex-1 flex flex-col p-4">
                <div className="flex-1 space-y-3">
                  <div className="p-4 border rounded-lg space-y-2 text-center">
                    <p className="font-bold">{business?.name}</p>
                    <p className="text-xs text-muted-foreground">{t('pos.orderConfirmation', 'Order Confirmation')}</p>
                    {lastPaymentData && (
                      <>
                        <Separator />
                        <p className="text-sm">Order #{lastPaymentData.orderId}</p>
                        <p className="text-xs text-muted-foreground">{lastPaymentData.timestamp?.toLocaleString()}</p>
                        <Separator />
                        <div className="flex justify-between font-bold">
                          <span>{t('pos.total', 'Total')}</span>
                          <span>{formatCurrency(lastPaymentData.total)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground">{t('pos.paidVia', 'Paid via')} {lastPaymentData.paymentMethod}</p>
                        {lastPaymentData.change && lastPaymentData.change > 0 && (
                          <p className="text-xs text-green-600">Change: {formatCurrency(lastPaymentData.change)}</p>
                        )}
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2 pt-3 border-t mt-3">
                  <Button variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer className="h-3.5 w-3.5 mr-1" />
                    {t('pos.printReceipt', 'Print')}
                  </Button>
                  <Button className="w-full" onClick={() => { setCheckoutView("cart"); resetOrder(); }}>
                    {t('pos.newOrder', 'New Order')}
                  </Button>
                </div>
              </div>
            ) : checkoutView === "payment" ? (
              <div className="flex-1 overflow-y-auto p-4">
                <PaymentDialog
                  open={showPaymentDialog}
                  onClose={() => { setShowPaymentDialog(false); setCheckoutView("cart"); }}
                  onPaymentComplete={(paymentData) => {
                    setLastPaymentData(paymentData);
                    setShowPaymentDialog(false);
                    setCheckoutView("receipt");
                    handlePaymentComplete(paymentData);
                  }}
                  items={cart.map(item => ({
                    id: String(item.id),
                    name: item.name,
                    price: item.price,
                    quantity: item.quantity,
                    note: item.notes
                  }))}
                  subtotal={calculateSubtotal()}
                  taxRate={(business?.taxRateEnabled && business?.taxRate) ? parseFloat(business.taxRate) : 0}
                  toast={toast}
                  businessId={business?.id}
                  tableInfo={selectedTable ? { tableNumber: selectedTable.tableNumber, numberOfPeople: selectedTable.capacity } : undefined}
                  orderInfo={{ orderId: String(Date.now()), customerName }}
                  orderType={orderType}
                  inline={true}
                />
              </div>
            ) : (
              <>
                <ScrollArea className="flex-1 p-4">
                  {cart.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4">
                      <p className="text-muted-foreground">{t('pos.noItemsInOrder', 'No items in order')}</p>
                      <p className="text-sm text-muted-foreground mt-1">{t('pos.selectItemsFromMenu', 'Select items from the menu')}</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {cart.map((item, index) => (
                        <div key={index} className="flex justify-between items-start pb-3 border-b last:border-0">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateCartItemQuantity(index, item.quantity - 1)}>
                                <Minus className="h-3 w-3" />
                              </Button>
                              <span className="w-6 text-center">{item.quantity}</span>
                              <Button variant="outline" size="icon" className="h-7 w-7" onClick={() => updateCartItemQuantity(index, item.quantity + 1)}>
                                <Plus className="h-3 w-3" />
                              </Button>
                              <span className="font-medium ml-2">{item.name}</span>
                            </div>
                            {item.notes && (
                              <div className="text-xs text-muted-foreground ml-16 mt-1">{item.notes}</div>
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right">
                              <div>${(item.price * item.quantity).toFixed(2)}</div>
                              <div className="text-xs text-muted-foreground">${item.price.toFixed(2)} {t('pos.each', 'each')}</div>
                            </div>
                            <Button variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground hover:text-red-500" onClick={() => removeFromCart(index)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>

                <div className="p-4 border-t space-y-3">
                  <div className="flex justify-between">
                    <span>{t('pos.subtotal', 'Subtotal')}</span>
                    <span>${calculateSubtotal().toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-lg">
                    <span>{t('pos.total', 'Total')}</span>
                    <span>${calculateSubtotal().toFixed(2)}</span>
                  </div>
                  <Button className="w-full" disabled={cart.length === 0} onClick={handleCheckout}>
                    {t('pos.checkout', 'Checkout')}
                  </Button>
                  <Button variant="outline" className="w-full" disabled={cart.length === 0} onClick={() => setCart([])}>
                    {t('pos.clearOrder', 'Clear Order')}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Item Customization Dialog */}
      <Dialog open={showCustomizeDialog} onOpenChange={setShowCustomizeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('pos.customizeItem', 'Customize Item')}</DialogTitle>
            <DialogDescription>{itemToCustomize?.name}</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label>{t('pos.quantity', 'Quantity')}</Label>
              <div className="flex items-center gap-2 mt-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setItemQuantity(Math.max(1, itemQuantity - 1))}
                >
                  <Minus className="h-4 w-4" />
                </Button>
                <Input
                  type="number"
                  value={itemQuantity}
                  onChange={(e) => setItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-16 text-center"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setItemQuantity(itemQuantity + 1)}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div>
              <Label>{t('pos.specialInstructions', 'Special Instructions')}</Label>
              <Input
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                placeholder={t('pos.specialInstructionsPlaceholder', 'E.g., No onions, extra sauce, etc.')}
                className="mt-1"
              />
            </div>

            <div className="text-right text-sm">
              {t('pos.itemTotal', 'Item total')}: ${((itemToCustomize?.price || 0) * itemQuantity).toFixed(2)}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCustomizeDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={handleAddCustomizedItem}>
              {t('pos.addToOrder', 'Add to Order')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floor Plan Dialog */}
      <Dialog open={showFloorPlanDialog} onOpenChange={setShowFloorPlanDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('pos.selectTable', 'Select a Table')}</DialogTitle>
            <DialogDescription>{t('pos.floorPlanView', 'Floor plan view')}</DialogDescription>
          </DialogHeader>
          
          <div className="border rounded-lg p-4 min-h-[300px] bg-muted">
            <div className="grid grid-cols-2 gap-4">
              {tables.map(table => (
                <div 
                  key={table.id}
                  className={`border-2 rounded-md p-4 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                    table.status === 'available' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' :
                    table.status === 'reserved' ? 'border-orange-500 bg-orange-50 dark:bg-orange-900/20' :
                    'border-red-500 bg-red-50 dark:bg-red-900/20'
                  }`}
                  onClick={() => handleSelectTable(table)}
                >
                  <div className="font-semibold">{t('pos.table', 'Table')} {table.tableNumber}</div>
                  <div className="text-xs text-muted-foreground">
                    {table.status === 'available' ? t('pos.available', 'Available') : table.status === 'reserved' ? t('pos.reserved', 'Reserved') : t('pos.occupied', 'Occupied')}
                  </div>
                  <div className="text-xs mt-1 text-muted-foreground">{table.capacity} {t('pos.seats', 'seats')}</div>
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFloorPlanDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reservation Dialog */}
      <Dialog open={showReservationDialog} onOpenChange={setShowReservationDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t('pos.createReservation', 'Create Reservation')}</DialogTitle>
            <DialogDescription>{t('pos.fillReservationDetails', 'Fill in the details to create a new reservation')}</DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('pos.name', 'Name')} *</Label>
                <Input
                  value={reservationName}
                  onChange={(e) => setReservationName(e.target.value)}
                  placeholder={t('pos.guestName', 'Guest name')}
                />
              </div>
              <div>
                <Label>{t('pos.phone', 'Phone')} *</Label>
                <Input
                  value={reservationPhone}
                  onChange={(e) => setReservationPhone(e.target.value)}
                  placeholder={t('pos.phoneNumber', 'Phone number')}
                />
              </div>
            </div>
            
            <div>
              <Label>{t('pos.email', 'Email')}</Label>
              <Input
                type="email"
                value={reservationEmail}
                onChange={(e) => setReservationEmail(e.target.value)}
                placeholder={t('pos.emailAddress', 'Email address')}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('pos.date', 'Date')} *</Label>
                <Input
                  type="date"
                  value={reservationDate}
                  onChange={(e) => setReservationDate(e.target.value)}
                />
              </div>
              <div>
                <Label>{t('pos.time', 'Time')} *</Label>
                <Input
                  type="time"
                  value={reservationTime}
                  onChange={(e) => setReservationTime(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>{t('pos.partySize', 'Party Size')}</Label>
                <Input
                  type="number"
                  value={reservationPartySize}
                  onChange={(e) => setReservationPartySize(parseInt(e.target.value) || 2)}
                  min={1}
                />
              </div>
              <div>
                <Label>{t('pos.tableOptional', 'Table (Optional)')}</Label>
                <select
                  className="w-full p-2 border rounded"
                  value={reservationTable?.id || ''}
                  onChange={(e) => {
                    const table = tables.find(t => t.id === parseInt(e.target.value));
                    setReservationTable(table || null);
                  }}
                >
                  <option value="">{t('pos.noPreference', 'No preference')}</option>
                  {tables.filter(tbl => tbl.status === 'available').map(table => (
                    <option key={table.id} value={table.id}>
                      {t('pos.table', 'Table')} {table.tableNumber} ({table.capacity} {t('pos.seats', 'seats')})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <Label>{t('pos.notes', 'Notes')}</Label>
              <Input
                value={reservationNotes}
                onChange={(e) => setReservationNotes(e.target.value)}
                placeholder={t('pos.specialRequestsOrNotes', 'Special requests or notes')}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowReservationDialog(false)}>
              {t('pos.cancel', 'Cancel')}
            </Button>
            <Button onClick={handleCreateReservation}>
              {t('pos.createReservation', 'Create Reservation')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Invite Code Dialog */}
      <Dialog open={showInviteDialog} onOpenChange={(open) => {
        setShowInviteDialog(open);
        if (!open) resetOrder();
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('pos.orderCreatedSuccessfully', 'Order Created Successfully')}</DialogTitle>
            <DialogDescription>{t('pos.shareInviteCode', 'Share this invite code with guests')}</DialogDescription>
          </DialogHeader>
          
          {inviteData && (
            <div className="space-y-4 text-center">
              <div className="p-6 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">{t('pos.inviteCode', 'Invite Code')}</p>
                <p className="text-3xl font-bold tracking-widest">{inviteData.inviteCode}</p>
              </div>
              
              <div className="text-sm text-muted-foreground">
                <p>{t('pos.table', 'Table')}: {inviteData.tableNumber || 'N/A'}</p>
                <p>{t('pos.expires', 'Expires')}: {inviteData.expiresAt.toLocaleString()}</p>
              </div>

              <div className="p-4 border rounded-lg">
                <p className="text-sm text-muted-foreground mb-2">{t('pos.orScanQrCode', 'Or scan QR code')}</p>
                <div className="w-32 h-32 mx-auto bg-muted rounded flex items-center justify-center">
                  <QrCode className="w-16 h-16 text-muted-foreground" />
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => {
              setShowInviteDialog(false);
              resetOrder();
            }}>
              {t('pos.done', 'Done')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment and Receipt now rendered inline in the order sidebar */}
    </div>
  );
}

export default RestaurantPOS;
