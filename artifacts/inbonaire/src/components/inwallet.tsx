import React, { useState, useRef, useEffect } from 'react';
import { getUserFriendlyErrorMessage } from "@/lib/error-utils";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useAuth } from '@/hooks/use-auth';
import { CardPaymentForm, type CardPaymentExtra } from '@/components/ui/card-payment-form';
import { run3dsSavedCard } from '@/lib/threeds';
import { ReceiptDrawer } from '@/components/receipt-drawer';
import { 
  CreditCard, 
  Wallet, 
  Receipt, 
  Clock, 
  DollarSign,
  Plus,
  Minus,
  CheckCircle,
  AlertCircle,
  Landmark,
  Calendar,
  ChevronRight,
  Loader2,
  Trash2,
  FileText,
  X,
} from 'lucide-react';

function LinkedBankAccountCard() {
  const { data: linkedBank, isLoading } = useQuery<{ accountHolder: string; last4: string; bankName: string } | null>({
    queryKey: ['/api/wallet/linked-bank'],
    staleTime: 5 * 60 * 1000,
  });

  const [showForm, setShowForm] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [iban, setIban] = useState('');

  const linkMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/wallet/link-bank', { bankName, accountHolder, iban });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to link bank account');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/linked-bank'] });
      setShowForm(false);
      setBankName(''); setAccountHolder(''); setIban('');
      toast({ title: 'Bank account linked', description: 'Your bank account has been connected successfully.' });
    },
    onError: (e: Error) => {
      toast({ title: 'Failed to link account', description: e.message, variant: 'destructive' });
    },
  });

  const unlinkMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('DELETE', '/api/wallet/linked-bank');
      if (!res.ok) throw new Error('Failed to unlink');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/linked-bank'] });
      toast({ title: 'Bank account removed', description: 'Your bank account has been unlinked.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Could not unlink bank account.', variant: 'destructive' });
    },
  });

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Landmark className="w-5 h-5" />
            Linked Bank Account
          </CardTitle>
          <CardDescription>Connect your bank account for faster top-ups</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading bank info…
            </div>
          ) : linkedBank ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Landmark className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{linkedBank.bankName}</p>
                    <p className="text-xs text-muted-foreground">
                      {linkedBank.accountHolder} · •••• {linkedBank.last4}
                    </p>
                  </div>
                </div>
                <CheckCircle className="w-5 h-5 text-green-500" />
              </div>
              <p className="text-xs text-muted-foreground">
                Your bank account is linked and ready for instant top-ups.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="w-full text-destructive hover:text-destructive"
                onClick={() => unlinkMutation.mutate()}
                disabled={unlinkMutation.isPending}
              >
                {unlinkMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                Remove Bank Account
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-lg border border-dashed bg-muted/20">
                <AlertCircle className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                <p className="text-sm text-muted-foreground">
                  No bank account linked. Connect your bank to enable faster top-ups directly from your account.
                </p>
              </div>
              <Button variant="outline" className="w-full" size="sm" onClick={() => setShowForm(true)}>
                <Landmark className="w-4 h-4 mr-2" />
                Connect Bank Account
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Link Bank Account</DialogTitle>
            <DialogDescription>
              Enter your bank details below. Your IBAN is stored securely and only the last 4 digits are displayed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="bank-name">Bank Name</Label>
              <Input
                id="bank-name"
                placeholder="e.g. MCB Bank, Maduro & Curiel's"
                value={bankName}
                onChange={e => setBankName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="account-holder">Account Holder Name</Label>
              <Input
                id="account-holder"
                placeholder="Full name as on bank account"
                value={accountHolder}
                onChange={e => setAccountHolder(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="iban">IBAN / Account Number</Label>
              <Input
                id="iban"
                placeholder="BQ08 INGB 0000 0123 45"
                value={iban}
                onChange={e => setIban(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Only the last 4 digits will be shown after saving.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
            <Button
              onClick={() => linkMutation.mutate()}
              disabled={!bankName || !accountHolder || !iban || linkMutation.isPending}
            >
              {linkMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              Save Bank Account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Interface for cart items
interface CartItem {
  id: number;
  name: string;
  price: number;
  quantity: number;
  notes?: string;
  modifiers?: string[];
}

// Interface for payment data
interface PaymentData {
  amount: number;
  method: 'cash' | 'card' | 'inwallet';
  tip?: number;
  splitWith?: string[];
}

// Interface for payment method
interface PaymentMethod {
  id: number;
  cardBrand: string;
  last4: string;
  isVerified: boolean;
  isDefault: boolean;
  expiryMonth?: number;
  expiryYear?: number;
}

// Interface for auto top-up settings
interface AutoTopUpSettings {
  enabled: boolean;
  amount: number;
  dayOfMonth: number;
}

// Interface for wallet balance
interface WalletBalance {
  available: number;
  pending: number;
}

// Interface for transaction history
interface Transaction {
  id: string;
  type: 'payment' | 'refund' | 'topup' | 'split_payment';
  amount: number;
  description: string;
  date: Date;
  status: 'completed' | 'pending' | 'failed';
  orderId?: number | null;
  restaurant?: string;
}

// Card brand display helper
const getCardBrandDisplay = (brand: string): { name: string; color: string } => {
  const brands: Record<string, { name: string; color: string }> = {
    visa: { name: 'Visa', color: 'bg-blue-100 text-blue-700' },
    mastercard: { name: 'Mastercard', color: 'bg-orange-100 text-orange-700' },
    amex: { name: 'American Express', color: 'bg-green-100 text-green-700' },
    discover: { name: 'Discover', color: 'bg-purple-100 text-purple-700' },
  };
  return brands[brand.toLowerCase()] || { name: brand, color: 'bg-gray-100 text-gray-700' };
};

interface APITransaction {
  id: string;
  type: string;
  amount: number;
  description: string;
  timestamp: string;
  status: string;
  balanceBefore?: number;
  balanceAfter?: number;
  orderId?: number | null;
}

interface InWalletProps {
  onTabChange?: (tab: string) => void;
}

export default function InWallet({ onTabChange }: InWalletProps = {}) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');

  const handleTabChange = (tab: string) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  useEffect(() => {
    onTabChange?.(activeTab);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [showTopUpDialog, setShowTopUpDialog] = useState(false);
  const [showAddPaymentMethodDialog, setShowAddPaymentMethodDialog] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [topUpStep, setTopUpStep] = useState<'amount' | 'method'>('amount');
  const [selectedMethod, setSelectedMethod] = useState<'card' | 'bank' | null>(null);
  const [isWaitingForBank, setIsWaitingForBank] = useState(false);
  const [bankPollSeconds, setBankPollSeconds] = useState(0);

  // Payment method form state
  const [cardNumber, setCardNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [cvv, setCvv] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [isAddingCard, setIsAddingCard] = useState(false);
  
  // Auto top-up state
  const [autoTopUpEnabled, setAutoTopUpEnabled] = useState(false);
  const [autoTopUpAmount, setAutoTopUpAmount] = useState('50');
  const [autoTopUpDay, setAutoTopUpDay] = useState('1');

  // Fetch real wallet balance from API
  const { data: walletBalanceData, isLoading: isLoadingBalance, isError: isBalanceError, refetch: refetchBalance } = useQuery<{
    totalBalance: number;
    availableBalance: number;
    heldAmount: number;
  }>({
    queryKey: ['/api/wallet/balance'],
    staleTime: 5000,
    refetchOnWindowFocus: true,
  });

  // Wallet transaction pagination state
  const [txnOffset, setTxnOffset] = useState(0);
  const TXN_LIMIT = 20;

  // Date filter state — initialised from URL search params so filters survive refresh / are shareable
  const currentYear = new Date().getFullYear();

  const getInitialFilter = (key: string) => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get(key) || '';
    }
    return '';
  };

  const [filterYear, setFilterYear] = useState<string>(() => getInitialFilter('txYear'));
  const [filterMonth, setFilterMonth] = useState<string>(() => getInitialFilter('txMonth'));
  const [filterDay, setFilterDay] = useState<string>(() => getInitialFilter('txDay'));

  // Sync filter state back to URL without triggering a navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sp = new URLSearchParams(window.location.search);
    if (filterYear) sp.set('txYear', filterYear); else sp.delete('txYear');
    if (filterYear && filterMonth) sp.set('txMonth', filterMonth); else sp.delete('txMonth');
    if (filterYear && filterMonth && filterDay) sp.set('txDay', filterDay); else sp.delete('txDay');
    const newSearch = sp.toString();
    const newUrl = newSearch
      ? `${window.location.pathname}?${newSearch}`
      : window.location.pathname;
    window.history.replaceState(null, '', newUrl);
  }, [filterYear, filterMonth, filterDay]);

  // Receipt drawer state
  const [receiptOrderId, setReceiptOrderId] = useState<number | null>(null);
  const [receiptOpen, setReceiptOpen] = useState(false);

  const openReceipt = (orderId: number) => {
    setReceiptOrderId(orderId);
    setReceiptOpen(true);
  };

  // Build query params for date filter
  const dateParams = new URLSearchParams();
  if (filterYear) dateParams.set('year', filterYear);
  if (filterYear && filterMonth) dateParams.set('month', filterMonth);
  if (filterYear && filterMonth && filterDay) dateParams.set('day', filterDay);
  const dateParamStr = dateParams.toString();

  // Reset to page 0 when filters change
  useEffect(() => {
    setTxnOffset(0);
    setAllTransactions([]);
  }, [filterYear, filterMonth, filterDay]);

  // Fetch real wallet transactions from API with pagination
  const { data: transactionResponse, isLoading: isLoadingTransactions, isFetching: isFetchingTransactions } = useQuery<{
    transactions: APITransaction[];
    hasMore: boolean;
    total: number;
  }>({
    queryKey: ['/api/wallet/transactions', user?.id, txnOffset, dateParamStr],
    queryFn: async () => {
      if (!user?.id) return { transactions: [], hasMore: false, total: 0 };
      const qs = new URLSearchParams({ limit: String(TXN_LIMIT), offset: String(txnOffset) });
      if (filterYear) qs.set('year', filterYear);
      if (filterYear && filterMonth) qs.set('month', filterMonth);
      if (filterYear && filterMonth && filterDay) qs.set('day', filterDay);
      const res = await fetch(`/api/wallet/transactions/${user.id}?${qs}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch transactions');
      return res.json();
    },
    enabled: !!user?.id,
    staleTime: 10000
  });

  const [allTransactions, setAllTransactions] = useState<Transaction[]>([]);

  useEffect(() => {
    if (transactionResponse?.transactions) {
      const newTransactions: Transaction[] = transactionResponse.transactions.map((tx) => ({
        id: tx.id,
        type: (tx.type === 'TOPUP' || tx.type === 'TOP_UP' || tx.type === 'CREDIT' || tx.type === 'GIFT_RECEIVED' || tx.type === 'RELEASE') ? 'topup' :
              (tx.type === 'REFUND') ? 'refund' :
              (tx.type === 'PAYMENT' || tx.type === 'PURCHASE' || tx.type === 'DEBIT' || tx.type === 'GIFT_SENT') ? 'payment' :
              (tx.type === 'HOLD' || tx.type === 'TRANSFER') ? 'split_payment' : 'split_payment',
        amount: tx.amount,
        description: tx.description || 'Transaction',
        date: new Date(tx.timestamp),
        status: tx.status?.toLowerCase() as 'completed' | 'pending' | 'failed' || 'completed',
        orderId: tx.orderId ?? null,
      }));

      if (txnOffset === 0) {
        setAllTransactions(newTransactions);
      } else {
        setAllTransactions(prev => {
          const existingIds = new Set(prev.map(t => t.id));
          const uniqueNew = newTransactions.filter(t => !existingIds.has(t.id));
          return [...prev, ...uniqueNew];
        });
      }
    }
  }, [transactionResponse, txnOffset]);

  const handleLoadMore = () => {
    setTxnOffset(prev => prev + TXN_LIMIT);
  };

  const walletBalance: WalletBalance = {
    available: walletBalanceData?.availableBalance ?? 0,
    pending: walletBalanceData?.heldAmount ?? 0,
  };

  // Bank top-up: after redirect back, invalidate queries on window focus
  // so the balance refreshes automatically when the user returns to the tab.
  useEffect(() => {
    if (!isWaitingForBank) return;
    const handleFocus = () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/balance'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
      setIsWaitingForBank(false);
      setBankPollSeconds(0);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') handleFocus();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isWaitingForBank]);

  // Mutation for wallet top-up by card
  const cardTopUpMutation = useMutation({
    mutationFn: async (data: { amount: number; paymentToken: string; saveCard: boolean; billingAddress?: any; payerAuth?: any; binCountry?: string }) => {
      const res = await apiRequest('POST', '/api/wallet/top-up/card', data);
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/balance'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] }); // To update preferredPaymentMethod
      toast({
        title: "Top-up Successful",
        description: `$${data.amount.toFixed(2)} has been added to your wallet.`,
      });
      setShowTopUpDialog(false);
      setTopUpAmount('');
      setTopUpStep('amount');
      setSelectedMethod(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Top-up Failed",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Mutation for wallet top-up by bank
  const bankTopUpMutation = useMutation({
    mutationFn: async (amount: number) => {
      const res = await apiRequest('POST', '/api/wallet/top-up/bank', { amount });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.paymentUrl) {
        setIsWaitingForBank(true);
        window.location.href = data.paymentUrl;
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Bank Top-up Failed",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Handle wallet top-up
  const handleTopUpClick = async () => {
    const amount = parseFloat(topUpAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount to top up",
        variant: "destructive"
      });
      return;
    }

    if (user?.preferredPaymentMethod) {
      if (user.preferredPaymentMethod === 'card') {
        // One-click top-up with saved card — run 3-D Secure on the vault card first.
        try {
          const extra = await run3dsSavedCard(amount);
          cardTopUpMutation.mutate({
            amount,
            paymentToken: 'saved',
            saveCard: false,
            billingAddress: extra.billingAddress,
            payerAuth: extra.payerAuth,
            binCountry: extra.binCountry,
          });
        } catch (err: any) {
          toast({
            title: "Card authentication failed",
            description: err?.message || "Please try again or use a different method.",
            variant: "destructive",
          });
        }
      } else {
        // One-click top-up with bank
        bankTopUpMutation.mutate(amount);
      }
    } else {
      setTopUpStep('method');
    }
  };

  const handleCardToken = (token: string, saveCard: boolean, extra?: CardPaymentExtra) => {
    const amount = parseFloat(topUpAmount);
    cardTopUpMutation.mutate({
      amount,
      paymentToken: token,
      saveCard,
      billingAddress: extra?.billingAddress,
      payerAuth: extra?.payerAuth,
      binCountry: extra?.binCountry,
    });
  };

  // Fetch payment methods
  const { data: paymentMethods = [], isLoading: isLoadingPaymentMethods } = useQuery<PaymentMethod[]>({
    queryKey: ['/api/payment-methods'],
    queryFn: async () => {
      const res = await fetch('/api/payment-methods', { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return data.map((pm: any) => ({
        id: pm.id,
        cardBrand: pm.cardBrand || pm.type || 'card',
        last4: pm.last4 || '****',
        isVerified: pm.isVerified ?? true,
        isDefault: pm.isDefault ?? false,
        expiryMonth: pm.expiryMonth,
        expiryYear: pm.expiryYear
      }));
    },
    enabled: !!user?.id
  });

  // Fetch auto top-up settings
  const { data: autoTopUpSettings } = useQuery<AutoTopUpSettings>({
    queryKey: ['/api/wallet/auto-topup'],
    queryFn: async () => {
      const res = await fetch('/api/wallet/auto-topup', { credentials: 'include' });
      if (!res.ok) return { enabled: false, amount: 50, dayOfMonth: 1 };
      return res.json();
    },
    enabled: !!user?.id
  });

  // Sync auto top-up settings with state
  useEffect(() => {
    if (autoTopUpSettings) {
      setAutoTopUpEnabled(autoTopUpSettings.enabled);
      setAutoTopUpAmount(autoTopUpSettings.amount.toString());
      setAutoTopUpDay(autoTopUpSettings.dayOfMonth.toString());
    }
  }, [autoTopUpSettings]);

  // Mutation for adding payment method
  const addPaymentMethodMutation = useMutation({
    mutationFn: async (data: { cardNumber: string; expiryDate: string; cvv: string; cardholderName: string }) => {
      const res = await apiRequest('POST', '/api/payment-methods', {
        type: 'debit_card',
        cardNumber: data.cardNumber.replace(/\s/g, ''),
        expiryMonth: parseInt(data.expiryDate.split('/')[0]),
        expiryYear: parseInt('20' + data.expiryDate.split('/')[1]),
        cvv: data.cvv,
        cardholderName: data.cardholderName
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/payment-methods'] });
      toast({
        title: "Payment Method Added",
        description: "Your card has been verified and saved successfully.",
        variant: "default"
      });
      setShowAddPaymentMethodDialog(false);
      resetCardForm();
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Add Card",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Mutation for deleting payment method
  const deletePaymentMethodMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/payment-methods/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/payment-methods'] });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({
        title: "Payment Method Removed",
        description: "Your card has been removed successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Remove Card",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Mutation for saving auto top-up settings
  const saveAutoTopUpMutation = useMutation({
    mutationFn: async (settings: AutoTopUpSettings) => {
      const res = await apiRequest('POST', '/api/wallet/auto-topup', settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/auto-topup'] });
      toast({
        title: "Auto Top-Up Saved",
        description: autoTopUpEnabled 
          ? `Your wallet will be topped up with $${autoTopUpAmount} on day ${autoTopUpDay} of each month.`
          : "Auto top-up has been disabled.",
        variant: "default"
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Save Settings",
        description: getUserFriendlyErrorMessage(error),
        variant: "destructive"
      });
    }
  });

  // Reset card form
  const resetCardForm = () => {
    setCardNumber('');
    setExpiryDate('');
    setCvv('');
    setCardholderName('');
    setIsAddingCard(false);
  };

  // Format card number with spaces
  const formatCardNumber = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(.{4})/g, '$1 ').trim();
  };

  // Format expiry date
  const formatExpiryDate = (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length >= 2) {
      return digits.slice(0, 2) + '/' + digits.slice(2);
    }
    return digits;
  };

  // Handle add payment method
  const handleAddPaymentMethod = () => {
    if (!cardNumber || cardNumber.replace(/\s/g, '').length !== 16) {
      toast({ title: "Invalid Card Number", description: "Please enter a valid 16-digit card number", variant: "destructive" });
      return;
    }
    if (!expiryDate || expiryDate.length !== 5) {
      toast({ title: "Invalid Expiry Date", description: "Please enter a valid expiry date (MM/YY)", variant: "destructive" });
      return;
    }
    if (!cvv || cvv.length < 3) {
      toast({ title: "Invalid CVV", description: "Please enter a valid CVV", variant: "destructive" });
      return;
    }
    if (!cardholderName.trim()) {
      toast({ title: "Name Required", description: "Please enter the cardholder name", variant: "destructive" });
      return;
    }

    setIsAddingCard(true);
    addPaymentMethodMutation.mutate({ cardNumber, expiryDate, cvv, cardholderName });
  };

  // Handle auto top-up save
  const handleSaveAutoTopUp = () => {
    const amount = parseFloat(autoTopUpAmount);
    const day = parseInt(autoTopUpDay);
    
    if (autoTopUpEnabled && (isNaN(amount) || amount < 1)) {
      toast({ title: "Invalid Amount", description: "Please enter an amount of at least $1", variant: "destructive" });
      return;
    }

    if (autoTopUpEnabled && paymentMethods.length === 0) {
      toast({ title: "No Payment Method", description: "Please add a card before enabling Auto Top-Up.", variant: "destructive" });
      return;
    }
    
    saveAutoTopUpMutation.mutate({
      enabled: autoTopUpEnabled,
      amount: amount || 50,
      dayOfMonth: day || 1
    });
  };

  const hasMore = allTransactions.length < (transactionResponse?.total ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">inWallet</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage your wallet and payment methods
          </p>
        </div>
        <Button onClick={() => setShowTopUpDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Top Up
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="my_bank">My Bank</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Wallet Balance Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Wallet className="w-5 h-5 mr-2" />
                Wallet Balance
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isBalanceError ? (
                <div className="text-center py-4">
                  <AlertCircle className="w-8 h-8 mx-auto mb-2 text-red-500" />
                  <p className="text-sm text-red-600 mb-3">Failed to load balance</p>
                  <Button variant="outline" size="sm" onClick={() => refetchBalance()}>
                    Retry
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center">
                    <div className="text-2xl font-bold text-green-600">
                      {isLoadingBalance ? '...' : `$${walletBalance.available.toFixed(2)}`}
                    </div>
                    <div className="text-sm text-gray-500">Available</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold text-orange-600">
                      {isLoadingBalance ? '...' : `$${walletBalance.pending.toFixed(2)}`}
                    </div>
                    <div className="text-sm text-gray-500">Pending</div>
                  </div>
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Button 
                className="w-full" 
                onClick={() => setShowTopUpDialog(true)}
              >
                <Plus className="w-4 h-4 mr-2" />
                Top Up Wallet
              </Button>
            </CardFooter>
          </Card>

          {/* Auto Top-Up Quick Status */}
          {autoTopUpEnabled && (
            <Card className="bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border-green-200 dark:border-green-800">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                      <Calendar className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-medium">Auto Top-Up Active</h3>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        ${autoTopUpAmount} on day {autoTopUpDay} of each month
                      </p>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => handleTabChange('my_bank')}>
                    Edit
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Transactions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Receipt className="w-5 h-5 mr-2" />
                Recent Transactions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {allTransactions.slice(0, 3).map((transaction) => (
                  <div key={transaction.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="flex items-center space-x-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                        transaction.type === 'topup' ? 'bg-green-100 text-green-600' :
                        transaction.type === 'payment' || transaction.type === 'split_payment' ? 'bg-red-100 text-red-600' :
                        'bg-blue-100 text-blue-600'
                      }`}>
                        {transaction.type === 'topup' ? <Plus className="w-4 h-4" /> :
                         transaction.type === 'payment' || transaction.type === 'split_payment' ? <Minus className="w-4 h-4" /> :
                         <Receipt className="w-4 h-4" />}
                      </div>
                      <div>
                        <div className="font-medium">{transaction.description}</div>
                        <div className="text-sm text-gray-500">
                          {transaction.date.toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                    <div className={`font-semibold ${
                      transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {transaction.amount > 0 ? '+' : ''}${Math.abs(transaction.amount).toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Transaction History</h2>
            {(filterYear || filterMonth || filterDay) && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-muted-foreground"
                onClick={() => { setFilterYear(''); setFilterMonth(''); setFilterDay(''); }}
              >
                <X className="w-3 h-3 mr-1" />
                Clear filter
              </Button>
            )}
          </div>

          {/* Date filters — year → month → day (each level unlocked by previous) */}
          <div className="flex gap-2">
            <Select value={filterYear} onValueChange={(v) => { setFilterYear(v); setFilterMonth(''); setFilterDay(''); }}>
              <SelectTrigger className="flex-1 h-9 text-sm">
                <SelectValue placeholder="All years" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 5 }, (_, i) => currentYear - i).map(y => (
                  <SelectItem key={y} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterMonth}
              onValueChange={(v) => { setFilterMonth(v); setFilterDay(''); }}
              disabled={!filterYear}
            >
              <SelectTrigger className="flex-1 h-9 text-sm">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {['January','February','March','April','May','June','July','August','September','October','November','December'].map((m, i) => (
                  <SelectItem key={i + 1} value={String(i + 1)}>{m}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={filterDay}
              onValueChange={setFilterDay}
              disabled={!filterYear || !filterMonth}
            >
              <SelectTrigger className="flex-1 h-9 text-sm">
                <SelectValue placeholder="Day" />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 31 }, (_, i) => i + 1).map(d => (
                  <SelectItem key={d} value={String(d)}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            {isLoadingTransactions && txnOffset === 0 ? (
              <div className="flex justify-center py-10">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {allTransactions.map((transaction) => (
                  <Card key={transaction.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start space-x-3 min-w-0">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                            transaction.type === 'topup' ? 'bg-green-100 text-green-600' :
                            transaction.type === 'payment' || transaction.type === 'split_payment' ? 'bg-red-100 text-red-600' :
                            'bg-blue-100 text-blue-600'
                          }`}>
                            {transaction.type === 'topup' ? <Plus className="w-5 h-5" /> :
                             transaction.type === 'payment' || transaction.type === 'split_payment' ? <DollarSign className="w-5 h-5" /> :
                             <Receipt className="w-5 h-5" />}
                          </div>
                          <div className="min-w-0">
                            <div className="font-medium truncate">{transaction.description}</div>
                            <div className="text-sm text-gray-500">
                              {transaction.date.toLocaleDateString(undefined, { dateStyle: 'medium' })}
                              {' · '}
                              {transaction.date.toLocaleTimeString(undefined, { timeStyle: 'short' })}
                            </div>
                            {transaction.orderId && (
                              <button
                                className="mt-1 flex items-center gap-1 text-xs text-primary hover:underline"
                                onClick={() => openReceipt(transaction.orderId!)}
                              >
                                <FileText className="w-3 h-3" />
                                View Receipt
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className={`font-semibold text-base ${
                            transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                          }`}>
                            {transaction.amount > 0 ? '+' : ''}${Math.abs(transaction.amount).toFixed(2)}
                          </div>
                          <Badge
                            variant={
                              transaction.status === 'completed' ? 'default' :
                              transaction.status === 'pending' ? 'secondary' : 'destructive'
                            }
                            className="text-xs mt-1"
                          >
                            {transaction.status}
                          </Badge>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}

                {hasMore && (
                  <div className="flex justify-center py-4">
                    <Button
                      variant="outline"
                      onClick={handleLoadMore}
                      disabled={isFetchingTransactions}
                    >
                      {isFetchingTransactions ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Loading…
                        </>
                      ) : (
                        'Load More'
                      )}
                    </Button>
                  </div>
                )}

                {!isLoadingTransactions && allTransactions.length === 0 && (
                  <div className="text-center py-10 text-gray-500">
                    <Receipt className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">
                      {filterYear ? 'No transactions for this period.' : 'No transactions yet.'}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </TabsContent>

        <TabsContent value="my_bank" className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <Landmark className="w-5 h-5" />
            <h2 className="text-lg font-semibold">My Bank</h2>
          </div>
          
          {/* Payment Methods Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                Payment Methods
              </CardTitle>
              <CardDescription>Your saved debit cards for wallet top-ups and payments</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {isLoadingPaymentMethods ? (
                  <div className="text-center py-4 text-gray-500">Loading payment methods...</div>
                ) : paymentMethods.length === 0 ? (
                  <div className="text-center py-6 text-gray-500">
                    <CreditCard className="w-12 h-12 mx-auto mb-2 opacity-50" />
                    <p>No payment methods saved yet</p>
                    <p className="text-sm">Add a debit card to enable quick payments</p>
                  </div>
                ) : (
                  paymentMethods.map((pm) => {
                    const brandInfo = getCardBrandDisplay(pm.cardBrand);
                    return (
                      <div key={pm.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                        <div className="flex items-center space-x-4">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-gray-700 to-gray-900 flex items-center justify-center">
                            <CreditCard className="w-5 h-5 text-white" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`text-xs font-medium px-2 py-0.5 rounded ${brandInfo.color}`}>
                                {brandInfo.name}
                              </span>
                              <span className="font-medium">•••• {pm.last4}</span>
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              {pm.isVerified ? (
                                <span className="flex items-center text-xs text-green-600">
                                  <CheckCircle className="w-3 h-3 mr-1" />
                                  Verified
                                </span>
                              ) : (
                                <span className="flex items-center text-xs text-orange-600">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  Pending verification
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {pm.isDefault && <Badge variant="secondary">Default</Badge>}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm('Are you sure you want to remove this payment method?')) {
                                deletePaymentMethodMutation.mutate(pm.id);
                              }
                            }}
                            disabled={deletePaymentMethodMutation.isPending}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
                <Button 
                  variant="outline" 
                  className="w-full mt-4"
                  onClick={() => setShowAddPaymentMethodDialog(true)}
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Payment Method
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Linked Bank Account Card */}
          <LinkedBankAccountCard />

          {/* Auto Top-Up Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Auto Top-Up
              </CardTitle>
              <CardDescription>Schedule automatic monthly top-ups for your wallet</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <Label htmlFor="auto-topup-switch" className="text-base font-medium">Enable Auto Top-Up</Label>
                    <p className="text-sm text-gray-500">Automatically add funds on a schedule</p>
                  </div>
                  <Switch
                    id="auto-topup-switch"
                    checked={autoTopUpEnabled}
                    onCheckedChange={setAutoTopUpEnabled}
                  />
                </div>
                
                {autoTopUpEnabled && (
                  <div className="space-y-4 pt-4 border-t">
                    <div>
                      <Label htmlFor="auto-topup-amount">Top-Up Amount (USD)</Label>
                      <div className="flex items-center mt-2">
                        <span className="text-lg font-medium mr-2">$</span>
                        <Input 
                          id="auto-topup-amount"
                          type="number"
                          min="1"
                          value={autoTopUpAmount}
                          onChange={(e) => setAutoTopUpAmount(e.target.value)}
                          placeholder="50"
                          className="max-w-[120px]"
                        />
                      </div>
                    </div>
                    
                    <div>
                      <Label htmlFor="auto-topup-day">Day of Month</Label>
                      <Select value={autoTopUpDay} onValueChange={setAutoTopUpDay}>
                        <SelectTrigger className="w-full mt-2">
                          <SelectValue placeholder="Select day" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                            <SelectItem key={day} value={day.toString()}>
                              {day === 1 ? '1st' : day === 2 ? '2nd' : day === 3 ? '3rd' : `${day}th`} of each month
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-gray-500 mt-1">Days 29-31 are not available to ensure compatibility with all months</p>
                    </div>
                  </div>
                )}
                
                <Button 
                  onClick={handleSaveAutoTopUp} 
                  className="w-full"
                  disabled={saveAutoTopUpMutation.isPending}
                >
                  {saveAutoTopUpMutation.isPending ? 'Saving...' : 'Save Auto Top-Up Settings'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Top-up Dialog */}
      <Dialog open={showTopUpDialog} onOpenChange={(open) => {
        setShowTopUpDialog(open);
        if (!open) {
          setTopUpStep('amount');
          setSelectedMethod(null);
          setIsWaitingForBank(false);
        }
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Top Up Wallet</DialogTitle>
            <DialogDescription>
              {topUpStep === 'amount' 
                ? "Enter the amount you'd like to add to your wallet." 
                : "How would you like to pay securely?"}
            </DialogDescription>
          </DialogHeader>

          {isWaitingForBank ? (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <Loader2 className="w-12 h-12 animate-spin text-primary" />
              <div className="text-center">
                <h3 className="font-semibold text-lg">Waiting for bank confirmation...</h3>
                <p className="text-sm text-muted-foreground">Please complete the payment in your banking app.</p>
                {bankPollSeconds >= 60 && (
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="mt-4"
                    onClick={() => {
                      queryClient.invalidateQueries({ queryKey: ['/api/wallet/balance'] });
                      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
                      toast({ title: "Checking status", description: "Verifying your transaction with the bank..." });
                    }}
                  >
                    Check manually
                  </Button>
                )}
              </div>
            </div>
          ) : topUpStep === 'amount' ? (
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="topup-amount">Amount ($)</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                  <Input
                    id="topup-amount"
                    type="number"
                    placeholder="0.00"
                    className="pl-10"
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                {[25, 50, 100].map((amount) => (
                  <Button
                    key={amount}
                    variant="outline"
                    size="sm"
                    onClick={() => setTopUpAmount(amount.toString())}
                  >
                    ${amount}
                  </Button>
                ))}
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
                onClick={handleTopUpClick}
                disabled={cardTopUpMutation.isPending || bankTopUpMutation.isPending}
              >
                {cardTopUpMutation.isPending || bankTopUpMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                {user?.preferredPaymentMethod 
                  ? `Top Up $${topUpAmount || '0'} by ${user.preferredPaymentMethod === 'card' ? 'Card' : 'Local Bank'}`
                  : "Next"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4 py-4">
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
                      bankTopUpMutation.mutate(parseFloat(topUpAmount));
                    }}
                  >
                    <Landmark className="w-6 h-6" />
                    <span className="font-semibold">Pay by Local Bank</span>
                  </Button>
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    Your choice is saved for future top-ups. You can change it anytime.
                  </p>
                </div>
              ) : selectedMethod === 'card' ? (
                <CardPaymentForm 
                  onToken={handleCardToken} 
                  amount={parseFloat(topUpAmount) || undefined}
                  buttonLabel={`Top Up $${topUpAmount} Securely`}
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
        </DialogContent>
      </Dialog>

      {/* Add Payment Method Dialog */}
      <Dialog open={showAddPaymentMethodDialog} onOpenChange={(open) => {
        setShowAddPaymentMethodDialog(open);
        if (!open) resetCardForm();
      }}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Add Payment Method</DialogTitle>
            <DialogDescription>
              Enter your debit card details. Your card will be verified securely.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="card-number">Card Number</Label>
              <Input
                id="card-number"
                placeholder="1234 5678 9012 3456"
                value={cardNumber}
                onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                maxLength={19}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="expiry">Expiration Date</Label>
                <Input
                  id="expiry"
                  placeholder="MM/YY"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(formatExpiryDate(e.target.value))}
                  maxLength={5}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="cvv">CVV</Label>
                <Input
                  id="cvv"
                  placeholder="123"
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  maxLength={4}
                  type="password"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cardholder">Cardholder Name</Label>
              <Input
                id="cardholder"
                placeholder="John Doe"
                value={cardholderName}
                onChange={(e) => setCardholderName(e.target.value)}
              />
            </div>
            <p className="text-xs text-gray-500 flex items-center gap-1">
              <CheckCircle className="w-3 h-3 text-green-500" />
              Your card details are encrypted and securely processed
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPaymentMethodDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleAddPaymentMethod}
              disabled={isAddingCard || addPaymentMethodMutation.isPending}
            >
              {isAddingCard || addPaymentMethodMutation.isPending ? 'Verifying...' : 'Add Card'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Receipt Drawer */}
      <ReceiptDrawer
        orderId={receiptOrderId}
        open={receiptOpen}
        onClose={() => setReceiptOpen(false)}
      />
    </div>
  );
}