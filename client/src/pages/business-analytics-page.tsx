import { useState, useEffect } from "react";
import { jsPDF } from "jspdf";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLocation } from "wouter";
import { BarChart3, TrendingUp, Users, DollarSign, Calendar, Star, ArrowUp, ArrowDown, Minus, Download, FileText, FileSpreadsheet, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#0088FE', '#00C49F', '#FFBB28', '#FF8042'];

const generateSalesByItem = (orders: any[] = []) => {
  const itemSales: Record<string, { name: string; quantity: number; revenue: number }> = {};
  
  orders.forEach(order => {
    if (order.items && Array.isArray(order.items)) {
      order.items.forEach((item: any) => {
        const itemName = item.name || 'Unknown Item';
        if (!itemSales[itemName]) {
          itemSales[itemName] = { name: itemName, quantity: 0, revenue: 0 };
        }
        itemSales[itemName].quantity += item.quantity || 1;
        itemSales[itemName].revenue += parseFloat(item.price || 0) * (item.quantity || 1);
      });
    }
  });
  
  return Object.values(itemSales).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
};

const generatePeakHoursData = (orders: any[] = []) => {
  const hourCounts: number[] = new Array(24).fill(0);
  
  orders.forEach(order => {
    const date = new Date(order.createdAt);
    const hour = date.getHours();
    hourCounts[hour]++;
  });
  
  return hourCounts.map((count, hour) => ({
    hour: hour.toString().padStart(2, '0') + ':00',
    orders: count,
    isPeak: count === Math.max(...hourCounts) && count > 0
  }));
};

const generateCustomerDemographics = (orders: any[] = []) => {
  const newVsReturning = { new: 0, returning: 0 };
  const customerOrderCounts: Record<number, number> = {};
  
  orders.forEach(order => {
    if (order.userId) {
      customerOrderCounts[order.userId] = (customerOrderCounts[order.userId] || 0) + 1;
    }
  });
  
  Object.values(customerOrderCounts).forEach(count => {
    if (count === 1) newVsReturning.new++;
    else newVsReturning.returning++;
  });
  
  return [
    { name: 'New Customers', value: newVsReturning.new },
    { name: 'Returning Customers', value: newVsReturning.returning }
  ];
};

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

  const { data: bookings = [] } = useQuery<any[]>({
    queryKey: ['/api/bookings/business', business?.id],
    enabled: !!business?.id,
  });

  const { data: reviews = [] } = useQuery<any[]>({
    queryKey: [`/api/businesses/${business?.id}/reviews`],
    enabled: !!business?.id,
  });

  const { weeklyData, monthlyData } = generateComparisonData(orders);
  const salesByItem = generateSalesByItem(orders);
  const peakHoursData = generatePeakHoursData(orders);
  const customerDemographics = generateCustomerDemographics(orders);
  
  const escapeCSV = (value: any): string => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  
  const exportToCSV = () => {
    const sections = [];

    // Orders Section
    sections.push(['ORDERS']);
    sections.push(['Date', 'Order ID', 'Total Amount', 'Items']);
    orders.forEach(order => {
      sections.push([
        escapeCSV(new Date(order.createdAt).toLocaleDateString()),
        escapeCSV(order.id),
        escapeCSV(order.totalAmount || 0),
        escapeCSV(order.items?.map((i: any) => i.name).join('; ') || '')
      ]);
    });
    sections.push([]); // Empty line

    // Bookings Section
    sections.push(['BOOKINGS']);
    sections.push(['Date', 'Booking ID', 'Customer', 'Service', 'Status']);
    bookings.forEach(booking => {
      sections.push([
        escapeCSV(new Date(booking.startTime).toLocaleDateString()),
        escapeCSV(booking.id),
        escapeCSV(booking.customerName || 'N/A'),
        escapeCSV(booking.serviceName || 'N/A'),
        escapeCSV(booking.status)
      ]);
    });
    sections.push([]);

    // Revenue Summary
    sections.push(['REVENUE SUMMARY']);
    sections.push(['Metric', 'Value']);
    sections.push(['Total Revenue', totalRevenue.toFixed(2)]);
    sections.push(['This Week Revenue', thisWeekTotal.toFixed(2)]);
    sections.push(['This Month Revenue', thisMonthTotal.toFixed(2)]);

    const csvContent = sections.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `analytics-full-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  
  const exportToPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text(business?.name || "Business", pageWidth / 2, y, { align: "center" });
    y += 8;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Analytics Report — Generated ${new Date().toLocaleDateString()}`, pageWidth / 2, y, { align: "center" });
    y += 14;

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("Revenue Summary", 20, y);
    y += 7;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    const revenueRows = [
      ["Total Revenue", `$${totalRevenue.toFixed(2)}`],
      ["This Week", `$${thisWeekTotal.toFixed(2)}`],
      ["This Month", `$${thisMonthTotal.toFixed(2)}`],
      ["Total Orders", String(orders.length)],
      ["Total Bookings", String(bookings.length)],
      ["Reviews", String(reviews.length)],
    ];
    revenueRows.forEach(([label, value]) => {
      doc.text(label, 25, y);
      doc.text(value, 120, y);
      y += 6;
    });
    y += 8;

    if (salesByItem.length > 0) {
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Top Items by Sales", 20, y);
      y += 7;
      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("Item", 25, y);
      doc.text("Qty", 110, y);
      doc.text("Revenue", 140, y);
      y += 5;
      salesByItem.slice(0, 10).forEach((item: any) => {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(String(item.name).substring(0, 40), 25, y);
        doc.text(String(item.quantity), 110, y);
        doc.text(`$${item.revenue.toFixed(2)}`, 140, y);
        y += 5;
      });
    }

    doc.save(`analytics-${(business?.name || "report").replace(/\s+/g, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.pdf`);
  };
  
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

  const totalRevenue = orders.reduce((sum, order) => sum + parseFloat(order.totalAmount || 0), 0);
  const uniqueCustomers = new Set(orders.map(order => order.userId).filter(Boolean)).size;
  const avgRating = reviews.length > 0 
    ? (reviews.reduce((sum, review) => sum + (review.rating || 0), 0) / reviews.length).toFixed(1)
    : "--";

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
                  <p className="text-2xl font-bold">{bookings.length}</p>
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
                  <p className="text-2xl font-bold">${totalRevenue.toFixed(2)}</p>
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
                  <p className="text-2xl font-bold">{uniqueCustomers}</p>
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
                  <p className="text-2xl font-bold">{avgRating}</p>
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

        {/* Sales by Item */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5" />
              Sales by Item
            </CardTitle>
            <CardDescription>
              Breakdown of sales per menu item
            </CardDescription>
          </CardHeader>
          <CardContent>
            {salesByItem.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No item sales data available yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={salesByItem} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis type="number" />
                      <YAxis dataKey="name" type="category" width={120} className="text-xs" />
                      <Tooltip 
                        formatter={(value: any) => [`$${value.toFixed(2)}`, 'Revenue']}
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--background))', 
                          borderColor: 'hsl(var(--border))',
                          borderRadius: '8px'
                        }} 
                      />
                      <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                  {salesByItem.slice(0, 5).map((item, idx) => (
                    <div key={item.name} className="p-2 rounded-lg bg-muted/30 text-center">
                      <p className="text-xs text-muted-foreground truncate">{item.name}</p>
                      <p className="font-bold">{item.quantity}</p>
                      <p className="text-xs text-muted-foreground">sold</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Peak Hours Heatmap */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Peak Hours Analysis
            </CardTitle>
            <CardDescription>
              Identify your busiest times of day
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={peakHoursData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="hour" interval={3} className="text-xs" />
                  <YAxis className="text-xs" />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      borderColor: 'hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="orders" 
                    stroke="hsl(var(--primary))" 
                    fill="hsl(var(--primary))" 
                    fillOpacity={0.3}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {peakHoursData.filter(h => h.isPeak).map(peak => (
                <span key={peak.hour} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                  Peak: {peak.hour} ({peak.orders} orders)
                </span>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Customer Demographics */}
        <div className="grid md:grid-cols-2 gap-6 mb-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Customer Demographics
              </CardTitle>
              <CardDescription>
                New vs returning customer breakdown
              </CardDescription>
            </CardHeader>
            <CardContent>
              {customerDemographics.every(d => d.value === 0) ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No customer data available yet</p>
                </div>
              ) : (
                <div className="h-48 flex items-center justify-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={customerDemographics}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        outerRadius={60}
                        fill="#8884d8"
                        dataKey="value"
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      >
                        {customerDemographics.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Export Options */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Download className="h-5 w-5" />
                Export Reports
              </CardTitle>
              <CardDescription>
                Download your analytics data
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button 
                variant="outline" 
                className="w-full justify-start gap-2" 
                onClick={exportToCSV}
                disabled={orders.length === 0}
              >
                <FileSpreadsheet className="h-4 w-4" />
                Export as CSV
              </Button>
              <Button 
                variant="outline" 
                className="w-full justify-start gap-2" 
                onClick={exportToPDF}
              >
                <FileText className="h-4 w-4" />
                Print / Export as PDF
              </Button>
              <p className="text-xs text-muted-foreground">
                CSV export includes all order data. PDF uses your browser's print function.
              </p>
            </CardContent>
          </Card>
        </div>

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