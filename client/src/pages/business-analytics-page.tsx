import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLocation } from "wouter";
import { BarChart3, TrendingUp, Users, DollarSign, Calendar, Star, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const generateComparisonData = (orders: any[] = []) => {
  const now = new Date();
  const weeklyData: any[] = [];
  const monthlyData: any[] = [];
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);
    const dateStr = date.toLocaleDateString('en-US', { weekday: 'short' });
    
    const dayOrders = orders.filter(o => {
      const orderDate = new Date(o.createdAt);
      return orderDate.toDateString() === date.toDateString();
    });
    
    const prevWeekDate = new Date(date);
    prevWeekDate.setDate(date.getDate() - 7);
    const prevDayOrders = orders.filter(o => {
      const orderDate = new Date(o.createdAt);
      return orderDate.toDateString() === prevWeekDate.toDateString();
    });
    
    weeklyData.push({
      name: dateStr,
      thisWeek: dayOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0),
      lastWeek: prevDayOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0),
    });
  }
  
  for (let i = 3; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(now.getDate() - i * 7);
    const weekStart = new Date(date);
    weekStart.setDate(date.getDate() - date.getDay());
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    
    const weekLabel = `Week ${4 - i}`;
    
    const weekOrders = orders.filter(o => {
      const orderDate = new Date(o.createdAt);
      return orderDate >= weekStart && orderDate <= weekEnd;
    });
    
    const prevMonthStart = new Date(weekStart);
    prevMonthStart.setMonth(weekStart.getMonth() - 1);
    const prevMonthEnd = new Date(weekEnd);
    prevMonthEnd.setMonth(weekEnd.getMonth() - 1);
    
    const prevMonthOrders = orders.filter(o => {
      const orderDate = new Date(o.createdAt);
      return orderDate >= prevMonthStart && orderDate <= prevMonthEnd;
    });
    
    monthlyData.push({
      name: weekLabel,
      thisMonth: weekOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0),
      lastMonth: prevMonthOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0),
    });
  }
  
  return { weeklyData, monthlyData };
};

const calculateChange = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

export default function BusinessAnalyticsPage() {
  const { user } = useAuth();
  const { business, isLoading } = useBusinessAccount();
  const [, navigate] = useLocation();
  const [comparisonPeriod, setComparisonPeriod] = useState<string>("week");

  const { data: orders = [] } = useQuery<any[]>({
    queryKey: ['/api/business', business?.id, 'orders'],
    enabled: !!business?.id,
  });

  const { weeklyData, monthlyData } = generateComparisonData(orders);
  
  const thisWeekTotal = weeklyData.reduce((sum, d) => sum + d.thisWeek, 0);
  const lastWeekTotal = weeklyData.reduce((sum, d) => sum + d.lastWeek, 0);
  const weekOverWeekChange = calculateChange(thisWeekTotal, lastWeekTotal);
  
  const thisMonthTotal = monthlyData.reduce((sum, d) => sum + d.thisMonth, 0);
  const lastMonthTotal = monthlyData.reduce((sum, d) => sum + d.lastMonth, 0);
  const monthOverMonthChange = calculateChange(thisMonthTotal, lastMonthTotal);

  useEffect(() => {
    if (!user || user.role !== "BUSINESS") {
      navigate("/");
    }
    if (business && business.businessType !== "SERVICE") {
      navigate("/business-dashboard");
    }
  }, [user, business, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader title="Analytics" showBackButton />
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-32 bg-muted rounded" />
            <div className="h-32 bg-muted rounded" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader title="Analytics" showBackButton />
      
      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Service Analytics</h1>
          <p className="text-muted-foreground">Track your service business performance</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Bookings</p>
                  <p className="text-2xl font-bold">0</p>
                </div>
                <Calendar className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Revenue</p>
                  <p className="text-2xl font-bold">$0.00</p>
                </div>
                <DollarSign className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Customers</p>
                  <p className="text-2xl font-bold">0</p>
                </div>
                <Users className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg Rating</p>
                  <p className="text-2xl font-bold">--</p>
                </div>
                <Star className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="h-5 w-5" />
                  Comparison Reports
                </CardTitle>
                <CardDescription>
                  Track your performance over time with week-over-week and month-over-month comparisons
                </CardDescription>
              </div>
              <Select value={comparisonPeriod} onValueChange={setComparisonPeriod}>
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">Week over Week</SelectItem>
                  <SelectItem value="month">Month over Month</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <Card className="bg-muted/30">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground mb-1">
                    {comparisonPeriod === 'week' ? 'This Week' : 'This Month'}
                  </p>
                  <p className="text-2xl font-bold">
                    ${(comparisonPeriod === 'week' ? thisWeekTotal : thisMonthTotal).toFixed(2)}
                  </p>
                </CardContent>
              </Card>
              <Card className="bg-muted/30">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground mb-1">Change</p>
                  <div className="flex items-center gap-2">
                    {(comparisonPeriod === 'week' ? weekOverWeekChange : monthOverMonthChange) > 0 ? (
                      <ArrowUp className="h-5 w-5 text-green-500" />
                    ) : (comparisonPeriod === 'week' ? weekOverWeekChange : monthOverMonthChange) < 0 ? (
                      <ArrowDown className="h-5 w-5 text-red-500" />
                    ) : (
                      <Minus className="h-5 w-5 text-muted-foreground" />
                    )}
                    <span className={`text-2xl font-bold ${
                      (comparisonPeriod === 'week' ? weekOverWeekChange : monthOverMonthChange) > 0 
                        ? 'text-green-500' 
                        : (comparisonPeriod === 'week' ? weekOverWeekChange : monthOverMonthChange) < 0 
                          ? 'text-red-500' 
                          : ''
                    }`}>
                      {Math.abs(comparisonPeriod === 'week' ? weekOverWeekChange : monthOverMonthChange)}%
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>

            {comparisonPeriod === 'week' ? (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--background))', 
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px'
                      }} 
                    />
                    <Legend />
                    <Bar dataKey="thisWeek" name="This Week" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="lastWeek" name="Last Week" fill="hsl(var(--muted-foreground))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="name" className="text-xs" />
                    <YAxis className="text-xs" />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--background))', 
                        borderColor: 'hsl(var(--border))',
                        borderRadius: '8px'
                      }} 
                    />
                    <Legend />
                    <Line type="monotone" dataKey="thisMonth" name="This Month" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                    <Line type="monotone" dataKey="lastMonth" name="Last Month" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="5 5" dot={{ r: 4 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Performance Overview
            </CardTitle>
            <CardDescription>
              Your service business metrics and trends
            </CardDescription>
          </CardHeader>
          <CardContent>
            {orders.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <BarChart3 className="h-16 w-16 mx-auto mb-4 opacity-20" />
                <p>No analytics data available yet</p>
                <p className="text-sm mt-1">Complete bookings to see your performance metrics</p>
              </div>
            ) : (
              <div className="text-center py-8">
                <p className="text-sm text-muted-foreground">
                  {orders.length} orders processed. View comparison charts above for detailed trends.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}