/**
 * ============================================================================
 * RESTAURANT POS EXPORT - STANDALONE COMPONENT
 * ============================================================================
 * 
 * This is a complete, self-contained Restaurant POS system that can be 
 * copied and integrated into your InBonaire main app.
 * 
 * REQUIREMENTS:
 * - React 18+
 * - Tailwind CSS (with dark mode support)
 * - shadcn/ui components (or equivalent)
 * 
 * REQUIRED SHADCN/UI COMPONENTS:
 * - Button, Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle
 * - Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle
 * - Tabs, TabsContent, TabsList, TabsTrigger
 * - Input, Label, Badge, Separator, ScrollArea
 * - RadioGroup, RadioGroupItem
 * - Switch, Progress
 * 
 * USAGE:
 * import RestaurantPOS from './RestaurantPOSExport';
 * <RestaurantPOS />
 * 
 * ============================================================================
 */

import React, { useState, useEffect } from 'react';

// ============================================================================
// INTERFACES & TYPES
// ============================================================================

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
  orderType?: 'dine-in' | 'takeout' | 'delivery' | 'retail' | 'rental';
}

// ============================================================================
// MOCK DATA
// ============================================================================

const menuItems: MenuItem[] = [
  { 
    id: 1, 
    name: 'Grilled Salmon', 
    price: 24.99, 
    category: 'seafood', 
    description: 'Fresh salmon with lemon butter sauce and seasonal vegetables', 
    imageUrl: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  },
  { 
    id: 2, 
    name: 'Ribeye Steak', 
    price: 29.99, 
    category: 'mains', 
    description: 'Prime cut 10oz ribeye with roasted vegetables and house sauce', 
    imageUrl: 'https://images.unsplash.com/photo-1600891964092-4316c288032e?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  },
  { 
    id: 3, 
    name: 'Caesar Salad', 
    price: 10.99, 
    category: 'starters', 
    description: 'Classic Caesar salad with our signature house dressing and croutons', 
    imageUrl: 'https://images.unsplash.com/photo-1550304943-4f24f54ddde9?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  },
  { 
    id: 4, 
    name: 'Tropical Fruit Platter', 
    price: 12.99, 
    category: 'desserts', 
    description: 'Selection of seasonal tropical fruits with honey yogurt dip', 
    imageUrl: 'https://images.unsplash.com/photo-1478369402113-1fd53f17e8b4?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  },
  { 
    id: 5, 
    name: 'Sparkling Water', 
    price: 3.99, 
    category: 'drinks', 
    description: 'Refreshing sparkling mineral water with lime', 
    imageUrl: 'https://images.unsplash.com/photo-1560526833-af3904596acb?w=500&auto=format',
    syncedFromMainApp: true, 
    lastSyncedAt: new Date()
  },
  { 
    id: 6, 
    name: 'Lobster Bisque', 
    price: 16.99, 
    category: 'starters', 
    description: 'Creamy lobster soup with herb croutons and fresh chives', 
    imageUrl: 'https://images.unsplash.com/photo-1594756202469-9ff9799b2e4e?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  },
  { 
    id: 7, 
    name: 'Bonaire Seafood Pasta', 
    price: 22.99, 
    category: 'mains', 
    description: 'Fresh pasta with local seafood in white wine sauce', 
    imageUrl: 'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=500&auto=format',
    syncedFromMainApp: true,
    lastSyncedAt: new Date()
  }
];

const mockTables: Table[] = [
  { id: 1, tableNumber: '1', capacity: 2, status: 'available' },
  { id: 2, tableNumber: '2', capacity: 4, status: 'occupied' },
  { id: 3, tableNumber: '3', capacity: 6, status: 'reserved' },
  { id: 4, tableNumber: '4', capacity: 4, status: 'available' }
];

const menuCategories = [
  { id: 'starters', name: 'Starters', icon: '🥗' },
  { id: 'mains', name: 'Main Course', icon: '🍽️' },
  { id: 'seafood', name: 'Seafood', icon: '🦞' },
  { id: 'desserts', name: 'Desserts', icon: '🍰' },
  { id: 'drinks', name: 'Drinks', icon: '🍹' },
];

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

const generateInviteCode = (): string => {
  const numbers = Math.floor(1000 + Math.random() * 9000).toString();
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter1 = letters.charAt(Math.floor(Math.random() * letters.length));
  const letter2 = letters.charAt(Math.floor(Math.random() * letters.length));
  return `${numbers}${letter1}${letter2}`;
};

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
};

// Simple toast notification (replace with your own toast system)
const showToast = (title: string, description: string, variant: 'default' | 'destructive' = 'default') => {
  console.log(`[${variant.toUpperCase()}] ${title}: ${description}`);
  // Replace with your toast implementation:
  // toast({ title, description, variant });
};

// ============================================================================
// PAYMENT ICONS
// ============================================================================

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
  taxRate = 0.06,
  tipSuggestions = [15, 18, 20],
  serviceFee = 0,
  isOnlineOrder = false,
  orderType = 'dine-in'
}: PaymentDialogProps) {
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
  const [poolPaymentMode, setPoolPaymentMode] = useState<boolean>(false);
  const [inviteCode, setInviteCode] = useState<string>('');
  const [activeTab, setActiveTab] = useState<string>('summary');
  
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

  const [walletBalance, setWalletBalance] = useState<number>(200);
  const [walletTransactionId, setWalletTransactionId] = useState<string>('');
  const [isBiometricVerified, setIsBiometricVerified] = useState<boolean>(false);
  const [showBiometricPrompt, setShowBiometricPrompt] = useState<boolean>(false);

  const tax = subtotal * taxRate;
  const tipAmount = tipPercentage 
    ? (subtotal * (tipPercentage / 100)) 
    : (customTipAmount ? parseFloat(customTipAmount) : 0);
  
  const transactionFeePercentage = 0.019;
  const transactionFeeFixed = isOnlineOrder ? 0.12 : 0.10;
  const transactionFeeRate = isOnlineOrder ? '1.9% + $0.12' : '1.9% + $0.10';
  const transactionFeePaidBy = isOnlineOrder ? 'consumer' : 'business';
  
  const baseTotal = subtotal + tax + tipAmount + serviceFee;
  const transactionFee = Math.round(((baseTotal * transactionFeePercentage) + transactionFeeFixed) * 100) / 100;
  const total = isOnlineOrder ? Math.round((baseTotal + transactionFee) * 100) / 100 : Math.round(baseTotal * 100) / 100;
  
  const totalPoolContributions = poolMembers.reduce((sum, member) => sum + member.contribution, 0);
  const remainingPoolAmount = poolMembers.filter(m => !m.paid).reduce((sum, member) => sum + member.contribution, 0);
  const perPersonAmount = splitBill ? (total / splitParts) : total;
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
        showToast("Insufficient Wallet Balance", "Please add funds or use another payment method", "destructive");
        return;
      }
      setIsProcessing(true);
      setShowBiometricPrompt(true);
      
      setTimeout(() => {
        setIsBiometricVerified(true);
        const transactionId = `WB-${Math.floor(10000 + Math.random() * 90000)}`;
        
        setTimeout(() => {
          const newBalance = walletBalance - total;
          setWalletTransactionId(transactionId);
          setWalletBalance(newBalance);
          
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
            transactionFee,
            transactionFeeRate,
            transactionFeePaidBy,
          };
          
          onPaymentComplete(paymentData);
          setIsProcessing(false);
          setShowBiometricPrompt(false);
          showToast("Payment Successful", `${formatCurrency(total)} paid via inWallet`);
        }, 1500);
      }, 1500);
      return;
    }

    if (poolPaymentMode) {
      const unpaidMembers = poolMembers.filter(m => !m.paid);
      if (unpaidMembers.length > 0) {
        showToast("Pool Payment Incomplete", `${unpaidMembers.length} member(s) still need to pay`, "destructive");
        return;
      }
      
      if (totalPoolContributions < total) {
        showToast("Insufficient Pool Amount", `Pool total is ${formatCurrency(totalPoolContributions)}, but bill is ${formatCurrency(total)}`, "destructive");
        return;
      }
      
      setIsProcessing(true);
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
          inviteCode,
          transactionFee,
          transactionFeeRate,
          transactionFeePaidBy,
        };
        onPaymentComplete(paymentData);
        setIsProcessing(false);
        showToast("Pool Payment Successful", `${poolMembers.length} members contributed ${formatCurrency(totalPoolContributions)}`);
        onClose();
      }, 1500);
      return;
    }

    if (paymentMethod === 'card' && !cardLastFour) {
      showToast("Card Information Required", "Please enter the last 4 digits of the card", "destructive");
      return;
    }

    if (paymentMethod === 'cash' && (!cashAmount || parseFloat(cashAmount) < total)) {
      showToast("Invalid Cash Amount", "Please enter a cash amount that covers the total", "destructive");
      return;
    }

    if (emitReceipt && receiptType === 'email' && !receiptEmail) {
      showToast("Email Required", "Please enter an email for the receipt", "destructive");
      return;
    }

    setIsProcessing(true);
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
        receiptEmail: emitReceipt && receiptType === 'email' ? receiptEmail : undefined,
        transactionFee,
        transactionFeeRate,
        transactionFeePaidBy,
        change: paymentMethod === 'cash' ? change : undefined,
        cardLastFour: paymentMethod === 'card' ? cardLastFour : undefined,
      };

      onPaymentComplete(paymentData);
      setIsProcessing(false);
      showToast("Payment Successful", `$${total.toFixed(2)} paid via ${paymentMethod}`);
      onClose();
    }, 1500);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-[600px] w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6 border-b">
          <h2 className="text-xl font-semibold">Process Payment</h2>
          <p className="text-sm text-gray-500">
            {tableInfo 
              ? `Table ${tableInfo.tableNumber} (${tableInfo.numberOfPeople} guests)` 
              : orderInfo?.customerName 
                ? `Order for ${orderInfo.customerName}`
                : `Order ${orderInfo?.orderId}`
            }
          </p>
        </div>

        <div className="p-6">
          {/* Tab Navigation */}
          <div className="flex border-b mb-4">
            {['summary', 'payment', 'receipt'].map((tab) => (
              <button
                key={tab}
                className={`px-4 py-2 font-medium capitalize ${
                  activeTab === tab 
                    ? 'border-b-2 border-primary text-primary' 
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Summary Tab */}
          {activeTab === 'summary' && (
            <div className="space-y-4">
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
                    <span className="font-medium">{formatCurrency(item.price * item.quantity)}</span>
                  </div>
                ))}
              </div>
              
              <hr className="border-gray-200 dark:border-gray-700" />
              
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax ({(taxRate * 100).toFixed(0)}%)</span>
                  <span>{formatCurrency(tax)}</span>
                </div>
                {tipAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Tip {tipPercentage ? `(${tipPercentage}%)` : ''}</span>
                    <span>{formatCurrency(tipAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-dashed">
                  <div className="flex flex-col">
                    <span className="text-gray-600 dark:text-gray-400">
                      Transaction Fee ({transactionFeeRate})
                    </span>
                    <span className="text-xs text-gray-500">
                      {isOnlineOrder ? 'Paid by customer (online order)' : 'Paid by business (in-person)'}
                    </span>
                  </div>
                  <span className={isOnlineOrder ? '' : 'text-gray-500'}>{formatCurrency(transactionFee)}</span>
                </div>
              </div>
              
              <hr className="border-gray-200 dark:border-gray-700" />
              
              <div className="flex justify-between font-semibold text-lg">
                <span>Total</span>
                <span>{formatCurrency(total)}</span>
              </div>
              
              {!isOnlineOrder && (
                <div className="bg-amber-50 dark:bg-amber-900/20 p-3 rounded-lg text-sm">
                  <div className="flex items-center gap-2 text-amber-700 dark:text-amber-400">
                    <span className="font-medium">Business Transaction Fee</span>
                  </div>
                  <p className="text-amber-600 dark:text-amber-500 mt-1">
                    A fee of {formatCurrency(transactionFee)} ({transactionFeeRate}) will be charged to your business account.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Payment Tab */}
          {activeTab === 'payment' && (
            <div className="space-y-6">
              {/* Pool Payment Toggle */}
              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div>
                  <p className="font-medium">Pool Payment</p>
                  <p className="text-sm text-gray-500">Split bill among multiple guests</p>
                </div>
                <button
                  className={`w-12 h-6 rounded-full transition-colors ${poolPaymentMode ? 'bg-primary' : 'bg-gray-300'}`}
                  onClick={() => setPoolPaymentMode(!poolPaymentMode)}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transform transition-transform ${poolPaymentMode ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              {!poolPaymentMode && (
                <>
                  {/* Payment Methods */}
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Payment Method</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['card', 'cash', 'qr', 'wallet'] as const).map((method) => (
                        <button
                          key={method}
                          className={`p-4 border rounded-lg flex flex-col items-center gap-2 transition-colors ${
                            paymentMethod === method 
                              ? 'border-primary bg-primary/5' 
                              : 'border-gray-200 dark:border-gray-700 hover:border-primary/50'
                          }`}
                          onClick={() => setPaymentMethod(method)}
                        >
                          {PaymentIcons[method]}
                          <span className="capitalize">{method === 'qr' ? 'QR Code' : method}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Card Payment */}
                  {paymentMethod === 'card' && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Card Last 4 Digits</label>
                      <input
                        type="text"
                        maxLength={4}
                        value={cardLastFour}
                        onChange={(e) => setCardLastFour(e.target.value.replace(/\D/g, ''))}
                        className="w-full p-2 border rounded-md dark:bg-gray-800 dark:border-gray-700"
                        placeholder="1234"
                      />
                    </div>
                  )}

                  {/* Cash Payment */}
                  {paymentMethod === 'cash' && (
                    <div className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-sm font-medium">Cash Amount Received</label>
                        <input
                          type="number"
                          step="0.01"
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          className="w-full p-2 border rounded-md dark:bg-gray-800 dark:border-gray-700"
                          placeholder="0.00"
                        />
                      </div>
                      {change > 0 && (
                        <div className="bg-green-50 dark:bg-green-900/20 p-3 rounded-lg">
                          <p className="text-green-700 dark:text-green-400 font-medium">
                            Change Due: {formatCurrency(change)}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Wallet Payment */}
                  {paymentMethod === 'wallet' && (
                    <div className="border rounded-lg p-4 space-y-3">
                      <div className="flex justify-between items-center">
                        <span>inWallet Balance</span>
                        <span className="font-semibold">{formatCurrency(walletBalance)}</span>
                      </div>
                      {walletBalance < total && (
                        <div className="bg-red-50 dark:bg-red-900/20 p-3 rounded-lg text-sm text-red-600">
                          Insufficient balance. Need {formatCurrency(total - walletBalance)} more.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tip Selection */}
                  <div className="space-y-3">
                    <label className="text-sm font-medium">Add Tip</label>
                    <div className="grid grid-cols-3 gap-2">
                      {tipSuggestions.map((percentage) => (
                        <button
                          key={percentage}
                          className={`p-3 border rounded-lg ${
                            tipPercentage === percentage 
                              ? 'border-primary bg-primary/5' 
                              : 'border-gray-200 dark:border-gray-700'
                          }`}
                          onClick={() => {
                            setTipPercentage(percentage);
                            setCustomTipAmount('');
                          }}
                        >
                          <div className="font-bold">{percentage}%</div>
                          <div className="text-xs text-gray-500">{formatCurrency(subtotal * (percentage / 100))}</div>
                        </button>
                      ))}
                      <button
                        className={`p-3 border rounded-lg ${
                          tipPercentage === 0 
                            ? 'border-primary bg-primary/5' 
                            : 'border-gray-200 dark:border-gray-700'
                        }`}
                        onClick={() => {
                          setTipPercentage(0);
                          setCustomTipAmount('');
                        }}
                      >
                        <div className="font-bold">No Tip</div>
                        <div className="text-xs text-gray-500">$0.00</div>
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Pool Payment Content */}
              {poolPaymentMode && (
                <div className="space-y-4">
                  <div className="border rounded-md">
                    <div className="p-3 bg-gray-50 dark:bg-gray-800 border-b flex justify-between items-center">
                      <h3 className="font-medium">Pool Members</h3>
                      <button
                        className="px-3 py-1 text-sm border rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                        onClick={() => {
                          setPoolMembers([
                            ...poolMembers, 
                            { name: `Guest ${poolMembers.length + 1}`, contribution: 0, paid: false }
                          ]);
                        }}
                      >
                        Add Member
                      </button>
                    </div>
                    <div className="divide-y">
                      {poolMembers.map((member, index) => (
                        <div key={index} className={`p-3 ${member.paid ? 'bg-green-50 dark:bg-green-900/20' : ''}`}>
                          <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                              <input
                                value={member.name}
                                onChange={(e) => {
                                  const newMembers = [...poolMembers];
                                  newMembers[index].name = e.target.value;
                                  setPoolMembers(newMembers);
                                }}
                                className="p-1 border rounded text-sm dark:bg-gray-800 dark:border-gray-700"
                                placeholder="Guest name"
                              />
                              <input
                                type="number"
                                value={member.contribution}
                                onChange={(e) => {
                                  const newMembers = [...poolMembers];
                                  newMembers[index].contribution = parseFloat(e.target.value) || 0;
                                  setPoolMembers(newMembers);
                                }}
                                className="p-1 border rounded text-sm w-20 dark:bg-gray-800 dark:border-gray-700"
                                placeholder="0.00"
                              />
                            </div>
                            <button
                              className="text-gray-400 hover:text-red-500"
                              onClick={() => {
                                const newMembers = [...poolMembers];
                                newMembers.splice(index, 1);
                                setPoolMembers(newMembers);
                              }}
                            >
                              ×
                            </button>
                          </div>
                          
                          {!member.paid && (
                            <div className="flex justify-end gap-2">
                              {['card', 'cash', 'wallet'].map((method) => (
                                <button
                                  key={method}
                                  className="px-2 py-1 text-xs border rounded hover:bg-gray-100 dark:hover:bg-gray-700 capitalize"
                                  onClick={() => {
                                    const newMembers = [...poolMembers];
                                    newMembers[index].paid = true;
                                    newMembers[index].paymentMethod = method;
                                    setPoolMembers(newMembers);
                                    showToast("Payment Received", `${member.name} paid ${formatCurrency(member.contribution)} via ${method}`);
                                  }}
                                >
                                  {method}
                                </button>
                              ))}
                            </div>
                          )}
                          {member.paid && (
                            <span className="text-xs text-green-600">Paid via {member.paymentMethod}</span>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="p-3 bg-gray-50 dark:bg-gray-800 border-t space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>Total Contributed:</span>
                        <span className="font-medium">{formatCurrency(totalPoolContributions)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Bill Total:</span>
                        <span className="font-medium">{formatCurrency(total)}</span>
                      </div>
                      <div className="flex justify-between text-sm font-medium">
                        <span className={totalPoolContributions < total ? 'text-red-500' : 'text-green-500'}>
                          {totalPoolContributions < total ? 'Shortage' : 'Excess'}:
                        </span>
                        <span className={totalPoolContributions < total ? 'text-red-500' : 'text-green-500'}>
                          {formatCurrency(Math.abs(totalPoolContributions - total))}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Invite Code */}
                  <div className="border rounded-lg p-4">
                    <h4 className="font-medium mb-2">Invite to Pool</h4>
                    <div className="flex items-center gap-2">
                      <input
                        value={inviteCode}
                        readOnly
                        className="flex-1 p-2 border rounded font-mono text-lg text-center bg-gray-50 dark:bg-gray-800"
                      />
                      <button
                        className="px-3 py-2 border rounded hover:bg-gray-100 dark:hover:bg-gray-700"
                        onClick={() => {
                          navigator.clipboard.writeText(inviteCode);
                          showToast("Copied", "Invite code copied to clipboard");
                        }}
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Receipt Tab */}
          {activeTab === 'receipt' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">Send Receipt</p>
                  <p className="text-sm text-gray-500">Email or print receipt for customer</p>
                </div>
                <button
                  className={`w-12 h-6 rounded-full transition-colors ${emitReceipt ? 'bg-primary' : 'bg-gray-300'}`}
                  onClick={() => setEmitReceipt(!emitReceipt)}
                >
                  <div className={`w-5 h-5 rounded-full bg-white transform transition-transform ${emitReceipt ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
              </div>

              {emitReceipt && (
                <>
                  <div className="flex gap-2">
                    <button
                      className={`flex-1 p-3 border rounded-lg ${receiptType === 'print' ? 'border-primary bg-primary/5' : ''}`}
                      onClick={() => setReceiptType('print')}
                    >
                      Print Receipt
                    </button>
                    <button
                      className={`flex-1 p-3 border rounded-lg ${receiptType === 'email' ? 'border-primary bg-primary/5' : ''}`}
                      onClick={() => setReceiptType('email')}
                    >
                      Email Receipt
                    </button>
                  </div>

                  {receiptType === 'email' && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium">Email Address</label>
                      <input
                        type="email"
                        value={receiptEmail}
                        onChange={(e) => setReceiptEmail(e.target.value)}
                        className="w-full p-2 border rounded-md dark:bg-gray-800 dark:border-gray-700"
                        placeholder="customer@email.com"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        <div className="p-6 border-t flex gap-3">
          <button
            className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
            onClick={onClose}
            disabled={isProcessing}
          >
            Cancel
          </button>
          <button
            className="flex-1 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
            onClick={handleProcessPayment}
            disabled={isProcessing}
          >
            {isProcessing ? 'Processing...' : `Pay ${formatCurrency(total)}`}
          </button>
        </div>

        {/* Biometric Prompt Overlay */}
        {showBiometricPrompt && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-white dark:bg-gray-900 rounded-lg p-6 max-w-sm w-full mx-4 text-center">
              <div className="h-16 w-16 mx-auto mb-4 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center animate-pulse">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-blue-600">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
                </svg>
              </div>
              <h3 className="text-lg font-semibold">Biometric Verification</h3>
              <p className="text-sm text-gray-500 mt-1">Verifying your identity...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// MAIN RESTAURANT POS COMPONENT
// ============================================================================

export default function RestaurantPOS() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState<'dine-in' | 'delivery' | 'pickup'>('dine-in');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [inviteData, setInviteData] = useState<InviteData | null>(null);
  const [showReservationDialog, setShowReservationDialog] = useState(false);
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
      showToast("Item Added", `${itemQuantity}x ${itemToCustomize.name} added to order`);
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
      showToast("Table Occupied", `Table ${table.tableNumber} is currently occupied.`, "destructive");
      return;
    }
    if (table.status === 'reserved') {
      showToast("Table Reserved", `Table ${table.tableNumber} is currently reserved.`);
    }
    setSelectedTable(table);
    setShowFloorPlanDialog(false);
  };

  const generateInviteCodes = (orderId: string, reservationId?: string) => {
    const qrCode = reservationId 
      ? `inbonaire.com/join/reservation/${reservationId}` 
      : `inbonaire.com/join/order/${orderId}`;
    const inviteCode = generateInviteCode();
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    const newInviteData: InviteData = {
      qrCode,
      inviteCode,
      orderId,
      tableNumber: selectedTable?.tableNumber || '',
      reservationId,
      expiresAt
    };
    setInviteData(newInviteData);
    return newInviteData;
  };

  const handleCreateReservation = () => {
    if (!reservationName || !reservationPhone || !reservationDate || !reservationTime) {
      showToast("Missing Information", "Please fill in all required fields for the reservation.", "destructive");
      return;
    }

    const reservationId = `RES-${Math.floor(1000 + Math.random() * 9000)}`;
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
    showToast("Reservation Created", `Reservation ${reservationId} has been created for ${reservationName}`);
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      showToast("Empty Order", "Please add items to the order before proceeding to checkout.", "destructive");
      return;
    }
    if (orderType === 'dine-in' && !selectedTable) {
      showToast("Table Required", "Please select a table for dine-in orders.", "destructive");
      return;
    }
    if (orderType === 'delivery' && (!customerName || !customerAddress || !customerPhone)) {
      showToast("Customer Information Required", "Please provide customer name, phone, and address for delivery.", "destructive");
      return;
    }
    if (orderType === 'pickup' && (!customerName || !customerPhone)) {
      showToast("Customer Information Required", "Please provide customer name and phone for pickup.", "destructive");
      return;
    }
    setShowPaymentDialog(true);
  };

  const handlePaymentComplete = (paymentData: PaymentData) => {
    const orderId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    if (orderType === 'dine-in' && selectedTable) {
      generateInviteCodes(orderId);
      setShowInviteDialog(true);
    }

    console.log("Order completed:", {
      orderId,
      orderType,
      tableNumber: selectedTable?.tableNumber,
      customerName,
      customerPhone,
      customerAddress,
      items: cart,
      subtotal: calculateSubtotal(),
      payment: paymentData
    });

    showToast("Order Completed", `Order ${orderId} has been processed successfully.`);
    
    if (!showInviteDialog) {
      resetOrder();
    }
  };

  const resetOrder = () => {
    setCart([]);
    setOrderType('dine-in');
    setSelectedTable(null);
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
  };

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Point of Sale</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Process orders and payments</p>
        </div>
        <button
          className="px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
          onClick={() => setShowReservationDialog(true)}
        >
          Create Reservation
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Menu Section */}
        <div className="lg:col-span-2 space-y-4">
          {/* Order Type Selection */}
          <div className="bg-white dark:bg-gray-900 border rounded-lg p-4">
            <div className="flex gap-6">
              {(['dine-in', 'delivery', 'pickup'] as const).map((type) => (
                <label key={type} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="orderType"
                    checked={orderType === type}
                    onChange={() => setOrderType(type)}
                    className="w-4 h-4"
                  />
                  <span className="capitalize">{type}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Customer/Table Info Section */}
          <div className="bg-white dark:bg-gray-900 border rounded-lg p-4">
            {orderType === 'dine-in' ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <h3 className="font-medium">Table Selection</h3>
                  <button
                    className="px-3 py-1 text-sm border rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                    onClick={() => setShowFloorPlanDialog(true)}
                  >
                    Floor Plan
                  </button>
                </div>

                {selectedTable ? (
                  <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-md flex justify-between items-center">
                    <div>
                      <div className="font-medium">Table {selectedTable.tableNumber}</div>
                      <div className="text-sm text-gray-500">Capacity: {selectedTable.capacity}</div>
                    </div>
                    <span className={`px-2 py-1 text-xs rounded ${
                      selectedTable.status === 'available' ? 'bg-green-100 text-green-700' :
                      selectedTable.status === 'reserved' ? 'bg-orange-100 text-orange-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {selectedTable.status}
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {mockTables.map(table => (
                      <button
                        key={table.id}
                        className={`px-3 py-2 border rounded ${
                          table.status === 'occupied' ? 'opacity-50 cursor-not-allowed' :
                          table.status === 'reserved' ? 'border-orange-300 text-orange-700' :
                          'hover:bg-gray-100 dark:hover:bg-gray-800'
                        }`}
                        onClick={() => handleSelectTable(table)}
                        disabled={table.status === 'occupied'}
                      >
                        Table {table.tableNumber}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <h3 className="font-medium">Customer Information</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-sm text-gray-500">Name</label>
                    <input
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full p-2 border rounded dark:bg-gray-800"
                      placeholder="Customer name"
                    />
                  </div>
                  <div>
                    <label className="text-sm text-gray-500">Phone</label>
                    <input
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="w-full p-2 border rounded dark:bg-gray-800"
                      placeholder="Phone number"
                    />
                  </div>
                </div>
                {orderType === 'delivery' && (
                  <div>
                    <label className="text-sm text-gray-500">Delivery Address</label>
                    <input
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      className="w-full p-2 border rounded dark:bg-gray-800"
                      placeholder="Delivery address"
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Menu Items */}
          <div className="bg-white dark:bg-gray-900 border rounded-lg">
            <div className="p-4 border-b">
              <h3 className="font-semibold">Menu Items</h3>
            </div>
            <div className="p-4">
              {/* Categories */}
              <div className="flex flex-wrap gap-2 mb-4 pb-4 border-b sticky top-0 bg-white dark:bg-gray-900">
                <button
                  className={`px-3 py-2 rounded ${activeCategory === 'all' ? 'bg-primary text-white' : 'border hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                  onClick={() => setActiveCategory('all')}
                >
                  All
                </button>
                {menuCategories.map(category => (
                  <button
                    key={category.id}
                    className={`px-3 py-2 rounded flex items-center gap-1 ${activeCategory === category.id ? 'bg-primary text-white' : 'border hover:bg-gray-100 dark:hover:bg-gray-800'}`}
                    onClick={() => setActiveCategory(category.id)}
                  >
                    <span>{category.icon}</span>
                    <span>{category.name}</span>
                  </button>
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
                        <div className="relative h-28 w-full overflow-hidden">
                          <img 
                            src={item.imageUrl} 
                            alt={item.name}
                            className="h-full w-full object-cover"
                          />
                          {item.syncedFromMainApp && (
                            <div className="absolute top-1 right-1 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded">
                              Synced
                            </div>
                          )}
                        </div>
                      )}
                      <div className="p-2">
                        <div className="font-medium text-sm">{item.name}</div>
                        <div className="text-xs text-gray-500 line-clamp-2 h-8">{item.description}</div>
                        <div className="mt-1 font-semibold">${item.price.toFixed(2)}</div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Order Section */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-gray-900 border rounded-lg flex flex-col h-[calc(100vh-220px)]">
            <div className="p-4 border-b">
              <h3 className="font-semibold">Current Order</h3>
              <p className="text-sm text-gray-500">
                {orderType === 'dine-in' 
                  ? selectedTable ? `Table ${selectedTable.tableNumber}` : 'No table selected'
                  : orderType === 'delivery'
                    ? customerName ? `Delivery for ${customerName}` : 'Delivery order'
                    : customerName ? `Pickup for ${customerName}` : 'Pickup order'
                }
              </p>
            </div>

            <div className="flex-1 overflow-auto p-4">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4">
                  <p className="text-gray-500">No items in order</p>
                  <p className="text-sm text-gray-400 mt-1">Select items from the menu</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cart.map((item, index) => (
                    <div key={index} className="flex justify-between items-start pb-3 border-b last:border-0">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <button
                            className="w-7 h-7 border rounded flex items-center justify-center hover:bg-gray-100"
                            onClick={() => updateCartItemQuantity(index, item.quantity - 1)}
                          >
                            -
                          </button>
                          <span className="w-6 text-center">{item.quantity}</span>
                          <button
                            className="w-7 h-7 border rounded flex items-center justify-center hover:bg-gray-100"
                            onClick={() => updateCartItemQuantity(index, item.quantity + 1)}
                          >
                            +
                          </button>
                          <span className="font-medium ml-2">{item.name}</span>
                        </div>
                        {item.notes && (
                          <div className="text-xs text-gray-500 ml-16 mt-1">{item.notes}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="text-right">
                          <div>${(item.price * item.quantity).toFixed(2)}</div>
                          <div className="text-xs text-gray-500">${item.price.toFixed(2)} each</div>
                        </div>
                        <button
                          className="text-gray-400 hover:text-red-500"
                          onClick={() => removeFromCart(index)}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 border-t space-y-3">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>${calculateSubtotal().toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-semibold text-lg">
                <span>Total</span>
                <span>${calculateSubtotal().toFixed(2)}</span>
              </div>
              <button
                className="w-full py-3 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
                disabled={cart.length === 0}
                onClick={handleCheckout}
              >
                Checkout
              </button>
              <button
                className="w-full py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 disabled:opacity-50"
                disabled={cart.length === 0}
                onClick={() => setCart([])}
              >
                Clear Order
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Item Customization Dialog */}
      {showCustomizeDialog && itemToCustomize && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-1">Customize Item</h3>
            <p className="text-gray-500 mb-4">{itemToCustomize.name}</p>
            
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium">Quantity</label>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    className="w-10 h-10 border rounded flex items-center justify-center hover:bg-gray-100"
                    onClick={() => setItemQuantity(Math.max(1, itemQuantity - 1))}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    value={itemQuantity}
                    onChange={(e) => setItemQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-16 p-2 border rounded text-center dark:bg-gray-800"
                  />
                  <button
                    className="w-10 h-10 border rounded flex items-center justify-center hover:bg-gray-100"
                    onClick={() => setItemQuantity(itemQuantity + 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Special Instructions</label>
                <input
                  value={itemNotes}
                  onChange={(e) => setItemNotes(e.target.value)}
                  className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                  placeholder="E.g., No onions, extra sauce, etc."
                />
              </div>

              <div className="text-right text-sm">
                Item total: ${(itemToCustomize.price * itemQuantity).toFixed(2)}
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                className="flex-1 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setShowCustomizeDialog(false)}
              >
                Cancel
              </button>
              <button
                className="flex-1 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                onClick={handleAddCustomizedItem}
              >
                Add to Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floor Plan Dialog */}
      {showFloorPlanDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-lg w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-1">Select a Table</h3>
            <p className="text-gray-500 mb-4">Floor plan view</p>
            
            <div className="border rounded-lg p-4 min-h-[300px] relative bg-gray-50 dark:bg-gray-800">
              <div className="grid grid-cols-2 gap-4">
                {mockTables.map(table => (
                  <div 
                    key={table.id}
                    className={`border-2 rounded-md p-4 flex flex-col items-center justify-center cursor-pointer transition-colors ${
                      table.status === 'available' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' :
                      table.status === 'reserved' ? 'border-orange-500 bg-orange-50 dark:bg-orange-900/20' :
                      'border-red-500 bg-red-50 dark:bg-red-900/20'
                    }`}
                    onClick={() => handleSelectTable(table)}
                  >
                    <div className="font-semibold">Table {table.tableNumber}</div>
                    <div className="text-xs text-gray-600 dark:text-gray-300">
                      {table.status === 'available' ? 'Available' : table.status === 'reserved' ? 'Reserved' : 'Occupied'}
                    </div>
                    <div className="text-xs mt-1 text-gray-600 dark:text-gray-300">{table.capacity} seats</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end mt-4">
              <button
                className="px-4 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setShowFloorPlanDialog(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reservation Dialog */}
      {showReservationDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-lg w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-1">Create Reservation</h3>
            <p className="text-gray-500 mb-4">Fill in the details to create a new reservation</p>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Name *</label>
                  <input
                    value={reservationName}
                    onChange={(e) => setReservationName(e.target.value)}
                    className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                    placeholder="Guest name"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Phone *</label>
                  <input
                    value={reservationPhone}
                    onChange={(e) => setReservationPhone(e.target.value)}
                    className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                    placeholder="Phone number"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Email</label>
                <input
                  type="email"
                  value={reservationEmail}
                  onChange={(e) => setReservationEmail(e.target.value)}
                  className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                  placeholder="Email address (optional)"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Date *</label>
                  <input
                    type="date"
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                  />
                </div>
                <div>
                  <label className="text-sm font-medium">Time *</label>
                  <input
                    type="time"
                    value={reservationTime}
                    onChange={(e) => setReservationTime(e.target.value)}
                    className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                  />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Party Size</label>
                <div className="flex items-center gap-2 mt-1">
                  <button
                    className="w-10 h-10 border rounded flex items-center justify-center hover:bg-gray-100"
                    onClick={() => setReservationPartySize(Math.max(1, reservationPartySize - 1))}
                  >
                    -
                  </button>
                  <span className="w-8 text-center font-medium">{reservationPartySize}</span>
                  <button
                    className="w-10 h-10 border rounded flex items-center justify-center hover:bg-gray-100"
                    onClick={() => setReservationPartySize(reservationPartySize + 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Notes</label>
                <input
                  value={reservationNotes}
                  onChange={(e) => setReservationNotes(e.target.value)}
                  className="w-full p-2 border rounded mt-1 dark:bg-gray-800"
                  placeholder="Special requests, dietary restrictions, etc."
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                className="flex-1 py-2 border rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800"
                onClick={() => setShowReservationDialog(false)}
              >
                Cancel
              </button>
              <button
                className="flex-1 py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
                onClick={handleCreateReservation}
              >
                Create Reservation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Invite Dialog */}
      {showInviteDialog && inviteData && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg shadow-xl max-w-md w-full mx-4 p-6 text-center">
            <h3 className="text-lg font-semibold mb-2">Order Created!</h3>
            <p className="text-gray-500 mb-4">Share this code with guests to join the order</p>
            
            <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 mb-4">
              <div className="text-3xl font-mono font-bold tracking-wider">{inviteData.inviteCode}</div>
              <div className="text-sm text-gray-500 mt-2">
                Table {inviteData.tableNumber} • Expires in 24 hours
              </div>
            </div>

            <button
              className="w-full py-2 bg-primary text-white rounded-lg hover:bg-primary/90"
              onClick={() => {
                setShowInviteDialog(false);
                resetOrder();
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* Payment Dialog */}
      <PaymentDialog
        open={showPaymentDialog}
        onClose={() => setShowPaymentDialog(false)}
        onPaymentComplete={handlePaymentComplete}
        tableInfo={
          orderType === 'dine-in' && selectedTable 
            ? { tableNumber: selectedTable.tableNumber, numberOfPeople: selectedTable.capacity }
            : undefined
        }
        orderInfo={
          orderType !== 'dine-in'
            ? { orderId: `TEMP-${Math.floor(1000 + Math.random() * 9000)}`, customerName: customerName }
            : undefined
        }
        items={cart.map(item => ({
          id: item.id.toString(),
          name: item.name,
          price: item.price,
          quantity: item.quantity,
          note: item.notes
        }))}
        subtotal={calculateSubtotal()}
        taxRate={0.06}
        tipSuggestions={[15, 18, 20]}
      />
    </div>
  );
}
