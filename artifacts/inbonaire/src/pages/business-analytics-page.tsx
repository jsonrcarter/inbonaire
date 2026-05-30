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
  Clock, Receipt, AlertCircle, Percent, RotateCcw, ShoppingCart,
  Package, Ticket
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PieChart, Pie, Cell, AreaChart, Area } from "recharts";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { getPlatformFeePercent } from "@shared/pricing";

const COLORS = ['#8884d8', '#82ca9d', '#f97316', '#ff8042', '#0088FE', '#00C49F', '#a855f7', '#ef4444'];

function DeltaBadge({ current, previous, format = 'number', lowerIsBetter = false }: {
  current: number;
  previous: number;
  format?: 'number' | 'currency' | 'percent';
  lowerIsBetter?: boolean;
}) {
  if (previous === undefined || previous === null || current === undefined || current === null) {
    return <span className="text-xs text-muted-foreground px-1">N/A</span>;
  }
  if (previous === 0 && current === 0) return null;
  if (previous === 0) {
    return <span className="text-xs text-muted-foreground px-1">No comparison data</span>;
  }
  const pct = Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
  const isUp = pct >= 0;
  const isGood = lowerIsBetter ? !isUp : isUp;
  const absVal = Math.abs(pct);
  const label = absVal >= 1000 ? '>999%' : `${absVal.toFixed(1)}%`;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-medium px-1.5 py-0.5 rounded-full ${isGood ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400' : 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400'}`}>
      {isUp ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
      {label}
    </span>
  );
}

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
  const [financialPeriod, setFinancialPeriod] = useState<string>("this-month");
  const [revenueTrendMode, setRevenueTrendMode] = useState<string>("daily");
  const [topItemsSort, setTopItemsSort] = useState<string>("revenue");
  const [dateRangeStart, setDateRangeStart] = useState<string>("");
  const [dateRangeEnd, setDateRangeEnd] = useState<string>("");
  const [appliedDateStart, setAppliedDateStart] = useState<string>("");
  const [appliedDateEnd, setAppliedDateEnd] = useState<string>("");
  const [dateValidationError, setDateValidationError] = useState<string>("");

  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);

  const analyticsQueryParams = useMemo(() => {
    const params = new URLSearchParams();
    const now = new Date();

    if (appliedDateStart || appliedDateEnd) {
      // Custom date range applied
      if (appliedDateStart) params.set('startDate', appliedDateStart);
      if (appliedDateEnd) params.set('endDate', appliedDateEnd);
      // Comparison = prior period of equal length
      if (appliedDateStart && appliedDateEnd) {
        const start = new Date(appliedDateStart);
        const end = new Date(appliedDateEnd);
        const durMs = end.getTime() - start.getTime() + 86400000;
        const cEnd = new Date(start.getTime() - 1);
        const cStart = new Date(cEnd.getTime() - durMs + 1);
        params.set('compareStart', cStart.toISOString().split('T')[0]);
        params.set('compareEnd', cEnd.toISOString().split('T')[0]);
      }
    } else {
      // Default: current month as base period, last month as comparison
      const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      params.set('startDate', thisMonthStart.toISOString().split('T')[0]);
      params.set('endDate', now.toISOString().split('T')[0]);
      const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
      params.set('compareStart', lastMonthStart.toISOString().split('T')[0]);
      params.set('compareEnd', lastMonthEnd.toISOString().split('T')[0]);
    }
    return params.toString();
  }, [appliedDateStart, appliedDateEnd]);

  const { data: analytics, isLoading: analyticsLoading, isError: analyticsError, refetch: refetchAnalytics } = useQuery<any>({
    queryKey: ['/api/business', business?.id, 'analytics', analyticsQueryParams],
    queryFn: async () => {
      const qs = analyticsQueryParams ? `?${analyticsQueryParams}` : '';
      const res = await fetch(`/api/business/${business?.id}/analytics${qs}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch analytics');
      return res.json();
    },
    enabled: !!business?.id,
  });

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
    sections.push([escapeCSV('Tax (if applicable)'), escapeCSV(financialTotals.taxCollected.toFixed(2))]);
    sections.push([escapeCSV('Platform Fees Paid'), escapeCSV(financialTotals.platformFees.toFixed(2))]);
    sections.push([escapeCSV('Net Earnings'), escapeCSV(financialTotals.netEarnings.toFixed(2))]);
    sections.push([escapeCSV('Total Orders (period)'), escapeCSV(financialOrders.length)]);
    sections.push([]);

    sections.push([escapeCSV('MONTHLY TAX SUMMARY')]);
    sections.push([escapeCSV('Month'), escapeCSV('Orders'), escapeCSV('Gross Sales'), escapeCSV('Tax'), escapeCSV('Platform Fees'), escapeCSV('Net Earnings')]);
    monthlyTaxSummary.forEach(row => {
      sections.push([
        escapeCSV(row.month), escapeCSV(row.orders), escapeCSV(row.grossSales.toFixed(2)),
        escapeCSV(row.taxCollected.toFixed(2)), escapeCSV(row.platformFees.toFixed(2)), escapeCSV(row.netEarnings.toFixed(2)),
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

    sections.push([escapeCSV('NOTE: If tax was collected on orders, businesses are responsible for remitting that amount to the relevant tax authority per local regulations.')]);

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
      ["Tax (if applicable)", `$${financialTotals.taxCollected.toFixed(2)}`],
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
      doc.text("Tax", 120, y);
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

    if (analytics?.topItemsByRevenue?.length > 0) {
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
      analytics.topItemsByRevenue.slice(0, 10).forEach((item: any) => {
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
      "NOTE: If tax was collected on orders, businesses are responsible for remitting that amount to the relevant tax authority per local regulations. Net Earnings = Gross Sales minus Platform Fees (excludes tax, as tax is collected on behalf of customers).",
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

  const topItems = topItemsSort === 'revenue' ? (analytics?.topItemsByRevenue || []) : (analytics?.topItemsByQuantity || []);
  const revenueTrendData = analytics?.revenueTrend?.[revenueTrendMode] || [];
  const customerMetrics = analytics?.customerMetrics || { newCustomers: 0, returningCustomers: 0, totalCustomers: 0, avgOrderValue: 0 };
  const returnMetrics = analytics?.returnMetrics || { totalReturns: 0, totalRefundAmount: 0, returnRate: 0, reasonBreakdown: [], resolutionBreakdown: [], topReturnedItems: [] };
  const peakHours = analytics?.peakHours || [];
  const peakDays = analytics?.peakDays || [];
  const comparison = analytics?.comparison ?? null;
  const isDateRangeActive = !!(appliedDateStart || appliedDateEnd);

  const comparisonLabel = useMemo(() => {
    // Default (no custom filter applied) → always "vs. last month"
    if (!isDateRangeActive) return 'vs. last month';
    if (!comparison?.periodStart) return '';
    const start = new Date(comparison.periodStart);
    const end = comparison.periodEnd ? new Date(comparison.periodEnd) : null;
    const fmt = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (end) return `vs. ${fmt(start)}–${fmt(end)}`;
    return `vs. ${fmt(start)}`;
  }, [comparison, isDateRangeActive]);

  const customerPieData = [
    { name: 'New Customers', value: customerMetrics.newCustomers },
    { name: 'Returning Customers', value: customerMetrics.returningCustomers },
  ];

  const clearDateRange = () => {
    setDateRangeStart("");
    setDateRangeEnd("");
    setAppliedDateStart("");
    setAppliedDateEnd("");
    setDateValidationError("");
  };

  const applyDateRange = () => {
    if (dateRangeStart && dateRangeEnd && dateRangeStart > dateRangeEnd) {
      setDateValidationError('"From" date cannot be after "To" date.');
      return;
    }
    setDateValidationError("");
    setAppliedDateStart(dateRangeStart);
    setAppliedDateEnd(dateRangeEnd);
  };

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader title="Analytics & Financial Reports" showBackButton />

      <div className="container mx-auto px-4 py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-bold">Business Analytics</h1>
            <p className="text-muted-foreground">Track performance and manage your financial records</p>
          </div>
          <div className="flex flex-col items-start gap-1">
            <div className="flex items-center gap-2">
              <div>
                <Label className="text-xs text-muted-foreground">From</Label>
                <Input
                  type="date"
                  value={dateRangeStart}
                  max={dateRangeEnd || todayStr}
                  onChange={(e) => { setDateRangeStart(e.target.value); setDateValidationError(""); }}
                  className="h-9 w-36"
                />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">To</Label>
                <Input
                  type="date"
                  value={dateRangeEnd}
                  min={dateRangeStart || undefined}
                  max={todayStr}
                  onChange={(e) => { setDateRangeEnd(e.target.value); setDateValidationError(""); }}
                  className="h-9 w-36"
                />
              </div>
              <Button size="sm" onClick={applyDateRange} className="mt-5">
                Apply
              </Button>
              {(dateRangeStart || dateRangeEnd || isDateRangeActive) && (
                <Button variant="ghost" size="sm" onClick={clearDateRange} className="mt-5">
                  Clear
                </Button>
              )}
            </div>
            {dateValidationError && (
              <p className="text-xs text-destructive mt-1">{dateValidationError}</p>
            )}
            {isDateRangeActive && (
              <p className="text-xs text-muted-foreground">
                Showing: {appliedDateStart || "beginning"} → {appliedDateEnd || "today"}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground">Net Earnings</p>
                  {analyticsLoading ? (
                    <div className="h-8 w-24 bg-muted rounded animate-pulse mt-1" />
                  ) : analyticsError ? (
                    <p className="text-2xl font-bold text-muted-foreground">—</p>
                  ) : (
                    <p className="text-2xl font-bold">${(analytics?.netEarnings ?? 0).toFixed(2)}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <p className="text-xs text-muted-foreground">After fees{isDateRangeActive ? " · filtered" : ""}</p>
                    {!analyticsLoading && !analyticsError && comparison && (
                      <DeltaBadge current={analytics?.netEarnings ?? 0} previous={comparison.netEarnings} />
                    )}
                  </div>
                  {!analyticsLoading && !analyticsError && comparison && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">{comparisonLabel}</p>
                  )}
                </div>
                <DollarSign className="h-8 w-8 text-muted-foreground flex-shrink-0 ml-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground">Total Orders</p>
                  {analyticsLoading ? (
                    <div className="h-8 w-16 bg-muted rounded animate-pulse mt-1" />
                  ) : analyticsError ? (
                    <p className="text-2xl font-bold text-muted-foreground">—</p>
                  ) : (
                    <p className="text-2xl font-bold">{analytics?.totalOrders ?? 0}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {isDateRangeActive && !analyticsLoading && !analyticsError && (
                      <p className="text-xs text-muted-foreground">In range</p>
                    )}
                    {!analyticsLoading && !analyticsError && comparison && (
                      <DeltaBadge current={analytics?.totalOrders ?? 0} previous={comparison.totalOrders} />
                    )}
                  </div>
                  {!analyticsLoading && !analyticsError && comparison && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">{comparisonLabel}</p>
                  )}
                </div>
                <ShoppingCart className="h-8 w-8 text-muted-foreground flex-shrink-0 ml-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground">Customers</p>
                  {analyticsLoading ? (
                    <div className="h-8 w-16 bg-muted rounded animate-pulse mt-1" />
                  ) : analyticsError ? (
                    <p className="text-2xl font-bold text-muted-foreground">—</p>
                  ) : (
                    <p className="text-2xl font-bold">{customerMetrics.totalCustomers}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {!analyticsLoading && !analyticsError && (
                      <p className="text-xs text-muted-foreground">Avg ${customerMetrics.avgOrderValue.toFixed(2)}</p>
                    )}
                    {!analyticsLoading && !analyticsError && comparison && (
                      <DeltaBadge current={customerMetrics.totalCustomers} previous={comparison.totalCustomers} />
                    )}
                  </div>
                  {!analyticsLoading && !analyticsError && comparison && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">{comparisonLabel}</p>
                  )}
                </div>
                <Users className="h-8 w-8 text-muted-foreground flex-shrink-0 ml-2" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-muted-foreground">Revenue</p>
                  {analyticsLoading ? (
                    <div className="h-8 w-20 bg-muted rounded animate-pulse mt-1" />
                  ) : analyticsError ? (
                    <p className="text-2xl font-bold text-muted-foreground">—</p>
                  ) : (
                    <p className="text-2xl font-bold">${(analytics?.totalRevenue ?? 0).toFixed(2)}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {!analyticsLoading && !analyticsError && (
                      <p className="text-xs text-muted-foreground">Gross sales</p>
                    )}
                    {!analyticsLoading && !analyticsError && comparison && (
                      <DeltaBadge current={analytics?.totalRevenue ?? 0} previous={comparison.totalRevenue} />
                    )}
                  </div>
                  {!analyticsLoading && !analyticsError && comparison && (
                    <p className="text-xs text-muted-foreground/60 mt-0.5">{comparisonLabel}</p>
                  )}
                </div>
                <TrendingUp className="h-8 w-8 text-muted-foreground flex-shrink-0 ml-2" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tax Summary — only shown when business has tax enabled */}
        {(business as any)?.taxRateEnabled && (
          <Card className="mb-6">
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Percent className="h-5 w-5 text-muted-foreground" />
                  <p className="text-sm font-medium">Tax Summary</p>
                  {(business as any)?.taxLabel && (
                    <span className="text-xs px-1.5 py-0.5 bg-muted rounded font-mono">{(business as any).taxLabel}</span>
                  )}
                  {(business as any)?.taxRate && (
                    <span className="text-xs text-muted-foreground">
                      {(parseFloat((business as any).taxRate) * 100).toFixed(1)}% · {(business as any)?.taxInclusive ? 'inclusive' : 'exclusive'}
                    </span>
                  )}
                  {isDateRangeActive && (
                    <span className="text-xs text-muted-foreground italic">filtered</span>
                  )}
                </div>
              </div>
              {analyticsLoading ? (
                <div className="grid grid-cols-3 gap-4">
                  {[0, 1, 2].map(i => (
                    <div key={i} className="h-14 bg-muted rounded animate-pulse" />
                  ))}
                </div>
              ) : analyticsError ? (
                <p className="text-sm text-muted-foreground">Failed to load tax data.</p>
              ) : (
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Tax Collected</p>
                    <p className="text-xl font-bold">${(analytics?.totalTaxCollected ?? 0).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{(business as any)?.taxInclusive ? 'extracted from prices' : 'added at checkout'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Taxable Sales</p>
                    <p className="text-xl font-bold">${(analytics?.taxableSales ?? 0).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">orders with tax applied</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Exempt Sales</p>
                    <p className="text-xl font-bold">${(analytics?.exemptSales ?? 0).toFixed(2)}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">tax-exempt items/orders</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {analyticsError && (
          <Alert variant="destructive" className="mb-4">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="flex items-center justify-between">
              <span>Could not load analytics — try again.</span>
              <Button variant="outline" size="sm" onClick={() => refetchAnalytics()} className="ml-4 h-7 text-xs">
                Retry
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Performance</span>
              <span className="sm:hidden">Perf.</span>
            </TabsTrigger>
            <TabsTrigger value="deep-insights" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              <span className="hidden sm:inline">Deep Insights</span>
              <span className="sm:hidden">Insights</span>
            </TabsTrigger>
            <TabsTrigger value="financial" className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              <span className="hidden sm:inline">Financial</span>
              <span className="sm:hidden">Finance</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {analyticsLoading ? (
              <div className="space-y-4">
                <div className="h-64 bg-muted rounded animate-pulse" />
                <div className="h-64 bg-muted rounded animate-pulse" />
              </div>
            ) : analyticsError ? null : (
              <>
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <TrendingUp className="h-5 w-5" />
                          Revenue Trend
                        </CardTitle>
                        <CardDescription>Track your revenue over time</CardDescription>
                      </div>
                      <Select value={revenueTrendMode} onValueChange={setRevenueTrendMode}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">Daily</SelectItem>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="monthly">Monthly</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {revenueTrendData.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <TrendingUp className="h-12 w-12 mx-auto mb-2 opacity-20" />
                        <p>No revenue data available yet</p>
                      </div>
                    ) : (
                      <div className="h-72">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={revenueTrendData}>
                            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                            <XAxis
                              dataKey={revenueTrendMode === 'daily' ? 'date' : revenueTrendMode === 'weekly' ? 'week' : 'month'}
                              className="text-xs"
                              tickFormatter={(val) => {
                                if (revenueTrendMode === 'daily') {
                                  const d = new Date(val);
                                  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                                }
                                if (revenueTrendMode === 'weekly') {
                                  const d = new Date(val);
                                  return `W ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
                                }
                                const [yr, mo] = val.split('-');
                                const monthNames = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
                                return `${monthNames[parseInt(mo) - 1]} ${yr}`;
                              }}
                            />
                            <YAxis className="text-xs" tickFormatter={(val) => `$${val}`} />
                            <Tooltip
                              contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                              formatter={(value: any) => [`$${Number(value).toFixed(2)}`, 'Revenue']}
                            />
                            <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} strokeWidth={2} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Package className="h-5 w-5" />
                          Top Selling Items
                        </CardTitle>
                        <CardDescription>Best performing items in your catalog</CardDescription>
                      </div>
                      <Select value={topItemsSort} onValueChange={setTopItemsSort}>
                        <SelectTrigger className="w-36">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="revenue">By Revenue</SelectItem>
                          <SelectItem value="quantity">By Quantity</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {topItems.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Package className="h-12 w-12 mx-auto mb-2 opacity-20" />
                        <p>No item sales data available yet</p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topItems.slice(0, 10)} layout="vertical">
                              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                              <XAxis type="number" tickFormatter={(val) => topItemsSort === 'revenue' ? `$${val}` : String(val)} />
                              <YAxis dataKey="name" type="category" width={120} className="text-xs" />
                              <Tooltip
                                formatter={(value: any) => [topItemsSort === 'revenue' ? `$${Number(value).toFixed(2)}` : value, topItemsSort === 'revenue' ? 'Revenue' : 'Quantity']}
                                contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                              />
                              <Bar dataKey={topItemsSort === 'revenue' ? 'revenue' : 'quantity'} fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                          {topItems.slice(0, 5).map((item: any) => (
                            <div key={item.name} className="p-2 rounded-lg bg-muted/30 text-center">
                              <p className="text-xs text-muted-foreground truncate">{item.name}</p>
                              <p className="font-bold">{topItemsSort === 'revenue' ? `$${item.revenue.toFixed(2)}` : item.quantity}</p>
                              <p className="text-xs text-muted-foreground">{topItemsSort === 'revenue' ? 'revenue' : 'sold'}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <div className="grid gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Clock className="h-5 w-5" />
                        Peak Hours
                      </CardTitle>
                      <CardDescription>Busiest times of day (UTC)</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={peakHours}>
                            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                            <XAxis dataKey="hour" interval={3} className="text-xs" />
                            <YAxis className="text-xs" />
                            <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                            <Area type="monotone" dataKey="orders" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.3} />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {peakHours.filter((h: any) => h.orders === Math.max(...peakHours.map((p: any) => p.orders)) && h.orders > 0).map((peak: any) => (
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
                        <Calendar className="h-5 w-5" />
                        Peak Days
                      </CardTitle>
                      <CardDescription>Busiest days of the week (UTC)</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="h-48">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={peakDays}>
                            <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                            <XAxis dataKey="day" className="text-xs" />
                            <YAxis className="text-xs" />
                            <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                            <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {peakDays.filter((d: any) => d.orders === Math.max(...peakDays.map((p: any) => p.orders)) && d.orders > 0).map((peak: any) => (
                          <span key={peak.day} className="px-3 py-1 bg-primary/10 text-primary rounded-full text-sm font-medium">
                            Busiest: {peak.day} ({peak.orders} orders)
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="deep-insights" className="space-y-6">
            {analyticsLoading ? (
              <div className="space-y-4">
                <div className="h-64 bg-muted rounded animate-pulse" />
                <div className="h-64 bg-muted rounded animate-pulse" />
              </div>
            ) : analyticsError ? null : (
              <>
                <div className="grid gap-6 md:grid-cols-2">
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5" />
                        Customer Segments
                      </CardTitle>
                      <CardDescription>New vs returning customer breakdown</CardDescription>
                    </CardHeader>
                    <CardContent>
                      {customerPieData.every(d => d.value === 0) ? (
                        <div className="text-center py-8 text-muted-foreground">
                          <Users className="h-12 w-12 mx-auto mb-2 opacity-20" />
                          <p>No customer data available yet</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="h-48 flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={customerPieData}
                                  cx="50%"
                                  cy="50%"
                                  labelLine={false}
                                  outerRadius={60}
                                  fill="#8884d8"
                                  dataKey="value"
                                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                                >
                                  {customerPieData.map((_entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-lg bg-muted/30 text-center">
                              <p className="text-xs text-muted-foreground">New Customers</p>
                              <p className="text-xl font-bold">{customerMetrics.newCustomers}</p>
                            </div>
                            <div className="p-3 rounded-lg bg-muted/30 text-center">
                              <p className="text-xs text-muted-foreground">Returning</p>
                              <p className="text-xl font-bold">{customerMetrics.returningCustomers}</p>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        Order Value Metrics
                      </CardTitle>
                      <CardDescription>Average order value and customer spending</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-6">
                        <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                          <p className="text-sm text-muted-foreground mb-1">Average Order Value</p>
                          <p className="text-3xl font-bold">${customerMetrics.avgOrderValue.toFixed(2)}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 rounded-lg bg-muted/30 text-center">
                            <p className="text-xs text-muted-foreground">Total Revenue</p>
                            <p className="text-lg font-bold">${(analytics?.totalRevenue || 0).toFixed(2)}</p>
                          </div>
                          <div className="p-3 rounded-lg bg-muted/30 text-center">
                            <p className="text-xs text-muted-foreground">Total Orders</p>
                            <p className="text-lg font-bold">{analytics?.totalOrders || 0}</p>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-muted/30">
                          <p className="text-xs text-muted-foreground mb-1">Avg Rating</p>
                          <div className="flex items-center gap-2">
                            <Star className="h-5 w-5 text-amber-500 fill-amber-500" />
                            <p className="text-xl font-bold">{avgRating}</p>
                            <span className="text-xs text-muted-foreground">({reviews.length} reviews)</span>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <RotateCcw className="h-5 w-5" />
                      Returns & Refunds
                    </CardTitle>
                    <CardDescription>
                      Return rate, refund amounts, and reason breakdown
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {returnMetrics.totalReturns === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <RotateCcw className="h-12 w-12 mx-auto mb-2 opacity-20" />
                        <p>No returns recorded yet</p>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          <div className="p-4 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900">
                            <p className="text-sm text-muted-foreground">Return Rate</p>
                            <p className="text-2xl font-bold text-red-600 dark:text-red-400">{returnMetrics.returnRate.toFixed(1)}%</p>
                          </div>
                          <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900">
                            <p className="text-sm text-muted-foreground">Total Returns</p>
                            <p className="text-2xl font-bold">{returnMetrics.totalReturns}</p>
                          </div>
                          <div className="p-4 rounded-lg bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900">
                            <p className="text-sm text-muted-foreground">Total Refunded</p>
                            <p className="text-2xl font-bold">${returnMetrics.totalRefundAmount.toFixed(2)}</p>
                          </div>
                        </div>

                        {returnMetrics.reasonBreakdown.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium mb-3">Return Reason Breakdown</h4>
                            <div className="h-48">
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={returnMetrics.reasonBreakdown.filter((r: any) => r.count > 0)}>
                                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                                  <XAxis dataKey="reason" className="text-xs" angle={-20} textAnchor="end" height={60} />
                                  <YAxis className="text-xs" />
                                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }} />
                                  <Bar dataKey="count" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {returnMetrics.resolutionBreakdown && returnMetrics.resolutionBreakdown.filter((r: any) => r.count > 0).length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium mb-3">Resolution Type Breakdown</h4>
                            <div className="grid grid-cols-3 gap-3">
                              {returnMetrics.resolutionBreakdown.map((r: any) => (
                                <div key={r.resolution} className="p-3 border rounded-lg text-center">
                                  <p className="text-xl font-bold">{r.count}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {r.resolution === 'WALLET' ? 'Wallet Refund' : r.resolution === 'STORE_CREDIT' ? 'Store Credit' : 'Exchange'}
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {returnMetrics.topReturnedItems.length > 0 && (
                          <div>
                            <h4 className="text-sm font-medium mb-3">Top Returned Items</h4>
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Item</TableHead>
                                    <TableHead className="text-right">Returns</TableHead>
                                    <TableHead className="text-right">Total Refund</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {returnMetrics.topReturnedItems.map((item: any) => (
                                    <TableRow key={item.name}>
                                      <TableCell className="font-medium">{item.name}</TableCell>
                                      <TableCell className="text-right">{item.count}</TableCell>
                                      <TableCell className="text-right text-red-600 dark:text-red-400">${item.totalRefund.toFixed(2)}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}
          </TabsContent>

          <TabsContent value="financial" className="space-y-6">
            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>
                <strong>Tax Reminder:</strong> If you collect tax on orders, the amounts below reflect what was collected from customers on your behalf. You are responsible for remitting applicable taxes to the relevant authority per your local regulations. This report can be used as supporting documentation.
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
                    <p className="text-sm font-medium text-muted-foreground">Tax (if applicable)</p>
                    <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                      <Percent className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                  </div>
                  <p className="text-2xl font-bold">${financialTotals.taxCollected.toFixed(2)}</p>
                  <p className="text-xs text-muted-foreground mt-1">Collected from customers</p>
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

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Monthly Financial Summary
                </CardTitle>
                <CardDescription>
                  Grouped by calendar month — use this for periodic reporting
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
                          <TableHead className="text-right">Tax</TableHead>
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

            {(() => {
              const eventFeeMetrics = analytics?.eventFeeMetrics;
              if (!eventFeeMetrics) return null;
              return (
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="flex items-center gap-2">
                          <Ticket className="h-5 w-5" />
                          Event Ticket Fees
                        </CardTitle>
                        <CardDescription>
                          Platform fees charged on ticket sales
                          {(dateRangeStart || dateRangeEnd) ? " for selected date range" : ""}
                        </CardDescription>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">Total Fees</p>
                        <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                          ${eventFeeMetrics.totalFees.toFixed(2)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {eventFeeMetrics.totalTicketsSold} ticket{eventFeeMetrics.totalTicketsSold !== 1 ? "s" : ""} sold
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {eventFeeMetrics.perEvent.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Ticket className="h-12 w-12 mx-auto mb-2 opacity-20" />
                        <p>No ticket fee transactions in this period</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Event</TableHead>
                              <TableHead>Date</TableHead>
                              <TableHead className="text-right">Tickets Sold</TableHead>
                              <TableHead className="text-right">Total Fees</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {eventFeeMetrics.perEvent.map((row: any) => (
                              <TableRow key={row.eventId}>
                                <TableCell className="font-medium">{row.eventTitle}</TableCell>
                                <TableCell className="text-muted-foreground text-sm">
                                  {row.eventDate ? new Date(row.eventDate).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : "—"}
                                </TableCell>
                                <TableCell className="text-right">{row.ticketsSold}</TableCell>
                                <TableCell className="text-right font-semibold text-red-600 dark:text-red-400">
                                  ${row.totalFees.toFixed(2)}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                        <div className="mt-3 pt-3 border-t flex items-center justify-between text-sm">
                          <span className="text-muted-foreground font-medium">Total across all events</span>
                          <div className="flex items-center gap-6">
                            <span className="text-muted-foreground">{eventFeeMetrics.totalTicketsSold} tickets</span>
                            <span className="font-bold text-red-600 dark:text-red-400">
                              ${eventFeeMetrics.totalFees.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })()}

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
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <Button onClick={exportToCSV} variant="outline" className="flex items-center gap-2">
                    <FileSpreadsheet className="h-4 w-4" />
                    Export CSV
                  </Button>
                  <Button onClick={exportToPDF} variant="outline" className="flex items-center gap-2">
                    <FileText className="h-4 w-4" />
                    Export PDF
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}