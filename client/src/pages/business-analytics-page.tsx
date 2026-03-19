import { useState, useEffect, useMemo } from "react";
import { jsPDF } from "jspdf";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLocation } from "wouter";
import {
  BarChart3, TrendingUp, Users, DollarSign, Calendar, Star,
  ArrowUp, ArrowDown, Minus, Download, FileText, FileSpreadsheet,
  Clock, Receipt, AlertCircle, Percent
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { getPlatformFeePercent } from "@shared/pricing";

const COLORS = ['#8884d8', '#82ca9d', '#f97316', '#ff8042', '#0088FE', '#00C49F', '#a855f7', '#ef4444'];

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
      thisWeek: dayOrders.reduce((sum, o) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0),
      lastWeek: prevDayOrders.reduce((sum, o) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0),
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
      thisMonth: weekOrders.reduce((sum, o) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0),
      lastMonth: prevMonthOrders.reduce((sum, o) => sum + parseFloat(o.subtotal || o.totalAmount || 0), 0),
    });
  }

  return { weeklyData, monthlyData };
};

const calculateChange = (current: number, previous: number) => {
  if (previous === 0) return current > 0 ? 100 : 0;
  return Math.round(((current - previous) / previous) * 100);
};

const getOrderFinancials = (order: any) => {
  const grossSales = parseFloat(order.subtotal || order.totalAmount || 0);
  const taxAmount = parseFloat(order.taxAmount || 0);
  const feePercent = getPlatformFeePercent(grossSales);
  const platformFee = parseFloat((grossSales * feePercent / 100).toFixed(2));
  const netEarnings = parseFloat((grossSales - platformFee).toFixed(2));
  return { grossSales, taxAmount, feePercent, platformFee, netEarnings };
};

const filterOrdersByPeriod = (ordersToFilter: any[], period: string) => {
  const now = new Date();
  const startOfThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
  const startOfQuarter = new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1);

  return ordersToFilter.filter(order => {
    const orderDate = new Date(order.createdAt);
    switch (period) {
      case "this-month": return orderDate >= startOfThisMonth;
      case "last-month": return orderDate >= startOfLastMonth && orderDate <= endOfLastMonth;
      case "this-quarter": return orderDate >= startOfQuarter;
      case "all-time": return true;
      default: return true;
    }
  });
};

const generateMonthlyTaxSummary = (ordersToSummarize: any[]) => {
  const byMonth: Record<string, { month: string; sortKey: string; orders: number; grossSales: number; taxCollected: number; platformFees: number; netEarnings: number }> = {};
  ordersToSummarize.forEach(order => {
    const d = new Date(order.createdAt);
    const monthLabel = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    if (!byMonth[sortKey]) {
      byMonth[sortKey] = { month: monthLabel, sortKey, orders: 0, grossSales: 0, taxCollected: 0, platformFees: 0, netEarnings: 0 };
    }
    const { grossSales, taxAmount, platformFee, netEarnings } = getOrderFinancials(order);
    byMonth[sortKey].orders++;
    byMonth[sortKey].grossSales += grossSales;
    byMonth[sortKey].taxCollected += taxAmount;
    byMonth[sortKey].platformFees += platformFee;
    byMonth[sortKey].netEarnings += netEarnings;
  });
  return Object.values(byMonth).sort((a, b) => b.sortKey.localeCompare(a.sortKey));
};

export default function BusinessAnalyticsPage() {
  const { user } = useAuth();
  const { business, isLoading } = useBusinessAccount();
  const [, navigate] = useLocation();
  const [comparisonPeriod, setComparisonPeriod] = useState<string>("week");
  const [financialPeriod, setFinancialPeriod] = useState<string>("this-month");

  const { data: rawOrders = [] } = useQuery<any[]>({
    queryKey: ['/api/business', business?.id, 'orders'],
    enabled: !!business?.id,
  });

  const { data: rawBookings = [] } = useQuery<any[]>({
    queryKey: ['/api/bookings/business', business?.id],
    enabled: !!business?.id,
  });

  const { data: rawReviews = [] } = useQuery<any[]>({
    queryKey: [`/api/businesses/${business?.id}/reviews`],
    enabled: !!business?.id,
  });

  const orders = Array.isArray(rawOrders) ? rawOrders : [];
  const bookings = Array.isArray(rawBookings) ? rawBookings : [];
  const reviews = Array.isArray(rawReviews) ? rawReviews : [];

  const { weeklyData, monthlyData } = generateComparisonData(orders);
  const salesByItem = generateSalesByItem(orders);
  const peakHoursData = generatePeakHoursData(orders);
  const customerDemographics = generateCustomerDemographics(orders);

  const thisWeekTotal = weeklyData.reduce((sum, d) => sum + d.thisWeek, 0);
  const lastWeekTotal = weeklyData.reduce((sum, d) => sum + d.lastWeek, 0);
  const weekOverWeekChange = calculateChange(thisWeekTotal, lastWeekTotal);

  const thisMonthTotal = monthlyData.reduce((sum, d) => sum + d.thisMonth, 0);
  const lastMonthTotal = monthlyData.reduce((sum, d) => sum + d.lastMonth, 0);
  const monthOverMonthChange = calculateChange(thisMonthTotal, lastMonthTotal);

  const financialOrders = useMemo(() => filterOrdersByPeriod(orders, financialPeriod), [orders, financialPeriod]);
  const monthlyTaxSummary = useMemo(() => generateMonthlyTaxSummary(orders), [orders]);

  const financialTotals = useMemo(() => {
    let grossSales = 0, taxCollected = 0, platformFees = 0, netEarnings = 0;
    financialOrders.forEach(order => {
      const f = getOrderFinancials(order);
      grossSales += f.grossSales;
      taxCollected += f.taxAmount;
      platformFees += f.platformFee;
      netEarnings += f.netEarnings;
    });
    return { grossSales, taxCollected, platformFees, netEarnings };
  }, [financialOrders]);

  const allTimeTotals = useMemo(() => {
    let grossSales = 0, taxCollected = 0, platformFees = 0, netEarnings = 0;
    orders.forEach(order => {
      const f = getOrderFinancials(order);
      grossSales += f.grossSales;
      taxCollected += f.taxAmount;
      platformFees += f.platformFee;
      netEarnings += f.netEarnings;
    });
    return { grossSales, taxCollected, platformFees, netEarnings };
  }, [orders]);

  const uniqueCustomers = new Set(orders.map(order => order.userId).filter(Boolean)).size;
  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum, review) => sum + Number(review.rating || 0), 0) / reviews.length).toFixed(1)
    : "--";

  const escapeCSV = (value: any): string => {
    const str = String(value ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const exportToCSV = () => {
    const sections: any[][] = [];
    const businessName = business?.name || "Business";
    const generatedDate = new Date().toLocaleDateString();

    const periodLabel = financialPeriod === 'this-month' ? 'This Month' : financialPeriod === 'last-month' ? 'Last Month' : financialPeriod === 'this-quarter' ? 'This Quarter' : 'All Time';

    sections.push([escapeCSV(`${businessName} — Financial Report`)]);
    sections.push([escapeCSV(`Generated: ${generatedDate}`)]);
    sections.push([escapeCSV(`Period: ${periodLabel}`)]);
    sections.push([]);

    sections.push([escapeCSV('FINANCIAL SUMMARY')]);
    sections.push([escapeCSV('Metric'), escapeCSV('Amount (USD)')]);
    sections.push([escapeCSV('Gross Sales (subtotal of items)'), escapeCSV(financialTotals.grossSales.toFixed(2))]);
    sections.push([escapeCSV('Tax Collected (Bonaire expenditure tax)'), escapeCSV(financialTotals.taxCollected.toFixed(2))]);
    sections.push([escapeCSV('Platform Fees Paid'), escapeCSV(financialTotals.platformFees.toFixed(2))]);
    sections.push([escapeCSV('Net Earnings'), escapeCSV(financialTotals.netEarnings.toFixed(2))]);
    sections.push([escapeCSV('Total Orders (period)'), escapeCSV(financialOrders.length)]);
    sections.push([]);

    sections.push([escapeCSV('MONTHLY TAX SUMMARY')]);
    sections.push([escapeCSV('Month'), escapeCSV('Orders'), escapeCSV('Gross Sales'), escapeCSV('Tax Collected'), escapeCSV('Platform Fees'), escapeCSV('Net Earnings')]);
    monthlyTaxSummary.forEach(row => {
      sections.push([
        escapeCSV(row.month),
        escapeCSV(row.orders),
        escapeCSV(row.grossSales.toFixed(2)),
        escapeCSV(row.taxCollected.toFixed(2)),
        escapeCSV(row.platformFees.toFixed(2)),
        escapeCSV(row.netEarnings.toFixed(2)),
      ]);
    });
    sections.push([]);

    sections.push([escapeCSV('ORDER TRANSACTIONS (selected period)')]);
    sections.push([escapeCSV('Date'), escapeCSV('Order ID'), escapeCSV('Gross Sales'), escapeCSV('Tax Amount'), escapeCSV('Platform Fee (%)'), escapeCSV('Net Earnings'), escapeCSV('Payment Method'), escapeCSV('Type'), escapeCSV('Items')]);
    financialOrders.forEach(order => {
      const { grossSales, taxAmount, feePercent, platformFee, netEarnings } = getOrderFinancials(order);
      sections.push([
        escapeCSV(new Date(order.createdAt).toLocaleDateString()),
        escapeCSV(order.orderNumber || order.id),
        escapeCSV(grossSales.toFixed(2)),
        escapeCSV(taxAmount.toFixed(2)),
        escapeCSV(`${feePercent.toFixed(1)}% = $${platformFee.toFixed(2)}`),
        escapeCSV(netEarnings.toFixed(2)),
        escapeCSV(order.paymentMethod || 'wallet'),
        escapeCSV(order.serviceType || 'order'),
        escapeCSV(order.items?.map((i: any) => i.name).join('; ') || ''),
      ]);
    });
    sections.push([]);

    sections.push([escapeCSV('BOOKINGS')]);
    sections.push([escapeCSV('Date'), escapeCSV('Booking ID'), escapeCSV('Customer'), escapeCSV('Service'), escapeCSV('Status')]);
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

    sections.push([escapeCSV('NOTE: Tax amounts represent Bonaire expenditure tax collected from customers. Businesses are responsible for remitting this amount to the Bonaire tax authority.')]);

    const csvContent = sections.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `financial-report-${(businessName).replace(/\s+/g, '-').toLowerCase()}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;

    const checkPage = () => {
      if (y > 270) { doc.addPage(); y = 20; }
    };

    doc.setFontSize(20);
    doc.setFont("helvetica", "bold");
    doc.text(business?.name || "Business", pageWidth / 2, y, { align: "center" });
    y += 8;

    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(`Financial Report — Generated ${new Date().toLocaleDateString()}`, pageWidth / 2, y, { align: "center" });
    y += 5;
    const periodLabel = financialPeriod === 'this-month' ? 'This Month' : financialPeriod === 'last-month' ? 'Last Month' : financialPeriod === 'this-quarter' ? 'This Quarter' : 'All Time';
    doc.text(`Period: ${periodLabel}`, pageWidth / 2, y, { align: "center" });
    y += 14;

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("Financial Summary", 20, y);
    y += 7;

    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const summaryRows = [
      ["Gross Sales (items subtotal)", `$${financialTotals.grossSales.toFixed(2)}`],
      ["Tax Collected (Bonaire expenditure tax)", `$${financialTotals.taxCollected.toFixed(2)}`],
      ["Platform Fees Paid", `$${financialTotals.platformFees.toFixed(2)}`],
      ["Net Earnings", `$${financialTotals.netEarnings.toFixed(2)}`],
      ["Total Orders", String(financialOrders.length)],
      ["Total Bookings", String(bookings.length)],
      ["Avg Rating", String(avgRating)],
    ];
    summaryRows.forEach(([label, value]) => {
      checkPage();
      doc.text(label, 25, y);
      doc.text(value, 140, y);
      y += 6;
    });
    y += 8;

    if (monthlyTaxSummary.length > 0) {
      checkPage();
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Monthly Tax Summary", 20, y);
      y += 7;
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("Month", 20, y);
      doc.text("Orders", 70, y);
      doc.text("Gross Sales", 90, y);
      doc.text("Tax Collected", 120, y);
      doc.text("Platform Fees", 152, y);
      doc.text("Net Earnings", 183, y);
      y += 2;
      doc.setDrawColor(200, 200, 200);
      doc.line(20, y, 210, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      monthlyTaxSummary.forEach(row => {
        checkPage();
        doc.text(row.month.substring(0, 14), 20, y);
        doc.text(String(row.orders), 70, y);
        doc.text(`$${row.grossSales.toFixed(2)}`, 90, y);
        doc.text(`$${row.taxCollected.toFixed(2)}`, 120, y);
        doc.text(`$${row.platformFees.toFixed(2)}`, 152, y);
        doc.text(`$${row.netEarnings.toFixed(2)}`, 183, y);
        y += 6;
      });
      y += 8;
    }

    if (salesByItem.length > 0) {
      checkPage();
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Top Items by Sales", 20, y);
      y += 7;
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("Item", 25, y);
      doc.text("Qty", 130, y);
      doc.text("Revenue", 155, y);
      y += 5;
      doc.setFont("helvetica", "normal");
      salesByItem.slice(0, 10).forEach((item: any) => {
        checkPage();
        doc.text(String(item.name).substring(0, 50), 25, y);
        doc.text(String(item.quantity), 130, y);
        doc.text(`$${item.revenue.toFixed(2)}`, 155, y);
        y += 5;
      });
      y += 8;
    }

    checkPage();
    doc.setFontSize(8);
    doc.setFont("helvetica", "italic");
    const noteLines = doc.splitTextToSize(
      "NOTE: Tax amounts represent Bonaire expenditure tax collected from customers. Businesses are responsible for remitting this amount to the Bonaire tax authority. Net Earnings = Gross Sales minus Platform Fees (excludes tax, as tax is collected on behalf of customers).",
      170
    );
    noteLines.forEach((line: string) => {
      checkPage();
      doc.text(line, 20, y);
      y += 5;
    });

    doc.save(`financial-report-${(business?.name || "report").replace(/\s+/g, "-").toLowerCase()}-${new Date().toISOString().split("T")[0]}.pdf`);
  };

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

  return (
    <div className="min-h-screen bg-background pb-20">
      <AppHeader title="Analytics & Financial Reports" showBackButton />

      <div className="container mx-auto px-4 py-6">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">Business Analytics</h1>
          <p className="text-muted-foreground">Track performance and manage your financial records</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Net Earnings</p>
                  <p className="text-2xl font-bold">${allTimeTotals.netEarnings.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">After platform fees</p>
                </div>
                <DollarSign className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardContent>
          </Card>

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

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              Performance Overview
            </TabsTrigger>
            <TabsTrigger value="financial" className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              Financial Reports & Tax
            </TabsTrigger>
          </TabsList>

          {/* ─── OVERVIEW TAB ─── */}
          <TabsContent value="overview" className="space-y-6">
            <Card>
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
                        <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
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
                        <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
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
                  Sales by Item
                </CardTitle>
                <CardDescription>Breakdown of sales per menu item</CardDescription>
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
                          <Tooltip formatter={(value: any) => [`$${value.toFixed(2)}`, 'Revenue']} contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                          <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                      {salesByItem.slice(0, 5).map((item) => (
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Peak Hours Analysis
                </CardTitle>
                <CardDescription>Identify your busiest times of day</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={peakHoursData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                      <XAxis dataKey="hour" interval={3} className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                      <Area type="monotone" dataKey="orders" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Customer Demographics
                </CardTitle>
                <CardDescription>New vs returning customer breakdown</CardDescription>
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
                        <Pie data={customerDemographics} cx="50%" cy="50%" labelLine={false} outerRadius={60} fill="#8884d8" dataKey="value" label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}>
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
          </TabsContent>

          {/* ─── FINANCIAL REPORTS TAB ─── */}
          <TabsContent value="financial" className="space-y-6">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Bonaire Expenditure Tax Reminder:</strong> The "Tax Collected" amounts below were collected from customers on your behalf. You are responsible for remitting this to the Bonaire tax authority. This report can be used as supporting documentation.
              </AlertDescription>
            </Alert>

            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Financial Reports</h2>
              <Select value={financialPeriod} onValueChange={setFinancialPeriod}>
                <SelectTrigger className="w-44">
                  <SelectValue placeholder="Select period" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="this-month">This Month</SelectItem>
                  <SelectItem value="last-month">Last Month</SelectItem>
                  <SelectItem value="this-quarter">This Quarter</SelectItem>
                  <SelectItem value="all-time">All Time</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card className="border-green-200 dark:border-green-800">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-muted-foreground">Gross Sales</p>
                    <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                      <DollarSign className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold">${financialTotals.grossSales.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Items subtotal (before fees)</p>
                </CardContent>
              </Card>

              <Card className="border-amber-200 dark:border-amber-800">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-muted-foreground">Tax Collected</p>
                    <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                      <Percent className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold">${financialTotals.taxCollected.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Remit to Bonaire tax authority</p>
                </CardContent>
              </Card>

              <Card className="border-red-200 dark:border-red-800">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-muted-foreground">Platform Fees</p>
                    <div className="w-9 h-9 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                      <TrendingUp className="h-4 w-4 text-red-500 dark:text-red-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold">${financialTotals.platformFees.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">inBonaire platform fees paid</p>
                </CardContent>
              </Card>

              <Card className="border-blue-200 dark:border-blue-800">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-muted-foreground">Net Earnings</p>
                    <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                      <Receipt className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold">${financialTotals.netEarnings.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Your actual payout</p>
                </CardContent>
              </Card>
            </div>

            {/* Monthly Tax Summary Table */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Monthly Tax Summary
                </CardTitle>
                <CardDescription>
                  Grouped by calendar month — use this for periodic tax filing
                </CardDescription>
              </CardHeader>
              <CardContent>
                {monthlyTaxSummary.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Receipt className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>No transaction data yet</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Month</TableHead>
                          <TableHead className="text-right">Orders</TableHead>
                          <TableHead className="text-right">Gross Sales</TableHead>
                          <TableHead className="text-right">Tax Collected</TableHead>
                          <TableHead className="text-right">Platform Fees</TableHead>
                          <TableHead className="text-right">Net Earnings</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {monthlyTaxSummary.map((row) => (
                          <TableRow key={row.sortKey}>
                            <TableCell className="font-medium">{row.month}</TableCell>
                            <TableCell className="text-right">{row.orders}</TableCell>
                            <TableCell className="text-right">${row.grossSales.toFixed(2)}</TableCell>
                            <TableCell className="text-right">
                              <Badge variant="outline" className="text-amber-700 border-amber-300 dark:text-amber-400 dark:border-amber-700">
                                ${row.taxCollected.toFixed(2)}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right text-red-600 dark:text-red-400">-${row.platformFees.toFixed(2)}</TableCell>
                            <TableCell className="text-right font-semibold text-green-600 dark:text-green-400">${row.netEarnings.toFixed(2)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Per-Order Transaction Table */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Transaction History
                </CardTitle>
                <CardDescription>
                  Full breakdown per order — showing {financialOrders.length} transactions for selected period
                </CardDescription>
              </CardHeader>
              <CardContent>
                {financialOrders.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-12 w-12 mx-auto mb-2 opacity-20" />
                    <p>No orders in this period</p>
                  </div>
                ) : (
                  <ScrollArea className="h-[400px]">
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Date</TableHead>
                            <TableHead>Order #</TableHead>
                            <TableHead className="text-right">Gross Sales</TableHead>
                            <TableHead className="text-right">Tax</TableHead>
                            <TableHead className="text-right">Platform Fee</TableHead>
                            <TableHead className="text-right">Net Earnings</TableHead>
                            <TableHead>Method</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {[...financialOrders]
                            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                            .map((order) => {
                              const { grossSales, taxAmount, feePercent, platformFee, netEarnings } = getOrderFinancials(order);
                              return (
                                <TableRow key={order.id}>
                                  <TableCell className="text-sm">
                                    {new Date(order.createdAt).toLocaleDateString()}
                                  </TableCell>
                                  <TableCell className="font-mono text-xs">
                                    {order.orderNumber || `#${order.id}`}
                                  </TableCell>
                                  <TableCell className="text-right">${grossSales.toFixed(2)}</TableCell>
                                  <TableCell className="text-right">
                                    <span className="text-amber-600 dark:text-amber-400">${taxAmount.toFixed(2)}</span>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <span className="text-red-500 text-xs">
                                      {feePercent.toFixed(1)}%<br />${platformFee.toFixed(2)}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right font-semibold text-green-600 dark:text-green-400">
                                    ${netEarnings.toFixed(2)}
                                  </TableCell>
                                  <TableCell>
                                    <Badge variant="secondary" className="text-xs capitalize">
                                      {order.paymentMethod || 'wallet'}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                        </TableBody>
                      </Table>
                    </div>
                  </ScrollArea>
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
                  Download your financial data for accounting and tax filing
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button
                  className="w-full justify-start gap-2"
                  onClick={exportToCSV}
                  disabled={orders.length === 0}
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  Export Full Financial Report (CSV)
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2"
                  onClick={exportToPDF}
                >
                  <FileText className="h-4 w-4" />
                  Export Financial Report (PDF)
                </Button>
                <p className="text-xs text-muted-foreground">
                  Both exports include: gross sales, tax collected, platform fees, net earnings, monthly tax summary, and full transaction history. Period selector above applies to CSV/PDF exports.
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
