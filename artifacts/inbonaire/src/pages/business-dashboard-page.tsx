import * as React from "react";
import { useLocation, Link, useSearch } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { uploadToServer } from "@/lib/upload";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { AdvertisementCreditCard } from "@/components/business/advertisement-credit-card";
import { useUrlTab } from "@/hooks/use-url-tab";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import jsQR from "jsqr";
import QRCode from "qrcode";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle, 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { 
  Store, 
  Image,
  Clock, 
  Package,
  ShoppingCart,
  Megaphone,
  Calendar,
  Users,
  MapPin,
  Star,
  MessageSquare,
  Eye,
  Coins,
  FileText,
  TrendingUp,
  Heart,
  BarChart3,
  Upload,
  ChefHat,
  Plus,
  AlertTriangle,
  Utensils,
  Receipt,
  Gift,
  Camera,
  Trophy,
  CreditCard,
  Building2,
  Phone,
  Mail,
  Globe,
  DollarSign,
  PieChart,
  Activity,
  QrCode,
  Download,
  Copy,
  Loader2,
  FileSpreadsheet,
  Percent,
  Sparkles,
  Save,
  Palmtree,
  ChevronDown,
  Truck,
  HelpCircle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Rocket,
} from "lucide-react";
import { getPlatformFeePercent } from "@shared/pricing";
import { Badge } from "@/components/ui/badge";
import { AppHeader } from "@/components/app-header";
import { BusinessUpload } from "@/components/business/business-upload";
import { ServiceDashboard } from "@/components/business/service-dashboard";
import { RestaurantDashboard } from "@/components/business/restaurant-dashboard";
import { RetailDashboard } from "@/components/business/retail-dashboard";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos-new";
import { format, subDays, startOfDay, isToday } from "date-fns";

interface Reservation {
  id: number;
  businessId: number;
  bookingDate: string;
  startTime: string;
  notes: string | null;
  status: string;
}
import { AdsTab } from "@/components/business/ads-tab";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { CRPTabContent } from "@/components/business/crp-tab-content";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { EnhancedStaffManagement } from "@/components/business/enhanced-staff-management";
import { BusinessOrderSettings } from "@/components/business-order-settings";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { OnboardingWizard } from "@/components/business/onboarding-wizard";

interface BusinessCreditInfo {
  balance: string;
  creditType: string | null;
  expiresAt: string | null;
  hasCredit: boolean;
  isExpired?: boolean;
}

function PosterUsageCard() {
  const { data: usageData } = useQuery<{
    monthYear: string;
    generationsUsed: number;
    paidGenerations: number;
    totalGenerationCost: string;
    freeLimit: number;
    pricePerGeneration: string;
    maxSafetyLimit: number;
  }>({
    queryKey: ['/api/poster-usage'],
  });

  const used = usageData?.generationsUsed ?? 0;
  const freeLimit = usageData?.freeLimit ?? 15;
  const paid = usageData?.paidGenerations ?? 0;
  const cost = usageData?.totalGenerationCost ?? '0.00';
  const freeUsed = Math.min(used, freeLimit);

  return (
    <Card className="border-violet-200 dark:border-violet-800">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Sparkles className="h-4 w-4 text-violet-500" />
          AI Poster Generator Usage
        </CardTitle>
        <CardDescription>This month's poster generation usage</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg bg-violet-50 dark:bg-violet-900/20 p-3 border border-violet-200 dark:border-violet-800">
            <p className="text-xs text-muted-foreground mb-1">Free Used</p>
            <p className="text-xl font-bold text-violet-700 dark:text-violet-400">{freeUsed} / {freeLimit}</p>
          </div>
          <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-muted-foreground mb-1">Extra (Paid)</p>
            <p className="text-xl font-bold text-amber-700 dark:text-amber-400">{paid}</p>
          </div>
          <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-3 border border-green-200 dark:border-green-800">
            <p className="text-xs text-muted-foreground mb-1">Extra Cost</p>
            <p className="text-xl font-bold text-green-700 dark:text-green-400">${cost}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PayoutsTabContent({ businessId }: { businessId: number }) {
  const { toast } = useToast();
  const [expandedId, setExpandedId] = React.useState<number | null>(null);

  const { data, isLoading, error } = useQuery<{
    payouts: any[];
    pendingBalance: string;
    business: any;
  }>({
    queryKey: ['/api/business/payouts', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/payouts/${businessId}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch payouts');
      return res.json();
    },
    enabled: !!businessId,
  });

  const payoutList = data?.payouts ?? [];
  const pendingBalance = parseFloat(data?.pendingBalance ?? '0');

  const statusBadge = (status: string) => {
    const styles: Record<string, string> = {
      PENDING: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
      PAID: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400',
      CANCELLED: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    };
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${styles[status] ?? styles.PENDING}`}>
        {status}
      </span>
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => <div key={i} className="h-24 bg-muted rounded-lg animate-pulse" />)}
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-muted-foreground">
          <AlertTriangle className="h-10 w-10 mx-auto mb-3 opacity-40" />
          <p className="font-medium">Unable to load payouts</p>
          <p className="text-sm mt-1">Please try again later or contact support.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Payouts & Settlements</h2>
        <p className="text-sm text-muted-foreground mt-1">Your payout history from inBonaire sales</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Pending Balance</p>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">${pendingBalance.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">Awaiting transfer</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-amber-100 dark:bg-amber-900/40 flex items-center justify-center">
                <Coins className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Total Paid Out</p>
                <p className="text-2xl font-bold">
                  ${payoutList.filter((p: any) => p.status === 'PAID').reduce((s: number, p: any) => s + parseFloat(p.netAmount || 0), 0).toFixed(2)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">All time</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">Payout Periods</p>
                <p className="text-2xl font-bold">{payoutList.length}</p>
                <p className="text-xs text-muted-foreground mt-1">{payoutList.filter((p: any) => p.status === 'PAID').length} paid</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <FileText className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {payoutList.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            <Receipt className="h-16 w-16 mx-auto mb-4 opacity-20" />
            <h3 className="text-lg font-semibold mb-2">No payouts yet</h3>
            <p className="text-sm">Your payout history will appear here once inBonaire processes your first settlement.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4" />
              Payout History
            </CardTitle>
            <CardDescription>Tap a row to see the orders included in that payout</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              {payoutList.map((payout: any) => {
                const isExpanded = expandedId === payout.id;
                const orderIds: number[] = Array.isArray(payout.orderIds) ? payout.orderIds : [];
                const feePercent = (parseFloat(payout.platformFeeRate || 0) * 100).toFixed(2);
                return (
                  <div key={payout.id} className="hover:bg-muted/30 transition-colors">
                    <button
                      className="w-full text-left p-4"
                      onClick={() => setExpandedId(isExpanded ? null : payout.id)}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm">
                              {format(new Date(payout.periodStart), 'MMM d')} – {format(new Date(payout.periodEnd), 'MMM d, yyyy')}
                            </span>
                            {statusBadge(payout.status)}
                          </div>
                          <div className="flex items-center gap-4 mt-1.5 flex-wrap">
                            <span className="text-xs text-muted-foreground">{payout.orderCount} orders</span>
                            <span className="text-xs text-muted-foreground">Gross: ${parseFloat(payout.grossAmount || 0).toFixed(2)}</span>
                            <span className="text-xs text-muted-foreground">Fee ({feePercent}%): −${parseFloat(payout.platformFeeAmount || 0).toFixed(2)}</span>
                          </div>
                          {payout.referenceNote && (
                            <p className="text-xs text-muted-foreground mt-1">Ref: {payout.referenceNote}</p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <p className={`text-lg font-bold ${payout.status === 'PAID' ? 'text-green-600 dark:text-green-400' : 'text-amber-600 dark:text-amber-400'}`}>
                            ${parseFloat(payout.netAmount || 0).toFixed(2)}
                          </p>
                          {payout.paidAt && (
                            <p className="text-xs text-muted-foreground mt-0.5">
                              Paid {format(new Date(payout.paidAt), 'MMM d, yyyy')}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 bg-muted/20 border-t">
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mt-3 mb-2">
                          Orders in this payout ({orderIds.length})
                        </p>
                        {orderIds.length === 0 ? (
                          <p className="text-xs text-muted-foreground">No order details available.</p>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {orderIds.map((orderId: number) => (
                              <span
                                key={orderId}
                                className="inline-flex items-center gap-1 px-2 py-1 bg-background border rounded text-xs font-mono cursor-pointer hover:bg-muted"
                                onClick={() => window.open(`/orders?orderId=${orderId}`, '_blank')}
                              >
                                #{orderId}
                                <ArrowRight className="h-3 w-3 opacity-50" />
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="mt-3 pt-3 border-t grid grid-cols-3 gap-3 text-xs">
                          <div>
                            <p className="text-muted-foreground">Gross Sales</p>
                            <p className="font-semibold">${parseFloat(payout.grossAmount || 0).toFixed(2)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Platform Fee ({feePercent}%)</p>
                            <p className="font-semibold text-red-600 dark:text-red-400">−${parseFloat(payout.platformFeeAmount || 0).toFixed(2)}</p>
                          </div>
                          <div>
                            <p className="text-muted-foreground">Net Payout</p>
                            <p className="font-semibold text-green-600 dark:text-green-400">${parseFloat(payout.netAmount || 0).toFixed(2)}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="border-dashed">
        <CardContent className="p-5">
          <div className="flex items-start gap-3">
            <HelpCircle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium">How payouts work</p>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Payouts are calculated by inBonaire staff at the end of each settlement period. Completed orders are aggregated, the platform fee is deducted, and the net amount is transferred to your account. You'll receive an email confirmation when each payout is processed.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export function BusinessAnalyticsTab({ businessId, onNavigateTab }: { businessId: number; onNavigateTab?: (tab: string) => void }) {
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const { data: orders = [] } = useQuery<any[]>({
    queryKey: ['/api/business/orders', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/orders/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  const totalGrossSales = orders.reduce((sum: number, o: any) => sum + (Number(o.subtotal) || Number(o.totalAmount) || 0), 0);
  const totalTaxCollected = orders.reduce((sum: number, o: any) => sum + (Number(o.taxAmount) || 0), 0);
  const totalPlatformFees = orders.reduce((sum: number, o: any) => {
    const gross = Number(o.subtotal) || Number(o.totalAmount) || 0;
    const pct = getPlatformFeePercent(gross);
    return sum + (gross * pct / 100);
  }, 0);
  const totalNetEarnings = totalGrossSales - totalPlatformFees;
  const totalOrders = orders.length;
  const avgOrderValue = totalOrders > 0 ? totalGrossSales / totalOrders : 0;
  const customerCount = new Set(orders.map((o: any) => o.customerId || o.userId).filter(Boolean)).size;

  const thisMonthOrders = orders.filter((o: any) => {
    const d = new Date(o.createdAt || 0);
    const now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  });
  const thisMonthTax = thisMonthOrders.reduce((sum: number, o: any) => sum + (Number(o.taxAmount) || 0), 0);
  const thisMonthNet = thisMonthOrders.reduce((sum: number, o: any) => {
    const gross = Number(o.subtotal) || Number(o.totalAmount) || 0;
    const pct = getPlatformFeePercent(gross);
    return sum + (gross - gross * pct / 100);
  }, 0);

  const exportThisMonthCSV = () => {
    const rows: any[][] = [];
    rows.push(['This Month Financial Summary']);
    rows.push([`Generated: ${new Date().toLocaleDateString()}`]);
    rows.push([]);
    rows.push(['Gross Sales', thisMonthOrders.reduce((s: number, o: any) => s + (Number(o.subtotal) || Number(o.totalAmount) || 0), 0).toFixed(2)]);
    rows.push(['Tax (if applicable)', thisMonthTax.toFixed(2)]);
    rows.push(['Net Earnings', thisMonthNet.toFixed(2)]);
    rows.push(['Orders', thisMonthOrders.length]);
    rows.push([]);
    rows.push(['Date', 'Order #', 'Gross Sales', 'Tax', 'Net Earnings']);
    thisMonthOrders.forEach((o: any) => {
      const gross = Number(o.subtotal) || Number(o.totalAmount) || 0;
      const pct = getPlatformFeePercent(gross);
      const net = gross - gross * pct / 100;
      const tax = Number(o.taxAmount) || 0;
      rows.push([
        new Date(o.createdAt).toLocaleDateString(),
        o.orderNumber || `#${o.id}`,
        gross.toFixed(2),
        tax.toFixed(2),
        net.toFixed(2),
      ]);
    });
    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tax-report-this-month-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusCounts: Record<string, number> = {
    PENDING: 0, CONFIRMED: 0, PREPARING: 0, READY: 0, COMPLETED: 0, CANCELLED: 0,
  };
  orders.forEach((o: any) => {
    if (o.status && statusCounts[o.status] !== undefined) {
      statusCounts[o.status]++;
    }
  });

  const statusColors: Record<string, string> = {
    PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
    PREPARING: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
    READY: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    COMPLETED: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
    CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  const recentOrders = [...orders]
    .sort((a: any, b: any) => new Date(b.createdAt || b.orderDate || 0).getTime() - new Date(a.createdAt || a.orderDate || 0).getTime())
    .slice(0, 10);

  const last7Days = React.useMemo(() => {
    const days: { label: string; revenue: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const day = subDays(new Date(), i);
      const dayStart = startOfDay(day);
      const dayEnd = new Date(dayStart.getTime() + 86400000);
      const dayRevenue = orders
        .filter((o: any) => {
          const d = new Date(o.createdAt || o.orderDate || 0);
          return d >= dayStart && d < dayEnd;
        })
        .reduce((sum: number, o: any) => sum + (Number(o.subtotal) || Number(o.totalAmount) || 0), 0);
      days.push({ label: format(day, "EEE MM/dd"), revenue: dayRevenue });
    }
    return days;
  }, [orders]);

  const maxDayRevenue = Math.max(...last7Days.map(d => d.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.netEarnings', 'Net Earnings')}</p>
                <p className="text-2xl font-bold">${totalNetEarnings.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.allTime', 'All time')}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.totalOrders', 'Total Orders')}</p>
                <p className="text-2xl font-bold">{totalOrders}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.allTime', 'All time')}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <ShoppingCart className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.avgOrderValue', 'Avg Order Value')}</p>
                <p className="text-2xl font-bold">${avgOrderValue.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.perOrder', 'Per order')}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                <TrendingUp className="h-6 w-6 text-orange-600 dark:text-orange-400" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.customerCount', 'Customer Count')}</p>
                <p className="text-2xl font-bold">{customerCount}</p>
                <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.uniqueCustomers', 'Unique customers')}</p>
              </div>
              <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <PosterUsageCard />

      <Card className="border-primary/30 bg-gradient-to-br from-primary/5 to-background">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-4 w-4" />
            Financial Reports
          </CardTitle>
          <CardDescription>This month's financial snapshot</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 border border-amber-200 dark:border-amber-800">
              <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                <Percent className="h-3 w-3" /> Tax (if applicable)
              </p>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-400">${thisMonthTax.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">Collected from customers</p>
            </div>
            <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-3 border border-green-200 dark:border-green-800">
              <p className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                <DollarSign className="h-3 w-3" /> Net Earnings
              </p>
              <p className="text-xl font-bold text-green-700 dark:text-green-400">${thisMonthNet.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground mt-0.5">This month</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              className="flex-1 gap-2"
              onClick={() => { setLocation('/business-analytics'); }}
            >
              <BarChart3 className="h-4 w-4" />
              Full Financial Report
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 gap-2"
              onClick={exportThisMonthCSV}
              disabled={thisMonthOrders.length === 0}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('business.dashboard.orders.ordersByStatus', 'Orders by Status')}</CardTitle>
          <CardDescription>{t('business.dashboard.orders.statusBreakdown', 'Breakdown of all orders by their current status')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            {Object.entries(statusCounts).map(([status, count]) => (
              <div key={status} className="flex items-center gap-2">
                <span className={`inline-flex items-center px-3 py-1.5 rounded-full text-sm font-medium ${statusColors[status]}`}>
                  {status}: {count}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('business.dashboard.orders.recentOrders', 'Recent Orders')}</CardTitle>
          <CardDescription>{t('business.dashboard.orders.latest10', 'Latest 10 orders')}</CardDescription>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <ShoppingCart className="h-12 w-12 mx-auto mb-2 opacity-20" />
              <p>{t('business.dashboard.orders.noOrders', 'No orders yet')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 border-b">
                  <tr>
                    <th className="text-left p-3 font-medium">{t('business.dashboard.orders.orderNumber', 'Order #')}</th>
                    <th className="text-left p-3 font-medium">{t('business.dashboard.orders.customer', 'Customer')}</th>
                    <th className="text-left p-3 font-medium">{t('business.dashboard.orders.items', 'Items')}</th>
                    <th className="text-left p-3 font-medium">{t('business.dashboard.orders.total', 'Total')}</th>
                    <th className="text-left p-3 font-medium">{t('common.status', 'Status')}</th>
                    <th className="text-left p-3 font-medium">{t('common.date', 'Date')}</th>
                    <th className="text-right p-3 font-medium">{t('common.actions', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {recentOrders.map((order: any) => (
                    <tr key={order.id}>
                      <td className="p-3 font-mono text-xs">#{order.id}</td>
                      <td className="p-3">{order.customerName || order.customerId || "—"}</td>
                      <td className="p-3">{order.items?.length || order.itemCount || "—"}</td>
                      <td className="p-3 font-medium">${(Number(order.subtotal) || Number(order.totalAmount) || 0).toFixed(2)}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[order.status] || "bg-gray-100 text-gray-800"}`}>
                          {order.status}
                        </span>
                        {order.paymentStatus === 'PARTIAL' && (
                          <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                            Partial refund — ${parseFloat(order.refundAmount || '0').toFixed(2)}
                          </span>
                        )}
                        {order.paymentStatus === 'REFUNDED' && (
                          <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                            Refunded
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-muted-foreground text-xs">
                        {order.createdAt || order.orderDate
                          ? format(new Date(order.createdAt || order.orderDate), "MMM dd, yyyy")
                          : "—"}
                      </td>
                      <td className="p-3 text-right">
                        <Button 
                          variant="ghost" 
                          size="sm" 
                          className="h-8 w-8 p-0"
                          onClick={() => {
                            window.open(`/orders?orderId=${order.id}`, '_blank');
                          }}
                        >
                          <Eye className="h-4 w-4" />
                          <span className="sr-only">View</span>
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('business.dashboard.overview.revenueByDay', 'Revenue by Day')}</CardTitle>
          <CardDescription>{t('business.dashboard.overview.last7Days', 'Last 7 days of revenue')}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {last7Days.map((day, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <span className="text-xs text-muted-foreground w-24 shrink-0">{day.label}</span>
                <div className="flex-1 h-6 bg-muted/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary/80 rounded-full transition-all"
                    style={{ width: `${Math.max((day.revenue / maxDayRevenue) * 100, day.revenue > 0 ? 3 : 0)}%` }}
                  />
                </div>
                <span className="text-xs font-medium w-20 text-right">${day.revenue.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CustomerQRCodeSection({ businessId, businessName }: { businessId?: number, businessName?: string }) {
  const [qrCodeUrl, setQrCodeUrl] = React.useState<string>("");
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const tabUrl = businessId ? `${window.location.origin}/start-tab/${businessId}` : "";
  
  React.useEffect(() => {
    if (tabUrl) {
      QRCode.toDataURL(tabUrl, { 
        width: 300,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' }
      }).then(setQrCodeUrl).catch(console.error);
    }
  }, [tabUrl]);

  const handleDownloadQR = () => {
    if (!qrCodeUrl) return;
    const link = document.createElement('a');
    link.download = `${businessName || 'business'}-order-qr.png`;
    link.href = qrCodeUrl;
    link.click();
    toast({ title: t('business.dashboard.pos.qrDownloaded', 'QR Code Downloaded') });
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(tabUrl);
    toast({ title: t('business.dashboard.pos.linkCopied', 'Link Copied'), description: t('business.dashboard.pos.shareLink', 'Share this link with customers') });
  };

  if (!businessId) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <p>{t('business.dashboard.noBusinessSelected', 'No business selected')}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row gap-6 items-center">
      <div className="bg-white p-4 rounded-lg shadow-sm border">
        {qrCodeUrl ? (
          <img src={qrCodeUrl} alt="Customer Order QR Code" className="w-48 h-48" />
        ) : (
          <div className="w-48 h-48 bg-muted animate-pulse rounded" />
        )}
      </div>
      <div className="flex-1 space-y-4">
        <div>
          <h4 className="font-medium mb-1">{t('business.dashboard.pos.howItWorks', 'How it works:')}</h4>
          <ol className="text-sm text-muted-foreground space-y-1 list-decimal list-inside">
            <li>{t('business.dashboard.pos.step1', 'Customer scans QR code with their phone')}</li>
            <li>{t('business.dashboard.pos.step2', 'They log in and start their own tab')}</li>
            <li>{t('business.dashboard.pos.step3', 'They can browse menu and add items')}</li>
            <li>{t('business.dashboard.pos.step4', 'Friends can join with the pool code to split the bill')}</li>
          </ol>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={handleDownloadQR} disabled={!qrCodeUrl}>
            <Download className="h-4 w-4 mr-2" />
            {t('business.dashboard.pos.downloadQR', 'Download QR')}
          </Button>
          <Button variant="outline" onClick={handleCopyLink}>
            <Copy className="h-4 w-4 mr-2" />
            {t('business.dashboard.pos.copyLink', 'Copy Link')}
          </Button>
        </div>
        <div className="text-xs text-muted-foreground break-all">
          <span className="font-medium">{t('business.dashboard.pos.directLink', 'Direct Link:')}</span> {tabUrl}
        </div>
      </div>
    </div>
  );
}

export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business: ownBusiness, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  const isAdminUser = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  const searchParams = useSearch();
  const urlBusinessIdParam = new URLSearchParams(searchParams).get('businessId');
  const [adminBusinessId, setAdminBusinessId] = React.useState<number | null>(
    urlBusinessIdParam ? Number(urlBusinessIdParam) : null
  );
  const [adminSearchQuery, setAdminSearchQuery] = React.useState('');
  const [coordBannerDismissed, setCoordBannerDismissed] = React.useState(() => {
    try { return localStorage.getItem('coord-banner-dismissed') === String(business?.id); } catch { return false; }
  });

  const { data: adminSearchResults = [] } = useQuery<any[]>({
    queryKey: ['/api/businesses/admin-search', adminSearchQuery],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '15' });
      if (adminSearchQuery) params.set('search', adminSearchQuery);
      const res = await fetch(`/api/admin/businesses?${params}`, { credentials: 'include' });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : (data.businesses || []);
    },
    enabled: isAdminUser && !hasBusinessAccount,
  });

  const { data: adminBusinessData, isLoading: isAdminBusinessLoading } = useQuery<any>({
    queryKey: ['/api/businesses', adminBusinessId],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${adminBusinessId}`, { credentials: 'include' });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isAdminUser && !!adminBusinessId,
  });

  const isAdminViewMode = isAdminUser && !ownBusiness && !!adminBusinessId && !!adminBusinessData;
  const business = ownBusiness ?? (isAdminViewMode ? (adminBusinessData as typeof ownBusiness) : undefined);
  const urlTab = useUrlTab();
  const [activeTab, setActiveTab] = React.useState("overview");
  const [wizardOpen, setWizardOpen] = React.useState(false);
  const [localOnboardingStep, setLocalOnboardingStep] = React.useState<number>(0);
  // Used to force-remount sub-dashboards at a specific tab when the wizard sends the user to add a listing
  const [subDashboardMount, setSubDashboardMount] = React.useState<{ key: number; tab: string }>({ key: 0, tab: "overview" });
  const { toast } = useToast();
  const { t } = useLanguage();
  const { data: businessOrders = [] } = useQuery<any[]>({
    queryKey: ['/api/business/orders', business?.id],
    queryFn: async () => {
      if (!business?.id) return [];
      const res = await fetch(`/api/business/orders/${business.id}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!business?.id
  });

  const todaysRevenue = React.useMemo(() => {
    return businessOrders
      .filter((o: any) => {
        try { return isToday(new Date(o.createdAt || o.orderDate)); } catch { return false; }
      })
      .reduce((sum: number, o: any) => sum + (Number(o.total) || Number(o.totalAmount) || 0), 0);
  }, [businessOrders]);

  const activeCustomerCount = React.useMemo(() => {
    const ids = new Set(businessOrders.map((o: any) => o.customerId || o.userId).filter(Boolean));
    return ids.size;
  }, [businessOrders]);

  const pendingOrderCount = React.useMemo(() => {
    return businessOrders.filter((o: any) => o.status === 'PENDING').length;
  }, [businessOrders]);

  const logoFileRef = React.useRef<HTMLInputElement>(null);
  const coverFileRef = React.useRef<HTMLInputElement>(null);
  const chefFileRef = React.useRef<HTMLInputElement>(null);
  const [isUploadingLogo, setIsUploadingLogo] = React.useState(false);
  const [isUploadingCover, setIsUploadingCover] = React.useState(false);
  const [isUploadingChefPhoto, setIsUploadingChefPhoto] = React.useState(false);

  const handleProfileMediaUpload = async (file: File, field: 'logoUrl' | 'coverImageUrl' | 'chefPhotoUrl', setLoading: (v: boolean) => void) => {
    if (!business?.id) return;
    setLoading(true);
    try {
      const folder = field === 'logoUrl' ? 'business-logos' : field === 'coverImageUrl' ? 'business-covers' : 'chef-photos';
      const url = await uploadToServer(file, folder, business.id);
      const dbField = field === 'coverImageUrl' ? 'imageUrl' : field;
      await apiRequest('PATCH', `/api/businesses/${business.id}`, { [dbField]: url });
      queryClient.invalidateQueries({ queryKey: ['/api/user/business'] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
      toast({ title: t('business.dashboard.uploadSuccess', 'Photo updated successfully!') });
    } catch (err: any) {
      toast({ title: t('common.error', 'Error'), description: err.message || 'Upload failed', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const [activeMediaTab, setActiveMediaTab] = React.useState("gallery");

  const [chefName, setChefName] = React.useState(business?.chefName || "");
  const [chefBio, setChefBio] = React.useState(business?.chefBio || "");
  const [chefPhotoUrl, setChefPhotoUrl] = React.useState(business?.chefPhotoUrl || "");
  const [isChefDialogOpen, setIsChefDialogOpen] = React.useState(false);
  const [isSavingChef, setIsSavingChef] = React.useState(false);

  const [businessDescription, setBusinessDescription] = React.useState(business?.description || "");
  const [cuisineCategories, setCuisineCategories] = React.useState<string[]>(business?.cuisineCategories || []);
  const [isEditingProfile, setIsEditingProfile] = React.useState(false);
  const [isSavingProfile, setIsSavingProfile] = React.useState(false);

  const [operatingHours, setOperatingHours] = React.useState<Record<string, {open: string, close: string, closed: boolean}>>({
    Monday: { open: "09:00", close: "22:00", closed: false },
    Tuesday: { open: "09:00", close: "22:00", closed: false },
    Wednesday: { open: "09:00", close: "22:00", closed: false },
    Thursday: { open: "09:00", close: "22:00", closed: false },
    Friday: { open: "09:00", close: "22:00", closed: false },
    Saturday: { open: "10:00", close: "23:00", closed: false },
    Sunday: { open: "10:00", close: "21:00", closed: false },
  });
  const [isEditingHours, setIsEditingHours] = React.useState(false);
  const [isSavingHours, setIsSavingHours] = React.useState(false);

  React.useEffect(() => {
    if (business) {
      setChefName(business.chefName || "");
      setChefBio(business.chefBio || "");
      setChefPhotoUrl(business.chefPhotoUrl || "");
      setBusinessDescription(business.description || "");
      setCuisineCategories(business.cuisineCategories || []);
      if (business.operatingHours) {
        setOperatingHours(business.operatingHours as any);
      }
    }
  }, [business]);

  // Sync onboarding step from server and auto-open wizard for fresh approvals
  React.useEffect(() => {
    if (!business || isAdminViewMode) return;
    const step = (business as any).onboardingStep ?? 0;
    setLocalOnboardingStep(step);
    if (step === 0) {
      setWizardOpen(true);
    }
  }, [business?.id, isAdminViewMode]);

  const handleSaveChefProfile = async () => {
    if (!business?.id) return;
    setIsSavingChef(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        chefName,
        chefBio,
        chefPhotoUrl
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: t('business.dashboard.chefProfileSaved', 'Chef profile saved successfully!') });
      setIsChefDialogOpen(false);
    } catch (error) {
      toast({ title: t('business.dashboard.failedSaveChef', 'Failed to save chef profile'), variant: "destructive" });
    } finally {
      setIsSavingChef(false);
    }
  };

  const handleSaveBusinessProfile = async () => {
    if (!business?.id) return;
    setIsSavingProfile(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        description: businessDescription,
        cuisineCategories
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: t('business.dashboard.profileSaved', 'Business profile saved successfully!') });
      setIsEditingProfile(false);
    } catch (error) {
      toast({ title: t('business.dashboard.failedSaveProfile', 'Failed to save business profile'), variant: "destructive" });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSaveOperatingHours = async () => {
    if (!business?.id) return;
    setIsSavingHours(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${business.id}`, {
        operatingHours
      });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: t('business.dashboard.hoursSaved', 'Operating hours saved successfully!') });
      setIsEditingHours(false);
    } catch (error) {
      toast({ title: t('business.dashboard.failedSaveHours', 'Failed to save operating hours'), variant: "destructive" });
    } finally {
      setIsSavingHours(false);
    }
  };

  const availableCuisineTypes = [
    "Local Soul Food", "Dining", "International", "Fast Food", "Food Truck", "Home Kitchen", "Bakery"
  ];

  const MIN_CUISINE_CATEGORIES = 1;
  const MAX_CUISINE_CATEGORIES = 2;
  
  const toggleCuisineCategory = (category: string) => {
    setCuisineCategories(prev => {
      if (prev.includes(category)) {
        if (prev.length <= MIN_CUISINE_CATEGORIES) {
          toast({ 
            title: t('business.dashboard.minCategoriesRequired', 'Minimum categories required'), 
            description: `${t('business.dashboard.mustHaveCategories', 'You must have at least')} ${MIN_CUISINE_CATEGORIES} ${t('business.dashboard.categorySelected', 'category selected')}.`,
            variant: "destructive" 
          });
          return prev;
        }
        return prev.filter(c => c !== category);
      } else {
        if (prev.length >= MAX_CUISINE_CATEGORIES) {
          toast({ 
            title: t('business.dashboard.maxCategoriesReached', 'Maximum categories reached'), 
            description: `${t('business.dashboard.canOnlySelect', 'You can only select up to')} ${MAX_CUISINE_CATEGORIES} ${t('business.dashboard.categories', 'categories')}.`,
            variant: "destructive" 
          });
          return prev;
        }
        return [...prev, category];
      }
    });
  };

  const { data: creditInfo } = useQuery<BusinessCreditInfo>({
    queryKey: [`/api/business/credits/${business?.id}`],
    enabled: !!business?.id
  });

  const [isResetPinDialogOpen, setIsResetPinDialogOpen] = React.useState(false);
  const [resetPinStep, setResetPinStep] = React.useState<'send' | 'verify' | 'new'>('send');
  const [resetPinCode, setResetPinCode] = React.useState("");
  const [newPin, setNewPin] = React.useState("");
  const [confirmNewPin, setConfirmNewPin] = React.useState("");
  const [isResetingPin, setIsResetingPin] = React.useState(false);

  const handleSendResetCode = async () => {
    setIsResetingPin(true);
    try {
      await apiRequest("POST", "/api/user/send-verification-code", { action: 'change_password' }); // Reusing password change action for PIN
      setResetPinStep('verify');
      toast({ title: t('business.dashboard.codeSent', 'Verification code sent to your email') });
    } catch (error) {
      toast({ title: t('business.dashboard.failedSendCode', 'Failed to send verification code'), variant: "destructive" });
    } finally {
      setIsResetingPin(false);
    }
  };

  const handleVerifyResetCode = async () => {
    setIsResetingPin(true);
    try {
      await apiRequest("POST", "/api/user/verify-code", { code: resetPinCode, action: 'change_password' });
      setResetPinStep('new');
    } catch (error) {
      toast({ title: t('common.invalidCode', 'Invalid verification code'), variant: "destructive" });
    } finally {
      setIsResetingPin(false);
    }
  };

  const handleSaveNewPin = async () => {
    if (newPin !== confirmNewPin) {
      toast({ title: t('auth.passwordsDoNotMatch', 'Passwords do not match'), variant: "destructive" });
      return;
    }
    if (newPin.length < 4) {
      toast({ title: t('business.dashboard.pinTooShort', 'PIN must be at least 4 digits'), variant: "destructive" });
      return;
    }
    
    setIsResetingPin(true);
    try {
      if (!businessAccount?.id) {
        toast({ title: t('business.dashboard.pinUnavailable', 'PIN reset not available in admin view'), variant: "destructive" });
        return;
      }
      await apiRequest("PATCH", `/api/business-accounts/${businessAccount.id}`, { settingsPin: newPin });
      toast({ title: t('business.dashboard.pinResetSuccess', 'Business PIN reset successfully!') });
      setIsResetPinDialogOpen(false);
      setResetPinStep('send');
      setResetPinCode("");
      setNewPin("");
      setConfirmNewPin("");
    } catch (error) {
      toast({ title: t('business.dashboard.failedResetPin', 'Failed to reset PIN'), variant: "destructive" });
    } finally {
      setIsResetingPin(false);
    }
  };

  if (isLoading || (!!adminBusinessId && isAdminBusinessLoading)) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto py-6">
          <div className="animate-pulse space-y-4">
            <div className="h-12 bg-muted rounded"></div>
            <div className="h-32 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-6">
        <Alert variant="destructive">
          <AlertTitle>{t('common.error', 'Error')}</AlertTitle>
          <AlertDescription>
            {error.message || t('business.dashboard.loadError', 'An error occurred while loading your business account.')}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto py-6">
        <Alert>
          <AlertTitle>{t('auth.authRequired', 'Authentication Required')}</AlertTitle>
          <AlertDescription>
            {t('business.dashboard.signInRequired', 'Please sign in to access your business dashboard.')}
            <Button 
              variant="link" 
              className="px-0 text-primary"
              onClick={() => navigate("/auth")}
            >
              {t('auth.signInNow', 'Sign in now')}
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!hasBusinessAccount && !isAdminViewMode) {
    if (isAdminUser) {
      if (adminBusinessId && isAdminBusinessLoading) {
        return (
          <div className="min-h-screen bg-background">
            <AppHeader />
            <div className="flex items-center justify-center py-20">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          </div>
        );
      }
      if (adminBusinessId && !isAdminBusinessLoading && adminBusinessData === null) {
        return (
          <div className="min-h-screen bg-background">
            <AppHeader />
            <div className="container mx-auto px-4 py-12 max-w-lg text-center">
              <AlertTriangle className="h-12 w-12 mx-auto text-amber-500 mb-3" />
              <h2 className="text-xl font-semibold mb-2">Business not found</h2>
              <p className="text-sm text-muted-foreground mb-4">The business you selected could not be loaded. It may have been removed or you may not have access.</p>
              <Button variant="outline" onClick={() => setAdminBusinessId(null)}>← Back to search</Button>
            </div>
          </div>
        );
      }
      return (
        <div className="min-h-screen bg-background">
          <AppHeader />
          <div className="container mx-auto px-4 py-8 max-w-lg">
            <div className="text-center mb-6">
              <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-3" />
              <h2 className="text-xl font-semibold mb-1">Select a Business to Manage</h2>
              <p className="text-sm text-muted-foreground">Search for any business on the platform to view its dashboard</p>
            </div>
            <div className="relative mb-4">
              <Input
                placeholder="Search businesses by name..."
                value={adminSearchQuery}
                onChange={(e) => setAdminSearchQuery(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              {adminSearchResults.map((biz: any) => (
                <button
                  key={biz.id}
                  onClick={() => setAdminBusinessId(biz.id)}
                  className="w-full text-left p-3 rounded-lg border border-border hover:bg-muted/60 transition-colors flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                    {biz.logoUrl ? (
                      <img src={biz.logoUrl} alt={biz.name} className="w-10 h-10 rounded-full object-cover" />
                    ) : (
                      <Store className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{biz.name}</p>
                    <p className="text-xs text-muted-foreground">{biz.businessType}</p>
                  </div>
                </button>
              ))}
              {adminSearchResults.length === 0 && adminSearchQuery && (
                <p className="text-center text-sm text-muted-foreground py-4">No businesses found for "{adminSearchQuery}"</p>
              )}
              {adminSearchResults.length === 0 && !adminSearchQuery && (
                <p className="text-center text-sm text-muted-foreground py-4">Start typing to search businesses</p>
              )}
            </div>
          </div>
        </div>
      );
    }
    {
      const isNewRegistrant = (() => {
        const isNewParam = new URLSearchParams(searchParams).get('new') === '1';
        if (isNewParam) return true;
        if (!user?.createdAt) return false;
        const created = new Date(user.createdAt).getTime();
        const thirtyMinutes = 30 * 60 * 1000;
        return Date.now() - created < thirtyMinutes;
      })();

      return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="container mx-auto px-4 py-12 max-w-lg">
          <div className="text-center mb-8">
            <Building2 className="h-14 w-14 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">
              {isNewRegistrant
                ? 'One more step — check your email'
                : t('business.dashboard.noBusinessAccount', 'No Business Account Found')}
            </h2>
            <p className="text-sm text-muted-foreground">
              {isNewRegistrant
                ? "We sent a verification link to your inbox. Click it and then log back in to access your dashboard."
                : t('business.dashboard.noBusinessExplain', "We couldn't find a business linked to your account.")}
            </p>
          </div>

          <div className="space-y-3">
            {isNewRegistrant ? (
              <>
                {/* Primary action for new registrants: check email */}
                <div className="rounded-lg border-2 border-primary/30 bg-primary/5 p-5 text-sm">
                  <p className="font-semibold text-base mb-2 flex items-center gap-2">
                    <Mail className="h-5 w-5 text-primary" />
                    Check your inbox
                  </p>
                  <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
                    <li>Open the verification email from inBonaire</li>
                    <li>Click the verification link</li>
                    <li>Come back here and log in — you'll go straight to your dashboard</li>
                  </ol>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Don't see it? Check your spam or junk folder.
                  </p>
                </div>

                {/* Secondary: contact support */}
                <a
                  href="mailto:support@inbonaire.com"
                  className="w-full flex items-center justify-between rounded-lg border border-border bg-background hover:bg-muted/50 transition-colors p-4 text-left"
                >
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                      {t('business.dashboard.contactSupport', 'Contact support')}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Didn't receive the email? We can help
                    </p>
                  </div>
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                </a>
              </>
            ) : (
              <>
                {/* Existing account with no business: show all options */}
                <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4 text-sm">
                  <p className="font-medium text-amber-800 dark:text-amber-300 mb-1">
                    Just registered? Check your email first
                  </p>
                  <p className="text-amber-700 dark:text-amber-400">
                    If you signed up as a business owner, you need to verify your email before your dashboard is accessible. Check your inbox (and spam folder) for the verification link, then log back in.
                  </p>
                </div>

                {/* Set up a new business */}
                <button
                  onClick={() => navigate("/business-setup")}
                  className="w-full flex items-center justify-between rounded-lg border border-border bg-background hover:bg-muted/50 transition-colors p-4 text-left"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {t('business.dashboard.createBusinessAccount', 'Set up a new business')}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Create a business profile to start using the dashboard
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                </button>

                {/* Contact support */}
                <a
                  href="mailto:support@inbonaire.com"
                  className="w-full flex items-center justify-between rounded-lg border border-border bg-background hover:bg-muted/50 transition-colors p-4 text-left"
                >
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-muted-foreground" />
                      {t('business.dashboard.contactSupport', 'Contact support')}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      If your business was removed or you can't access your account, we can help
                    </p>
                  </div>
                  <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    );
    }
  }

  const businessType = business?.businessType;

  const quickActions = [
    { label: t('business.dashboard.newMenuItem', 'New Menu Item'), icon: Plus, color: "text-blue-600", action: () => navigate("/business-profile") },
    { label: t('business.dashboard.createPost', 'Create Post'), icon: Megaphone, color: "text-purple-600", action: () => setActiveTab("ads") },
  ];

  const trialDaysLeft = React.useMemo(() => {
    if (!business?.isInFreeTrial || !business?.trialEndsAt) return null;
    const end = new Date(business.trialEndsAt);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 0;
  }, [business]);

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader />

      {isAdminViewMode && (
        <div className="bg-blue-50 dark:bg-blue-950/40 border-b border-blue-200 dark:border-blue-800">
          <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-blue-800 dark:text-blue-300">
              <Eye className="h-4 w-4 shrink-0" />
              <span>Viewing <strong>{business?.name}</strong> as admin</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs h-7 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/40"
              onClick={() => setAdminBusinessId(null)}
            >
              Switch business
            </Button>
          </div>
        </div>
      )}

      {trialDaysLeft !== null && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800">
          <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-amber-800 dark:text-amber-300">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>
                {trialDaysLeft > 0
                  ? `Free trial — ${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} remaining`
                  : 'Your free trial has ended'}
              </span>
            </div>
            <Badge variant="outline" className="text-xs border-amber-400 text-amber-700 dark:text-amber-300 shrink-0">
              30-day trial
            </Badge>
          </div>
        </div>
      )}

      {business && (!business?.latitude || !business?.longitude) && !coordBannerDismissed && (
        <div className="bg-orange-50 dark:bg-orange-950/40 border-b border-orange-200 dark:border-orange-800">
          <div className="container mx-auto px-4 py-2 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-sm text-orange-800 dark:text-orange-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>
                Your business location is missing — customers can't find you on the map.{' '}
                <button
                  onClick={() => navigate('/business-profile')}
                  className="font-semibold underline underline-offset-2"
                >
                  Add coordinates in your profile
                </button>
              </span>
            </div>
            <button
              onClick={() => {
                try { localStorage.setItem('coord-banner-dismissed', String(business.id)); } catch {}
                setCoordBannerDismissed(true);
              }}
              className="text-orange-500 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-200 shrink-0 text-lg leading-none"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {businessType === 'SERVICE' ? (
        <SectionErrorBoundary fallbackTitle="Service Dashboard Error">
          <ServiceDashboard key={`${business?.id ?? businessType}-${subDashboardMount.key}`} businessAccount={businessAccount} business={business} initialTab={subDashboardMount.key > 0 ? subDashboardMount.tab : urlTab} />
        </SectionErrorBoundary>
      ) : businessType === 'RESTAURANT' ? (
        <SectionErrorBoundary fallbackTitle="Restaurant Dashboard Error">
          <RestaurantDashboard key={`${business?.id ?? businessType}-${subDashboardMount.key}`} businessAccount={businessAccount} business={business} initialTab={subDashboardMount.key > 0 ? subDashboardMount.tab : urlTab} />
        </SectionErrorBoundary>
      ) : businessType === 'SHOP' ? (
        <SectionErrorBoundary fallbackTitle="Retail Dashboard Error">
          <RetailDashboard key={`${business?.id ?? businessType}-${subDashboardMount.key}`} businessAccount={businessAccount} business={business} initialTab={subDashboardMount.key > 0 ? subDashboardMount.tab : urlTab} />
        </SectionErrorBoundary>
      ) : (
        <div className="min-h-screen">
          {/* Header Section */}
          <div className="container mx-auto px-6 py-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                  <Store className="h-8 w-8" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">{business?.name || t('business.dashboard.title', 'Business Dashboard')}</h1>
                  <p className="text-muted-foreground">{t('business.dashboard.manageOperations', 'Manage your business operations')}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">
                  {businessAccount?.subscriptionTier || t('business.dashboard.basicPlan', 'Basic Plan')}
                </Badge>
              </div>
            </div>
          </div>

          <Tabs defaultValue="overview" value={activeTab} onValueChange={(val) => {
            if (val === "settings" || val === "analytics" || val === "export") {
              const tabMap: Record<string, string> = { settings: "settings", analytics: "analytics", export: "export" };
              navigate(`/my-business?tab=${tabMap[val] || "settings"}`);
              return;
            }
            setActiveTab(val);
          }}>
            {/* Sticky Tab Bar */}
            <div className="sticky top-0 z-40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
              <div className="container mx-auto px-6">
                <ScrollArea className="w-full whitespace-nowrap">
                  <TabsList className="inline-flex w-max h-12 p-1 bg-transparent">
                    <TabsTrigger value="staff" className="flex items-center gap-2 px-4" data-testid="tab-my-team">
                      <Users className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.myTeam', 'My Team')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="overview" className="flex items-center gap-2 px-4" data-testid="tab-overview">
                      <Store className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.overview', 'Overview')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="ads" className="flex items-center gap-2 px-4" data-testid="tab-ads">
                      <Megaphone className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.ads', 'Ads & Promos')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="engagement" className="flex items-center gap-2 px-4" data-testid="tab-engagement">
                      <Heart className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.engagement', 'Engagement')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="media" className="flex items-center gap-2 px-4" data-testid="tab-media">
                      <Camera className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.media', 'Media')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="scanner" className="flex items-center gap-2 px-4" data-testid="tab-scanner">
                      <Eye className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.scanner', 'Scanner')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="settings" className="flex items-center gap-2 px-4" data-testid="tab-settings">
                      <Building2 className="h-4 w-4" />
                      <span>{t('business.dashboard.tabs.myBusiness', 'My Business')}</span>
                    </TabsTrigger>
                    <TabsTrigger value="payouts" className="flex items-center gap-2 px-4" data-testid="tab-payouts">
                      <Receipt className="h-4 w-4" />
                      <span>Payouts</span>
                    </TabsTrigger>
                  </TabsList>
                  <ScrollBar orientation="horizontal" />
                </ScrollArea>
              </div>
            </div>

            {/* Content Area with consistent padding */}
            <div className="container mx-auto px-4 sm:px-6 py-6">
              {/* OVERVIEW TAB */}
              <TabsContent value="overview" className="space-y-6 mt-0">
                <SectionErrorBoundary sectionName="Dashboard Overview">

                {/* Onboarding resume banner — visible when wizard was dismissed but not completed */}
                {!isAdminViewMode && localOnboardingStep > 0 && localOnboardingStep < 5 && (
                  <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Rocket className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm">Complete your setup ({localOnboardingStep - 1} of 5 steps done)</p>
                      <p className="text-xs text-muted-foreground mt-0.5">Finish setting up your business to go live and start taking orders.</p>
                    </div>
                    <Button size="sm" className="shrink-0 gap-1.5" onClick={() => setWizardOpen(true)}>
                      Continue <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}

                {/* Stats Cards Row */}
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.todaysRevenue', "Today's Revenue")}</p>
                          <p className="text-2xl font-bold">${todaysRevenue.toFixed(2)}</p>
                          <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.updatedJustNow', 'Updated just now')}</p>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                          <DollarSign className="h-6 w-6 text-green-600 dark:text-green-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.activeCustomers', 'Active Customers')}</p>
                          <p className="text-2xl font-bold">{activeCustomerCount}</p>
                          <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.fromOrders', 'From orders')}</p>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center">
                          <Users className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.lowStockAlerts', 'Low Stock Alerts')}</p>
                          <p className="text-2xl font-bold">0</p>
                          <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.allInStock', 'All items in stock')}</p>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                          <AlertTriangle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.overview.pendingOrders', 'Pending Orders')}</p>
                          <p className="text-2xl font-bold">{pendingOrderCount}</p>
                          <p className="text-xs text-muted-foreground mt-1">{t('business.dashboard.overview.awaitingAction', 'Awaiting action')}</p>
                        </div>
                        <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                          <ShoppingCart className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {creditInfo && (
                  <AdvertisementCreditCard creditInfo={creditInfo} onViewDetails={() => setActiveTab("ads")} />
                )}

                <Separator className="my-6" />

                {/* Quick Actions Grid */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t('dashboard.quickActions', 'Quick Actions')}</CardTitle>
                    <CardDescription>{t('business.dashboard.commonTasks', 'Common tasks for managing your business')}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 gap-4">
                      {quickActions.map((action, index) => (
                        <Button 
                          key={index}
                          variant="outline" 
                          className="h-20 flex flex-col gap-2 hover:bg-muted/50"
                          onClick={action.action}
                          data-testid={`quick-action-${action.label.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          <action.icon className={`h-5 w-5 ${action.color}`} />
                          <span className="text-xs text-center">{action.label}</span>
                        </Button>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                <Separator className="my-6" />

                {/* Recent Activity Feed */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t('business.dashboard.overview.recentActivity', 'Recent Activity')}</CardTitle>
                    <CardDescription>{t('business.dashboard.overview.latestUpdates', 'Latest updates from your business')}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-muted-foreground">
                      <Activity className="h-12 w-12 mx-auto mb-2 opacity-50" />
                      <p>{t('business.dashboard.overview.noRecentActivity', 'No recent activity')}</p>
                      <p className="text-sm mt-1">{t('business.dashboard.overview.activityWillAppear', 'Activity from orders, reviews, and check-ins will appear here')}</p>
                    </div>
                  </CardContent>
                </Card>

                <Separator className="my-6" />

                {/* Customer QR Code Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <QrCode className="h-5 w-5 text-primary" />
                      {t('business.dashboard.pos.customerOrderQR', 'Customer Order QR Code')}
                    </CardTitle>
                    <CardDescription>
                      {t('business.dashboard.pos.scanQRDescription', 'Let customers scan this QR code to start their own tab and place orders')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <CustomerQRCodeSection businessId={business?.id} businessName={business?.name} />
                  </CardContent>
                </Card>

                <Separator className="my-6" />

                {/* Quick Navigation Cards */}
                <div className="grid gap-4 md:grid-cols-2">
                  {/* Teams Dashboard shortcut */}
                  <Link href="/teams">
                    <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-400 hover:bg-blue-100/60 dark:hover:bg-blue-950/40 transition-colors cursor-pointer h-full">
                      <CardHeader className="pb-2">
                        <CardTitle className="text-blue-800 dark:text-blue-300 flex items-center gap-2 text-base">
                          <Users className="h-5 w-5" />
                          {t('business.dashboard.teamsDashboard', 'Teams Dashboard')}
                        </CardTitle>
                        <CardDescription className="text-blue-700 dark:text-blue-400">
                          {t('business.dashboard.teamsShortcutDescription', 'Manage staff schedules, clock-in/out, and performance')}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="text-blue-700 dark:text-blue-400">
                        <p className="text-sm">{t('business.dashboard.teamsShortcutHint', 'View schedules, track attendance, and manage communications for your team.')}</p>
                        <p className="text-xs font-semibold mt-2 flex items-center gap-1">{t('business.dashboard.openTeams', 'Open Teams')} →</p>
                      </CardContent>
                    </Card>
                  </Link>

                  {/* Staff Dashboard shortcut */}
                  <Card className="border-green-200 bg-green-50/50 dark:bg-green-950/20 hover:border-green-400 hover:bg-green-100/60 dark:hover:bg-green-950/40 transition-colors cursor-pointer h-full" onClick={() => setActiveTab('staff')}>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-green-800 dark:text-green-300 flex items-center gap-2 text-base">
                        <Users className="h-5 w-5" />
                        {t('business.dashboard.staffDashboard', 'Staff Dashboard')}
                      </CardTitle>
                      <CardDescription className="text-green-700 dark:text-green-400">
                        {t('business.dashboard.staffDashboardDescription', 'Manage staff roles and scheduling right here')}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="text-green-700 dark:text-green-400">
                      <p className="text-sm">{t('business.dashboard.staffDashboardHint', 'Add employees, assign roles, and manage shifts in this dashboard.')}</p>
                      <p className="text-xs font-semibold mt-2 flex items-center gap-1">{t('business.dashboard.openStaffDashboard', 'Open Staff Dashboard')} →</p>
                    </CardContent>
                  </Card>
                </div>

                {/* Delivery Driver Assignment */}
                {business?.deliveryAvailable && (
                  <BusinessDeliveryDriverPanel businessId={business.id} />
                )}

                {/* Teams App Notice */}
                <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20">
                  <CardHeader>
                    <CardTitle className="text-blue-800 dark:text-blue-300 flex items-center gap-2">
                      <Store className="h-5 w-5" />
                      {t('business.dashboard.advancedManagement', 'Advanced Business Management')}
                    </CardTitle>
                    <CardDescription className="text-blue-700 dark:text-blue-400">
                      {t('business.dashboard.accessAdvancedFeatures', 'Access advanced features through inBonaire Business Pro')}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-blue-700 dark:text-blue-400">
                    <p className="mb-3">
                      {t('business.dashboard.teamsDescription', 'For comprehensive business management, use the')} <strong>inBonaire Teams</strong> {t('business.dashboard.companionAppAccess', 'companion app to access:')}
                    </p>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>{t('business.dashboard.inventoryManagement', 'Inventory Management')}</strong> - {t('business.dashboard.trackStock', 'Track stock levels, manage products')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>{t('business.dashboard.analyticsDashboard', 'Analytics Dashboard')}</strong> - {t('business.dashboard.detailedInsights', 'Detailed insights and performance metrics')}</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="text-blue-600 dark:text-blue-400 mt-1">•</span>
                        <span><strong>{t('business.dashboard.customerRelationship', 'Customer Relationship Program')}</strong> - {t('business.dashboard.loyaltyPrograms', 'Loyalty programs')}</span>
                      </li>
                    </ul>
                  </CardContent>
                </Card>
                </SectionErrorBoundary>
              </TabsContent>

              <TabsContent value="media" className="space-y-6 mt-6">
                <SectionErrorBoundary sectionName="Media Management">
                <Tabs value={activeMediaTab} onValueChange={setActiveMediaTab} className="w-full">
                  <TabsList className="mb-4">
                    <TabsTrigger value="gallery">{t('business.dashboard.tabs.photoGallery', 'Photo Gallery')}</TabsTrigger>
                    <TabsTrigger value="upload">{t('business.dashboard.tabs.uploadCenter', 'Upload Center')}</TabsTrigger>
                    <TabsTrigger value="profile-media">{t('business.dashboard.tabs.profileMedia', 'Profile Media')}</TabsTrigger>
                  </TabsList>

                  <TabsContent value="gallery">
                    <Card>
                      <CardHeader>
                        <CardTitle>{t('business.dashboard.tabs.photoGallery', 'Photo Gallery')}</CardTitle>
                        <CardDescription>{t('business.dashboard.manageImages', 'Manage images displayed on your business page')}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {(business?.galleryImages as string[] || []).length > 0 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {(business?.galleryImages as string[] || []).map((imgUrl: string, idx: number) => (
                              <div key={idx} className="relative group aspect-square rounded-lg overflow-hidden bg-muted">
                                <img src={imgUrl} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; const parent = e.currentTarget.parentElement; if (parent) { const placeholder = document.createElement('div'); placeholder.className = 'w-full h-full flex flex-col items-center justify-center bg-muted text-muted-foreground text-xs gap-1'; placeholder.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="text-muted-foreground/50"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg><span>Failed to load</span>'; parent.appendChild(placeholder); } }} />
                                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    className="text-xs"
                                    onClick={async () => {
                                      try {
                                        await apiRequest('DELETE', `/api/business/${business!.id}/gallery`, { imageUrl: imgUrl });
                                        queryClient.invalidateQueries({ queryKey: ['/api/user/business'] });
                                        toast({ title: t('business.dashboard.photoRemoved', 'Photo removed') });
                                      } catch {
                                        toast({ title: t('common.error', 'Error'), description: 'Failed to remove photo', variant: 'destructive' });
                                      }
                                    }}
                                  >
                                    {t('common.remove', 'Remove')}
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-12">
                            <Image className="h-16 w-16 mx-auto mb-4 text-muted-foreground opacity-50" />
                            <h3 className="text-lg font-semibold mb-2">{t('business.dashboard.noPhotosYet', 'No Photos Yet')}</h3>
                            <p className="text-muted-foreground mb-4">{t('business.dashboard.uploadPhotosShowcase', 'Upload photos to showcase your business')}</p>
                          </div>
                        )}
                        <div className="mt-4 flex justify-center">
                          <Button variant="outline" onClick={() => setActiveMediaTab("upload")}>
                            <Upload className="h-4 w-4 mr-2" />
                            {t('business.dashboard.uploadPhotos', 'Upload Photos')}
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="upload">
                    <BusinessUpload business={business as any} businessAccount={(businessAccount ?? null) as any} />
                  </TabsContent>

                  <TabsContent value="profile-media">
                    <input ref={logoFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleProfileMediaUpload(f, 'logoUrl', setIsUploadingLogo); e.target.value = ''; }} />
                    <input ref={coverFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleProfileMediaUpload(f, 'coverImageUrl', setIsUploadingCover); e.target.value = ''; }} />
                    <input ref={chefFileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleProfileMediaUpload(f, 'chefPhotoUrl', setIsUploadingChefPhoto); e.target.value = ''; }} />
                    <Card>
                      <CardHeader>
                        <CardTitle>{t('business.dashboard.tabs.profileMedia', 'Profile Media')}</CardTitle>
                        <CardDescription>{t('business.dashboard.manageProfileMedia', 'Manage your logo, cover image, and profile photos')}</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                        <div className="grid md:grid-cols-3 gap-4">
                          <Card className="border">
                            <CardContent className="p-4 text-center">
                              <div className="w-20 h-20 mx-auto mb-3 rounded-full overflow-hidden bg-muted flex items-center justify-center">
                                {business?.logoUrl ? <img src={business.logoUrl} alt="Logo" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Store className="h-10 w-10 text-muted-foreground" />}
                              </div>
                              <h4 className="font-semibold mb-1">{t('business.dashboard.logoProfile', 'Logo / Profile')}</h4>
                              <p className="text-xs text-muted-foreground mb-3">{t('business.dashboard.squareImage', 'Square image, 400x400px')}</p>
                              <Button variant="outline" size="sm" className="w-full" disabled={isUploadingLogo} onClick={() => logoFileRef.current?.click()}>
                                {isUploadingLogo ? <>{t('common.uploading', 'Uploading...')}</> : t('common.upload', 'Upload')}
                              </Button>
                            </CardContent>
                          </Card>
                          <Card className="border">
                            <CardContent className="p-4 text-center">
                              <div className="w-full h-20 mb-3 rounded-lg overflow-hidden bg-muted flex items-center justify-center">
                                {business?.imageUrl ? <img src={business.imageUrl} alt="Cover" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <Image className="h-10 w-10 text-muted-foreground" />}
                              </div>
                              <h4 className="font-semibold mb-1">{t('business.dashboard.coverImage', 'Cover Image')}</h4>
                              <p className="text-xs text-muted-foreground mb-3">{t('business.dashboard.wideImage', 'Wide image, 1200x400px')}</p>
                              <Button variant="outline" size="sm" className="w-full" disabled={isUploadingCover} onClick={() => coverFileRef.current?.click()}>
                                {isUploadingCover ? <>{t('common.uploading', 'Uploading...')}</> : t('common.upload', 'Upload')}
                              </Button>
                            </CardContent>
                          </Card>
                          <Card className="border">
                            <CardContent className="p-4 text-center">
                              <div className="w-20 h-20 mx-auto mb-3 rounded-full overflow-hidden bg-muted flex items-center justify-center">
                                {business?.chefPhotoUrl ? <img src={business.chefPhotoUrl} alt="Chef" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : <ChefHat className="h-10 w-10 text-muted-foreground" />}
                              </div>
                              <h4 className="font-semibold mb-1">{t('business.dashboard.chefPhoto', 'Chef Photo')}</h4>
                              <p className="text-xs text-muted-foreground mb-3">{t('business.dashboard.portraitImage', 'Portrait image, 400x500px')}</p>
                              <Button variant="outline" size="sm" className="w-full" disabled={isUploadingChefPhoto} onClick={() => chefFileRef.current?.click()}>
                                {isUploadingChefPhoto ? <>{t('common.uploading', 'Uploading...')}</> : t('common.upload', 'Upload')}
                              </Button>
                            </CardContent>
                          </Card>
                        </div>
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
                </SectionErrorBoundary>
              </TabsContent>

              {/* ADS TAB */}
              <TabsContent value="ads" className="mt-0">
                <SectionErrorBoundary sectionName="Ads Management">
                <AdsTab 
                  businessId={business?.id ?? 0} 
                  businessAccount={businessAccount ?? null} 
                  businessType={(business?.businessType || "SERVICE") as any} 
                />
                </SectionErrorBoundary>
              </TabsContent>

              {/* CUSTOMER ENGAGEMENT TAB */}
              <TabsContent value="engagement" className="space-y-6 mt-6">
                <SectionErrorBoundary sectionName="Customer Engagement">
                <Tabs defaultValue="crp" className="w-full">
                  <TabsList className="mb-4">
                    <TabsTrigger value="crp">{t('business.dashboard.tabs.loyaltyProgram', 'Loyalty Program')}</TabsTrigger>
                    <TabsTrigger value="reviews">{t('business.dashboard.tabs.reviews', 'Reviews')}</TabsTrigger>
                    <TabsTrigger value="bookings">{t('business.dashboard.tabs.bookings', 'Bookings')}</TabsTrigger>
                    <TabsTrigger value="gift-cards">Gift Cards</TabsTrigger>
                    <TabsTrigger value="insights">{t('business.dashboard.tabs.customerInsights', 'Customer Insights')}</TabsTrigger>
                  </TabsList>

                  <TabsContent value="crp">
                    {businessAccount ? (
                      <CRPTabContent businessAccount={businessAccount} />
                    ) : (
                      <Card>
                        <CardContent className="p-8 text-center text-muted-foreground">
                          <Eye className="h-10 w-10 mx-auto mb-3 opacity-30" />
                          <p className="font-medium">Not available in admin view</p>
                          <p className="text-sm mt-1">Loyalty program settings can only be managed by the business owner.</p>
                        </CardContent>
                      </Card>
                    )}
                  </TabsContent>

                  <TabsContent value="reviews">
                    <BusinessReviewsPanel businessId={business?.id} />
                  </TabsContent>

                  <TabsContent value="bookings">
                    <BusinessBookingsPanel businessId={business?.id} />
                  </TabsContent>

                  <TabsContent value="gift-cards">
                    <BusinessGiftCardsPanel businessId={business?.id} />
                  </TabsContent>

                  <TabsContent value="insights">
                    <BusinessCustomerInsightsPanel businessId={business?.id} />
                  </TabsContent>

                </Tabs>
                </SectionErrorBoundary>
              </TabsContent>

              {/* SCANNER TAB */}
              <TabsContent value="scanner" className="space-y-6 mt-6">
                <SectionErrorBoundary sectionName="QR Scanner">
                <QRScannerSection businessId={business?.id} />
                </SectionErrorBoundary>
              </TabsContent>

              {/* MY TEAM TAB - Staff Management for all business types */}
              <TabsContent value="staff" className="space-y-6 mt-6">
                <EnhancedStaffManagement businessId={business?.id} subscriptionType={businessAccount?.subscriptionType} />
              </TabsContent>

              {/* PAYOUTS TAB */}
              <TabsContent value="payouts" className="space-y-6 mt-6">
                <SectionErrorBoundary sectionName="Payouts">
                  {business?.id ? <PayoutsTabContent businessId={business.id} /> : null}
                </SectionErrorBoundary>
              </TabsContent>

            </div>
          </Tabs>
        </div>
      )}

      {/* Onboarding wizard — shown for newly approved businesses */}
      {business && !isAdminViewMode && (
        <OnboardingWizard
          business={{ ...business, onboardingStep: localOnboardingStep }}
          isOpen={wizardOpen}
          onClose={() => setWizardOpen(false)}
          onComplete={() => {
            setWizardOpen(false);
            setLocalOnboardingStep(5);
            queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
          }}
          onStepSaved={(step) => setLocalOnboardingStep(step)}
          onNavigateToTab={(tab) => {
            // Map wizard listing tab labels to sub-dashboard tab values
            const tabMap: Record<string, string> = {
              menu: "menu",
              products: "inventory",
              services: "services",
            };
            const dashboardTab = tabMap[tab] ?? tab;
            setWizardOpen(false);
            setSubDashboardMount((prev) => ({ key: prev.key + 1, tab: dashboardTab }));
          }}
        />
      )}
    </div>
  );
}

function BusinessGiftCardsPanel({ businessId }: { businessId?: number }) {
  const { t } = useLanguage();
  const [expandedCardId, setExpandedCardId] = React.useState<number | null>(null);

  const { data: giftCards = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/gift-cards/business', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/gift-cards/business/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const totalIssued = giftCards.length;
  const totalValue = giftCards.reduce((s: number, c: any) => s + parseFloat(c.denomination || '0'), 0);
  const totalRedeemed = giftCards.reduce((s: number, c: any) => s + (c.totalRedeemed || 0), 0);
  const totalOutstanding = giftCards.reduce((s: number, c: any) => s + parseFloat(c.balance || '0'), 0);
  const activeCards = giftCards.filter((c: any) => c.status === 'ACTIVE' || c.status === 'PARTIALLY_REDEEMED');

  const statusColors: Record<string, string> = {
    ACTIVE: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    PARTIALLY_REDEEMED: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
    FULLY_REDEEMED: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
    EXPIRED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-purple-500" />
          Gift Cards Issued
        </CardTitle>
        <CardDescription>All gift cards purchased for your business</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="rounded-lg bg-purple-50 dark:bg-purple-900/20 p-3 border border-purple-200 dark:border-purple-800">
            <p className="text-xs text-muted-foreground mb-1">Total Issued</p>
            <p className="text-xl font-bold text-purple-700 dark:text-purple-400">{totalIssued}</p>
          </div>
          <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-3 border border-blue-200 dark:border-blue-800">
            <p className="text-xs text-muted-foreground mb-1">Total Value</p>
            <p className="text-xl font-bold text-blue-700 dark:text-blue-400">${totalValue.toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-3 border border-green-200 dark:border-green-800">
            <p className="text-xs text-muted-foreground mb-1">Redeemed</p>
            <p className="text-xl font-bold text-green-700 dark:text-green-400">${totalRedeemed.toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3 border border-amber-200 dark:border-amber-800">
            <p className="text-xs text-muted-foreground mb-1">Outstanding</p>
            <p className="text-xl font-bold text-amber-700 dark:text-amber-400">${totalOutstanding.toFixed(2)}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : giftCards.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Gift className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold mb-2">No Gift Cards Yet</h3>
            <p className="text-sm">When customers purchase gift cards for your business, they will appear here.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b">
                <tr>
                  <th className="text-left p-3 font-medium">Code</th>
                  <th className="text-left p-3 font-medium">Purchaser</th>
                  <th className="text-left p-3 font-medium">Value</th>
                  <th className="text-left p-3 font-medium">Balance</th>
                  <th className="text-left p-3 font-medium">Status</th>
                  <th className="text-left p-3 font-medium">Redemptions</th>
                  <th className="text-left p-3 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {giftCards.map((card: any) => (
                  <>
                    <tr key={card.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setExpandedCardId(expandedCardId === card.id ? null : card.id)}>
                      <td className="p-3 font-mono text-xs">{card.code}</td>
                      <td className="p-3">{card.purchaserName || '—'}</td>
                      <td className="p-3 font-medium">${parseFloat(card.denomination).toFixed(2)}</td>
                      <td className="p-3">${parseFloat(card.balance).toFixed(2)}</td>
                      <td className="p-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColors[card.status] || 'bg-gray-100 text-gray-800'}`}>
                          {card.status?.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="p-3">
                        <span className="flex items-center gap-1">
                          {card.redemptionCount || 0}
                          {card.redemptionCount > 0 && (
                            <ChevronDown className={`h-3 w-3 transition-transform ${expandedCardId === card.id ? 'rotate-180' : ''}`} />
                          )}
                        </span>
                      </td>
                      <td className="p-3 text-muted-foreground text-xs">
                        {card.createdAt ? format(new Date(card.createdAt), "MMM dd, yyyy") : '—'}
                      </td>
                    </tr>
                    {expandedCardId === card.id && card.redemptions?.length > 0 && (
                      <tr key={`${card.id}-redemptions`}>
                        <td colSpan={7} className="p-0">
                          <div className="bg-muted/20 px-6 py-3 border-t">
                            <p className="text-xs font-semibold mb-2 text-muted-foreground uppercase">Redemption History</p>
                            <div className="space-y-2">
                              {card.redemptions.map((r: any, idx: number) => (
                                <div key={idx} className="flex items-center justify-between text-xs bg-background rounded px-3 py-2 border">
                                  <div className="flex items-center gap-3">
                                    <span className="font-medium text-green-600 dark:text-green-400">-${parseFloat(r.amount).toFixed(2)}</span>
                                    {r.orderId && <span className="text-muted-foreground">Order #{r.orderId}</span>}
                                  </div>
                                  <div className="flex items-center gap-3 text-muted-foreground">
                                    <span>Balance: ${parseFloat(r.balanceBefore).toFixed(2)} → ${parseFloat(r.balanceAfter).toFixed(2)}</span>
                                    <span>{r.createdAt ? format(new Date(r.createdAt), "MMM dd, yyyy HH:mm") : '—'}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function BusinessReviewsPanel({ businessId }: { businessId?: number }) {
  const { t } = useLanguage();
  const { toast } = useToast();

  const { data: reviews = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/businesses', businessId, 'reviews'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/businesses/${businessId}/reviews`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const avgRating = reviews.length > 0
    ? (reviews.reduce((sum: number, r: any) => sum + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
    : "0.0";

  const ratingDistribution = [5, 4, 3, 2, 1].map(star => ({
    star,
    count: reviews.filter((r: any) => Number(r.rating) === star).length,
    percentage: reviews.length > 0 ? Math.round((reviews.filter((r: any) => Number(r.rating) === star).length / reviews.length) * 100) : 0
  }));

  const respondMutation = useMutation({
    mutationFn: async ({ reviewId, response }: { reviewId: number; response: string }) => {
      return apiRequest("POST", `/api/reviews/${reviewId}/respond`, { response });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      toast({ title: t('business.dashboard.responseSaved', 'Response saved') });
    },
    onError: () => {
      toast({ title: t('business.dashboard.failedSaveResponse', 'Failed to save response'), variant: "destructive" });
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('business.dashboard.reviewsRatings', 'Reviews & Ratings')}</CardTitle>
        <CardDescription>{t('business.dashboard.manageCustomerFeedback', 'Manage customer feedback')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-20 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : reviews.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Star className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold mb-2">{t('business.dashboard.noReviewsYet', 'No Reviews Yet')}</h3>
            <p className="text-sm">{t('business.dashboard.reviewsWillAppear', 'Customer reviews will appear here')}</p>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-6 p-4 bg-muted/30 rounded-lg">
              <div className="text-center">
                <p className="text-4xl font-bold">{avgRating}</p>
                <div className="flex items-center gap-1 mt-1">
                  {[1, 2, 3, 4, 5].map(s => (
                    <Star key={s} className={`h-4 w-4 ${s <= Math.round(Number(avgRating)) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground/30'}`} />
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-1">{reviews.length} {t('business.dashboard.reviews', 'reviews')}</p>
              </div>
              <div className="flex-1 space-y-1">
                {ratingDistribution.map(({ star, count }) => (
                  <div key={star} className="flex items-center gap-2">
                    <span className="text-xs w-3">{star}</span>
                    <Star className="h-3 w-3 text-yellow-500 fill-yellow-500" />
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-yellow-500 rounded-full"
                        style={{ width: `${reviews.length > 0 ? (count / reviews.length) * 100 : 0}%` }}
                      />
                    </div>
                    <span className="text-xs text-muted-foreground w-6 text-right">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {reviews.map((review: any) => (
                <div key={review.id} className="p-4 border rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="flex">
                        {[1, 2, 3, 4, 5].map(s => (
                          <Star key={s} className={`h-4 w-4 ${s <= (Number(review.rating) || 0) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground/30'}`} />
                        ))}
                      </div>
                      <span className="text-sm font-medium">{review.userName || review.fullName || 'Customer'}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {review.createdAt ? format(new Date(review.createdAt), 'MMM dd, yyyy') : ''}
                    </span>
                  </div>
                  {review.comment && <p className="text-sm text-muted-foreground">{review.comment}</p>}
                  {review.businessResponse && (
                    <div className="ml-4 pl-3 border-l-2 border-primary/30 text-sm">
                      <p className="font-medium text-xs text-primary">{t('business.dashboard.yourResponse', 'Your Response')}</p>
                      <p className="text-muted-foreground">{review.businessResponse}</p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function BusinessCustomerInsightsPanel({ businessId }: { businessId?: number }) {
  const { t } = useLanguage();

  const { data: orders = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/orders', businessId, 'insights'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/orders/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const totalRevenue = orders.reduce((sum: number, o: any) => sum + (Number(o.subtotal) || Number(o.totalAmount) || 0), 0);
  const totalOrders = orders.length;
  const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

  const customerMap = new Map<string, { count: number; totalSpent: number; name: string }>();
  orders.forEach((o: any) => {
    const cid = String(o.customerId || o.userId || 'unknown');
    const existing = customerMap.get(cid) || { count: 0, totalSpent: 0, name: o.customerName || `Customer #${cid}` };
    existing.count += 1;
    existing.totalSpent += Number(o.subtotal) || Number(o.totalAmount) || 0;
    customerMap.set(cid, existing);
  });

  const topCustomers = Array.from(customerMap.entries())
    .sort((a, b) => b[1].totalSpent - a[1].totalSpent)
    .slice(0, 10);

  const repeatCustomers = Array.from(customerMap.values()).filter(c => c.count > 1).length;
  const uniqueCustomers = customerMap.size;

  const last30Days = orders.filter((o: any) => {
    try {
      return new Date(o.createdAt || o.orderDate) > subDays(new Date(), 30);
    } catch { return false; }
  }).length;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('business.dashboard.tabs.customerInsights', 'Customer Insights')}</CardTitle>
        <CardDescription>{t('business.dashboard.understandBehavior', 'Understand your customer behavior')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-16 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : totalOrders === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <BarChart3 className="h-16 w-16 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-semibold mb-2">{t('business.dashboard.noDataAvailable', 'No Data Available')}</h3>
            <p className="text-sm">{t('business.dashboard.insightsWillAppear', 'Insights will appear as you get more customers')}</p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="p-4 rounded-lg border text-center">
                <p className="text-2xl font-bold">{uniqueCustomers}</p>
                <p className="text-xs text-muted-foreground">{t('business.dashboard.overview.uniqueCustomers', 'Unique Customers')}</p>
              </div>
              <div className="p-4 rounded-lg border text-center">
                <p className="text-2xl font-bold">{repeatCustomers}</p>
                <p className="text-xs text-muted-foreground">{t('business.dashboard.repeatCustomers', 'Repeat Customers')}</p>
              </div>
              <div className="p-4 rounded-lg border text-center">
                <p className="text-2xl font-bold">${avgOrderValue.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{t('business.dashboard.overview.avgOrderValue', 'Avg Order Value')}</p>
              </div>
              <div className="p-4 rounded-lg border text-center">
                <p className="text-2xl font-bold">{last30Days}</p>
                <p className="text-xs text-muted-foreground">{t('business.dashboard.ordersLast30Days', 'Orders (Last 30 Days)')}</p>
              </div>
            </div>

            {topCustomers.length > 0 && (
              <div>
                <h4 className="font-medium mb-3">{t('business.dashboard.topCustomers', 'Top Customers')}</h4>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr>
                        <th className="text-left p-3 font-medium">{t('business.dashboard.orders.customer', 'Customer')}</th>
                        <th className="text-left p-3 font-medium">{t('business.dashboard.overview.totalOrders', 'Total Orders')}</th>
                        <th className="text-left p-3 font-medium">{t('business.dashboard.totalSpent', 'Total Spent')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {topCustomers.map(([id, data]) => (
                        <tr key={id}>
                          <td className="p-3">{data.name}</td>
                          <td className="p-3">{data.count}</td>
                          <td className="p-3 font-medium">${data.totalSpent.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function BusinessBookingsPanel({ businessId }: { businessId?: number }) {
  const [statusFilter, setStatusFilter] = React.useState<string>('ALL');
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const { data: bookings = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/bookings/business', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/bookings/business/${businessId}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch bookings');
      return res.json();
    },
    enabled: !!businessId,
  });

  const filteredBookings = statusFilter === 'ALL' 
    ? bookings 
    : bookings.filter((b: any) => b.status === statusFilter);

  const pendingCount = bookings.filter((b: any) => b.status === 'PENDING').length;
  const confirmedCount = bookings.filter((b: any) => b.status === 'CONFIRMED').length;
  const completedCount = bookings.filter((b: any) => b.status === 'COMPLETED').length;
  const cancelledCount = bookings.filter((b: any) => b.status === 'CANCELLED').length;

  const handleStatusUpdate = async (bookingId: number, newStatus: string) => {
    try {
      await apiRequest("PATCH", `/api/bookings/${bookingId}/status`, { status: newStatus });
      queryClient.invalidateQueries({ queryKey: ['/api/bookings/business', businessId] });
      toast({
        title: `Booking ${newStatus.toLowerCase()}`,
        description: `The appointment has been ${newStatus.toLowerCase()}.`,
      });
    } catch (err) {
      toast({
        title: t('business.dashboard.updateFailed', 'Update Failed'),
        description: t('business.dashboard.couldNotUpdateBooking', 'Could not update the booking status.'),
        variant: "destructive",
      });
    }
  };

  const formatBookingDate = (booking: any) => {
    const dateStr = booking.startTime;
    if (!dateStr) return t('orders.dateTBD', 'Date TBD');
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  };

  const formatBookingTime = (booking: any) => {
    const dateStr = booking.startTime;
    if (!dateStr) return t('orders.timeTBD', 'Time TBD');
    const d = new Date(dateStr);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('business.dashboard.bookingsAppointments', 'Bookings & Appointments')}</CardTitle>
        <CardDescription>{t('business.dashboard.manageBookings', 'Manage incoming bookings and appointment requests')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3 rounded-lg bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 text-center">
            <p className="text-2xl font-bold text-yellow-600">{pendingCount}</p>
            <p className="text-xs text-yellow-600 font-medium">{t('common.pending', 'Pending')}</p>
          </div>
          <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-center">
            <p className="text-2xl font-bold text-green-600">{confirmedCount}</p>
            <p className="text-xs text-green-600 font-medium">{t('common.confirmed', 'Confirmed')}</p>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 text-center">
            <p className="text-2xl font-bold text-blue-600">{completedCount}</p>
            <p className="text-xs text-blue-600 font-medium">{t('common.completed', 'Completed')}</p>
          </div>
          <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-center">
            <p className="text-2xl font-bold text-red-600">{cancelledCount}</p>
            <p className="text-xs text-red-600 font-medium">{t('common.cancelled', 'Cancelled')}</p>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          {['ALL', 'PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'].map((status) => (
            <Button
              key={status}
              size="sm"
              variant={statusFilter === status ? 'default' : 'outline'}
              onClick={() => setStatusFilter(status)}
              className="text-xs"
            >
              {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
              {status === 'PENDING' && pendingCount > 0 && (
                <Badge className="ml-1 h-5 px-1.5 text-xs" variant="secondary">{pendingCount}</Badge>
              )}
            </Button>
          ))}
        </div>

        <Separator />

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 border rounded-lg animate-pulse">
                <div className="h-4 bg-muted rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-muted rounded w-1/2"></div>
              </div>
            ))}
          </div>
        ) : filteredBookings.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Calendar className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p className="text-sm font-medium">
              {statusFilter === 'ALL' ? t('business.dashboard.noBookingsYet', 'No bookings yet') : `${t('business.dashboard.no', 'No')} ${statusFilter.toLowerCase()} ${t('business.dashboard.tabs.bookings', 'bookings').toLowerCase()}`}
            </p>
            <p className="text-xs mt-1">{t('business.dashboard.bookingsWillAppear', 'Bookings from customers will appear here')}</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {filteredBookings.map((booking: any) => {
              const isPast = booking.startTime ? new Date(booking.startTime) < new Date() : false;
              
              return (
                <div 
                  key={booking.id}
                  className={`p-4 border rounded-lg ${isPast ? 'opacity-70' : ''} ${
                    booking.status === 'PENDING' ? 'border-yellow-300 bg-yellow-50/50 dark:bg-yellow-900/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-semibold text-sm">{booking.fullName}</p>
                        <Badge 
                          variant={
                            booking.status === 'CONFIRMED' ? 'default' : 
                            booking.status === 'PENDING' ? 'secondary' : 
                            booking.status === 'CANCELLED' ? 'destructive' : 'outline'
                          }
                          className="text-[10px] h-5"
                        >
                          {booking.status}
                        </Badge>
                      </div>
                      
                      {booking.serviceName && (
                        <p className="text-xs font-medium text-primary mb-1">{booking.serviceName}</p>
                      )}
                      
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatBookingDate(booking)}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {formatBookingTime(booking)}
                        </span>
                        {booking.staffName && (
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {booking.staffName}
                          </span>
                        )}
                        {booking.phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {booking.phone}
                          </span>
                        )}
                      </div>

                      {booking.totalAmount && Number(booking.totalAmount) > 0 && (
                        <p className="text-xs font-medium text-green-600 mt-1">
                          ${Number(booking.totalAmount).toFixed(2)}
                        </p>
                      )}

                      {booking.notes && (
                        <p className="text-xs text-muted-foreground mt-1 italic">"{booking.notes}"</p>
                      )}
                    </div>

                    {booking.status === 'PENDING' && (
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="default"
                          className="h-8 text-xs bg-green-600 hover:bg-green-700"
                          onClick={() => handleStatusUpdate(booking.id, 'CONFIRMED')}
                        >
                          {t('common.confirm', 'Confirm')}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8 text-xs"
                          onClick={() => handleStatusUpdate(booking.id, 'CANCELLED')}
                        >
                          {t('common.reject', 'Reject')}
                        </Button>
                      </div>
                    )}

                    {booking.status === 'CONFIRMED' && !isPast && (
                      <div className="flex gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 text-xs"
                          onClick={() => handleStatusUpdate(booking.id, 'COMPLETED')}
                        >
                          {t('common.complete', 'Complete')}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-8 text-xs text-destructive hover:text-destructive"
                          onClick={() => handleStatusUpdate(booking.id, 'CANCELLED')}
                        >
                          {t('common.cancel', 'Cancel')}
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// QR Scanner Section Component
function QRScannerSection({ businessId }: { businessId?: number }) {
  const [scanResult, setScanResult] = React.useState<any>(null);
  const [isValidating, setIsValidating] = React.useState(false);
  const [manualCode, setManualCode] = React.useState('');
  const [scanType, setScanType] = React.useState<'ticket' | 'pool' | 'challenge' | 'product'>('ticket');
  const [isCameraActive, setIsCameraActive] = React.useState(false);
  const [cameraError, setCameraError] = React.useState<string | null>(null);
  const [scanHistory, setScanHistory] = React.useState<Array<{ type: string; code: string; valid: boolean; timestamp: Date }>>([]);
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const scanIntervalRef = React.useRef<number | null>(null);
  const { toast } = useToast();
  const { t } = useLanguage();

  const validateQRCode = async (qrData: string, type: string) => {
    setIsValidating(true);
    try {
      // Check if this is a secure token (starts with type prefix like eve_, poo_, cha_, ord_, pro_, gif_, qr_)
      const isSecureToken = /^(eve_|poo_|cha_|ord_|pro_|gif_|qr_)/i.test(qrData);
      
      let result;
      if (isSecureToken) {
        // Use the new secure token validation endpoint
        const res = await apiRequest('POST', '/api/qr/tokens/validate', { token: qrData });
        result = await res.json();
        // Normalize response format
        if (result.valid) {
          result.type = result.qrType?.toLowerCase() || type;
          result.data = result;
        }
      } else {
        // Fall back to legacy validation endpoint
        const res = await apiRequest('POST', '/api/qr/validate', { qrData, type, businessId });
        result = await res.json();
      }
      
      setScanResult(result);
      
      setScanHistory(prev => [{ 
        type: result.type || type, 
        code: qrData.slice(0, 30) + (qrData.length > 30 ? '...' : ''), 
        valid: result.valid, 
        timestamp: new Date() 
      }, ...prev.slice(0, 9)]);
      
      if (result.valid) {
        toast({ title: t('business.dashboard.validQR', 'Valid QR Code'), description: `${result.type || type} ${t('business.dashboard.validatedSuccessfully', 'validated successfully')}` });
      } else {
        toast({ title: t('business.dashboard.invalidQR', 'Invalid QR Code'), description: result.message || result.error || t('business.dashboard.codeNotRecognized', 'Code not recognized'), variant: "destructive" });
      }
    } catch (error) {
      toast({ title: t('common.error', 'Error'), description: t('business.dashboard.failedValidateQR', 'Failed to validate QR code'), variant: "destructive" });
      setScanResult({ valid: false, message: t('business.dashboard.validationFailed', 'Validation failed') });
    } finally {
      setIsValidating(false);
    }
  };

  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } } 
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        await videoRef.current.play();
        setIsCameraActive(true);
        startScanning();
      }
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError(err.message || "Failed to access camera");
      toast({ title: t('business.dashboard.cameraError', 'Camera Error'), description: t('business.dashboard.ensureCameraPermissions', 'Please ensure camera permissions are granted'), variant: "destructive" });
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (scanIntervalRef.current) {
      window.clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    setIsCameraActive(false);
  };

  const startScanning = () => {
    if (scanIntervalRef.current) window.clearInterval(scanIntervalRef.current);
    
    scanIntervalRef.current = window.setInterval(() => {
      if (videoRef.current && canvasRef.current && isCameraActive) {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const context = canvas.getContext('2d');
        
        if (context && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.height = video.videoHeight;
          canvas.width = video.videoWidth;
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });
          
          if (code) {
            stopCamera();
            validateQRCode(code.data, scanType);
          }
        }
      }
    }, 500);
  };

  React.useEffect(() => {
    return () => stopCamera();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Eye className="h-5 w-5" />
              {t('business.dashboard.tabs.scanner', 'QR Scanner')}
            </CardTitle>
            <CardDescription>{t('business.dashboard.scanDescription', 'Scan customer QR codes for tickets, payments, or challenges')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button 
                variant={scanType === 'ticket' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('ticket')}
              >
                {t('business.dashboard.tickets', 'Tickets')}
              </Button>
              <Button 
                variant={scanType === 'product' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('product')}
              >
                {t('business.dashboard.products', 'Products')}
              </Button>
              <Button 
                variant={scanType === 'challenge' ? 'default' : 'outline'} 
                size="sm" 
                onClick={() => setScanType('challenge')}
              >
                {t('business.dashboard.challenges', 'Challenges')}
              </Button>
            </div>

            <div className="aspect-square relative rounded-xl overflow-hidden bg-black border-2 border-dashed border-muted-foreground/25">
              {isCameraActive ? (
                <>
                  <video ref={videoRef} className="w-full h-full object-cover" playsInline />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 border-2 border-primary/50 m-12 pointer-events-none rounded-lg animate-pulse" />
                </>
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground p-6 text-center">
                  <Camera className="h-12 w-12 mb-4 opacity-20" />
                  {cameraError ? (
                    <p className="text-destructive text-sm mb-4">{cameraError}</p>
                  ) : (
                    <p className="text-sm mb-4">{t('business.dashboard.cameraInactive', 'Camera is inactive')}</p>
                  )}
                  <Button onClick={startCamera}>
                    <Camera className="h-4 w-4 mr-2" />
                    {t('business.dashboard.activateCamera', 'Activate Camera')}
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label>{t('business.dashboard.manualEntry', 'Manual Entry')}</Label>
              <div className="flex gap-2">
                <Input 
                  placeholder={t('business.dashboard.enterCodeManually', 'Enter code manually...')} 
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                />
                <Button 
                  disabled={!manualCode || isValidating}
                  onClick={() => validateQRCode(manualCode, scanType)}
                >
                  {t('common.validate', 'Validate')}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.dashboard.validationResult', 'Validation Result')}</CardTitle>
            </CardHeader>
            <CardContent>
              {isValidating ? (
                <div className="flex flex-col items-center py-12">
                  <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mb-4" />
                  <p className="text-muted-foreground animate-pulse">{t('business.dashboard.validatingCode', 'Validating Code...')}</p>
                </div>
              ) : scanResult ? (
                <div className={`p-6 rounded-xl border-2 ${scanResult.valid ? 'bg-green-50/50 border-green-200 dark:bg-green-950/20 dark:border-green-800' : 'bg-destructive/5 border-destructive/20'}`}>
                  <div className="flex items-center gap-4 mb-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${scanResult.valid ? 'bg-green-100 text-green-600' : 'bg-destructive/10 text-destructive'}`}>
                      {scanResult.valid ? <Trophy className="h-6 w-6" /> : <AlertTriangle className="h-6 w-6" />}
                    </div>
                    <div>
                      <h3 className={`text-lg font-bold ${scanResult.valid ? 'text-green-800 dark:text-green-300' : 'text-destructive'}`}>
                        {scanResult.valid ? t('business.dashboard.validationSuccessful', 'Validation Successful') : t('business.dashboard.validationFailed', 'Validation Failed')}
                      </h3>
                      <p className="text-sm text-muted-foreground">{t('business.dashboard.type', 'Type')}: {scanResult.type || scanType}</p>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    {scanResult.message && <p>{scanResult.message}</p>}
                    {scanResult.data && (
                      <pre className="mt-4 p-3 bg-background/50 rounded-lg text-xs overflow-auto max-h-40">
                        {JSON.stringify(scanResult.data, null, 2)}
                      </pre>
                    )}
                  </div>
                  <Button variant="outline" className="w-full mt-6" onClick={() => setScanResult(null)}>{t('business.dashboard.clearResult', 'Clear Result')}</Button>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="h-12 w-12 mx-auto mb-2 opacity-20" />
                  <p>{t('business.dashboard.scanToSeeResults', 'Scan a code to see results')}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t('business.dashboard.recentScans', 'Recent Scans')}</CardTitle>
            </CardHeader>
            <CardContent>
              {scanHistory.length > 0 ? (
                <div className="space-y-3">
                  {scanHistory.map((scan, idx) => (
                    <div key={idx} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-muted/50">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${scan.valid ? 'bg-green-500' : 'bg-destructive'}`} />
                        <div>
                          <p className="text-sm font-medium capitalize">{scan.type}</p>
                          <p className="text-xs text-muted-foreground font-mono">{scan.code}</p>
                        </div>
                      </div>
                      <p className="text-[10px] text-muted-foreground">{scan.timestamp.toLocaleTimeString()}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-sm">{t('business.dashboard.noRecentScans', 'No recent scans')}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function CreditTransactionHistory({ businessId }: { businessId: number }) {
  const { t } = useLanguage();
  const { data: transactions, isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/credits', businessId, 'transactions'],
    queryFn: async () => {
      const res = await fetch(`/api/business/credits/${businessId}/transactions?limit=20`);
      if (!res.ok) throw new Error('Failed to fetch transactions');
      return res.json();
    }
  });

  if (isLoading) return <div className="animate-pulse h-40 bg-muted rounded-lg"></div>;

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold flex items-center gap-2">
        <Activity className="h-5 w-4" />
        {t('business.dashboard.qredits.transactionHistory', 'Transaction History')}
      </h3>
      <div className="border rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 border-b">
            <tr>
              <th className="text-left p-3 font-medium">{t('common.date', 'Date')}</th>
              <th className="text-left p-3 font-medium">{t('business.dashboard.type', 'Type')}</th>
              <th className="text-left p-3 font-medium">{t('business.dashboard.orders.total', 'Amount')}</th>
              <th className="text-left p-3 font-medium">{t('business.dashboard.qredits.reason', 'Reason')}</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {transactions?.map((tx) => (
              <tr key={tx.id}>
                <td className="p-3 text-muted-foreground">
                  {new Date(tx.createdAt).toLocaleDateString()}
                </td>
                <td className="p-3">
                  <Badge variant={tx.transactionType === 'CREDIT' ? 'default' : 'secondary'}>
                    {tx.transactionType}
                  </Badge>
                </td>
                <td className={`p-3 font-medium ${tx.transactionType === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {tx.transactionType === 'CREDIT' ? '+' : '-'}${tx.amount}
                </td>
                <td className="p-3 text-muted-foreground">{tx.reason || tx.origin}</td>
              </tr>
            ))}
            {(!transactions || transactions.length === 0) && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-muted-foreground">
                  {t('business.dashboard.qredits.noTransactions', 'No transaction history found')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function VacationModeControl({ businessId }: { businessId?: number }) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [returnDate, setReturnDate] = React.useState("");
  const [vacationMessage, setVacationMessage] = React.useState("");
  const [autoReactivate, setAutoReactivate] = React.useState(true);

  const { data: vacationData, isLoading: isLoadingStatus } = useQuery({
    queryKey: ['/api/business', businessId, 'vacation'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/vacation`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch vacation status');
      return res.json();
    },
    enabled: !!businessId,
  });

  React.useEffect(() => {
    if (vacationData) {
      setReturnDate(vacationData.returnDate ? new Date(vacationData.returnDate).toISOString().split('T')[0] : "");
      setVacationMessage(vacationData.vacationMessage || "");
      setAutoReactivate(vacationData.autoReactivate !== false);
    }
  }, [vacationData]);

  const vacationMutation = useMutation({
    mutationFn: async (payload: { isOnVacation: boolean; returnDate?: string; vacationMessage?: string; autoReactivate?: boolean }) => {
      return await apiRequest("POST", `/api/business/${businessId}/vacation`, payload);
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'vacation'] });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      toast({
        title: t('business.dashboard.vacationModeUpdated', 'Vacation mode updated'),
        description: variables.isOnVacation
          ? t('business.dashboard.markedOnVacation', 'Your business is now marked as on vacation')
          : t('business.dashboard.nowVisibleToCustomers', 'Your business is now visible to customers'),
      });
    },
    onError: () => {
      toast({ title: t('business.dashboard.failedUpdateVacation', 'Failed to update vacation mode'), variant: "destructive" });
    },
  });

  const handleToggleVacation = (checked: boolean) => {
    vacationMutation.mutate({
      isOnVacation: checked,
      returnDate: returnDate || undefined,
      vacationMessage: vacationMessage || undefined,
      autoReactivate,
    });
  };

  const handleSaveSettings = () => {
    vacationMutation.mutate({
      isOnVacation: vacationData?.isOnVacation || false,
      returnDate: returnDate || undefined,
      vacationMessage: vacationMessage || undefined,
      autoReactivate,
    });
  };

  if (isLoadingStatus) {
    return (
      <div className="flex items-center gap-4">
        <div className="h-6 w-10 bg-muted rounded animate-pulse" />
        <div className="h-4 w-48 bg-muted rounded animate-pulse" />
      </div>
    );
  }

  const isOnVacation = vacationData?.isOnVacation || false;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Switch
            checked={isOnVacation}
            onCheckedChange={handleToggleVacation}
            disabled={vacationMutation.isPending}
          />
          <Label className="text-base font-medium">
            {isOnVacation ? t('business.dashboard.onVacation', 'On Vacation') : t('business.dashboard.businessOpen', 'Business Open')}
          </Label>
        </div>
      </div>

      <div className="p-4 rounded-lg border">
        {isOnVacation ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Palmtree className="h-5 w-5 text-amber-600 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-medium text-sm">{t('business.dashboard.currentlyOnVacation', 'Your business is currently marked as on vacation')}</p>
                <p className="text-sm text-muted-foreground mt-1">
                  {t('business.dashboard.vacationNotice', "Customers will see that you're temporarily closed and won't be able to place new orders.")}
                </p>
              </div>
            </div>

            <div className="border-t pt-4 space-y-3">
              <div>
                <Label className="text-sm font-medium">{t('business.dashboard.returnDate', 'Return Date')}</Label>
                <Input
                  type="date"
                  value={returnDate}
                  onChange={e => setReturnDate(e.target.value)}
                  min={new Date().toISOString().split('T')[0]}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {t('business.dashboard.returnDateHelp', 'Set when you plan to return. Customers will see this date.')}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Switch
                  checked={autoReactivate}
                  onCheckedChange={setAutoReactivate}
                />
                <div>
                  <Label className="text-sm font-medium">{t('business.dashboard.autoReactivate', 'Auto-reactivate on return date')}</Label>
                  <p className="text-xs text-muted-foreground">
                    {t('business.dashboard.autoReactivateHelp', 'Automatically turn off vacation mode when the return date arrives.')}
                  </p>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium">{t('business.dashboard.vacationMessage', 'Vacation Message')}</Label>
                <Textarea
                  value={vacationMessage}
                  onChange={e => setVacationMessage(e.target.value)}
                  placeholder={t('business.dashboard.vacationMessagePlaceholder', "We're on vacation until we return! Feel free to leave us a message and we'll get back to you soon.")}
                  rows={3}
                  maxLength={500}
                  className="mt-1"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  {vacationMessage.length}/500 {t('business.dashboard.characters', 'characters')}
                </p>
              </div>

              <Button
                onClick={handleSaveSettings}
                disabled={vacationMutation.isPending}
                size="sm"
                variant="outline"
              >
                {vacationMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                {t('business.dashboard.saveVacationSettings', 'Save Vacation Settings')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-start gap-3">
            <Store className="h-5 w-5 text-green-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-sm">{t('business.dashboard.businessActive', 'Your business is active and visible to customers')}</p>
              <p className="text-sm text-muted-foreground mt-1">
                {t('business.dashboard.customersCanBrowse', 'Customers can browse your business and place orders.')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function BusinessDeliveryDriverPanel({ businessId }: { businessId?: number }) {
  const { toast } = useToast();
  const [selectedOrderId, setSelectedOrderId] = React.useState<number | null>(null);
  const [selectedDriverId, setSelectedDriverId] = React.useState<string>('');

  const { data: deliveryOrders = [], refetch: refetchDeliveries } = useQuery<any[]>({
    queryKey: ['/api/business/deliveries', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/deliveries`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
    refetchInterval: 30000,
  });

  const { data: availableDrivers = [] } = useQuery<any[]>({
    queryKey: ['/api/business/drivers', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/${businessId}/drivers`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const assignDriver = useMutation({
    mutationFn: async ({ orderId, driverUserId }: { orderId: number; driverUserId: number }) => {
      const res = await apiRequest('POST', `/api/orders/${orderId}/assign-driver`, { driverUserId });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Driver assigned', description: 'The delivery has been assigned to the selected driver.' });
      setSelectedOrderId(null);
      setSelectedDriverId('');
      refetchDeliveries();
    },
    onError: (err: Error) => {
      toast({ title: 'Assignment failed', description: err.message, variant: 'destructive' });
    },
  });

  const activeDeliveries = deliveryOrders.filter(
    (d: any) => !['DELIVERED', 'FAILED', 'CANCELLED'].includes(d.deliveryStatus ?? '')
  );

  if (activeDeliveries.length === 0 && availableDrivers.length === 0) return null;

  return (
    <Card className="border-amber-200 bg-amber-50/30 dark:bg-amber-950/10 dark:border-amber-800/50">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Truck className="h-5 w-5 text-amber-600 dark:text-amber-400" />
          Deliveries
        </CardTitle>
        <CardDescription>
          {activeDeliveries.length > 0 ? `${activeDeliveries.length} active delivery orders` : 'No active deliveries'}
          {availableDrivers.length > 0 ? ` • ${availableDrivers.length} driver${availableDrivers.length > 1 ? 's' : ''} available` : ''}
        </CardDescription>
      </CardHeader>
      {activeDeliveries.length > 0 && (
        <CardContent>
          <div className="space-y-3">
            {activeDeliveries.slice(0, 5).map((delivery: any) => {
              const statusColors: Record<string, string> = {
                PENDING: 'bg-gray-100 text-gray-700',
                ASSIGNED: 'bg-blue-100 text-blue-700',
                PICKED_UP: 'bg-amber-100 text-amber-700',
                IN_TRANSIT: 'bg-purple-100 text-purple-700',
              };
              const statusColor = statusColors[delivery.deliveryStatus] ?? 'bg-gray-100 text-gray-600';
              const isAssigning = selectedOrderId === delivery.orderId;

              return (
                <div key={delivery.id} className="flex items-start justify-between gap-3 p-3 rounded-lg bg-background border">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-sm">Order #{delivery.orderId}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColor}`}>
                        {delivery.deliveryStatus}
                      </span>
                    </div>
                    {delivery.deliveryAddress && (
                      <p className="text-xs text-muted-foreground mt-1 truncate">
                        {typeof delivery.deliveryAddress === 'object'
                          ? (delivery.deliveryAddress.street || delivery.deliveryAddress.fullAddress || JSON.stringify(delivery.deliveryAddress))
                          : String(delivery.deliveryAddress)}
                      </p>
                    )}
                    {delivery.driverUserId ? (
                      <p className="text-xs text-green-600 dark:text-green-400 mt-1">
                        {delivery.driverName
                          ? `Driver: ${delivery.driverName}`
                          : delivery.driver?.name
                          ? `Driver: ${delivery.driver.name}`
                          : `Driver assigned (#${delivery.driverUserId})`}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">No driver assigned</p>
                    )}
                  </div>
                  {availableDrivers.length > 0 && (
                    <div className="shrink-0">
                      {isAssigning ? (
                        <div className="flex items-center gap-2">
                          <select
                            className="text-xs border rounded px-2 py-1 bg-background"
                            value={selectedDriverId}
                            onChange={(e) => setSelectedDriverId(e.target.value)}
                          >
                            <option value="">Select driver...</option>
                            {availableDrivers.map((d: any) => (
                              <option key={d.userId} value={d.userId}>
                                {d.fullName || d.username || `Driver #${d.userId}`}
                              </option>
                            ))}
                          </select>
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            disabled={!selectedDriverId || assignDriver.isPending}
                            onClick={() => assignDriver.mutate({ orderId: delivery.orderId, driverUserId: Number(selectedDriverId) })}
                          >
                            {assignDriver.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : (delivery.driverUserId ? 'Reassign' : 'Assign')}
                          </Button>
                          <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSelectedOrderId(null)}>
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs gap-1"
                          onClick={() => setSelectedOrderId(delivery.orderId)}
                        >
                          <Truck className="h-3 w-3" />
                          {delivery.driverUserId ? 'Reassign Driver' : 'Assign Driver'}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </CardContent>
      )}
    </Card>
  );
}
