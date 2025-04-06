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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { TrendingUp, TrendingDown, DollarSign, ShoppingCart, Users, Package } from "lucide-react";
import { formatCurrency } from "@/lib/utils/formatting";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

// Helper for date ranges
const dateRanges = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "quarter", label: "This Quarter" },
  { value: "year", label: "This Year" },
];

// Sample analytics data - replace with actual API data in production
const mockAnalyticsData = {
  summary: {
    revenue: 3487.25,
    orders: 72,
    customers: 48,
    avgOrderValue: 48.43,
    revenueChange: 12.8,
    ordersChange: 8.4,
    customersChange: 15.2,
    avgOrderValueChange: 4.3
  },
  revenueOverTime: [
    { name: "Mon", revenue: 425.50 },
    { name: "Tue", revenue: 378.75 },
    { name: "Wed", revenue: 520.30 },
    { name: "Thu", revenue: 489.20 },
    { name: "Fri", revenue: 687.40 },
    { name: "Sat", revenue: 765.10 },
    { name: "Sun", revenue: 221.00 }
  ],
  ordersOverTime: [
    { name: "Mon", orders: 8 },
    { name: "Tue", orders: 7 },
    { name: "Wed", orders: 11 },
    { name: "Thu", orders: 9 },
    { name: "Fri", orders: 14 },
    { name: "Sat", orders: 16 },
    { name: "Sun", orders: 7 }
  ],
  topItems: [
    { name: "Grilled Mahi Mahi", value: 42 },
    { name: "Island Salad", value: 35 },
    { name: "Bonaire Burger", value: 29 },
    { name: "Conch Fritters", value: 21 },
    { name: "Tropical Punch", value: 18 }
  ],
  ordersByTime: [
    { name: "8 AM", orders: 2 },
    { name: "10 AM", orders: 4 },
    { name: "12 PM", orders: 10 },
    { name: "2 PM", orders: 8 },
    { name: "4 PM", orders: 6 },
    { name: "6 PM", orders: 12 },
    { name: "8 PM", orders: 14 },
    { name: "10 PM", orders: 8 }
  ]
};

export default function BusinessAnalyticsPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading: businessLoading, hasBusinessAccount } = useBusinessAccount();
  const [activeTab, setActiveTab] = useState("overview");
  const [timeRange, setTimeRange] = useState("week");
  
  // Redirect if user is not authenticated or not a business account
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    } else if (user.role !== "BUSINESS") {
      navigate("/");
    }
  }, [user, navigate]);
  
  // Fetch analytics data
  const { data, isLoading, error } = useQuery({
    queryKey: ["/api/business/analytics", { timeRange }],
    queryFn: async () => {
      // This would be replaced with an actual API call
      return mockAnalyticsData;
    },
    enabled: !!hasBusinessAccount,
  });
  
  // Loading state
  if (businessLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Analytics" showBackButton showSearch={false} />
        <div className="p-4">
          <Skeleton className="h-10 w-full rounded-lg mb-4" />
          <div className="grid grid-cols-2 gap-4 mb-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <Skeleton className="h-60 w-full rounded-lg" />
        </div>
      </div>
    );
  }
  
  // Business account setup required
  if (!hasBusinessAccount) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Analytics" showBackButton showSearch={false} />
        <div className="p-4">
          <Alert>
            <AlertTitle>Business Account Setup</AlertTitle>
            <AlertDescription>
              You need to complete your business profile setup to access analytics.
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
  
  // Data loading error
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Analytics" showBackButton showSearch={false} />
        <div className="p-4">
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              There was a problem loading your analytics data.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }
  
  const summary = data?.summary || {
    revenue: 0,
    orders: 0,
    customers: 0,
    avgOrderValue: 0,
    revenueChange: 0,
    ordersChange: 0,
    customersChange: 0,
    avgOrderValueChange: 0
  };
  
  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];
  
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader title="Analytics" showBackButton showSearch={false} />
      
      <div className="p-4">
        <div className="flex justify-between items-center mb-4">
          <h1 className="text-xl font-bold">{business?.name} Analytics</h1>
          <Select value={timeRange} onValueChange={setTimeRange}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Select Range" />
            </SelectTrigger>
            <SelectContent>
              {dateRanges.map(range => (
                <SelectItem key={range.value} value={range.value}>
                  {range.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <Tabs defaultValue={activeTab} onValueChange={setActiveTab} className="mb-6">
          <TabsList className="grid grid-cols-3 mb-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="orders">Orders</TabsTrigger>
            <TabsTrigger value="products">Products</TabsTrigger>
          </TabsList>
          
          <TabsContent value="overview" className="mt-0 space-y-4">
            {/* Key Metrics */}
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Revenue</CardDescription>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-xl">
                      ${summary.revenue.toFixed(2)}
                    </CardTitle>
                    <div className={`text-sm flex items-center ${summary.revenueChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.revenueChange >= 0 ? 
                        <TrendingUp className="h-4 w-4 mr-1" /> : 
                        <TrendingDown className="h-4 w-4 mr-1" />
                      }
                      {Math.abs(summary.revenueChange)}%
                    </div>
                  </div>
                </CardHeader>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Orders</CardDescription>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-xl">
                      {summary.orders}
                    </CardTitle>
                    <div className={`text-sm flex items-center ${summary.ordersChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.ordersChange >= 0 ? 
                        <TrendingUp className="h-4 w-4 mr-1" /> : 
                        <TrendingDown className="h-4 w-4 mr-1" />
                      }
                      {Math.abs(summary.ordersChange)}%
                    </div>
                  </div>
                </CardHeader>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Customers</CardDescription>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-xl">
                      {summary.customers}
                    </CardTitle>
                    <div className={`text-sm flex items-center ${summary.customersChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.customersChange >= 0 ? 
                        <TrendingUp className="h-4 w-4 mr-1" /> : 
                        <TrendingDown className="h-4 w-4 mr-1" />
                      }
                      {Math.abs(summary.customersChange)}%
                    </div>
                  </div>
                </CardHeader>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Avg. Order Value</CardDescription>
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-xl">
                      ${summary.avgOrderValue.toFixed(2)}
                    </CardTitle>
                    <div className={`text-sm flex items-center ${summary.avgOrderValueChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {summary.avgOrderValueChange >= 0 ? 
                        <TrendingUp className="h-4 w-4 mr-1" /> : 
                        <TrendingDown className="h-4 w-4 mr-1" />
                      }
                      {Math.abs(summary.avgOrderValueChange)}%
                    </div>
                  </div>
                </CardHeader>
              </Card>
            </div>
            
            {/* Revenue Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Revenue Over Time</CardTitle>
                <CardDescription>
                  View your daily revenue for {timeRange === 'week' ? 'this week' : 'this period'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-80">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data?.revenueOverTime || []}
                      margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis 
                        tickFormatter={(value) => `$${value}`} 
                        width={60}
                      />
                      <Tooltip 
                        formatter={(value) => [`$${value}`, 'Revenue']}
                        labelFormatter={(label) => `${label}`}
                      />
                      <Bar 
                        dataKey="revenue" 
                        name="Revenue" 
                        fill="var(--primary)" 
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="orders" className="mt-0 space-y-4">
            {/* Orders Over Time */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Orders Over Time</CardTitle>
                <CardDescription>
                  View daily order volume for {timeRange === 'week' ? 'this week' : 'this period'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={data?.ordersOverTime || []}
                      margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis width={40} />
                      <Tooltip />
                      <Line 
                        type="monotone" 
                        dataKey="orders" 
                        name="Orders" 
                        stroke="var(--primary)" 
                        strokeWidth={2}
                        dot={{ r: 4 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            
            {/* Orders by Time of Day */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Orders by Time of Day</CardTitle>
                <CardDescription>
                  When your customers prefer to order
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={data?.ordersByTime || []}
                      margin={{ top: 10, right: 10, left: 0, bottom: 20 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="name" />
                      <YAxis width={40} />
                      <Tooltip />
                      <Bar 
                        dataKey="orders" 
                        name="Orders" 
                        fill="var(--primary)" 
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
          
          <TabsContent value="products" className="mt-0 space-y-4">
            {/* Top Selling Items */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Top Selling Items</CardTitle>
                <CardDescription>
                  Your most popular menu items
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-72 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data?.topItems || []}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {data?.topItems.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} orders`, 'Quantity']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="mt-4">
                  <Separator className="mb-4" />
                  <div className="space-y-2">
                    {data?.topItems.map((item, index) => (
                      <div key={index} className="flex justify-between items-center">
                        <div className="flex items-center">
                          <div 
                            className="w-3 h-3 rounded-full mr-2" 
                            style={{ backgroundColor: COLORS[index % COLORS.length] }} 
                          />
                          <span>{item.name}</span>
                        </div>
                        <span className="font-medium">{item.value} orders</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}