import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CheckCircle, XCircle, Clock, Send, User, MessageSquare, Calendar, DollarSign } from "lucide-react";
import { orderStatusEnum } from "@shared/schema";
import { formatCurrency } from "@/lib/utils/formatting";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Define type for the backend response
interface OrdersResponse {
  orders: Order[];
  count: number;
}

interface Order {
  id: number;
  customerId: number;
  customerName: string;
  orderItems: OrderItem[];
  specialInstructions?: string;
  subtotal: number;
  tax: number;
  platformFee: number;
  total: number;
  status: string;
  paymentStatus: string;
  isDelivery: boolean;
  deliveryAddress?: string;
  requestedTime?: Date;
  createdAt: Date;
}

interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  options?: string[];
}

export default function BusinessOrdersPage() {
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { business, businessAccount, isLoading: businessLoading, hasBusinessAccount } = useBusinessAccount();
  const [activeTab, setActiveTab] = useState("pending");
  
  // Redirect if user is not authenticated or not a business account (wait for loading first)
  useEffect(() => {
    if (!authLoading && !user) {
      navigate("/auth");
    } else if (!authLoading && user && user.role !== "BUSINESS") {
      navigate("/");
    }
  }, [user, authLoading, navigate]);
  
  // Fetch orders based on active tab - only when auth is resolved
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/business/orders", activeTab],
    queryFn: async () => {
      // This is a placeholder for the actual API call
      // When implementing the real API, you would fetch orders from the backend
      
      // Simulate API response with mock data for now
      const mockOrders = [
        {
          id: 1,
          customerId: 101,
          customerName: "John Smith",
          orderItems: [
            { name: "Grilled Mahi Mahi", quantity: 1, price: 24.99 },
            { name: "Island Salad", quantity: 1, price: 12.50 },
            { name: "Fresh Lemonade", quantity: 2, price: 4.99 }
          ],
          specialInstructions: "No onions on the salad please",
          subtotal: 47.47,
          tax: 3.80,
          platformFee: 3.00,
          total: 54.27,
          status: "PENDING",
          paymentStatus: "COMPLETED",
          isDelivery: false,
          createdAt: new Date(Date.now() - 30 * 60000)
        },
        {
          id: 2,
          customerId: 102,
          customerName: "Maria Rodriguez",
          orderItems: [
            { name: "Bonaire Burger", quantity: 2, price: 16.99 },
            { name: "Conch Fritters", quantity: 1, price: 13.50 },
            { name: "Tropical Punch", quantity: 2, price: 5.99 }
          ],
          subtotal: 59.46,
          tax: 4.76,
          platformFee: 3.00,
          total: 67.22,
          status: "CONFIRMED",
          paymentStatus: "COMPLETED",
          isDelivery: true,
          deliveryAddress: "Kaya Grandi 42, Kralendijk",
          createdAt: new Date(Date.now() - 45 * 60000)
        }
      ];
      
      // Filter orders based on tab
      let filteredOrders = [];
      switch (activeTab) {
        case "pending":
          filteredOrders = mockOrders.filter(order => ["PENDING", "CONFIRMED"].includes(order.status));
          break;
        case "active":
          filteredOrders = mockOrders.filter(order => ["PREPARING", "READY"].includes(order.status));
          break;
        case "completed":
          filteredOrders = mockOrders.filter(order => order.status === "COMPLETED");
          break;
        case "cancelled":
          filteredOrders = mockOrders.filter(order => ["CANCELLED", "REJECTED"].includes(order.status));
          break;
        default:
          filteredOrders = mockOrders;
      }
      
      return {
        orders: filteredOrders,
        count: filteredOrders.length
      } as OrdersResponse;
    },
    enabled: !authLoading && !!hasBusinessAccount && !!user,
  });
  
  // Show loading state while auth is being resolved
  if (authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Orders" showBackButton showSearch={false} />
        <div className="container mx-auto p-4">
          <div className="flex items-center justify-center h-64">
            <Skeleton className="h-8 w-32" />
          </div>
        </div>
      </div>
    );
  }
  
  // Helper to format status badges
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "PENDING":
        return <Badge variant="outline" className="bg-yellow-50 border-yellow-200 text-yellow-700">Pending</Badge>;
      case "CONFIRMED":
        return <Badge variant="outline" className="bg-blue-50 border-blue-200 text-blue-700">Confirmed</Badge>;
      case "PREPARING":
        return <Badge variant="outline" className="bg-orange-50 border-orange-200 text-orange-700">Preparing</Badge>;
      case "READY":
        return <Badge variant="outline" className="bg-green-50 border-green-200 text-green-700">Ready</Badge>;
      case "COMPLETED":
        return <Badge variant="outline" className="bg-green-100 border-green-300 text-green-800">Completed</Badge>;
      case "CANCELLED":
        return <Badge variant="outline" className="bg-gray-100 border-gray-300 text-gray-800">Cancelled</Badge>;
      case "REJECTED":
        return <Badge variant="outline" className="bg-red-100 border-red-300 text-red-800">Rejected</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };
  
  // Helper to format timestamps
  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(date));
  };
  
  // Loading state
  if (businessLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Orders" showBackButton showSearch={false} />
        <div className="p-4">
          <Skeleton className="h-10 w-full rounded-lg mb-4" />
          <Skeleton className="h-32 w-full rounded-lg mb-4" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </div>
    );
  }
  
  // Business account setup required
  if (!hasBusinessAccount) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Orders" showBackButton showSearch={false} />
        <div className="p-4">
          <Alert>
            <AlertTitle>Business Account Setup</AlertTitle>
            <AlertDescription>
              You need to complete your business profile setup to access order management.
            </AlertDescription>
          </Alert>
          <Button 
            className="w-full mt-4"
            onClick={() => navigate("/business-setup")}
          >
            Complete Business Setup
          </Button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader title="Orders" showBackButton showSearch={false} />
      
      <div className="p-4">
        <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="mb-6">
          <TabsList className="grid grid-cols-4 mb-4">
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
          </TabsList>
          
          <TabsContent value="pending" className="mt-0">
            <OrdersList 
              orders={data?.orders || []} 
              isLoading={isLoading} 
              error={error as Error}
              status="pending" 
            />
          </TabsContent>
          
          <TabsContent value="active" className="mt-0">
            <OrdersList 
              orders={data?.orders || []} 
              isLoading={isLoading} 
              error={error as Error} 
              status="active" 
            />
          </TabsContent>
          
          <TabsContent value="completed" className="mt-0">
            <OrdersList 
              orders={data?.orders || []} 
              isLoading={isLoading} 
              error={error as Error} 
              status="completed" 
            />
          </TabsContent>
          
          <TabsContent value="cancelled" className="mt-0">
            <OrdersList 
              orders={data?.orders || []} 
              isLoading={isLoading} 
              error={error as Error} 
              status="cancelled" 
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

interface OrdersListProps {
  orders: Order[];
  isLoading: boolean;
  error: Error | null;
  status: string;
}

function OrdersList({ orders, isLoading, error, status }: OrdersListProps) {
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-10">
        <p className="text-muted-foreground">Loading orders...</p>
      </div>
    );
  }
  
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Error</AlertTitle>
        <AlertDescription>
          Failed to load orders: {error.message}
        </AlertDescription>
      </Alert>
    );
  }
  
  if (orders.length === 0) {
    return (
      <div className="text-center py-10">
        <p className="text-muted-foreground">No {status} orders found</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      {orders.map(order => (
        <OrderCard key={order.id} order={order} />
      ))}
    </div>
  );
}

interface OrderCardProps {
  order: Order;
}

function OrderCard({ order }: OrderCardProps) {
  const [, navigate] = useLocation();
  
  // Format time relative to now
  const getTimeAgo = (date: Date) => {
    const mins = Math.floor((Date.now() - new Date(date).getTime()) / 60000);
    if (mins < 1) return 'Just now';
    if (mins === 1) return '1 min ago';
    if (mins < 60) return `${mins} mins ago`;
    
    const hours = Math.floor(mins / 60);
    if (hours === 1) return '1 hour ago';
    if (hours < 24) return `${hours} hours ago`;
    
    const days = Math.floor(hours / 24);
    if (days === 1) return '1 day ago';
    return `${days} days ago`;
  };
  
  // Calculated fields
  const isPending = order.status === "PENDING";
  const isConfirmed = order.status === "CONFIRMED";
  const isPreparing = order.status === "PREPARING";
  const isReady = order.status === "READY";
  
  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center gap-1">
              <CardTitle className="text-base">Order #{order.id}</CardTitle>
              {getStatusBadge(order.status)}
            </div>
            <CardDescription>
              {getTimeAgo(order.createdAt)} • {order.orderItems.length} items • ${order.total.toFixed(2)}
            </CardDescription>
          </div>
          
          {(isPending || isConfirmed) && (
            <div className="flex space-x-1">
              <Button variant="outline" size="sm" className="h-8 px-2">
                <XCircle className="h-4 w-4 mr-1" />
                Reject
              </Button>
              <Button size="sm" className="h-8 px-2">
                <CheckCircle className="h-4 w-4 mr-1" />
                Accept
              </Button>
            </div>
          )}
          
          {isPreparing && (
            <Button size="sm" className="h-8 px-3">
              <CheckCircle className="h-4 w-4 mr-1" />
              Mark Ready
            </Button>
          )}
          
          {isReady && (
            <Button size="sm" className="h-8 px-3">
              <CheckCircle className="h-4 w-4 mr-1" />
              Complete
            </Button>
          )}
        </div>
      </CardHeader>
      
      <CardContent className="pb-3">
        <div className="grid grid-cols-2 gap-4 mt-2 text-sm">
          <div className="flex items-center">
            <User className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>{order.customerName}</span>
          </div>
          
          <div className="flex items-center">
            <Clock className="h-4 w-4 mr-2 text-muted-foreground" />
            <span>{order.isDelivery ? 'Delivery' : 'Pick-up'}</span>
          </div>
        </div>
        
        <Separator className="my-3" />
        
        <ScrollArea className="h-28">
          <div className="space-y-2">
            {order.orderItems.map((item, index) => (
              <div key={index} className="flex justify-between">
                <div>
                  <span className="font-medium">{item.quantity}x </span>
                  <span>{item.name}</span>
                </div>
                <span className="text-muted-foreground">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </ScrollArea>
        
        {order.specialInstructions && (
          <div className="mt-3 p-2 bg-amber-50 border border-amber-100 rounded-md text-sm">
            <p className="font-medium">Special instructions:</p>
            <p className="text-muted-foreground">{order.specialInstructions}</p>
          </div>
        )}
        
        <div className="mt-3 flex justify-between">
          <Button variant="outline" size="sm" onClick={() => {/* Logic to view order details */}}>
            View Details
          </Button>
          
          <Button variant="outline" size="sm" onClick={() => {/* Logic to message customer */}}>
            <MessageSquare className="h-4 w-4 mr-1" />
            Message
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}