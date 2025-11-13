import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements } from '@stripe/react-stripe-js';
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
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { ContactlessPayment } from "@/components/contactless-payment";
import { calculateInPersonFee, calculateOnlineFee } from "@shared/pricing";

// Initialize Stripe
const stripePromise = import.meta.env.VITE_STRIPE_PUBLIC_KEY 
  ? loadStripe(import.meta.env.VITE_STRIPE_PUBLIC_KEY)
  : null;

// Payment method icons
const PaymentIcons = {
  card: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  ),
  cash: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="18" height="12" x="3" y="6" rx="2" />
      <circle cx="12" cy="12" r="2" />
      <path d="M7 15h.01" />
      <path d="M17 15h.01" />
    </svg>
  ),
  qr: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="5" height="5" x="3" y="3" rx="1" />
      <rect width="5" height="5" x="16" y="3" rx="1" />
      <rect width="5" height="5" x="3" y="16" rx="1" />
      <path d="M21 16v3a2 2 0 0 1-2 2h-3" />
      <path d="M21 10V8" />
      <path d="M10 3v3" />
      <path d="M10 16v5" />
      <path d="M3 10v6" />
      <path d="M14 10v4" />
      <path d="M14 3v3" />
    </svg>
  ),
  wallet: (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 6h20v12H2z" />
      <path d="M22 10H6.83a2 2 0 0 1-1.41-.59L2 6" />
      <path d="M22 18H6.83a2 2 0 0 1-1.41-.59L2 14" />
      <path d="M18 10v4" />
    </svg>
  )
};

interface PaymentItem {
  id: string;
  name: string;
  price: number;
  quantity: number;
  discount?: number;
  note?: string;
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
}

export function PaymentDialog({
  open,
  onClose,
  onPaymentComplete,
  tableInfo,
  orderInfo,
  items,
  subtotal,
  taxRate = 0.06,
  tipSuggestions = [15, 18, 20],
  serviceFee = 0
}: PaymentDialogProps) {
  // Payment state
  const [paymentMethod, setPaymentMethod] = useState<string>('card');
  const [tipPercentage, setTipPercentage] = useState<number | null>(null);
  const [customTipAmount, setCustomTipAmount] = useState<string>('');
  const [cashAmount, setCashAmount] = useState<string>('');
  const [cardLastFour, setCardLastFour] = useState<string>('');
  const [emitReceipt, setEmitReceipt] = useState<boolean>(true);
  const [receiptType, setReceiptType] = useState<'email' | 'print'>('print');
  const [receiptEmail, setReceiptEmail] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [splitBill, setSplitBill] = useState<boolean>(false);
  const [splitParts, setSplitParts] = useState<number>(2);
  const [appliedDiscounts, setAppliedDiscounts] = useState<boolean>(false);
  
  // Wallet payment state
  const [walletBalance, setWalletBalance] = useState<number>(200);
  const [walletTransactionId, setWalletTransactionId] = useState<string>('');
  const [walletUser, setWalletUser] = useState<string>('Emily Rivera');
  const [walletUserId, setWalletUserId] = useState<string>('WL-456789');
  const [isBiometricVerified, setIsBiometricVerified] = useState<boolean>(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState<boolean>(false);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [showTopUpPrompt, setShowTopUpPrompt] = useState<boolean>(false);
  
  // Invite code state for pool sharing
  const [inviteCode, setInviteCode] = useState<string>('');
  const [showInviteOptions, setShowInviteOptions] = useState<boolean>(false);
  const [businessLogo, setBusinessLogo] = useState<string>('/logo.png'); 
  const [businessName, setBusinessName] = useState<string>('inBonaire Restaurant');
  const [businessContact, setBusinessContact] = useState<string>('+599 123-4567');
  const [businessEmail, setBusinessEmail] = useState<string>('contact@inbonaire.com');

  const { toast } = useToast();

  // Calculate order totals
  const tax = subtotal * taxRate;
  
  // Calculate tip amount based on percentage or custom amount
  const tipAmount = tipPercentage 
    ? (subtotal * (tipPercentage / 100)) 
    : (customTipAmount ? parseFloat(customTipAmount) : 0);
  
  // Calculate transaction fee based on payment method using shared helpers
  // Fee is applied to subtotal + serviceFee (before tips and tax)
  const isInPersonPayment = paymentMethod === 'cash';
  const feeBase = subtotal + serviceFee;
  const transactionFee = isInPersonPayment
    ? calculateInPersonFee(feeBase)
    : calculateOnlineFee(feeBase);
  
  const total = subtotal + tax + tipAmount + serviceFee + transactionFee;
  
  // Pool members state for pool payment
  const [poolMembers, setPoolMembers] = useState<Array<{
    name: string;
    contribution: number;
    paid: boolean;
    paymentMethod?: string;
  }>>([
    { name: 'Guest 1', contribution: 30, paid: false },
    { name: 'Guest 2', contribution: 20, paid: false },
    { name: 'Guest 3', contribution: 25, paid: false }
  ]);
  
  // Pool payment mode
  const [poolPaymentMode, setPoolPaymentMode] = useState<boolean>(false);
  
  // Calculate total pool contributions
  const totalPoolContributions = poolMembers.reduce((sum, member) => sum + member.contribution, 0);
  
  // Calculate remaining pool amount to be paid
  const remainingPoolAmount = poolMembers.filter(m => !m.paid).reduce((sum, member) => sum + member.contribution, 0);
  
  // Calculate per-person amount if split (not using pool)
  const perPersonAmount = splitBill ? (total / splitParts) : total;
  
  // Calculate change if paying with cash
  const change = paymentMethod === 'cash' && cashAmount 
    ? Math.max(0, parseFloat(cashAmount) - total) 
    : 0;
    
  // Generate invite code when component mounts or when table/order info changes
  useEffect(() => {
    if (open) {
      generateInviteCode();
    }
  }, [open, tableInfo?.tableNumber, orderInfo?.orderId]);
  
  // Function to generate a unique 6-digit alphanumeric code (4 numbers + 2 letters)
  const generateInviteCode = () => {
    const numbers = Math.floor(1000 + Math.random() * 9000).toString();
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const letter1 = letters.charAt(Math.floor(Math.random() * letters.length));
    const letter2 = letters.charAt(Math.floor(Math.random() * letters.length));
    const newCode = numbers + letter1 + letter2;
    setInviteCode(newCode);
  };
  
  // Function to handle sending the invite through different channels
  const handleSendInvite = (method: 'chat' | 'sms') => {
    const tableId = tableInfo?.tableNumber || 'unknown';
    const message = `Join Table ${tableId}'s payment pool: Code: ${inviteCode}`;
    
    if (method === 'chat') {
      toast({
        title: "Invite Sent",
        description: "Pool invite code sent to customer's chat",
      });
    } else if (method === 'sms') {
      if (orderInfo?.phoneNumber) {
        toast({
          title: "SMS Sent",
          description: `Pool invite code sent to ${orderInfo.phoneNumber}`,
        });
      } else {
        toast({
          title: "Cannot Send SMS",
          description: "No phone number provided for this order",
          variant: "destructive"
        });
      }
    }
  };

  // Add wallet payment to handle processing payment functionality
  const handleWalletPayment = () => {
    if (!walletTransactionId) {
      setShowBiometricPrompt(true);
      
      // Simulate biometric verification
      setTimeout(() => {
        setIsBiometricVerified(true);
        
        // Generate transaction ID with WB- prefix
        const transactionId = `WB-${Math.floor(10000 + Math.random() * 90000)}`;
        
        // Simulate transaction processing
        setTimeout(() => {
          const newBalance = walletBalance - total;
          setWalletTransactionId(transactionId);
          setWalletBalance(newBalance);
          
          // Create payment data for receipt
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
            inviteCode: poolPaymentMode ? inviteCode : undefined,
            qrCodeUrl: poolPaymentMode ? `inbonaire.com/join/${inviteCode}` : undefined,
          };
          
          // Complete the payment
          onPaymentComplete(paymentData);
          setIsProcessing(false);
          
          toast({
            title: "Payment Successful",
            description: `${formatCurrency(total)} paid via inWallet. New balance: ${formatCurrency(newBalance)}`,
            variant: "default"
          });
        }, 1500);
      }, 1500);
      
      return true;
    }
    
    return false;
  };

  // Handle payment submission
  const handleProcessPayment = () => {
    // If contactless payment is selected, the ContactlessPayment component handles it
    if (paymentMethod === 'contactless') {
      // Payment is handled by the ContactlessPayment component
      // This button is disabled when contactless is selected
      return;
    }
    
    // If wallet payment is selected, use wallet payment flow
    if (paymentMethod === 'wallet') {
      if (walletBalance < total) {
        toast({
          title: "Insufficient Wallet Balance",
          description: "Please add funds to your wallet or use another payment method",
          variant: "destructive"
        });
        return;
      }
      
      setIsProcessing(true);
      const processed = handleWalletPayment();
      if (processed) return;
    }
    
    // If using pool payment and all members have paid, process the payment
    if (poolPaymentMode) {
      const unpaidMembers = poolMembers.filter(m => !m.paid);
      if (unpaidMembers.length > 0) {
        toast({
          title: "Pool Payment Incomplete",
          description: `${unpaidMembers.length} member(s) still need to pay their portion`,
          variant: "destructive"
        });
        return;
      }
      
      if (totalPoolContributions < total) {
        toast({
          title: "Insufficient Pool Amount",
          description: `Pool total is ${formatCurrency(totalPoolContributions)}, but bill is ${formatCurrency(total)}`,
          variant: "destructive"
        });
        return;
      }
      
      setIsProcessing(true);
      
      // Simulate payment processing for pool
      setTimeout(() => {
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
          inviteCode
        };

        onPaymentComplete(paymentData);
        setIsProcessing(false);
        
        toast({
          title: "Pool Payment Successful",
          description: `${poolMembers.length} members contributed ${formatCurrency(totalPoolContributions)}`,
          variant: "default"
        });
        
        onClose();
      }, 1500);
      
      return;
    }
    
    // Regular non-pool payment flow
    if (paymentMethod === 'card' && !cardLastFour) {
      toast({
        title: "Card Information Required",
        description: "Please enter the last 4 digits of the card",
        variant: "destructive"
      });
      return;
    }

    if (paymentMethod === 'cash' && (!cashAmount || parseFloat(cashAmount) < total)) {
      toast({
        title: "Invalid Cash Amount",
        description: "Please enter a cash amount that covers the total",
        variant: "destructive"
      });
      return;
    }

    if (emitReceipt && receiptType === 'email' && !receiptEmail) {
      toast({
        title: "Email Required",
        description: "Please enter an email for the receipt",
        variant: "destructive"
      });
      return;
    }

    setIsProcessing(true);

    // Simulate payment processing
    setTimeout(() => {
      const paymentData: PaymentData = {
        paymentMethod,
        orderId: orderInfo?.orderId,
        tableNumber: tableInfo?.tableNumber,
        amount: subtotal,
        tip: tipAmount,
        total,
        timestamp: new Date(),
        receiptType: emitReceipt ? receiptType : 'none',
        receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined
      };

      if (paymentMethod === 'cash') {
        paymentData.change = change;
      }

      if (paymentMethod === 'card') {
        paymentData.cardLastFour = cardLastFour;
      }

      onPaymentComplete(paymentData);
      setIsProcessing(false);
      
      toast({
        title: "Payment Successful",
        description: `$${total.toFixed(2)} paid via ${paymentMethod}`,
        variant: "default"
      });
      
      onClose();
    }, 1500);
  };

  // Format number as currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(amount);
  };

  // Format percentage
  const formatPercentage = (percentage: number) => {
    return `${percentage}%`;
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="text-xl">Process Payment</DialogTitle>
          <DialogDescription>
            {tableInfo 
              ? `Table ${tableInfo.tableNumber} (${tableInfo.numberOfPeople} guests)` 
              : orderInfo?.customerName 
                ? `Order for ${orderInfo.customerName}`
                : `Order ${orderInfo?.orderId}`
            }
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="summary" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="summary">Summary</TabsTrigger>
            <TabsTrigger value="payment">Payment</TabsTrigger>
            <TabsTrigger value="pool">Pool</TabsTrigger>
            <TabsTrigger value="receipt">Receipt</TabsTrigger>
          </TabsList>
          
          {/* Order Summary Tab */}
          <TabsContent value="summary" className="space-y-4 py-4">
            <div className="max-h-64 overflow-y-auto space-y-3">
              {items.map((item) => (
                <div key={item.id} className="flex justify-between items-center">
                  <div className="flex-1">
                    <div className="flex items-center">
                      <span className="font-medium mr-2">{item.quantity}×</span>
                      <span>{item.name}</span>
                    </div>
                    {item.note && (
                      <p className="text-xs text-gray-500 ml-6">{item.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.discount && (
                      <Badge variant="outline" className="text-xs">-{item.discount}%</Badge>
                    )}
                    <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                </div>
              ))}
            </div>
            
            <Separator />
            
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>Tax ({formatPercentage(taxRate * 100)})</span>
                <span>{formatCurrency(tax)}</span>
              </div>
              {serviceFee > 0 && (
                <div className="flex justify-between">
                  <span>Service Fee</span>
                  <span>{formatCurrency(serviceFee)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="flex items-center gap-1">
                  Transaction Fee
                  <span className="text-xs text-muted-foreground">
                    ({paymentMethod === 'cash' ? 'In-person' : 'Online'})
                  </span>
                </span>
                <span>{formatCurrency(transactionFee)}</span>
              </div>
              {tipAmount > 0 && (
                <div className="flex justify-between">
                  <span>Tip {tipPercentage ? `(${formatPercentage(tipPercentage)})` : ''}</span>
                  <span>{formatCurrency(tipAmount)}</span>
                </div>
              )}
            </div>
            
            <Separator />
            
            <div className="flex justify-between font-semibold text-lg">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
            
            {splitBill && (
              <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium">Split {splitParts} ways</p>
                    <p className="text-sm text-gray-500">Per person amount</p>
                  </div>
                  <span className="font-semibold">{formatCurrency(perPersonAmount)}</span>
                </div>
                <div className="flex items-center mt-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="h-8 w-8 rounded-full p-0"
                    onClick={() => setSplitParts(prev => Math.max(2, prev - 1))}
                  >-</Button>
                  <span className="mx-3">{splitParts}</span>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="h-8 w-8 rounded-full p-0"
                    onClick={() => setSplitParts(prev => Math.min(20, prev + 1))}
                  >+</Button>
                </div>
              </div>
            )}
            
            <div className="flex items-center space-x-2 mt-4">
              <Switch 
                id="split-bill" 
                checked={splitBill} 
                onCheckedChange={setSplitBill}
              />
              <Label htmlFor="split-bill" className="cursor-pointer">Split Bill</Label>
            </div>
          </TabsContent>
          
          {/* Payment Method Tab */}
          <TabsContent value="payment" className="space-y-4 py-4">
            <div className="space-y-4">
              <Label className="text-base">Payment Method</Label>
              <RadioGroup 
                value={paymentMethod} 
                onValueChange={setPaymentMethod}
                className="grid grid-cols-2 gap-4"
              >
                <Label
                  htmlFor="contactless-payment"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                    paymentMethod === 'contactless'
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 dark:border-gray-800'
                  } cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-3">
                    <div className="text-primary">
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 8a6 6 0 0 0 -6 -6" />
                        <path d="M18 16a10 10 0 0 0 -10 -10" />
                        <path d="M18 24a14 14 0 0 0 -14 -14" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-medium">Contactless</p>
                      <p className="text-xs text-gray-500">Apple/Google Pay</p>
                    </div>
                  </div>
                  <RadioGroupItem value="contactless" id="contactless-payment" />
                </Label>

                <Label
                  htmlFor="card-payment"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                    paymentMethod === 'card'
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 dark:border-gray-800'
                  } cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-3">
                    <div className="text-primary">{PaymentIcons.card}</div>
                    <div>
                      <p className="font-medium">Card</p>
                      <p className="text-xs text-gray-500">Credit or Debit</p>
                    </div>
                  </div>
                  <RadioGroupItem value="card" id="card-payment" />
                </Label>

                <Label
                  htmlFor="cash-payment"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                    paymentMethod === 'cash'
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 dark:border-gray-800'
                  } cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-3">
                    <div className="text-primary">{PaymentIcons.cash}</div>
                    <div>
                      <p className="font-medium">Cash</p>
                      <p className="text-xs text-gray-500">Physical payment</p>
                    </div>
                  </div>
                  <RadioGroupItem value="cash" id="cash-payment" />
                </Label>

                <Label
                  htmlFor="wallet-payment"
                  className={`flex items-center justify-between p-4 rounded-lg border-2 ${
                    paymentMethod === 'wallet'
                      ? 'border-primary bg-primary/5'
                      : 'border-gray-200 dark:border-gray-800'
                  } cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-3">
                    <div className="text-primary">{PaymentIcons.wallet}</div>
                    <div>
                      <p className="font-medium">inWallet</p>
                      <p className="text-xs text-gray-500">Balance: {formatCurrency(walletBalance)}</p>
                    </div>
                  </div>
                  <RadioGroupItem value="wallet" id="wallet-payment" />
                </Label>
              </RadioGroup>

              {/* Payment method specific inputs */}
              {paymentMethod === 'card' && (
                <div className="space-y-2">
                  <Label htmlFor="card-last-four">Last 4 digits of card</Label>
                  <Input
                    id="card-last-four"
                    placeholder="1234"
                    value={cardLastFour}
                    onChange={(e) => setCardLastFour(e.target.value)}
                    maxLength={4}
                  />
                </div>
              )}

              {paymentMethod === 'cash' && (
                <div className="space-y-2">
                  <Label htmlFor="cash-amount">Cash amount received</Label>
                  <Input
                    id="cash-amount"
                    type="number"
                    placeholder={total.toFixed(2)}
                    value={cashAmount}
                    onChange={(e) => setCashAmount(e.target.value)}
                  />
                  {change > 0 && (
                    <p className="text-sm text-green-600">
                      Change: {formatCurrency(change)}
                    </p>
                  )}
                </div>
              )}

              {paymentMethod === 'contactless' && stripePromise && (
                <div className="space-y-3">
                  <Elements stripe={stripePromise}>
                    <ContactlessPayment
                      amount={total}
                      currency="usd"
                      description={`Order payment - ${orderInfo?.orderId || 'Table ' + tableInfo?.tableNumber || 'New order'}`}
                      orderId={orderInfo?.orderId}
                      onSuccess={(paymentData) => {
                        const completedPayment: PaymentData = {
                          paymentMethod: 'contactless',
                          orderId: orderInfo?.orderId,
                          tableNumber: tableInfo?.tableNumber,
                          amount: subtotal,
                          tip: tipAmount,
                          total,
                          timestamp: new Date(),
                          receiptType: emitReceipt ? receiptType : 'none',
                          receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
                        };
                        onPaymentComplete(completedPayment);
                        onClose();
                      }}
                      onError={(error) => {
                        console.error('Contactless payment error:', error);
                      }}
                    />
                  </Elements>
                </div>
              )}

              {/* Tip Selection */}
              <div className="space-y-3">
                <Label className="text-base">Tip</Label>
                <div className="grid grid-cols-3 gap-2">
                  {tipSuggestions.map((percentage) => (
                    <Button
                      key={percentage}
                      variant={tipPercentage === percentage ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setTipPercentage(percentage);
                        setCustomTipAmount('');
                      }}
                    >
                      {percentage}%
                    </Button>
                  ))}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="custom-tip">Custom tip amount</Label>
                  <Input
                    id="custom-tip"
                    type="number"
                    placeholder="0.00"
                    value={customTipAmount}
                    onChange={(e) => {
                      setCustomTipAmount(e.target.value);
                      setTipPercentage(null);
                    }}
                  />
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Pool Payment Tab */}
          <TabsContent value="pool" className="space-y-4 py-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="text-base">Pool Payment</Label>
                <Switch
                  checked={poolPaymentMode}
                  onCheckedChange={setPoolPaymentMode}
                />
              </div>

              {poolPaymentMode && (
                <>
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-sm">Pool Code: {inviteCode}</CardTitle>
                      <CardDescription>Share this code with others to join the payment pool</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendInvite('chat')}
                        >
                          Send via Chat
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleSendInvite('sms')}
                        >
                          Send via SMS
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  <div className="space-y-3">
                    <Label className="text-base">Pool Members</Label>
                    {poolMembers.map((member, index) => (
                      <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                        <div>
                          <p className="font-medium">{member.name}</p>
                          <p className="text-sm text-gray-500">
                            {formatCurrency(member.contribution)}
                          </p>
                        </div>
                        <Badge variant={member.paid ? "default" : "secondary"}>
                          {member.paid ? "Paid" : "Pending"}
                        </Badge>
                      </div>
                    ))}
                  </div>

                  <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                    <div className="flex justify-between items-center">
                      <span>Pool Total</span>
                      <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span>Remaining</span>
                      <span className="font-medium">{formatCurrency(remainingPoolAmount)}</span>
                    </div>
                    <Progress 
                      value={(totalPoolContributions - remainingPoolAmount) / totalPoolContributions * 100} 
                      className="mt-2"
                    />
                  </div>
                </>
              )}
            </div>
          </TabsContent>

          {/* Receipt Tab */}
          <TabsContent value="receipt" className="space-y-4 py-4">
            <div className="space-y-4">
              <div className="flex items-center space-x-2">
                <Switch
                  id="emit-receipt"
                  checked={emitReceipt}
                  onCheckedChange={setEmitReceipt}
                />
                <Label htmlFor="emit-receipt" className="cursor-pointer">Generate Receipt</Label>
              </div>

              {emitReceipt && (
                <>
                  <div className="space-y-3">
                    <Label className="text-base">Receipt Type</Label>
                    <RadioGroup
                      value={receiptType}
                      onValueChange={(value) => setReceiptType(value as 'email' | 'print')}
                    >
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="print" id="print-receipt" />
                        <Label htmlFor="print-receipt">Print Receipt</Label>
                      </div>
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="email" id="email-receipt" />
                        <Label htmlFor="email-receipt">Email Receipt</Label>
                      </div>
                    </RadioGroup>
                  </div>

                  {receiptType === 'email' && (
                    <div className="space-y-2">
                      <Label htmlFor="receipt-email">Email Address</Label>
                      <Input
                        id="receipt-email"
                        type="email"
                        placeholder="customer@example.com"
                        value={receiptEmail}
                        onChange={(e) => setReceiptEmail(e.target.value)}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          {paymentMethod !== 'contactless' && (
            <Button 
              onClick={handleProcessPayment}
              disabled={isProcessing}
            >
              {isProcessing ? "Processing..." : `Pay ${formatCurrency(total)}`}
            </Button>
          )}
          {paymentMethod === 'contactless' && (
            <p className="text-sm text-muted-foreground px-3">
              Complete payment using the contactless options above
            </p>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}