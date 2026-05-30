import { useState, useMemo, useEffect } from "react";
import { jsPDF } from "jspdf";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Calendar,
  DollarSign,
  Percent,
  Receipt,
  TrendingUp,
  AlertCircle,
  Loader2,
  Mail,
} from "lucide-react";
import { getPlatformFeePercent } from "@shared/pricing";
import { format } from "date-fns";
import { apiRequest } from "@/lib/queryClient";

type ReportType = "sales_summary" | "transaction_detail" | "tax_report";

interface FinancialExportSectionProps {
  businessId: number;
  businessName: string;
  businessEmail?: string;
  logoUrl?: string;
}

const getOrderFinancials = (order: any) => {
  const grossSales = parseFloat(order.subtotal || order.totalAmount || 0);
  const taxAmount = parseFloat(order.taxAmount || 0);
  const feePercent = getPlatformFeePercent(grossSales);
  const platformFee = parseFloat((grossSales * feePercent / 100).toFixed(2));
  const netEarnings = parseFloat((grossSales - platformFee).toFixed(2));
  return { grossSales, taxAmount, feePercent, platformFee, netEarnings };
};

const escapeCSV = (value: any): string => {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export function FinancialExportSection({ businessId, businessName, businessEmail, logoUrl }: FinancialExportSectionProps) {
  const { toast } = useToast();
  const [reportType, setReportType] = useState<ReportType>("sales_summary");
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isDownloadingCSV, setIsDownloadingCSV] = useState(false);
  const [isDownloadingPDF, setIsDownloadingPDF] = useState(false);
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!logoUrl) return;
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        try { setLogoDataUrl(canvas.toDataURL('image/png')); } catch { /* tainted canvas */ }
      }
    };
    img.onerror = () => { if (!cancelled) setLogoDataUrl(null); };
    img.src = logoUrl;
    return () => { cancelled = true; };
  }, [logoUrl]);

  const { data: allOrders = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/orders', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/orders/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const filteredOrders = useMemo(() => {
    const from = new Date(dateFrom);
    from.setHours(0, 0, 0, 0);
    const to = new Date(dateTo);
    to.setHours(23, 59, 59, 999);
    return allOrders.filter((o: any) => {
      const d = new Date(o.createdAt || 0);
      return d >= from && d <= to;
    });
  }, [allOrders, dateFrom, dateTo]);

  const summaryData = useMemo(() => {
    let grossSales = 0, taxCollected = 0, platformFees = 0, netEarnings = 0;
    filteredOrders.forEach(order => {
      const f = getOrderFinancials(order);
      grossSales += f.grossSales;
      taxCollected += f.taxAmount;
      platformFees += f.platformFee;
      netEarnings += f.netEarnings;
    });

    const byMonth: Record<string, { month: string; sortKey: string; orders: number; grossSales: number; taxCollected: number; platformFees: number; netEarnings: number }> = {};
    filteredOrders.forEach(order => {
      const d = new Date(order.createdAt);
      const monthLabel = d.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
      const sortKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!byMonth[sortKey]) {
        byMonth[sortKey] = { month: monthLabel, sortKey, orders: 0, grossSales: 0, taxCollected: 0, platformFees: 0, netEarnings: 0 };
      }
      const f = getOrderFinancials(order);
      byMonth[sortKey].orders++;
      byMonth[sortKey].grossSales += f.grossSales;
      byMonth[sortKey].taxCollected += f.taxAmount;
      byMonth[sortKey].platformFees += f.platformFee;
      byMonth[sortKey].netEarnings += f.netEarnings;
    });

    return {
      grossSales, taxCollected, platformFees, netEarnings,
      totalOrders: filteredOrders.length,
      monthlyBreakdown: Object.values(byMonth).sort((a, b) => b.sortKey.localeCompare(a.sortKey)),
    };
  }, [filteredOrders]);

  const reportTypeLabel = (type: ReportType) => {
    switch (type) {
      case "sales_summary": return "Sales Summary";
      case "transaction_detail": return "Transaction Detail";
      case "tax_report": return "Tax Report";
    }
  };

  const periodLabel = `${format(new Date(dateFrom), 'MMM dd, yyyy')} — ${format(new Date(dateTo), 'MMM dd, yyyy')}`;

  const generateCSV = (): string => {
    const rows: string[][] = [];
    rows.push([escapeCSV(`${businessName} — ${reportTypeLabel(reportType)}`)]);
    rows.push([escapeCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
    rows.push([escapeCSV(`Period: ${periodLabel}`)]);
    rows.push([]);

    if (reportType === "sales_summary" || reportType === "tax_report") {
      rows.push([escapeCSV('FINANCIAL SUMMARY')]);
      rows.push([escapeCSV('Metric'), escapeCSV('Amount (USD)')]);
      rows.push([escapeCSV('Total Revenue (Gross Sales)'), escapeCSV(summaryData.grossSales.toFixed(2))]);
      rows.push([escapeCSV('Tax (if applicable)'), escapeCSV(summaryData.taxCollected.toFixed(2))]);
      rows.push([escapeCSV('Platform Fees'), escapeCSV(summaryData.platformFees.toFixed(2))]);
      rows.push([escapeCSV('Net Earnings'), escapeCSV(summaryData.netEarnings.toFixed(2))]);
      rows.push([escapeCSV('Total Orders'), escapeCSV(summaryData.totalOrders)]);
      rows.push([]);

      if (summaryData.monthlyBreakdown.length > 0) {
        rows.push([escapeCSV('MONTHLY BREAKDOWN')]);
        rows.push([escapeCSV('Month'), escapeCSV('Orders'), escapeCSV('Gross Sales'), escapeCSV('Tax'), escapeCSV('Platform Fees'), escapeCSV('Net Earnings')]);
        summaryData.monthlyBreakdown.forEach(row => {
          rows.push([
            escapeCSV(row.month), escapeCSV(row.orders),
            escapeCSV(row.grossSales.toFixed(2)), escapeCSV(row.taxCollected.toFixed(2)),
            escapeCSV(row.platformFees.toFixed(2)), escapeCSV(row.netEarnings.toFixed(2)),
          ]);
        });
        rows.push([]);
      }
    }

    if (reportType === "transaction_detail" || reportType === "tax_report") {
      rows.push([escapeCSV('TRANSACTION DETAIL')]);
      rows.push([
        escapeCSV('Date'), escapeCSV('Order #'), escapeCSV('Gross Sales'),
        escapeCSV('Tax Amount'), escapeCSV('Platform Fee'), escapeCSV('Net Earnings'),
        escapeCSV('Payment Method'), escapeCSV('Service Type'), escapeCSV('Items'),
        escapeCSV('Customer')
      ]);
      const customerAnonMap = new Map<number, string>();
      let anonCounter = 1;
      [...filteredOrders]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .forEach(order => {
          const f = getOrderFinancials(order);
          const custId = order.userId || order.customerId;
          let anonLabel = 'Guest';
          if (custId) {
            if (!customerAnonMap.has(custId)) {
              customerAnonMap.set(custId, `Customer ${String.fromCharCode(64 + anonCounter++)}`);
            }
            anonLabel = customerAnonMap.get(custId)!;
          }
          rows.push([
            escapeCSV(new Date(order.createdAt).toLocaleDateString()),
            escapeCSV(order.orderNumber || `#${order.id}`),
            escapeCSV(f.grossSales.toFixed(2)),
            escapeCSV(f.taxAmount.toFixed(2)),
            escapeCSV(`${f.feePercent.toFixed(1)}% ($${f.platformFee.toFixed(2)})`),
            escapeCSV(f.netEarnings.toFixed(2)),
            escapeCSV(order.paymentMethod || 'wallet'),
            escapeCSV(order.serviceType || 'order'),
            escapeCSV(order.items?.map((i: any) => i.name).join('; ') || ''),
            escapeCSV(anonLabel),
          ]);
        });
      rows.push([]);
    }

    if (reportType === "tax_report") {
      rows.push([escapeCSV('NOTE: If tax was collected on orders, businesses are responsible for remitting that amount to the relevant tax authority per local regulations.')]);
    }

    return rows.map(r => r.join(',')).join('\n');
  };

  const downloadCSV = async () => {
    setIsDownloadingCSV(true);
    try {
      const url = `/api/business/export/csv/${businessId}?from=${dateFrom}&to=${dateTo}&type=${reportType}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Server error ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${dateFrom}-to-${dateTo}.csv`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      toast({ title: "CSV Downloaded", description: `${reportTypeLabel(reportType)} exported successfully.` });
    } catch (err: any) {
      toast({ title: "Export Failed", description: err.message || "Failed to download CSV", variant: "destructive" });
    } finally {
      setIsDownloadingCSV(false);
    }
  };

  const generatePDFDoc = (): jsPDF => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 15;
    const checkPage = () => { if (y > 270) { doc.addPage(); y = 20; } };

    if (logoDataUrl) {
      try {
        const logoSize = 24;
        doc.addImage(logoDataUrl, 'PNG', (pageWidth - logoSize) / 2, y, logoSize, logoSize);
        y += logoSize + 4;
      } catch {
        // Logo rendering failed — proceed without it
      }
    }

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text(businessName, pageWidth / 2, y, { align: "center" });
    y += 8;

    doc.setFontSize(12);
    doc.setFont("helvetica", "normal");
    doc.text(reportTypeLabel(reportType), pageWidth / 2, y, { align: "center" });
    y += 6;
    doc.setFontSize(10);
    doc.text(`Period: ${periodLabel}`, pageWidth / 2, y, { align: "center" });
    y += 4;
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, y, { align: "center" });
    y += 12;

    doc.setDrawColor(200, 200, 200);
    doc.line(20, y, pageWidth - 20, y);
    y += 8;

    if (reportType === "sales_summary" || reportType === "tax_report") {
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Financial Summary", 20, y);
      y += 8;

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      const summaryRows = [
        ["Total Revenue (Gross Sales)", `$${summaryData.grossSales.toFixed(2)}`],
        ["Tax (if applicable)", `$${summaryData.taxCollected.toFixed(2)}`],
        ["Platform Fees", `$${summaryData.platformFees.toFixed(2)}`],
        ["Net Earnings", `$${summaryData.netEarnings.toFixed(2)}`],
        ["Total Orders", String(summaryData.totalOrders)],
      ];
      summaryRows.forEach(([label, value]) => {
        checkPage();
        doc.text(label, 25, y);
        doc.text(value, 140, y);
        y += 6;
      });
      y += 8;

      if (summaryData.monthlyBreakdown.length > 0) {
        checkPage();
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.text("Monthly Breakdown", 20, y);
        y += 7;
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text("Month", 20, y);
        doc.text("Orders", 70, y);
        doc.text("Gross Sales", 90, y);
        doc.text("Tax", 120, y);
        doc.text("Fees", 145, y);
        doc.text("Net Earnings", 170, y);
        y += 2;
        doc.line(20, y, 210, y);
        y += 4;
        doc.setFont("helvetica", "normal");
        summaryData.monthlyBreakdown.forEach(row => {
          checkPage();
          doc.text(row.month.substring(0, 14), 20, y);
          doc.text(String(row.orders), 70, y);
          doc.text(`$${row.grossSales.toFixed(2)}`, 90, y);
          doc.text(`$${row.taxCollected.toFixed(2)}`, 120, y);
          doc.text(`$${row.platformFees.toFixed(2)}`, 145, y);
          doc.text(`$${row.netEarnings.toFixed(2)}`, 170, y);
          y += 6;
        });
        y += 8;
      }
    }

    if (reportType === "transaction_detail" || reportType === "tax_report") {
      checkPage();
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Transaction Detail", 20, y);
      y += 7;
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("Date", 20, y);
      doc.text("Order #", 45, y);
      doc.text("Gross", 75, y);
      doc.text("Tax", 95, y);
      doc.text("Fee", 112, y);
      doc.text("Net", 130, y);
      doc.text("Method", 150, y);
      doc.text("Customer", 175, y);
      y += 2;
      doc.line(20, y, 210, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      const pdfAnonMap = new Map<number, string>();
      let pdfAnonCounter = 1;
      [...filteredOrders]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .forEach(order => {
          checkPage();
          const f = getOrderFinancials(order);
          const custId = order.userId || order.customerId;
          let anonLabel = 'Guest';
          if (custId) {
            if (!pdfAnonMap.has(custId)) {
              pdfAnonMap.set(custId, `Cust ${String.fromCharCode(64 + pdfAnonCounter++)}`);
            }
            anonLabel = pdfAnonMap.get(custId)!;
          }
          doc.text(new Date(order.createdAt).toLocaleDateString(), 20, y);
          doc.text(String(order.orderNumber || `#${order.id}`).substring(0, 12), 45, y);
          doc.text(`$${f.grossSales.toFixed(2)}`, 75, y);
          doc.text(`$${f.taxAmount.toFixed(2)}`, 95, y);
          doc.text(`$${f.platformFee.toFixed(2)}`, 112, y);
          doc.text(`$${f.netEarnings.toFixed(2)}`, 130, y);
          doc.text(String(order.paymentMethod || 'wallet').substring(0, 10), 150, y);
          doc.text(anonLabel, 175, y);
          y += 5;
        });
      y += 8;
    }

    if (reportType === "tax_report") {
      checkPage();
      doc.setFontSize(8);
      doc.setFont("helvetica", "italic");
      const noteLines = doc.splitTextToSize(
        "NOTE: If tax was collected on orders, businesses are responsible for remitting that amount to the relevant tax authority per local regulations.",
        170
      );
      noteLines.forEach((line: string) => {
        checkPage();
        doc.text(line, 20, y);
        y += 5;
      });
    }

    return doc;
  };

  const downloadPDF = async () => {
    setIsDownloadingPDF(true);
    try {
      const url = `/api/business/export/pdf/${businessId}?from=${dateFrom}&to=${dateTo}&type=${reportType}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(errText || `Server error ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${dateFrom}-to-${dateTo}.pdf`;
      a.click();
      URL.revokeObjectURL(blobUrl);
      toast({ title: "PDF Downloaded", description: `${reportTypeLabel(reportType)} exported successfully.` });
    } catch (err: any) {
      toast({ title: "Export Failed", description: err.message || "Failed to download PDF", variant: "destructive" });
    } finally {
      setIsDownloadingPDF(false);
    }
  };

  const emailReport = async () => {
    if (!businessEmail) {
      toast({ title: "No email", description: "No email address found for this business.", variant: "destructive" });
      return;
    }
    setIsSendingEmail(true);
    try {
      await apiRequest("POST", "/api/business/export/email", {
        businessId,
        reportType,
        dateFrom,
        dateTo,
      });
      toast({ title: "Email Sent", description: `Report sent to ${businessEmail}` });
    } catch (err: any) {
      toast({ title: "Failed to send email", description: err.message || "Try downloading instead.", variant: "destructive" });
    } finally {
      setIsSendingEmail(false);
    }
  };

  return (
    <div className="space-y-6">
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Export your financial data for bookkeeping, tax filing, and accounting. Select a date range, report type, and download as CSV or PDF.
        </AlertDescription>
      </Alert>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Reports
          </CardTitle>
          <CardDescription>
            Choose your date range and report type, then download or email
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> From Date
              </Label>
              <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> To Date
              </Label>
              <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="flex items-center gap-1">
                <Receipt className="h-3.5 w-3.5" /> Report Type
              </Label>
              <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sales_summary">Sales Summary</SelectItem>
                  <SelectItem value="transaction_detail">Transaction Detail</SelectItem>
                  <SelectItem value="tax_report">Tax Report</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator />

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card className="border-green-200 dark:border-green-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <DollarSign className="h-4 w-4 text-green-600" />
                  <p className="text-xs text-muted-foreground">Total Revenue</p>
                </div>
                <p className="text-xl font-bold">${summaryData.grossSales.toFixed(2)}</p>
              </CardContent>
            </Card>
            <Card className="border-amber-200 dark:border-amber-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Percent className="h-4 w-4 text-amber-600" />
                  <p className="text-xs text-muted-foreground">Tax (if applicable)</p>
                </div>
                <p className="text-xl font-bold">${summaryData.taxCollected.toFixed(2)}</p>
              </CardContent>
            </Card>
            <Card className="border-red-200 dark:border-red-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="h-4 w-4 text-red-500" />
                  <p className="text-xs text-muted-foreground">Platform Fees</p>
                </div>
                <p className="text-xl font-bold">${summaryData.platformFees.toFixed(2)}</p>
              </CardContent>
            </Card>
            <Card className="border-blue-200 dark:border-blue-800">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <Receipt className="h-4 w-4 text-blue-600" />
                  <p className="text-xs text-muted-foreground">Net Earnings</p>
                </div>
                <p className="text-xl font-bold">${summaryData.netEarnings.toFixed(2)}</p>
              </CardContent>
            </Card>
          </div>

          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="outline">{summaryData.totalOrders} orders</Badge>
            <span>in selected period</span>
          </div>

          <Separator />

          <div className="grid gap-3 sm:grid-cols-3">
            <Button className="gap-2" onClick={downloadCSV} disabled={isLoading || isDownloadingCSV}>
              {isDownloadingCSV ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
              {isDownloadingCSV ? "Generating…" : "Download CSV"}
            </Button>
            <Button variant="outline" className="gap-2" onClick={downloadPDF} disabled={isLoading || isDownloadingPDF}>
              {isDownloadingPDF ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {isDownloadingPDF ? "Generating…" : "Download PDF"}
            </Button>
            <Button variant="secondary" className="gap-2" onClick={emailReport} disabled={isLoading || isSendingEmail || !businessEmail}>
              {isSendingEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
              {isSendingEmail ? "Sending…" : "Email Report"}
            </Button>
          </div>
          {businessEmail ? (
            <p className="text-xs text-muted-foreground">
              Reports will be emailed to {businessEmail}
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              No business email on file.{" "}
              <a href="/business-dashboard?tab=settings" className="underline text-primary hover:opacity-80">
                Add one in General Settings
              </a>{" "}
              to enable email reports.
            </p>
          )}
        </CardContent>
      </Card>

      {(reportType === "transaction_detail" || reportType === "tax_report") && filteredOrders.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Transaction Preview
            </CardTitle>
            <CardDescription>
              Showing {Math.min(filteredOrders.length, 20)} of {filteredOrders.length} transactions
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[350px]">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Order #</TableHead>
                      <TableHead className="text-right">Gross</TableHead>
                      <TableHead className="text-right">Tax</TableHead>
                      <TableHead className="text-right">Fee</TableHead>
                      <TableHead className="text-right">Net</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Customer</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const previewAnonMap = new Map<number, string>();
                      let previewCounter = 1;
                      return [...filteredOrders]
                        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                        .slice(0, 20)
                        .map((order: any) => {
                          const f = getOrderFinancials(order);
                          const custId = order.userId || order.customerId;
                          let anonLabel = 'Guest';
                          if (custId) {
                            if (!previewAnonMap.has(custId)) {
                              previewAnonMap.set(custId, `Customer ${String.fromCharCode(64 + previewCounter++)}`);
                            }
                            anonLabel = previewAnonMap.get(custId)!;
                          }
                          return (
                            <TableRow key={order.id}>
                              <TableCell className="text-xs">{new Date(order.createdAt).toLocaleDateString()}</TableCell>
                              <TableCell className="font-mono text-xs">{order.orderNumber || `#${order.id}`}</TableCell>
                              <TableCell className="text-right">${f.grossSales.toFixed(2)}</TableCell>
                              <TableCell className="text-right text-amber-600">${f.taxAmount.toFixed(2)}</TableCell>
                              <TableCell className="text-right text-red-500 text-xs">${f.platformFee.toFixed(2)}</TableCell>
                              <TableCell className="text-right font-semibold text-green-600">${f.netEarnings.toFixed(2)}</TableCell>
                              <TableCell>
                                <Badge variant="secondary" className="text-xs capitalize">
                                  {order.paymentMethod || 'wallet'}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">
                                {anonLabel}
                              </TableCell>
                            </TableRow>
                          );
                        });
                    })()}
                  </TableBody>
                </Table>
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function AdminPlatformExportSection() {
  const { toast } = useToast();
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    d.setDate(1);
    return d.toISOString().split('T')[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  const { data: summary } = useQuery<any>({
    queryKey: ['/api/admin/financial/summary'],
  });

  const { data: transactions = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/financial/transactions'],
  });

  const { data: allOrders = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/financial/all-orders', dateFrom, dateTo],
    queryFn: async () => {
      const res = await fetch(`/api/admin/financial/all-orders?from=${dateFrom}&to=${dateTo}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const periodLabel = `${format(new Date(dateFrom), 'MMM dd, yyyy')} — ${format(new Date(dateTo), 'MMM dd, yyyy')}`;

  const platformTotals = useMemo(() => {
    let grossSales = 0, taxCollected = 0, platformFees = 0, netMerchantEarnings = 0;
    allOrders.forEach((order: any) => {
      const gross = parseFloat(order.subtotal || order.totalAmount || 0);
      const tax = parseFloat(order.taxAmount || 0);
      const feePercent = getPlatformFeePercent(gross);
      const fee = parseFloat((gross * feePercent / 100).toFixed(2));
      grossSales += gross;
      taxCollected += tax;
      platformFees += fee;
      netMerchantEarnings += (gross - fee);
    });
    return { grossSales, taxCollected, platformFees, netMerchantEarnings, totalOrders: allOrders.length };
  }, [allOrders]);

  const exportPlatformCSV = () => {
    const rows: string[][] = [];
    rows.push([escapeCSV('Platform Financial Summary')]);
    rows.push([escapeCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
    rows.push([escapeCSV(`Period: ${periodLabel}`)]);
    rows.push([]);

    rows.push([escapeCSV('PLATFORM OVERVIEW')]);
    rows.push([escapeCSV('Metric'), escapeCSV('Value')]);
    rows.push([escapeCSV('Total Users'), escapeCSV(summary?.totalUsers || 0)]);
    rows.push([escapeCSV('Total Businesses'), escapeCSV(summary?.totalBusinesses || 0)]);
    rows.push([escapeCSV('Total Orders (period)'), escapeCSV(platformTotals.totalOrders)]);
    rows.push([escapeCSV('Gross Sales'), escapeCSV(platformTotals.grossSales.toFixed(2))]);
    rows.push([escapeCSV('Tax Collected'), escapeCSV(platformTotals.taxCollected.toFixed(2))]);
    rows.push([escapeCSV('Platform Fees (Revenue)'), escapeCSV(platformTotals.platformFees.toFixed(2))]);
    rows.push([escapeCSV('Net Merchant Earnings'), escapeCSV(platformTotals.netMerchantEarnings.toFixed(2))]);
    rows.push([escapeCSV('Total Wallet Balances'), escapeCSV(summary?.totalWalletBalances || '0.00')]);
    rows.push([]);

    rows.push([escapeCSV('ALL ORDERS (period)')]);
    rows.push([
      escapeCSV('Date'), escapeCSV('Order #'), escapeCSV('Business'),
      escapeCSV('Gross Sales'), escapeCSV('Tax'), escapeCSV('Platform Fee'),
      escapeCSV('Net Merchant'), escapeCSV('Payment Method'), escapeCSV('Status'),
    ]);
    [...allOrders]
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .forEach((order: any) => {
        const gross = parseFloat(order.subtotal || order.totalAmount || 0);
        const tax = parseFloat(order.taxAmount || 0);
        const feePercent = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * feePercent / 100).toFixed(2));
        rows.push([
          escapeCSV(new Date(order.createdAt).toLocaleDateString()),
          escapeCSV(order.orderNumber || `#${order.id}`),
          escapeCSV(order.businessName || `Business #${order.businessId}`),
          escapeCSV(gross.toFixed(2)),
          escapeCSV(tax.toFixed(2)),
          escapeCSV(fee.toFixed(2)),
          escapeCSV((gross - fee).toFixed(2)),
          escapeCSV(order.paymentMethod || 'wallet'),
          escapeCSV(order.status || 'N/A'),
        ]);
      });

    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `platform-financial-report-${dateFrom}-to-${dateTo}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV Downloaded", description: "Platform financial report exported." });
  };

  const exportPlatformPDF = () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let y = 20;
    const checkPage = () => { if (y > 270) { doc.addPage(); y = 20; } };

    doc.setFontSize(18);
    doc.setFont("helvetica", "bold");
    doc.text("Platform Financial Summary", pageWidth / 2, y, { align: "center" });
    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text(`Period: ${periodLabel}`, pageWidth / 2, y, { align: "center" });
    y += 5;
    doc.text(`Generated: ${new Date().toLocaleDateString()}`, pageWidth / 2, y, { align: "center" });
    y += 12;

    doc.line(20, y, pageWidth - 20, y);
    y += 8;

    doc.setFontSize(13);
    doc.setFont("helvetica", "bold");
    doc.text("Platform Overview", 20, y);
    y += 8;
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    const rows = [
      ["Total Users", String(summary?.totalUsers || 0)],
      ["Total Businesses", String(summary?.totalBusinesses || 0)],
      ["Total Orders (period)", String(platformTotals.totalOrders)],
      ["Gross Sales", `$${platformTotals.grossSales.toFixed(2)}`],
      ["Tax Collected", `$${platformTotals.taxCollected.toFixed(2)}`],
      ["Platform Fees (Revenue)", `$${platformTotals.platformFees.toFixed(2)}`],
      ["Net Merchant Earnings", `$${platformTotals.netMerchantEarnings.toFixed(2)}`],
      ["Total Wallet Balances", `$${parseFloat(summary?.totalWalletBalances || '0').toFixed(2)}`],
    ];
    rows.forEach(([label, value]) => {
      checkPage();
      doc.text(label, 25, y);
      doc.text(value, 140, y);
      y += 6;
    });
    y += 8;

    if (allOrders.length > 0) {
      checkPage();
      doc.setFontSize(13);
      doc.setFont("helvetica", "bold");
      doc.text("Order Summary", 20, y);
      y += 7;
      doc.setFontSize(8);
      doc.setFont("helvetica", "bold");
      doc.text("Date", 20, y);
      doc.text("Order #", 42, y);
      doc.text("Business", 68, y);
      doc.text("Gross", 105, y);
      doc.text("Tax", 122, y);
      doc.text("Fee", 137, y);
      doc.text("Net", 152, y);
      doc.text("Status", 170, y);
      y += 2;
      doc.line(20, y, 210, y);
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      [...allOrders]
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .forEach((order: any) => {
          checkPage();
          const gross = parseFloat(order.subtotal || order.totalAmount || 0);
          const tax = parseFloat(order.taxAmount || 0);
          const feePercent = getPlatformFeePercent(gross);
          const fee = parseFloat((gross * feePercent / 100).toFixed(2));
          doc.text(new Date(order.createdAt).toLocaleDateString(), 20, y);
          doc.text(String(order.orderNumber || `#${order.id}`).substring(0, 12), 42, y);
          doc.text(String(order.businessName || `Biz #${order.businessId}`).substring(0, 18), 68, y);
          doc.text(`$${gross.toFixed(2)}`, 105, y);
          doc.text(`$${tax.toFixed(2)}`, 122, y);
          doc.text(`$${fee.toFixed(2)}`, 137, y);
          doc.text(`$${(gross - fee).toFixed(2)}`, 152, y);
          doc.text(String(order.status || 'N/A').substring(0, 10), 170, y);
          y += 5;
        });
    }

    doc.save(`platform-financial-report-${dateFrom}-to-${dateTo}.pdf`);
    toast({ title: "PDF Downloaded", description: "Platform financial report exported." });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Download className="h-5 w-5" />
          Export Platform Financial Reports
        </CardTitle>
        <CardDescription>
          Download platform-wide financial summaries for accounting and reporting
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> From Date
            </Label>
            <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label className="flex items-center gap-1">
              <Calendar className="h-3.5 w-3.5" /> To Date
            </Label>
            <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          <Card className="border-green-200 dark:border-green-800">
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Gross Sales</p>
              <p className="text-lg font-bold">${platformTotals.grossSales.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card className="border-amber-200 dark:border-amber-800">
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Tax Collected</p>
              <p className="text-lg font-bold">${platformTotals.taxCollected.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card className="border-primary/30">
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Platform Fees</p>
              <p className="text-lg font-bold">${platformTotals.platformFees.toFixed(2)}</p>
            </CardContent>
          </Card>
          <Card className="border-blue-200 dark:border-blue-800">
            <CardContent className="p-3">
              <p className="text-xs text-muted-foreground">Orders</p>
              <p className="text-lg font-bold">{platformTotals.totalOrders}</p>
            </CardContent>
          </Card>
        </div>

        <Separator />

        <div className="grid gap-3 sm:grid-cols-2">
          <Button className="gap-2" onClick={exportPlatformCSV}>
            <FileSpreadsheet className="h-4 w-4" />
            Export CSV
          </Button>
          <Button variant="outline" className="gap-2" onClick={exportPlatformPDF}>
            <FileText className="h-4 w-4" />
            Export PDF
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}