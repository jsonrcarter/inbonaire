import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Wallet, 
  CreditCard, 
  Users, 
  Receipt, 
  ShoppingCart,
  Clock,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import { PaymentDialog } from "@/components/payment-dialog";
import { OrderDialog } from "@/components/order-dialog";
import { WalletIntegration } from "@/components/wallet-integration";
import { useToast } from "@/hooks/use-toast";

export default function PaymentDemoPage() {
  const { toast } = useToast();
  
  // Dialog states
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showOrderDialog, setShowOrderDialog] = useState(false);
  const [showWalletDialog, setShowWalletDialog] = useState(false);
  
  // Demo order data
  const demoOrderItems = [
    {
      id: "1",
      name: "Grilled Fish of the Day",
      price: 28.50,
      quantity: 1,
      note: "Medium rare, no onions"
    },
    {
      id: "2", 
      name: "Caribbean Lobster Tail",
      price: 42.00,
      quantity: 1,
      note: ""
    },
    {
      id: "3",
      name: "Island Chicken Curry",
      price: 22.00,
      quantity: 2,
      note: "Extra spicy"
    }
  ];

  const subtotal = demoOrderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  // Handle payment completion
  const handlePaymentComplete = (paymentData: any) => {
    toast({
      title: "Payment Processed Successfully",
      description: `Order paid via ${paymentData.paymentMethod} - Total: $${paymentData.total.toFixed(2)}`,
    });
    setShowPaymentDialog(false);
  };

  // Demo features data
  const paymentFeatures = [
    {
      title: "Multiple Payment Methods",
      description: "Support for cards, cash, digital wallet, and QR codes",
      icon: <CreditCard className="w-6 h-6" />,
      status: "Active",
      action: () => setShowPaymentDialog(true)
    },
    {
      title: "Pool Payments",
      description: "Split bills among multiple people with real-time synchronization",
      icon: <Users className="w-6 h-6" />,
      status: "Active", 
      action: () => setShowPaymentDialog(true)
    },
    {
      title: "Digital Wallet Integration", 
      description: "inWallet with biometric security and instant transfers",
      icon: <Wallet className="w-6 h-6" />,
      status: "Active",
      action: () => setShowWalletDialog(true)
    },
    {
      title: "Comprehensive Ordering",
      description: "Full menu system with modifiers, group orders, and real-time tracking",
      icon: <ShoppingCart className="w-6 h-6" />,
      status: "Active", 
      action: () => setShowOrderDialog(true)
    },
    {
      title: "Receipt Management",
      description: "Email and print receipts with detailed transaction records", 
      icon: <Receipt className="w-6 h-6" />,
      status: "Active",
      action: () => setShowPaymentDialog(true)
    },
    {
      title: "Real-time Synchronization",
      description: "WebSocket-powered live updates for orders and payments",
      icon: <Clock className="w-6 h-6" />,
      status: "Active",
      action: () => {
        toast({
          title: "Real-time System Active", 
          description: "WebSocket connection established for live updates",
        });
      }
    }
  ];

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'Active':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'Pending':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      default:
        return <AlertCircle className="w-4 h-4 text-red-500" />;
    }
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold mb-2">Comprehensive Payment & Ordering System</h1>
          <p className="text-gray-600 mb-4">
            Complete integration of payment processing, digital wallet, and ordering functionality
          </p>
          <div className="flex justify-center gap-2">
            <Badge variant="default">Live System</Badge>
            <Badge variant="secondary">Real-time Updates</Badge>
            <Badge variant="outline">Pool Payments</Badge>
          </div>
        </div>

        {/* System Overview */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-500" />
              System Status
            </CardTitle>
            <CardDescription>
              All payment and ordering systems are operational and ready for use
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <div className="text-2xl font-bold text-green-600">$114.50</div>
                <div className="text-sm text-gray-600">Demo Order Total</div>
              </div>
              <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <div className="text-2xl font-bold text-blue-600">$200.00</div>
                <div className="text-sm text-gray-600">Wallet Balance</div>
              </div>
              <div className="text-center p-4 bg-purple-50 dark:bg-purple-900/20 rounded-lg">
                <div className="text-2xl font-bold text-purple-600">3</div>
                <div className="text-sm text-gray-600">Payment Methods</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {paymentFeatures.map((feature, index) => (
            <Card key={index} className="hover:shadow-lg transition-shadow cursor-pointer">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg text-primary">
                      {feature.icon}
                    </div>
                    <div>
                      <CardTitle className="text-lg">{feature.title}</CardTitle>
                    </div>
                  </div>
                  {getStatusIcon(feature.status)}
                </div>
                <CardDescription>{feature.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button 
                  onClick={feature.action}
                  className="w-full"
                  variant="outline"
                >
                  Demo Feature
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle>Quick Demo Actions</CardTitle>
            <CardDescription>
              Try out the comprehensive payment and ordering system features
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Button 
                onClick={() => setShowOrderDialog(true)}
                className="h-16 flex flex-col gap-1"
              >
                <ShoppingCart className="w-5 h-5" />
                <span className="text-sm">Start Order</span>
              </Button>
              
              <Button 
                onClick={() => setShowPaymentDialog(true)}
                variant="outline"
                className="h-16 flex flex-col gap-1"
              >
                <CreditCard className="w-5 h-5" />
                <span className="text-sm">Process Payment</span>
              </Button>
              
              <Button 
                onClick={() => setShowWalletDialog(true)}
                variant="outline"
                className="h-16 flex flex-col gap-1"
              >
                <Wallet className="w-5 h-5" />
                <span className="text-sm">Open Wallet</span>
              </Button>
              
              <Button 
                onClick={() => {
                  setShowPaymentDialog(true);
                  toast({
                    title: "Pool Payment Demo",
                    description: "Demonstrating split bill functionality",
                  });
                }}
                variant="outline"
                className="h-16 flex flex-col gap-1"
              >
                <Users className="w-5 h-5" />
                <span className="text-sm">Pool Payment</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Integration Info */}
        <div className="mt-8 text-center text-sm text-gray-600">
          <p>
            This comprehensive system integrates seamlessly with the existing inBonaire platform,
            providing advanced payment processing, digital wallet functionality, and real-time order management.
          </p>
        </div>

        {/* Payment Dialog */}
        <PaymentDialog
          open={showPaymentDialog}
          onClose={() => setShowPaymentDialog(false)}
          onPaymentComplete={handlePaymentComplete}
          tableInfo={{
            tableNumber: "Demo-01",
            numberOfPeople: 2
          }}
          orderInfo={{
            orderId: "DEMO-2024-001",
            customerName: "Demo Customer",
            phoneNumber: "+1-555-0123"
          }}
          items={demoOrderItems}
          subtotal={subtotal}
          taxRate={0.06}
          serviceFee={2.50}
          tipSuggestions={[15, 18, 20]}
        />

        {/* Order Dialog */}
        <OrderDialog
          open={showOrderDialog}
          onClose={() => setShowOrderDialog(false)}
          businessId={1}
          businessName="Ocean View Restaurant"
          businessImageUrl="https://images.unsplash.com/photo-1555396273-367ea4eb4db5"
          tableNumber="Demo-01"
        />

        {/* Wallet Dialog */}
        <WalletIntegration
          open={showWalletDialog}
          onClose={() => setShowWalletDialog(false)}
          onBalanceUpdate={(newBalance) => {
            console.log('Wallet balance updated:', newBalance);
          }}
        />
      </div>
    </div>
  );
}