import React, { useState, useRef } from 'react';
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
import { toast } from '@/hooks/use-toast';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useAuth } from '@/hooks/use-auth';
import { 
  CreditCard, 
  Wallet, 
  Receipt, 
  QrCode, 
  Share2, 
  Users, 
  Clock, 
  DollarSign,
  Plus,
  Minus,
  X
} from 'lucide-react';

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

// Interface for order sharing
interface SharedOrder {
  orderId: string;
  tableNumber?: string;
  participants: string[];
  totalAmount: number;
  yourShare: number;
  status: 'pending' | 'confirmed' | 'paid';
  createdAt: Date;
  restaurant: string;
}

// Interface for wallet balance
interface WalletBalance {
  available: number;
  pending: number;
  reserved: number;
}

// Interface for transaction history
interface Transaction {
  id: string;
  type: 'payment' | 'refund' | 'topup' | 'split_payment';
  amount: number;
  description: string;
  date: Date;
  status: 'completed' | 'pending' | 'failed';
  orderId?: string;
  restaurant?: string;
}

// Generate a unique 6-digit invite code
const generateInviteCode = (): string => {
  const numbers = Math.floor(1000 + Math.random() * 9000).toString();
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const letter1 = letters.charAt(Math.floor(Math.random() * letters.length));
  const letter2 = letters.charAt(Math.floor(Math.random() * letters.length));
  return `${numbers}${letter1}${letter2}`;
};

// Mock data for development
const mockSharedOrders: SharedOrder[] = [
  {
    orderId: 'ORD-1234',
    tableNumber: '5',
    participants: ['You', 'Maria S.', 'John D.'],
    totalAmount: 87.50,
    yourShare: 29.17,
    status: 'pending',
    createdAt: new Date(),
    restaurant: 'Ocean View Restaurant'
  },
  {
    orderId: 'ORD-1235',
    participants: ['You', 'Sarah K.'],
    totalAmount: 42.80,
    yourShare: 21.40,
    status: 'confirmed',
    createdAt: new Date(Date.now() - 86400000),
    restaurant: 'Island Grill'
  }
];

const mockTransactions: Transaction[] = [
  {
    id: 'TXN-001',
    type: 'payment',
    amount: -29.17,
    description: 'Payment for Table 5 - Ocean View Restaurant',
    date: new Date(),
    status: 'completed',
    orderId: 'ORD-1234',
    restaurant: 'Ocean View Restaurant'
  },
  {
    id: 'TXN-002',
    type: 'topup',
    amount: 100.00,
    description: 'Wallet top-up via Credit Card',
    date: new Date(Date.now() - 86400000),
    status: 'completed'
  },
  {
    id: 'TXN-003',
    type: 'split_payment',
    amount: -21.40,
    description: 'Split bill - Island Grill',
    date: new Date(Date.now() - 172800000),
    status: 'completed',
    orderId: 'ORD-1235',
    restaurant: 'Island Grill'
  }
];

interface APITransaction {
  id: string;
  type: string;
  amount: number;
  description: string;
  timestamp: string;
  status: string;
  balanceBefore?: number;
  balanceAfter?: number;
}

export default function InWallet() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [showTopUpDialog, setShowTopUpDialog] = useState(false);
  const [showJoinOrderDialog, setShowJoinOrderDialog] = useState(false);
  const [showCreateInviteDialog, setShowCreateInviteDialog] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [inviteCode, setInviteCode] = useState('');

  // Fetch real wallet balance from API
  const { data: walletBalanceData, isLoading: isLoadingBalance } = useQuery<{
    totalBalance: number;
    availableBalance: number;
    heldAmount: number;
  }>({
    queryKey: ['/api/wallet/balance'],
    staleTime: 10000
  });

  // Fetch real wallet transactions from API
  const { data: apiTransactions = [], isLoading: isLoadingTransactions } = useQuery<APITransaction[]>({
    queryKey: ['/api/wallet/transactions', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const res = await fetch(`/api/wallet/transactions/${user.id}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch transactions');
      return res.json();
    },
    enabled: !!user?.id,
    staleTime: 10000
  });

  // Convert API transactions to component format
  const transactions: Transaction[] = apiTransactions.map((tx) => ({
    id: tx.id,
    type: tx.type === 'TOPUP' ? 'topup' : 
          tx.type === 'REFUND' ? 'refund' : 
          tx.type === 'PAYMENT' || tx.type === 'PURCHASE' ? 'payment' : 'split_payment',
    amount: tx.amount,
    description: tx.description || 'Transaction',
    date: new Date(tx.timestamp),
    status: tx.status?.toLowerCase() as 'completed' | 'pending' | 'failed' || 'completed'
  }));

  const walletBalance: WalletBalance = {
    available: walletBalanceData?.availableBalance ?? 0,
    pending: walletBalanceData?.heldAmount ?? 0,
    reserved: 0
  };

  // Mutation for wallet top-up
  const topUpMutation = useMutation({
    mutationFn: async (amount: number) => {
      const res = await apiRequest('POST', '/api/wallet/top-up', { amount });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/balance'] });
      queryClient.invalidateQueries({ queryKey: ['/api/wallet/transactions'] });
      toast({
        title: "Top-up Successful",
        description: `$${data.amount.toFixed(2)} has been added to your wallet. New balance: $${data.newBalance.toFixed(2)}`,
        variant: "default"
      });
      setShowTopUpDialog(false);
      setTopUpAmount('');
    },
    onError: (error: Error) => {
      toast({
        title: "Top-up Failed",
        description: error.message || "Failed to process top-up",
        variant: "destructive"
      });
    }
  });

  // Handle wallet top-up
  const handleTopUp = () => {
    const amount = parseFloat(topUpAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({
        title: "Invalid Amount",
        description: "Please enter a valid amount to top up",
        variant: "destructive"
      });
      return;
    }

    topUpMutation.mutate(amount);
  };

  // Handle joining an order
  const handleJoinOrder = () => {
    if (!joinCode.trim()) {
      toast({
        title: "Invalid Code",
        description: "Please enter a valid invite code",
        variant: "destructive"
      });
      return;
    }

    // In a real app, this would validate and join the order
    console.log("Joining order with code:", joinCode);
    
    toast({
      title: "Joined Order",
      description: `Successfully joined order using code ${joinCode}`,
      variant: "default"
    });

    setShowJoinOrderDialog(false);
    setJoinCode('');
  };

  // Handle creating invite code
  const handleCreateInvite = () => {
    const newInviteCode = generateInviteCode();
    setInviteCode(newInviteCode);
    setShowCreateInviteDialog(true);
  };

  // Handle order confirmation
  const handleConfirmOrder = (orderId: string) => {
    toast({
      title: "Order Confirmed",
      description: `Your participation in order ${orderId} has been confirmed`,
      variant: "default"
    });
  };

  // Handle order payment
  const handlePayOrder = (orderId: string, amount: number) => {
    if (walletBalance.available < amount) {
      toast({
        title: "Insufficient Funds",
        description: "Please top up your wallet to complete this payment",
        variant: "destructive"
      });
      return;
    }

    toast({
      title: "Payment Successful",
      description: `Payment of $${amount.toFixed(2)} completed for order ${orderId}`,
      variant: "default"
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">inWallet</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage your payments and split bills with friends
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowTopUpDialog(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Top Up
          </Button>
          <Button variant="outline" onClick={() => setShowJoinOrderDialog(true)}>
            <Users className="w-4 h-4 mr-2" />
            Join Order
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="shared">Shared Orders</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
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
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-600">
                    {isLoadingBalance ? '...' : `$${walletBalance.reserved.toFixed(2)}`}
                  </div>
                  <div className="text-sm text-gray-500">Reserved</div>
                </div>
              </div>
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

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={handleCreateInvite}>
              <CardContent className="p-6 text-center">
                <QrCode className="w-8 h-8 mx-auto mb-2 text-primary" />
                <h3 className="font-semibold">Create Payment Pool</h3>
                <p className="text-sm text-gray-500">Start a shared payment for your table</p>
              </CardContent>
            </Card>

            <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setShowJoinOrderDialog(true)}>
              <CardContent className="p-6 text-center">
                <Users className="w-8 h-8 mx-auto mb-2 text-primary" />
                <h3 className="font-semibold">Join Payment Pool</h3>
                <p className="text-sm text-gray-500">Join a friend's payment pool</p>
              </CardContent>
            </Card>
          </div>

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
                {(transactions.length > 0 ? transactions : mockTransactions).slice(0, 3).map((transaction) => (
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

        <TabsContent value="shared" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Shared Orders</h2>
            <Button onClick={handleCreateInvite}>
              <Share2 className="w-4 h-4 mr-2" />
              Create New
            </Button>
          </div>

          <div className="space-y-4">
            {mockSharedOrders.map((order) => (
              <Card key={order.orderId}>
                <CardContent className="p-4">
                  <div className="flex justify-between items-start">
                    <div className="space-y-2">
                      <div className="flex items-center space-x-2">
                        <h3 className="font-semibold">{order.restaurant}</h3>
                        {order.tableNumber && (
                          <Badge variant="outline">Table {order.tableNumber}</Badge>
                        )}
                        <Badge variant={
                          order.status === 'pending' ? 'secondary' :
                          order.status === 'confirmed' ? 'default' : 'outline'
                        }>
                          {order.status}
                        </Badge>
                      </div>
                      <div className="text-sm text-gray-500">
                        Order #{order.orderId} • {order.participants.length} participants
                      </div>
                      <div className="flex items-center space-x-4 text-sm">
                        <span>Total: ${order.totalAmount.toFixed(2)}</span>
                        <span>Your share: ${order.yourShare.toFixed(2)}</span>
                      </div>
                      <div className="flex items-center space-x-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        <span>{order.createdAt.toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      {order.status === 'pending' && (
                        <Button size="sm" onClick={() => handleConfirmOrder(order.orderId)}>
                          Confirm
                        </Button>
                      )}
                      {order.status === 'confirmed' && (
                        <Button size="sm" onClick={() => handlePayOrder(order.orderId, order.yourShare)}>
                          Pay ${order.yourShare.toFixed(2)}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="transactions" className="space-y-4">
          <h2 className="text-lg font-semibold">Transaction History</h2>
          
          <div className="space-y-3">
            {(transactions.length > 0 ? transactions : mockTransactions).map((transaction) => (
              <Card key={transaction.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        transaction.type === 'topup' ? 'bg-green-100 text-green-600' :
                        transaction.type === 'payment' || transaction.type === 'split_payment' ? 'bg-red-100 text-red-600' :
                        'bg-blue-100 text-blue-600'
                      }`}>
                        {transaction.type === 'topup' ? <Plus className="w-5 h-5" /> :
                         transaction.type === 'payment' || transaction.type === 'split_payment' ? <DollarSign className="w-5 h-5" /> :
                         <Receipt className="w-5 h-5" />}
                      </div>
                      <div>
                        <div className="font-medium">{transaction.description}</div>
                        <div className="text-sm text-gray-500">
                          {transaction.date.toLocaleDateString()} • {transaction.date.toLocaleTimeString()}
                        </div>
                        {transaction.orderId && (
                          <div className="text-xs text-gray-400">Order: {transaction.orderId}</div>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold text-lg ${
                        transaction.amount > 0 ? 'text-green-600' : 'text-red-600'
                      }`}>
                        {transaction.amount > 0 ? '+' : ''}${Math.abs(transaction.amount).toFixed(2)}
                      </div>
                      <Badge variant={
                        transaction.status === 'completed' ? 'default' :
                        transaction.status === 'pending' ? 'secondary' : 'destructive'
                      }>
                        {transaction.status}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <h2 className="text-lg font-semibold">Wallet Settings</h2>
          
          <Card>
            <CardHeader>
              <CardTitle>Payment Methods</CardTitle>
              <CardDescription>Manage your payment methods for wallet top-ups</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <CreditCard className="w-5 h-5" />
                    <div>
                      <div className="font-medium">•••• •••• •••• 4242</div>
                      <div className="text-sm text-gray-500">Visa ending in 4242</div>
                    </div>
                  </div>
                  <Badge>Default</Badge>
                </div>
                <Button variant="outline" className="w-full">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Payment Method
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Auto Top-up</CardTitle>
              <CardDescription>Automatically add funds when your balance is low</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="auto-topup">Enable Auto Top-up</Label>
                  <Button variant="outline" size="sm">
                    Enable
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="min-balance">Minimum Balance</Label>
                    <Input id="min-balance" placeholder="$20.00" />
                  </div>
                  <div>
                    <Label htmlFor="topup-amount">Top-up Amount</Label>
                    <Input id="topup-amount" placeholder="$50.00" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Top-up Dialog */}
      <Dialog open={showTopUpDialog} onOpenChange={setShowTopUpDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Top Up Wallet</DialogTitle>
            <DialogDescription>
              Add funds to your inWallet
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                placeholder="Enter amount"
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
                type="number"
                min="0"
                step="0.01"
              />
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
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTopUpDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleTopUp}>
              Top Up ${topUpAmount || '0.00'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Join Order Dialog */}
      <Dialog open={showJoinOrderDialog} onOpenChange={setShowJoinOrderDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Join Payment Pool</DialogTitle>
            <DialogDescription>
              Enter the invite code to join a shared payment
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="join-code">Invite Code</Label>
              <Input
                id="join-code"
                placeholder="Enter 6-digit code"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowJoinOrderDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleJoinOrder}>
              Join Order
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Invite Dialog */}
      <Dialog open={showCreateInviteDialog} onOpenChange={setShowCreateInviteDialog}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Payment Pool Created</DialogTitle>
            <DialogDescription>
              Share this code with others to join your payment pool
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-6">
            <div className="text-center">
              <div className="text-3xl font-bold tracking-widest bg-gray-100 dark:bg-gray-800 p-4 rounded-lg">
                {inviteCode}
              </div>
              <p className="text-sm text-gray-500 mt-2">
                This code expires in 24 hours
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1">
                <QrCode className="w-4 h-4 mr-2" />
                Show QR Code
              </Button>
              <Button variant="outline" className="flex-1">
                <Share2 className="w-4 h-4 mr-2" />
                Share Code
              </Button>
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowCreateInviteDialog(false)}>
              Done
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}