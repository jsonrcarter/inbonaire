import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useLocation } from "wouter";
import { 
  MessageSquare, 
  TicketIcon, 
  Clock, 
  CheckCircle, 
  AlertCircle, 
  Search,
  Send,
  User,
  Filter,
  RefreshCw,
  BookOpen,
  Plus,
  ArrowLeft,
  Trash2,
  Zap,
  Users,
  ShoppingCart,
  Building2,
  Eye,
  Phone,
  Mail,
  MapPin,
  Star,
  Hash,
  DollarSign,
  MessageSquarePlus,
  MessageCircle,
  Pencil,
  ChevronDown,
  FileText,
  Package,
  XCircle,
  Loader2,
  RotateCcw,
  ArrowLeftRight,
  MoreHorizontal,
  ThumbsUp,
  ThumbsDown,
  ShieldAlert,
  Flag,
  AlertTriangle,
  Bell,
  UserCheck,
  ArrowRightLeft,
  ChevronsUp
} from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import LoadingFallback from "@/components/loading-fallback";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { format } from "date-fns";

interface SupportTicket {
  id: number;
  userId: number;
  userName: string;
  userEmail: string;
  message: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface ChatMessage {
  id: number;
  ticketId: number;
  senderId: number;
  senderRole: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface KnowledgeBaseArticle {
  id: number;
  title: string;
  content: string;
  category: string;
  tags: string[];
  isPublished: boolean;
  viewCount: number;
  helpfulCount: number;
  notHelpfulCount: number;
  createdAt: string;
}

interface SupportStats {
  totalTickets: number;
  openTickets: number;
  inProgressTickets: number;
  resolvedToday: number;
  totalResolved: number;
  avgResponseHours: number;
}

interface LookupUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: string;
  createdAt: string;
  walletBalance: string;
}

interface UserDetail {
  user: any;
  orders: any[];
  businesses: any[];
  tickets: any[];
}

interface SupportBusiness {
  id: number;
  name: string;
  type: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  description: string;
  status: string;
  ownerId: number;
  rating: number;
  reviewCount: number;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  OPEN: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  RESOLVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CLOSED: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200"
};

const statusIcons: Record<string, any> = {
  OPEN: AlertCircle,
  IN_PROGRESS: Clock,
  RESOLVED: CheckCircle,
  CLOSED: CheckCircle
};

const orderStatusColors: Record<string, string> = {
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  CONFIRMED: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  PREPARING: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  READY: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  COMPLETED: "bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200",
  CANCELLED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
};

const REASON_LABELS: Record<string, string> = {
  DEFECTIVE: 'Defective', WRONG_ITEM: 'Wrong Item', CHANGED_MIND: 'Changed Mind', OTHER: 'Other'
};
const RESOLUTION_LABELS: Record<string, string> = {
  WALLET: 'Wallet Refund', STORE_CREDIT: 'Store Credit', EXCHANGE: 'Exchange'
};

function ProcessReturnPanel({ onDone }: { onDone: () => void }) {
  const { toast } = useToast();
  const [orderSearch, setOrderSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedItems, setSelectedItems] = useState<Record<string, { checked: boolean; qty: number; isDamaged: boolean }>>({});
  const [reasonCode, setReasonCode] = useState("OTHER");
  const [resolutionType, setResolutionType] = useState<"WALLET"|"STORE_CREDIT"|"EXCHANGE">("WALLET");
  const [exchangeItemId, setExchangeItemId] = useState<number | null>(null);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: orderResults, isFetching } = useQuery<any[]>({
    queryKey: ['/api/admin/orders/lookup', debouncedSearch],
    queryFn: async () => {
      if (!debouncedSearch || debouncedSearch.length < 2) return [];
      const res = await apiRequest("GET", `/api/admin/orders/lookup?q=${encodeURIComponent(debouncedSearch)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: debouncedSearch.length >= 2,
  });

  const { data: businessInventory } = useQuery<any[]>({
    queryKey: ['/api/business/inventory', selectedOrder?.businessId],
    queryFn: async () => {
      if (!selectedOrder?.businessId) return [];
      const res = await apiRequest("GET", `/api/business/${selectedOrder.businessId}/inventory`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : (data.items || []);
    },
    enabled: !!selectedOrder?.businessId && resolutionType === 'EXCHANGE',
  });

  const handleSearchChange = (val: string) => {
    setOrderSearch(val);
    const trimmed = val.trim();
    if (trimmed.length >= 2) {
      const t = setTimeout(() => setDebouncedSearch(trimmed), 400);
      return () => clearTimeout(t);
    } else {
      setDebouncedSearch('');
      return undefined;
    }
  };

  const selectOrder = (order: any) => {
    setSelectedOrder(order);
    const items: Record<string, { checked: boolean; qty: number; isDamaged: boolean }> = {};
    const rawItems: any[] = Array.isArray(order.items) ? order.items : [];
    rawItems.forEach((it: any, idx: number) => {
      const key = it.menuItemId ? `menu-${it.menuItemId}` : it.productId ? `product-${it.productId}` : `idx-${idx}`;
      items[key] = { checked: false, qty: Math.max(1, it.quantity || 1), isDamaged: false };
    });
    setSelectedItems(items);
  };

  const orderItems: any[] = selectedOrder ? (Array.isArray(selectedOrder.items) ? selectedOrder.items : []) : [];

  const selectedCount = Object.values(selectedItems).filter(v => v.checked).length;
  const totalRefund = orderItems.reduce((sum, it, idx) => {
    const key = it.menuItemId ? `menu-${it.menuItemId}` : it.productId ? `product-${it.productId}` : `idx-${idx}`;
    const sel = selectedItems[key];
    if (!sel?.checked) return sum;
    return sum + parseFloat(it.price || it.unitPrice || '0') * (sel.qty || 1);
  }, 0);

  const handleSubmit = async () => {
    if (!selectedOrder) return;
    const returnItems = orderItems
      .map((it: any, idx: number) => {
        const key = it.menuItemId ? `menu-${it.menuItemId}` : it.productId ? `product-${it.productId}` : `idx-${idx}`;
        const sel = selectedItems[key];
        if (!sel?.checked) return null;
        return { ...it, quantity: sel.qty, isDamaged: sel.isDamaged };
      })
      .filter(Boolean);

    if (returnItems.length === 0) {
      toast({ title: 'Select at least one item', variant: 'destructive' });
      return;
    }

    if (resolutionType === 'EXCHANGE' && !exchangeItemId) {
      toast({ title: 'Select a replacement item for the exchange', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const payload: any = {
        originalOrderId: selectedOrder.id,
        items: returnItems,
        reason: notes,
        reasonCode,
        resolutionType,
        restockItems: true,
      };
      if (resolutionType === 'EXCHANGE' && exchangeItemId) {
        payload.exchangeItemId = exchangeItemId;
      }
      const res = await apiRequest("POST", `/api/business/${selectedOrder.businessId}/pos-returns`, payload);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to process return');
      }
      toast({ title: 'Return processed successfully' });
      onDone();
      setSelectedOrder(null);
      setOrderSearch('');
      setDebouncedSearch('');
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <ArrowLeftRight className="w-4 h-4" />
          Process New Return / Exchange
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!selectedOrder ? (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                className="pl-9"
                placeholder="Search by order #, customer name, or email..."
                value={orderSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
            {isFetching && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Searching...</div>}
            {orderResults && orderResults.length > 0 && (
              <div className="border rounded divide-y max-h-64 overflow-y-auto">
                {orderResults.map((o: any) => (
                  <div key={o.id} className="p-3 hover:bg-muted/50 cursor-pointer" onClick={() => selectOrder(o)}>
                    <div className="flex justify-between">
                      <span className="font-medium text-sm">{o.orderNumber}</span>
                      <span className="text-sm text-muted-foreground">${parseFloat(o.totalAmount || '0').toFixed(2)}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">
                      {o.businessName && <span>{o.businessName} · </span>}
                      {o.customerName && <span>{o.customerName}</span>}
                      {o.previousReturns > 0 && <span className="ml-2 text-orange-600">{o.previousReturns} prior return(s)</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {debouncedSearch.length >= 2 && orderResults && orderResults.length === 0 && !isFetching && (
              <p className="text-sm text-muted-foreground text-center py-4">No orders found</p>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{selectedOrder.orderNumber}</p>
                <p className="text-sm text-muted-foreground">{selectedOrder.businessName} · {selectedOrder.customerName}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(null)}>Change order</Button>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Select items to return:</p>
              {orderItems.map((it: any, idx: number) => {
                const key = it.menuItemId ? it.menuItemId : it.productId ? it.productId + 10000 : idx;
                const sel = selectedItems[key] || { checked: false, qty: 1, isDamaged: false };
                const maxQty = it.quantity || 1;
                const prevReturned = (selectedOrder.previouslyReturnedItems || {})[
                  it.menuItemId ? `menu_${it.menuItemId}` : it.productId ? `product_${it.productId}` : `name_${it.name}`
                ] || 0;
                const remaining = maxQty - prevReturned;
                return (
                  <div key={idx} className={`border rounded p-3 ${remaining <= 0 ? 'opacity-50' : ''}`}>
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={sel.checked}
                        disabled={remaining <= 0}
                        onChange={(e) => setSelectedItems(prev => ({ ...prev, [key]: { ...sel, checked: e.target.checked } }))}
                        className="w-4 h-4"
                      />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{it.name}</p>
                        <p className="text-xs text-muted-foreground">${parseFloat(it.price || it.unitPrice || '0').toFixed(2)} ea · {remaining} of {maxQty} returnable</p>
                      </div>
                      {sel.checked && (
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            className="w-16 h-8 text-sm"
                            value={sel.qty}
                            min={1}
                            max={remaining}
                            onChange={(e) => setSelectedItems(prev => ({ ...prev, [key]: { ...sel, qty: Math.min(remaining, Math.max(1, parseInt(e.target.value) || 1)) } }))}
                          />
                          <label className="flex items-center gap-1 text-xs text-muted-foreground cursor-pointer">
                            <input
                              type="checkbox"
                              checked={sel.isDamaged}
                              onChange={(e) => setSelectedItems(prev => ({ ...prev, [key]: { ...sel, isDamaged: e.target.checked } }))}
                              className="w-3 h-3"
                            />
                            Damaged
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium mb-1 block">Reason</label>
                <select
                  className="w-full border rounded px-3 py-2 text-sm bg-background"
                  value={reasonCode}
                  onChange={(e) => setReasonCode(e.target.value)}
                >
                  {Object.entries(REASON_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">Resolution</label>
                <select
                  className="w-full border rounded px-3 py-2 text-sm bg-background"
                  value={resolutionType}
                  onChange={(e) => { setResolutionType(e.target.value as any); setExchangeItemId(null); }}
                >
                  {Object.entries(RESOLUTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
            </div>

            {resolutionType === 'EXCHANGE' && (
              <div>
                <label className="text-xs font-medium mb-1 block">Replacement Item (required for exchange)</label>
                <select
                  className="w-full border rounded px-3 py-2 text-sm bg-background"
                  value={exchangeItemId?.toString() || ""}
                  onChange={(e) => setExchangeItemId(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">-- Select replacement item --</option>
                  {(businessInventory || []).filter((item: any) => (item.currentStock || item.stock || 0) > 0).map((item: any) => (
                    <option key={item.id} value={item.id}>
                      {item.name} — ${parseFloat(item.price || item.unitPrice || '0').toFixed(2)} ({item.currentStock || item.stock || 0} in stock)
                    </option>
                  ))}
                </select>
                {exchangeItemId && businessInventory && (() => {
                  const excItem = (businessInventory || []).find((i: any) => i.id === exchangeItemId);
                  if (!excItem) return null;
                  const excPrice = parseFloat(excItem.price || excItem.unitPrice || '0');
                  const diff = excPrice - totalRefund;
                  return (
                    <p className={`text-xs font-medium mt-1 ${diff > 0 ? 'text-orange-600' : diff < 0 ? 'text-green-600' : 'text-muted-foreground'}`}>
                      {diff > 0 ? `Customer owes $${diff.toFixed(2)} more` : diff < 0 ? `$${Math.abs(diff).toFixed(2)} refunded to wallet` : 'Even exchange'}
                    </p>
                  );
                })()}
              </div>
            )}

            <div>
              <label className="text-xs font-medium mb-1 block">Notes</label>
              <Input placeholder="Optional notes..." value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>

            {selectedCount > 0 && (
              <div className="bg-muted/50 rounded p-3 text-sm">
                <span>{selectedCount} item(s) selected · </span>
                <span className="font-semibold">
                  {resolutionType === 'EXCHANGE' ? 'Return Value' : 'Refund'}: ${totalRefund.toFixed(2)}
                </span>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSelectedOrder(null)}>Cancel</Button>
              <Button onClick={handleSubmit} disabled={selectedCount === 0 || isSubmitting || (resolutionType === 'EXCHANGE' && !exchangeItemId)}>
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <RotateCcw className="w-4 h-4 mr-2" />}
                Process Return
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PartialRefundPanel({ onDone }: { onDone: () => void }) {
  const { toast } = useToast();
  const [orderSearch, setOrderSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [selectedItems, setSelectedItems] = useState<Record<number, { checked: boolean; qty: number }>>({});
  const [useCustomAmount, setUseCustomAmount] = useState(false);
  const [customAmount, setCustomAmount] = useState("");
  const [reason, setReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: orderResults, isFetching } = useQuery<any[]>({
    queryKey: ['/api/admin/orders/lookup', debouncedSearch],
    queryFn: async () => {
      if (!debouncedSearch || debouncedSearch.length < 2) return [];
      const res = await apiRequest("GET", `/api/admin/orders/lookup?q=${encodeURIComponent(debouncedSearch)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: debouncedSearch.length >= 2,
  });

  const handleSearchChange = (val: string) => {
    setOrderSearch(val);
    const trimmed = val.trim();
    if (trimmed.length >= 2) {
      const t = setTimeout(() => setDebouncedSearch(trimmed), 400);
      return () => clearTimeout(t);
    } else {
      setDebouncedSearch('');
      return undefined;
    }
  };

  const selectOrder = (order: any) => {
    setSelectedOrder(order);
    const init: Record<number, { checked: boolean; qty: number }> = {};
    const items: any[] = Array.isArray(order.items) ? order.items : [];
    items.forEach((_it: any, idx: number) => {
      init[idx] = { checked: false, qty: 1 };
    });
    setSelectedItems(init);
    setUseCustomAmount(false);
    setCustomAmount("");
    setReason("");
  };

  const orderItems: any[] = selectedOrder ? (Array.isArray(selectedOrder.items) ? selectedOrder.items : []) : [];
  const alreadyRefunded = parseFloat(selectedOrder?.refundAmount || '0');
  const originalTotal = parseFloat(selectedOrder?.totalAmount || '0');
  const maxRefundable = Math.max(0, originalTotal - alreadyRefunded);

  const itemTotal = orderItems.reduce((sum, it, idx) => {
    const sel = selectedItems[idx];
    if (!sel?.checked) return sum;
    const unitPrice = parseFloat(it.price || it.unitPrice || '0');
    return sum + unitPrice * (sel.qty || 1);
  }, 0);

  const effectiveTotal = useCustomAmount ? parseFloat(customAmount || '0') : itemTotal;
  const exceedsMax = effectiveTotal > maxRefundable + 0.005;

  const handleSubmit = async () => {
    if (!selectedOrder) return;
    if (effectiveTotal <= 0) {
      toast({ title: 'Enter a refund amount', variant: 'destructive' });
      return;
    }
    if (exceedsMax) {
      toast({ title: `Refund exceeds remaining refundable amount ($${maxRefundable.toFixed(2)})`, variant: 'destructive' });
      return;
    }

    const items = useCustomAmount ? [] : orderItems
      .map((it: any, idx: number) => {
        const sel = selectedItems[idx];
        if (!sel?.checked) return null;
        const unitPrice = parseFloat(it.price || it.unitPrice || '0');
        return { itemIndex: idx, name: it.name || `Item ${idx + 1}`, qty: sel.qty, amount: unitPrice * sel.qty };
      })
      .filter(Boolean) as any[];

    setIsSubmitting(true);
    try {
      const payload: any = { items, reason };
      if (useCustomAmount) payload.customAmount = parseFloat(customAmount);
      const res = await apiRequest("POST", `/api/support/orders/${selectedOrder.id}/partial-refund`, payload);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to process partial refund');
      }
      const data = await res.json();
      toast({ title: `Partial refund of $${data.refundedAmount?.toFixed(2)} processed successfully` });
      onDone();
      setSelectedOrder(null);
      setOrderSearch('');
      setDebouncedSearch('');
    } catch (e: any) {
      toast({ title: 'Error', description: e.message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <DollarSign className="w-4 h-4" />
          Process Partial Refund
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {!selectedOrder ? (
          <>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input
                className="pl-9"
                placeholder="Search by order #, customer name, or email..."
                value={orderSearch}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
            </div>
            {isFetching && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Searching...</div>}
            {orderResults && orderResults.length > 0 && (
              <div className="border rounded divide-y max-h-64 overflow-y-auto">
                {orderResults
                  .filter((o: any) => o.paymentStatus === 'PAID' || o.paymentStatus === 'PARTIAL')
                  .map((o: any) => (
                    <div key={o.id} className="p-3 hover:bg-muted/50 cursor-pointer" onClick={() => selectOrder(o)}>
                      <div className="flex justify-between">
                        <span className="font-medium text-sm">{o.orderNumber}</span>
                        <span className="text-sm text-muted-foreground">${parseFloat(o.totalAmount || '0').toFixed(2)}</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {o.businessName && <span>{o.businessName} · </span>}
                        {o.customerName && <span>{o.customerName}</span>}
                        {parseFloat(o.refundAmount || '0') > 0 && (
                          <span className="ml-2 text-orange-600">${parseFloat(o.refundAmount).toFixed(2)} already refunded</span>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
            {debouncedSearch.length >= 2 && orderResults && orderResults.filter((o: any) => o.paymentStatus === 'PAID' || o.paymentStatus === 'PARTIAL').length === 0 && !isFetching && (
              <p className="text-sm text-muted-foreground text-center py-4">No eligible paid orders found</p>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">{selectedOrder.orderNumber}</p>
                <p className="text-sm text-muted-foreground">{selectedOrder.businessName} · {selectedOrder.customerName}</p>
                <p className="text-xs text-muted-foreground">
                  Total: ${originalTotal.toFixed(2)}
                  {alreadyRefunded > 0 && <span className="ml-2 text-orange-600">· Already refunded: ${alreadyRefunded.toFixed(2)}</span>}
                  <span className="ml-2 font-medium text-foreground">· Refundable: ${maxRefundable.toFixed(2)}</span>
                </p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(null)}>Change order</Button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="useCustom"
                checked={useCustomAmount}
                onChange={(e) => setUseCustomAmount(e.target.checked)}
                className="w-4 h-4"
              />
              <label htmlFor="useCustom" className="text-sm cursor-pointer">Use custom amount instead of item selection</label>
            </div>

            {useCustomAmount ? (
              <div>
                <label className="text-xs font-medium mb-1 block">Custom Refund Amount ($)</label>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={maxRefundable}
                  placeholder={`Max $${maxRefundable.toFixed(2)}`}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                />
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm font-medium">Select items to refund:</p>
                {orderItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No line items on this order — use custom amount</p>
                ) : orderItems.map((it: any, idx: number) => {
                  const sel = selectedItems[idx] || { checked: false, qty: 1 };
                  const unitPrice = parseFloat(it.price || it.unitPrice || '0');
                  const maxQty = it.quantity || 1;
                  return (
                    <div key={idx} className="border rounded p-3">
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={sel.checked}
                          onChange={(e) => setSelectedItems(prev => ({ ...prev, [idx]: { ...sel, checked: e.target.checked } }))}
                          className="w-4 h-4"
                        />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{it.name || `Item ${idx + 1}`}</p>
                          <p className="text-xs text-muted-foreground">${unitPrice.toFixed(2)} ea · qty {maxQty}</p>
                        </div>
                        {sel.checked && (
                          <Input
                            type="number"
                            className="w-16 h-8 text-sm"
                            value={sel.qty}
                            min={1}
                            max={maxQty}
                            onChange={(e) => setSelectedItems(prev => ({ ...prev, [idx]: { ...sel, qty: Math.min(maxQty, Math.max(1, parseInt(e.target.value) || 1)) } }))}
                          />
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div>
              <label className="text-xs font-medium mb-1 block">Reason (optional)</label>
              <Input placeholder="e.g. Missing item, wrong item..." value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>

            {effectiveTotal > 0 && (
              <div className={`rounded p-3 text-sm ${exceedsMax ? 'bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-400' : 'bg-muted/50'}`}>
                {exceedsMax
                  ? `⚠ Refund $${effectiveTotal.toFixed(2)} exceeds remaining refundable amount $${maxRefundable.toFixed(2)}`
                  : <>Refund amount: <span className="font-semibold">${effectiveTotal.toFixed(2)}</span> · credited to customer's inWallet</>
                }
              </div>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSelectedOrder(null)}>Cancel</Button>
              <Button
                onClick={handleSubmit}
                disabled={effectiveTotal <= 0 || exceedsMax || isSubmitting}
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <DollarSign className="w-4 h-4 mr-2" />}
                Process Partial Refund
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ReturnsSection() {
  const { t } = useLanguage();
  const [returnSearch, setReturnSearch] = useState("");
  const [selectedReturn, setSelectedReturn] = useState<any>(null);
  const [showProcessPanel, setShowProcessPanel] = useState(false);
  const [returnsLimit, setReturnsLimit] = useState(20);

  const { data: returnsData, isLoading, refetch } = useQuery<{ returns: any[]; total: number }>({
    queryKey: ['/api/admin/returns', returnsLimit],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/admin/returns?limit=${returnsLimit}`);
      if (!res.ok) throw new Error("Failed to fetch returns");
      return res.json();
    },
  });

  const returns = returnsData?.returns || [];
  const filtered = returns.filter((r: any) => {
    if (!returnSearch.trim()) return true;
    const q = returnSearch.toLowerCase();
    return (
      String(r.returnNumber || '').toLowerCase().includes(q) ||
      String(r.originalOrderId || '').includes(q) ||
      String(r.businessId || '').includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <RotateCcw className="w-5 h-5" />
          <h2 className="text-xl font-semibold">Returns & Exchanges</h2>
        </div>
        <Button size="sm" variant={showProcessPanel ? "secondary" : "default"} onClick={() => setShowProcessPanel(p => !p)}>
          <ArrowLeftRight className="w-4 h-4 mr-2" />
          {showProcessPanel ? 'Hide' : 'Process Return'}
        </Button>
      </div>

      {showProcessPanel && <ProcessReturnPanel onDone={() => { setShowProcessPanel(false); refetch(); }} />}

      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4">
          <p className="text-2xl font-bold">{returns.length}</p>
          <p className="text-sm text-muted-foreground">{t('returns.totalReturns', 'Total Returns')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold">
            ${returns.reduce((s: number, r: any) => s + parseFloat(r.refundAmount || '0'), 0).toFixed(2)}
          </p>
          <p className="text-sm text-muted-foreground">{t('returns.totalRefunded', 'Total Refunded')}</p>
        </Card>
        <Card className="p-4">
          <p className="text-2xl font-bold">{returns.filter((r: any) => r.resolutionType === 'EXCHANGE').length}</p>
          <p className="text-sm text-muted-foreground">{t('returns.exchanges', 'Exchanges')}</p>
        </Card>
      </div>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          className="pl-9"
          placeholder="Search by return number, order ID, or business ID..."
          value={returnSearch}
          onChange={(e) => setReturnSearch(e.target.value)}
        />
      </div>
      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-12"><Loader2 className="w-6 h-6 animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <RotateCcw className="w-10 h-10 mx-auto mb-3 opacity-20" />
              <p>No returns found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b text-sm text-muted-foreground">
                    <th className="p-3 text-left">Return #</th>
                    <th className="p-3 text-left">Business</th>
                    <th className="p-3 text-left">Order ID</th>
                    <th className="p-3 text-left">Reason</th>
                    <th className="p-3 text-left">Resolution</th>
                    <th className="p-3 text-left">Amount</th>
                    <th className="p-3 text-left">Date</th>
                    <th className="p-3 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ret: any) => (
                    <tr
                      key={ret.id}
                      className="border-b hover:bg-muted/50 cursor-pointer"
                      onClick={() => setSelectedReturn(selectedReturn?.id === ret.id ? null : ret)}
                    >
                      <td className="p-3 font-medium text-sm">{ret.returnNumber}</td>
                      <td className="p-3 text-sm">#{ret.businessId}</td>
                      <td className="p-3 text-sm">#{ret.originalOrderId}</td>
                      <td className="p-3 text-sm">{REASON_LABELS[ret.reasonCode || ''] || ret.reasonCode || '—'}</td>
                      <td className="p-3">
                        <Badge variant="outline" className="text-xs">
                          {RESOLUTION_LABELS[ret.resolutionType || ''] || ret.refundMethod || '—'}
                        </Badge>
                      </td>
                      <td className="p-3 font-semibold text-green-700">${parseFloat(ret.refundAmount || '0').toFixed(2)}</td>
                      <td className="p-3 text-sm text-muted-foreground">
                        {ret.createdAt ? format(new Date(ret.createdAt), 'MMM d, yyyy') : '—'}
                      </td>
                      <td className="p-3">
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 text-xs">
                          {ret.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {returnsData && returnsData.total > returns.length && (
        <div className="flex justify-center pt-2">
          <Button variant="outline" onClick={() => setReturnsLimit(l => l + 20)}>
            Load More ({returns.length} of {returnsData.total})
          </Button>
        </div>
      )}

      {selectedReturn && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowLeftRight className="w-4 h-4" />
              Return Detail — {selectedReturn.returnNumber}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><span className="text-muted-foreground">Reason Code:</span> <span className="font-medium">{REASON_LABELS[selectedReturn.reasonCode || ''] || selectedReturn.reasonCode}</span></div>
              <div><span className="text-muted-foreground">Resolution:</span> <span className="font-medium">{RESOLUTION_LABELS[selectedReturn.resolutionType || ''] || selectedReturn.refundMethod}</span></div>
              <div><span className="text-muted-foreground">Refund Amount:</span> <span className="font-semibold">${parseFloat(selectedReturn.refundAmount || '0').toFixed(2)}</span></div>
              <div><span className="text-muted-foreground">Restock:</span> <span>{selectedReturn.restockItems ? 'Yes' : 'No'}</span></div>
              {selectedReturn.reason && <div className="col-span-2"><span className="text-muted-foreground">Notes:</span> {selectedReturn.reason}</div>}
              <div className="col-span-2">
                <p className="text-muted-foreground mb-2">Returned Items:</p>
                <div className="space-y-1">
                  {(Array.isArray(selectedReturn.items) ? selectedReturn.items : []).map((item: any, i: number) => (
                    <div key={i} className="flex justify-between text-sm border rounded px-3 py-1">
                      <span>{item.name} × {item.quantity}{item.isDamaged ? ' (damaged)' : ''}</span>
                      <span>${parseFloat(item.price || '0').toFixed(2)} ea</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function SupportDashboardPage() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [isArticleDialogOpen, setIsArticleDialogOpen] = useState(false);
  const [newArticle, setNewArticle] = useState({ title: "", content: "", category: "GENERAL", isPublished: true, tags: "" });
  const [isCannedDialogOpen, setIsCannedDialogOpen] = useState(false);
  const [newCannedResponse, setNewCannedResponse] = useState({ title: "", content: "", category: "general" });
  const [editingCanned, setEditingCanned] = useState<any | null>(null);
  const [editingArticle, setEditingArticle] = useState<KnowledgeBaseArticle | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [isOrderDetailOpen, setIsOrderDetailOpen] = useState(false);
  const [showPartialRefundPanel, setShowPartialRefundPanel] = useState(false);

  const [userSearchQuery, setUserSearchQuery] = useState("");
  const [debouncedUserSearch, setDebouncedUserSearch] = useState("");
  const [selectedUserDetail, setSelectedUserDetail] = useState<number | null>(null);
  const [orderSearchQuery, setOrderSearchQuery] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("all");
  const [businessSearchQuery, setBusinessSearchQuery] = useState("");
  const [selectedBusiness, setSelectedBusiness] = useState<any | null>(null);
  const [isResetPasswordDialogOpen, setIsResetPasswordDialogOpen] = useState(false);

  const hasAccess = !!user && ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(user.role ?? '');

  // Business action modal state
  const [businessActionModal, setBusinessActionModal] = useState<{
    business: SupportBusiness | null;
    action: 'suspend' | 'warn' | 'flag' | null;
    note: string;
  }>({ business: null, action: null, note: '' });

  // Transfer/escalate modal state
  const [transferModal, setTransferModal] = useState<{ open: boolean; targetUserId: number | null }>({ open: false, targetUserId: null });
  const [escalateOpen, setEscalateOpen] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedUserSearch(userSearchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [userSearchQuery]);

  const { data: tickets = [], isLoading: ticketsLoading, refetch: refetchTickets } = useQuery<SupportTicket[]>({
    queryKey: ['/api/support/tickets', statusFilter],
    queryFn: async () => {
      const url = statusFilter === "all" ? '/api/support/tickets' : `/api/support/tickets?status=${statusFilter}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch tickets');
      return res.json();
    },
    enabled: hasAccess
  });

  const { data: messages = [], refetch: refetchMessages } = useQuery<ChatMessage[]>({
    queryKey: ['/api/support/tickets', selectedTicket?.id, 'messages'],
    queryFn: async () => {
      if (!selectedTicket) return [];
      const res = await fetch(`/api/support/tickets/${selectedTicket.id}/messages`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch messages');
      return res.json();
    },
    enabled: hasAccess && !!selectedTicket
  });

  const { data: articles = [], isLoading: articlesLoading } = useQuery<KnowledgeBaseArticle[]>({
    queryKey: ['/api/knowledge-base/admin/articles'],
    enabled: hasAccess
  });

  const { data: stats } = useQuery<SupportStats>({
    queryKey: ['/api/support/stats'],
    queryFn: async () => {
      const res = await fetch('/api/support/stats', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch stats');
      return res.json();
    },
    enabled: hasAccess
  });

  const { data: userSearchResults = [], isLoading: userSearchLoading } = useQuery<LookupUser[]>({
    queryKey: ['/api/support/user-lookup', debouncedUserSearch],
    queryFn: async () => {
      const res = await fetch(`/api/support/user-lookup?q=${encodeURIComponent(debouncedUserSearch)}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to search users');
      return res.json();
    },
    enabled: hasAccess && debouncedUserSearch.length >= 2
  });

  const { data: userDetailData, isLoading: userDetailLoading } = useQuery<UserDetail>({
    queryKey: ['/api/support/user', selectedUserDetail, 'details'],
    queryFn: async () => {
      const res = await fetch(`/api/support/user/${selectedUserDetail}/details`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch user details');
      return res.json();
    },
    enabled: hasAccess && !!selectedUserDetail
  });

  const { data: orders = [], isLoading: ordersLoading } = useQuery<any[]>({
    queryKey: ['/api/support/orders', orderStatusFilter, orderSearchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (orderStatusFilter !== 'all') params.set('status', orderStatusFilter);
      if (orderSearchQuery) params.set('search', orderSearchQuery);
      const res = await fetch(`/api/support/orders?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch orders');
      return res.json();
    },
    enabled: hasAccess
  });

  const { data: allOrdersForRefunds = [], isLoading: refundsLoading, isError: refundsError } = useQuery<any[]>({
    queryKey: ['/api/support/orders', '__refunds_all__'],
    queryFn: async () => {
      const res = await fetch(`/api/support/orders`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch orders for refund review');
      return res.json();
    },
    enabled: hasAccess
  });

  const { data: businesses = [], isLoading: businessesLoading } = useQuery<SupportBusiness[]>({
    queryKey: ['/api/support/businesses', businessSearchQuery],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (businessSearchQuery) params.set('search', businessSearchQuery);
      const res = await fetch(`/api/support/businesses?${params.toString()}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch businesses');
      return res.json();
    },
    enabled: hasAccess
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (message: string) => {
      if (!selectedTicket) throw new Error('No ticket selected');
      return await apiRequest('POST', `/api/support/tickets/${selectedTicket.id}/messages`, { message });
    },
    onSuccess: () => {
      setNewMessage("");
      refetchMessages();
      refetchTickets();
      toast({ title: "Message sent" });
    },
    onError: () => {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ ticketId, status }: { ticketId: number; status: string }) => {
      return await apiRequest('PATCH', `/api/support/tickets/${ticketId}/status`, { status });
    },
    onSuccess: (_, variables) => {
      setSelectedTicket(prev => prev ? { ...prev, status: variables.status } : prev);
      refetchTickets();
      toast({ title: "Status updated" });
    },
    onError: () => {
      toast({ title: "Failed to update status", variant: "destructive" });
    }
  });

  const createArticleMutation = useMutation({
    mutationFn: async (article: typeof newArticle) => {
      const { tags, ...rest } = article;
      const tagsArray = tags ? tags.split(',').map(tag => tag.trim()).filter(Boolean) : [];
      return await apiRequest('POST', '/api/knowledge-base/articles', { ...rest, tags: tagsArray });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base/admin/articles'] });
      setIsArticleDialogOpen(false);
      setNewArticle({ title: "", content: "", category: "GENERAL", isPublished: true, tags: "" });
      toast({ title: "Article created" });
    },
    onError: () => {
      toast({ title: "Failed to create article", variant: "destructive" });
    }
  });

  const updateArticleMutation = useMutation({
    mutationFn: async ({ id, ...article }: { id: number; title: string; content: string; category: string; isPublished: boolean; tags: string }) => {
      const { tags, ...rest } = article;
      const tagsArray = tags ? tags.split(',').map(tag => tag.trim()).filter(Boolean) : [];
      return await apiRequest('PATCH', `/api/knowledge-base/articles/${id}`, { ...rest, tags: tagsArray });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base/admin/articles'] });
      setEditingArticle(null);
      setIsArticleDialogOpen(false);
      setNewArticle({ title: "", content: "", category: "GENERAL", isPublished: true, tags: "" });
      toast({ title: "Article updated" });
    },
    onError: () => {
      toast({ title: "Failed to update article", variant: "destructive" });
    }
  });

  const deleteArticleMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/knowledge-base/articles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/knowledge-base/admin/articles'] });
      toast({ title: "Article deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete article", variant: "destructive" });
    }
  });

  const { data: cannedResponses = [], isLoading: cannedLoading } = useQuery<any[]>({
    queryKey: ['/api/support/canned-responses'],
    enabled: hasAccess
  });

  const createCannedMutation = useMutation({
    mutationFn: async (data: typeof newCannedResponse) => {
      return await apiRequest('POST', '/api/support/canned-responses', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/canned-responses'] });
      setIsCannedDialogOpen(false);
      setNewCannedResponse({ title: "", content: "", category: "general" });
      toast({ title: "Canned response created" });
    },
    onError: () => {
      toast({ title: "Failed to create canned response", variant: "destructive" });
    }
  });

  const updateCannedMutation = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; title: string; content: string; category: string }) => {
      return await apiRequest('PATCH', `/api/support/canned-responses/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/canned-responses'] });
      setEditingCanned(null);
      setIsCannedDialogOpen(false);
      setNewCannedResponse({ title: "", content: "", category: "general" });
      toast({ title: "Canned response updated" });
    },
    onError: () => {
      toast({ title: "Failed to update canned response", variant: "destructive" });
    }
  });

  const deleteCannedMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/support/canned-responses/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/canned-responses'] });
      toast({ title: "Canned response deleted" });
    },
    onError: () => {
      toast({ title: "Failed to delete canned response", variant: "destructive" });
    }
  });

  const cancelOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      return await apiRequest('PATCH', `/api/support/orders/${orderId}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/orders'] });
      setIsOrderDetailOpen(false);
      setSelectedOrder(null);
      toast({ title: "Order cancelled" });
    },
    onError: () => {
      toast({ title: "Failed to cancel order", variant: "destructive" });
    }
  });

  const updateNotesMutation = useMutation({
    mutationFn: async ({ feedbackId, adminNotes }: { feedbackId: number; adminNotes: string }) => {
      return await apiRequest('PATCH', `/api/support/feedback/${feedbackId}`, { adminNotes });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/feedback'] });
      toast({ title: "Notes saved" });
    },
    onError: () => {
      toast({ title: "Failed to save notes", variant: "destructive" });
    }
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await apiRequest('POST', `/api/support/users/${userId}/reset-password`);
      return res.json();
    },
    onSuccess: (data) => {
      setIsResetPasswordDialogOpen(true);
      toast({ title: data.message || "Password reset successful" });
    },
    onError: () => {
      toast({ title: "Failed to reset password", variant: "destructive" });
    }
  });

  const refundOrderMutation = useMutation({
    mutationFn: async (orderId: number) => {
      return await apiRequest('POST', `/api/support/orders/${orderId}/refund`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/orders'] });
      queryClient.invalidateQueries({ queryKey: ['/api/support/user', selectedUserDetail, 'details'] });
      setIsOrderDetailOpen(false);
      setSelectedOrder(null);
      toast({ title: "Refund approved and processed successfully" });
    },
    onError: () => {
      toast({ title: "Failed to process refund", variant: "destructive" });
    }
  });

  const rejectRefundMutation = useMutation({
    mutationFn: async ({ orderId, reason }: { orderId: number; reason: string }) => {
      return await apiRequest('POST', `/api/support/orders/${orderId}/reject-refund`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/orders'] });
      toast({ title: "Refund request rejected" });
    },
    onError: () => {
      toast({ title: "Failed to reject refund request", variant: "destructive" });
    }
  });

  // Agent status
  const { data: myAgentStatus, refetch: refetchAgentStatus } = useQuery<{ agentStatus: string }>({
    queryKey: ['/api/support/agent-status/me'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/support/agent-status');
      const agents = await res.json();
      const mine = agents.find((a: any) => a.id === user?.id);
      return mine || { agentStatus: 'online' };
    },
    enabled: hasAccess,
  });

  const updateAgentStatusMutation = useMutation({
    mutationFn: async (status: string) => {
      return await apiRequest('PATCH', '/api/support/agent-status', { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/agent-status/me'] });
      toast({ title: "Status updated" });
    },
    onError: () => toast({ title: "Failed to update status", variant: "destructive" }),
  });

  // Staff list for transfer picker
  const { data: staffList = [] } = useQuery<any[]>({
    queryKey: ['/api/support/staff'],
    enabled: hasAccess,
  });

  // Escalate mutation: single server-side endpoint that finds an Admin and assigns properly
  const escalateMutation = useMutation({
    mutationFn: async (ticketId: number) => {
      const res = await apiRequest('POST', `/api/support/tickets/${ticketId}/escalate`, {});
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Escalation failed');
      }
      return res.json();
    },
    onSuccess: (data) => {
      refetchTickets();
      setEscalateOpen(false);
      const name = data?.assignedTo?.name ? ` (assigned to ${data.assignedTo.name})` : '';
      toast({ title: `Ticket escalated to Admin${name}` });
    },
    onError: (err: any) => toast({ title: err.message || "Escalation failed", variant: "destructive" }),
  });

  // Transfer mutation: assign to selected staff member + system message
  const transferMutation = useMutation({
    mutationFn: async ({ ticketId, agentId }: { ticketId: number; agentId: number }) => {
      await apiRequest('POST', `/api/support/tickets/${ticketId}/assign`, { agentId });
      const agent = staffList.find((s: any) => s.id === agentId);
      await apiRequest('POST', `/api/support/tickets/${ticketId}/system-message`, {
        message: `🔄 Ticket transferred to ${agent?.fullName || agent?.username || `agent #${agentId}`}.`,
      });
    },
    onSuccess: () => {
      refetchTickets();
      setTransferModal({ open: false, targetUserId: null });
      toast({ title: "Ticket transferred" });
    },
    onError: () => toast({ title: "Transfer failed", variant: "destructive" }),
  });

  // Business moderation action
  const businessActionMutation = useMutation({
    mutationFn: async ({ businessId, action, note }: { businessId: number; action: string; note: string }) => {
      return await apiRequest('POST', `/api/support/businesses/${businessId}/action`, { action, note });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/businesses'] });
      setBusinessActionModal({ business: null, action: null, note: '' });
      toast({ title: "Business action applied" });
    },
    onError: () => toast({ title: "Action failed", variant: "destructive" }),
  });

  // Notification preferences
  const defaultPrefs = { newTicket: true, ticketEscalated: true, newMessage: true, feedbackReceived: true };
  const { data: notifPrefs = defaultPrefs } = useQuery<typeof defaultPrefs>({
    queryKey: ['/api/support/notification-prefs'],
    enabled: hasAccess,
  });

  const updateNotifPrefsMutation = useMutation({
    mutationFn: async (prefs: typeof defaultPrefs) => {
      return await apiRequest('PATCH', '/api/support/notification-prefs', prefs);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/support/notification-prefs'] });
      toast({ title: "Notification preferences saved" });
    },
    onError: () => toast({ title: "Failed to save preferences", variant: "destructive" }),
  });

  if (!hasAccess) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Card className="w-96">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="w-12 h-12 mx-auto text-red-500 mb-4" />
            <h2 className="text-xl font-semibold mb-2">{t('support.accessDenied', 'Access Denied')}</h2>
            <p className="text-muted-foreground mb-4">{t('support.noPermission', "You don't have permission to access the support dashboard.")}</p>
            <Button onClick={() => setLocation("/")} data-testid="button-go-home">{t('common.goBack', 'Go Home')}</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const filteredTickets = tickets.filter(ticket => 
    ticket.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ticket.userEmail.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ticket.message.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const ticketCounts = {
    all: tickets.length,
    OPEN: tickets.filter(t => t.status === 'OPEN').length,
    IN_PROGRESS: tickets.filter(t => t.status === 'IN_PROGRESS').length,
    RESOLVED: tickets.filter(t => t.status === 'RESOLVED').length
  };

  const recentTickets = [...tickets].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <div className="flex h-[calc(100vh-var(--bottom-nav-height))]">
        <div className="w-80 border-r flex flex-col bg-card">
          <div className="p-4 border-b">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-xl font-bold flex items-center gap-2">
                <TicketIcon className="w-5 h-5" />
                {t('support.title', 'Support Dashboard')}
              </h1>
              <div className="flex items-center gap-1">
                {/* Agent availability status dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="gap-2 text-xs">
                      <span className={`w-2 h-2 rounded-full ${
                        myAgentStatus?.agentStatus === 'online' ? 'bg-green-500' :
                        myAgentStatus?.agentStatus === 'away' ? 'bg-yellow-500' :
                        'bg-red-500'
                      }`} />
                      {myAgentStatus?.agentStatus === 'online' ? 'Online' :
                       myAgentStatus?.agentStatus === 'away' ? 'Away' : 'Busy'}
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => updateAgentStatusMutation.mutate('online')}>
                      <span className="w-2 h-2 rounded-full bg-green-500 mr-2" /> Online
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateAgentStatusMutation.mutate('away')}>
                      <span className="w-2 h-2 rounded-full bg-yellow-500 mr-2" /> Away
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => updateAgentStatusMutation.mutate('busy')}>
                      <span className="w-2 h-2 rounded-full bg-red-500 mr-2" /> Busy
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="icon" onClick={() => refetchTickets()} data-testid="button-refresh-tickets">
                  <RefreshCw className="w-4 h-4" />
                </Button>
              </div>
            </div>
            
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
              <Input 
                placeholder={t('support.searchTickets', 'Search tickets...')} 
                className="pl-9"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-tickets"
              />
            </div>
          </div>

          <div className="p-2 border-b">
            <div className="flex gap-1">
              {['all', 'OPEN', 'IN_PROGRESS', 'RESOLVED'].map((status) => (
                <Button
                  key={status}
                  variant={statusFilter === status ? "default" : "ghost"}
                  size="sm"
                  className="flex-1 text-xs"
                  onClick={() => setStatusFilter(status)}
                  data-testid={`button-filter-${status.toLowerCase()}`}
                >
                  {status === 'all' ? 'All' : status.replace('_', ' ')}
                  <Badge variant="secondary" className="ml-1 text-xs">
                    {ticketCounts[status as keyof typeof ticketCounts] || 0}
                  </Badge>
                </Button>
              ))}
            </div>
          </div>

          <ScrollArea className="flex-1">
            {ticketsLoading ? (
              <div className="p-4 text-center text-muted-foreground">{t('common.loading', 'Loading...')}</div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground">{t('support.noResults', 'No results found')}</div>
            ) : (
              filteredTickets.map((ticket) => {
                const StatusIcon = statusIcons[ticket.status] || AlertCircle;
                return (
                  <div
                    key={ticket.id}
                    className={`p-4 border-b cursor-pointer hover:bg-accent transition-colors ${selectedTicket?.id === ticket.id ? 'bg-accent' : ''}`}
                    onClick={() => setSelectedTicket(ticket)}
                    data-testid={`ticket-item-${ticket.id}`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium text-sm">{ticket.userName}</span>
                      </div>
                      <Badge className={statusColors[ticket.status]}>
                        <StatusIcon className="w-3 h-3 mr-1" />
                        {ticket.status}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground truncate mb-1">{ticket.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(ticket.createdAt), 'MMM d, h:mm a')}
                    </p>
                  </div>
                );
              })
            )}
          </ScrollArea>
        </div>

        <div className="flex-1 flex flex-col">
          {selectedTicket ? (
            <>
              <div className="p-4 border-b bg-card">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-1">
                      <Button variant="ghost" size="icon" onClick={() => setSelectedTicket(null)} data-testid="button-back-to-list">
                        <ArrowLeft className="w-4 h-4" />
                      </Button>
                      <h2 className="text-lg font-semibold">Ticket #{selectedTicket.id}</h2>
                      <Badge className={statusColors[selectedTicket.status]}>
                        {selectedTicket.status}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground ml-10">
                      <span>{selectedTicket.userName}</span>
                      <span>{selectedTicket.userEmail}</span>
                      <span>Created {format(new Date(selectedTicket.createdAt), 'MMM d, yyyy h:mm a')}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select 
                      value={selectedTicket.status} 
                      onValueChange={(status) => updateStatusMutation.mutate({ ticketId: selectedTicket.id, status })}
                    >
                      <SelectTrigger className="w-40" data-testid="select-ticket-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="OPEN">Open</SelectItem>
                        <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                        <SelectItem value="RESOLVED">Resolved</SelectItem>
                        <SelectItem value="CLOSED">Closed</SelectItem>
                      </SelectContent>
                    </Select>

                    {/* Actions dropdown — Escalate & Transfer */}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline" className="gap-1">
                          <MoreHorizontal className="w-3.5 h-3.5" />
                          Actions
                          <ChevronDown className="w-3 h-3" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="text-orange-600 gap-2"
                          onClick={() => setEscalateOpen(true)}
                        >
                          <ChevronsUp className="w-3.5 h-3.5" />
                          Escalate to Admin
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="gap-2"
                          onClick={() => setTransferModal({ open: true, targetUserId: null })}
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          Transfer to Agent
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {/* Escalate confirmation dialog (state-controlled) */}
                    <AlertDialog open={escalateOpen} onOpenChange={setEscalateOpen}>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Escalate ticket to Admin?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This will mark the ticket as URGENT and assign it to an Admin. A system message will be posted in the conversation.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            className="bg-orange-600 hover:bg-orange-700"
                            onClick={() => escalateMutation.mutate(selectedTicket.id)}
                          >
                            Escalate
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    {/* Transfer dialog (state-controlled) */}
                    <Dialog open={transferModal.open} onOpenChange={(open) => setTransferModal({ open, targetUserId: null })}>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Transfer ticket to agent</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3 py-2">
                          <p className="text-sm text-muted-foreground">Select a staff member to take over this ticket:</p>
                          <div className="space-y-2 max-h-60 overflow-y-auto">
                            {staffList.filter((s: any) => s.id !== user?.id).map((agent: any) => (
                              <div
                                key={agent.id}
                                onClick={() => setTransferModal(prev => ({ ...prev, targetUserId: agent.id }))}
                                className={`flex items-center gap-3 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                                  transferModal.targetUserId === agent.id ? 'border-primary bg-primary/5' : 'hover:bg-muted/50'
                                }`}
                              >
                                <span className={`w-2 h-2 rounded-full ${
                                  agent.agentStatus === 'online' ? 'bg-green-500' :
                                  agent.agentStatus === 'away' ? 'bg-yellow-500' : 'bg-red-500'
                                }`} />
                                <div className="flex-1">
                                  <p className="text-sm font-medium">{agent.fullName || agent.username}</p>
                                  <p className="text-xs text-muted-foreground capitalize">{agent.role} · {agent.agentStatus}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <Button
                            className="w-full"
                            disabled={!transferModal.targetUserId || transferMutation.isPending}
                            onClick={() => {
                              if (transferModal.targetUserId) {
                                transferMutation.mutate({ ticketId: selectedTicket.id, agentId: transferModal.targetUserId });
                              }
                            }}
                          >
                            {transferMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Transfer Ticket'}
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                </div>
              </div>

              <div className="p-4 bg-muted/50 border-b">
                <p className="text-sm font-medium mb-1">{t('support.originalMessage', 'Original Message')}:</p>
                <p className="text-sm">{selectedTicket.message}</p>
              </div>

              <ScrollArea className="flex-1 p-4">
                <div className="space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${
                        msg.senderRole === 'SYSTEM' ? 'justify-center' :
                        msg.senderRole === 'AGENT' ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {msg.senderRole === 'SYSTEM' ? (
                        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/60 rounded-full px-3 py-1 max-w-[90%]">
                          <AlertTriangle className="w-3 h-3 flex-shrink-0" />
                          <span>{msg.message}</span>
                          <span className="opacity-60">· {format(new Date(msg.createdAt), 'h:mm a')}</span>
                        </div>
                      ) : (
                        <div className={`max-w-[70%] rounded-lg p-3 ${
                          msg.senderRole === 'AGENT' 
                            ? 'bg-primary text-primary-foreground' 
                            : 'bg-muted'
                        }`}>
                          <p className="text-sm">{msg.message}</p>
                          <p className="text-xs opacity-70 mt-1">
                            {format(new Date(msg.createdAt), 'h:mm a')}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>

              <div className="p-4 border-t bg-card">
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-2">
                    <Textarea
                      placeholder={t('support.typeResponse', 'Type your response...')}
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      className="min-h-[60px]"
                      data-testid="textarea-message"
                    />
                    {cannedResponses.length > 0 && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm" data-testid="button-insert-template">
                            <FileText className="w-4 h-4 mr-2" />
                            Insert Template
                            <ChevronDown className="w-3 h-3 ml-1" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-64 max-h-64 overflow-y-auto">
                          {cannedResponses.map((cr: any) => (
                            <DropdownMenuItem
                              key={cr.id}
                              onClick={() => setNewMessage(prev => prev ? prev + "\n" + cr.content : cr.content)}
                              data-testid={`insert-canned-${cr.id}`}
                            >
                              <div className="flex flex-col">
                                <span className="font-medium text-sm">{cr.title}</span>
                                <span className="text-xs text-muted-foreground truncate max-w-[200px]">{cr.content}</span>
                              </div>
                            </DropdownMenuItem>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                  <Button 
                    onClick={() => sendMessageMutation.mutate(newMessage)}
                    disabled={!newMessage.trim() || sendMessageMutation.isPending}
                    data-testid="button-send-message"
                  >
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <Tabs defaultValue="overview" className="flex-1 flex flex-col">
              <div className="border-b px-2 overflow-x-auto">
                <TabsList className="h-12 inline-flex w-max min-w-full">
                  <TabsTrigger value="overview" data-testid="tab-overview" className="whitespace-nowrap">{t('support.overview', 'Overview')}</TabsTrigger>
                  <TabsTrigger value="users" data-testid="tab-users" className="whitespace-nowrap">{t('support.users', 'Users')}</TabsTrigger>
                  <TabsTrigger value="orders" data-testid="tab-orders" className="whitespace-nowrap">{t('support.orders', 'Orders')}</TabsTrigger>
                  <TabsTrigger value="refunds" data-testid="tab-refunds" className="whitespace-nowrap">{t('support.refunds', 'Refunds')}</TabsTrigger>
                  <TabsTrigger value="returns" data-testid="tab-returns" className="whitespace-nowrap">Returns</TabsTrigger>
                  <TabsTrigger value="businesses" data-testid="tab-businesses" className="whitespace-nowrap">{t('support.businesses', 'Businesses')}</TabsTrigger>
                  <TabsTrigger value="knowledge-base" data-testid="tab-knowledge-base" className="whitespace-nowrap">{t('support.knowledgeBase', 'Knowledge Base')}</TabsTrigger>
                  <TabsTrigger value="canned-responses" data-testid="tab-canned-responses" className="whitespace-nowrap">{t('support.cannedResponses', 'Canned Responses')}</TabsTrigger>
                </TabsList>
              </div>

              <TabsContent value="overview" className="flex-1 p-6 overflow-auto">
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.totalTickets', 'Total Tickets')}</CardDescription>
                      <CardTitle className="text-3xl">{stats?.totalTickets ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.open', 'Open')}</CardDescription>
                      <CardTitle className="text-3xl text-yellow-600">{stats?.openTickets ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.inProgress', 'In Progress')}</CardDescription>
                      <CardTitle className="text-3xl text-blue-600">{stats?.inProgressTickets ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.resolvedToday', 'Resolved Today')}</CardDescription>
                      <CardTitle className="text-3xl text-green-600">{stats?.resolvedToday ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.totalResolved', 'Total Resolved')}</CardDescription>
                      <CardTitle className="text-3xl text-green-700">{stats?.totalResolved ?? 0}</CardTitle>
                    </CardHeader>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardDescription>{t('support.avgResponseTime', 'Avg Response Time')}</CardDescription>
                      <CardTitle className="text-3xl">{stats?.avgResponseHours?.toFixed(1) ?? '0.0'}h</CardTitle>
                    </CardHeader>
                  </Card>
                </div>

                <Card className="mb-8">
                  <CardHeader>
                    <CardTitle>{t('support.quickActions', 'Quick Actions')}</CardTitle>
                  </CardHeader>
                  <CardContent className="flex gap-4">
                    <Button variant="outline" onClick={() => setStatusFilter('OPEN')} data-testid="button-view-open">
                      <AlertCircle className="w-4 h-4 mr-2" />
                      {t('support.viewOpenTickets', 'View Open Tickets')}
                    </Button>
                    <Button variant="outline" onClick={() => setStatusFilter('IN_PROGRESS')} data-testid="button-view-in-progress">
                      <Clock className="w-4 h-4 mr-2" />
                      {t('support.viewInProgress', 'View In Progress')}
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>{t('support.recentTickets', 'Recent Tickets')}</CardTitle>
                    <CardDescription>{t('support.last5Tickets', 'Last 5 tickets')}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {recentTickets.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">{t('support.noTicketsYet', 'No tickets yet')}</p>
                    ) : (
                      <div className="space-y-3">
                        {recentTickets.map((ticket) => (
                          <div
                            key={ticket.id}
                            className="flex items-center justify-between p-3 rounded-lg border cursor-pointer hover:bg-accent transition-colors"
                            onClick={() => setSelectedTicket(ticket)}
                          >
                            <div className="flex items-center gap-3">
                              <User className="w-4 h-4 text-muted-foreground" />
                              <div>
                                <p className="text-sm font-medium">{ticket.userName}</p>
                                <p className="text-xs text-muted-foreground truncate max-w-[300px]">{ticket.message}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge className={statusColors[ticket.status]}>{ticket.status}</Badge>
                              <span className="text-xs text-muted-foreground">{format(new Date(ticket.createdAt), 'MMM d')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Notification Preferences Card */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Bell className="w-4 h-4" />
                      Notification Preferences
                    </CardTitle>
                    <CardDescription>Choose which events trigger in-app notifications for you</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {([
                        { key: 'newTicket', label: 'New ticket submitted', desc: 'Alert when a consumer submits a new support ticket' },
                        { key: 'ticketEscalated', label: 'Ticket escalated', desc: 'Alert when a ticket is escalated to you or by you' },
                        { key: 'newMessage', label: 'New message on ticket', desc: 'Alert when a consumer or agent replies on a ticket' },
                        { key: 'feedbackReceived', label: 'KB article feedback', desc: 'Alert when a knowledge base article is rated' },
                      ] as { key: keyof typeof defaultPrefs; label: string; desc: string }[]).map(({ key, label, desc }) => (
                        <div key={key} className="flex items-center justify-between py-2">
                          <div>
                            <p className="text-sm font-medium">{label}</p>
                            <p className="text-xs text-muted-foreground">{desc}</p>
                          </div>
                          <Switch
                            checked={notifPrefs[key]}
                            onCheckedChange={(checked) =>
                              updateNotifPrefsMutation.mutate({ ...notifPrefs, [key]: checked })
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="users" className="flex-1 p-6 overflow-auto">
                {selectedUserDetail ? (
                  <div>
                    <Button variant="ghost" className="mb-4" onClick={() => setSelectedUserDetail(null)}>
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      {t('support.backToSearch', 'Back to Search')}
                    </Button>
                    {userDetailLoading ? (
                      <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
                    ) : userDetailData ? (
                      <div className="space-y-6">
                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <User className="w-5 h-5" />
                              {userDetailData.user?.fullName || userDetailData.user?.username}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                              <div className="flex items-center gap-2">
                                <Mail className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm">{userDetailData.user?.email || 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Phone className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm">{userDetailData.user?.phone || 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Hash className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm">ID #{userDetailData.user?.id ?? 'N/A'}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <User className="w-4 h-4 text-muted-foreground" />
                                <Badge variant="outline">{userDetailData.user?.role || 'N/A'}</Badge>
                              </div>
                              <div className="flex items-center gap-2">
                                <DollarSign className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm">${parseFloat(userDetailData.user?.walletBalance || '0').toFixed(2)}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm">Joined {userDetailData.user?.createdAt ? format(new Date(userDetailData.user.createdAt), 'MMM d, yyyy') : 'N/A'}</span>
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2 mt-4 border-t pt-4">
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => resetPasswordMutation.mutate(userDetailData.user.id)}
                                disabled={resetPasswordMutation.isPending}
                              >
                                <RefreshCw className={`w-4 h-4 mr-2 ${resetPasswordMutation.isPending ? 'animate-spin' : ''}`} />
                                {t('support.resetPassword', 'Reset Password')}
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                onClick={() => setLocation(`/chat?userId=${userDetailData.user.id}`)}
                              >
                                <MessageSquarePlus className="w-4 h-4 mr-2" />
                                {t('support.sendMessage', 'Send Message')}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>

                        <Dialog open={isResetPasswordDialogOpen} onOpenChange={setIsResetPasswordDialogOpen}>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>{t('support.passwordResetComplete', 'Password Reset Complete')}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <p className="text-sm text-muted-foreground">
                                {t('support.tempPasswordEmailed', 'A temporary password has been sent to the user\'s email address. They should change it upon their next login.')}
                              </p>
                              <Button className="w-full" onClick={() => setIsResetPasswordDialogOpen(false)}>
                                {t('common.close', 'Close')}
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>

                        <Card>
                          <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                              <ShoppingCart className="w-5 h-5" />
                              {t('support.recentOrders', 'Recent Orders')}
                            </CardTitle>
                            <CardDescription>{userDetailData.orders?.length || 0} {t('support.orders', 'Orders').toLowerCase()}</CardDescription>
                          </CardHeader>
                          <CardContent>
                            {!userDetailData.orders?.length ? (
                              <p className="text-sm text-muted-foreground text-center py-4">{t('support.noOrdersFound', 'No orders found')}</p>
                            ) : (
                              <div className="space-y-2">
                                {userDetailData.orders.slice(0, 10).map((order: any) => (
                                  <div key={order.id} className="flex items-center justify-between p-2 rounded border">
                                    <div>
                                      <p className="text-sm font-medium">Order #{order.id}</p>
                                      <p className="text-xs text-muted-foreground">{order.createdAt ? format(new Date(order.createdAt), 'MMM d, yyyy') : ''}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-sm font-medium">${parseFloat(order.total || '0').toFixed(2)}</span>
                                      <Badge className={orderStatusColors[order.status] || ''}>{order.status}</Badge>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </CardContent>
                        </Card>

                        {userDetailData.businesses?.length > 0 && (
                          <Card>
                            <CardHeader>
                              <CardTitle className="flex items-center gap-2">
                                <Building2 className="w-5 h-5" />
                                {t('support.businessesOwned', 'Businesses Owned')}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-2">
                                {userDetailData.businesses.map((biz: any) => (
                                  <div key={biz.id} className="flex items-center justify-between p-2 rounded border">
                                    <div>
                                      <p className="text-sm font-medium">{biz.name}</p>
                                      <p className="text-xs text-muted-foreground">{biz.type}</p>
                                    </div>
                                    <Badge variant="outline">{biz.status || 'active'}</Badge>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )}

                        {userDetailData.tickets?.length > 0 && (
                          <Card>
                            <CardHeader>
                              <CardTitle className="flex items-center gap-2">
                                <TicketIcon className="w-5 h-5" />
                                {t('support.supportTickets', 'Support Tickets')}
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <div className="space-y-2">
                                {userDetailData.tickets.map((t: any) => (
                                  <div key={t.id} className="flex items-center justify-between p-2 rounded border">
                                    <div>
                                      <p className="text-sm font-medium">Ticket #{t.id}</p>
                                      <p className="text-xs text-muted-foreground truncate max-w-[300px]">{t.message}</p>
                                    </div>
                                    <Badge className={statusColors[t.status] || ''}>{t.status}</Badge>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">{t('support.userNotFound', 'User not found')}</p>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="flex items-center gap-2 mb-6">
                      <Users className="w-5 h-5" />
                      <h2 className="text-xl font-semibold">{t('support.userLookup', 'User Lookup')}</h2>
                    </div>
                    <div className="relative mb-6">
                      <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                      <Input
                        placeholder={t('support.searchUsers', 'Search users...')}
                        className="pl-9"
                        value={userSearchQuery}
                        onChange={(e) => setUserSearchQuery(e.target.value)}
                      />
                    </div>
                    {userSearchLoading ? (
                      <p className="text-muted-foreground text-center py-8">Loading...</p>
                    ) : debouncedUserSearch.length < 2 ? (
                      <div className="text-center py-12">
                        <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                        <p className="text-muted-foreground">{t('support.enterMinChars', 'Enter at least 2 characters to search users')}</p>
                      </div>
                    ) : userSearchResults.length === 0 ? (
                      <div className="text-center py-12">
                        <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                        <p className="text-muted-foreground">{t('support.noResults', 'No results found')}</p>
                      </div>
                    ) : (
                      <div className="border rounded-lg overflow-hidden">
                        <table className="w-full">
                          <thead className="bg-muted/50">
                            <tr>
                              <th className="text-left p-3 text-sm font-medium">Name</th>
                              <th className="text-left p-3 text-sm font-medium">Username</th>
                              <th className="text-left p-3 text-sm font-medium">Email</th>
                              <th className="text-left p-3 text-sm font-medium">Profile #</th>
                              <th className="text-left p-3 text-sm font-medium">Role</th>
                              <th className="text-right p-3 text-sm font-medium">Wallet Balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {userSearchResults.map((u) => (
                              <tr
                                key={u.id}
                                className="border-t cursor-pointer hover:bg-accent transition-colors"
                                onClick={() => setSelectedUserDetail(u.id)}
                              >
                                <td className="p-3 text-sm">{u.fullName || '-'}</td>
                                <td className="p-3 text-sm">{u.username}</td>
                                <td className="p-3 text-sm">{u.email}</td>
                                <td className="p-3 text-sm">{u.id}</td>
                                <td className="p-3"><Badge variant="outline" className="text-xs">{u.role}</Badge></td>
                                <td className="p-3 text-sm text-right">${parseFloat(u.walletBalance || '0').toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="orders" className="flex-1 p-6 overflow-auto">
                <div className="flex items-center gap-2 mb-6">
                  <ShoppingCart className="w-5 h-5" />
                  <h2 className="text-xl font-semibold">{t('support.orders', 'Orders')}</h2>
                </div>
                <div className="flex gap-4 mb-6">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input
                      placeholder={t('support.searchOrders', 'Search orders...')}
                      className="pl-9"
                      value={orderSearchQuery}
                      onChange={(e) => setOrderSearchQuery(e.target.value)}
                    />
                  </div>
                  <Select value={orderStatusFilter} onValueChange={setOrderStatusFilter}>
                    <SelectTrigger className="w-44">
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Statuses</SelectItem>
                      <SelectItem value="PENDING">Pending</SelectItem>
                      <SelectItem value="CONFIRMED">Confirmed</SelectItem>
                      <SelectItem value="PREPARING">Preparing</SelectItem>
                      <SelectItem value="READY">Ready</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                      <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      <SelectItem value="REJECTED">Rejected</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {ordersLoading ? (
                  <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
                ) : orders.length === 0 ? (
                  <div className="text-center py-12">
                    <ShoppingCart className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
                    <p className="text-muted-foreground">{t('support.noResults', 'No results found')}</p>
                  </div>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <table className="w-full">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 text-sm font-medium">Order #</th>
                          <th className="text-left p-3 text-sm font-medium">Customer</th>
                          <th className="text-left p-3 text-sm font-medium">Business</th>
                          <th className="text-left p-3 text-sm font-medium">Items</th>
                          <th className="text-right p-3 text-sm font-medium">Total</th>
                          <th className="text-left p-3 text-sm font-medium">Status</th>
                          <th className="text-left p-3 text-sm font-medium">Date</th>
                          <th className="text-left p-3 text-sm font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="p-8 text-center text-muted-foreground">
                              <div className="flex flex-col items-center gap-2">
                                <ShoppingCart className="w-8 h-8 opacity-20" />
                                <p>{t('support.noOrdersFound', 'No orders found matching your criteria')}</p>
                              </div>
                            </td>
                          </tr>
                        ) : (
                          orders.map((order: any) => (
                            <tr key={order.id} className="border-t hover:bg-muted/50 cursor-pointer" onClick={() => { setSelectedOrder(order); setIsOrderDetailOpen(true); }}>
                              <td className="p-3 text-sm font-medium">#{order.id}</td>
                              <td className="p-3 text-sm">{order.customerName || order.userName || '-'}</td>
                              <td className="p-3 text-sm">{order.businessName || '-'}</td>
                              <td className="p-3 text-sm">{Array.isArray(order.items) ? order.items.length : order.itemCount || '-'}</td>
                              <td className="p-3 text-sm text-right">${parseFloat(order.total || '0').toFixed(2)}</td>
                              <td className="p-3"><Badge className={orderStatusColors[order.status] || ''}>{order.status}</Badge></td>
                              <td className="p-3 text-sm text-muted-foreground">{order.createdAt ? format(new Date(order.createdAt), 'MMM d, yyyy') : '-'}</td>
                              <td className="p-3">
                                <div className="flex gap-1">
                                  <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); setIsOrderDetailOpen(true); }} data-testid={`button-view-order-${order.id}`}>
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  {order.status !== 'CANCELLED' && order.status !== 'COMPLETED' && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="text-destructive hover:text-destructive"
                                      onClick={(e) => { e.stopPropagation(); cancelOrderMutation.mutate(order.id); }}
                                      disabled={cancelOrderMutation.isPending}
                                      data-testid={`button-cancel-order-${order.id}`}
                                      title={t('support.cancelOrder', 'Cancel Order')}
                                    >
                                      <XCircle className="w-4 h-4" />
                                    </Button>
                                  )}
                                  {order.status === 'COMPLETED' && order.paymentStatus === 'PAID' && (
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="text-orange-500 hover:text-orange-600"
                                          onClick={(e) => e.stopPropagation()}
                                          disabled={refundOrderMutation.isPending}
                                          data-testid={`button-refund-order-${order.id}`}
                                          title={t('support.refundOrder', 'Refund Order')}
                                        >
                                          <DollarSign className="w-4 h-4" />
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>{t('support.confirmRefund', 'Confirm Refund')}</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            {t('support.refundDescription', 'Are you sure you want to refund this order? This will credit the full amount back to the customer\'s wallet.')}
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel onClick={(e) => e.stopPropagation()}>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
                                          <AlertDialogAction 
                                            onClick={(e) => { e.stopPropagation(); refundOrderMutation.mutate(order.id); }}
                                            className="bg-orange-500 hover:bg-orange-600"
                                          >
                                            {t('support.refund', 'Refund')}
                                          </AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </TabsContent>

              <TabsContent value="refunds" className="flex-1 p-6 overflow-auto">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-5 h-5" />
                    <h2 className="text-xl font-semibold">{t('support.refundReview', 'Refund Review')}</h2>
                  </div>
                  <Button
                    size="sm"
                    variant={showPartialRefundPanel ? "secondary" : "default"}
                    onClick={() => setShowPartialRefundPanel(p => !p)}
                  >
                    <DollarSign className="w-4 h-4 mr-2" />
                    {showPartialRefundPanel ? 'Hide' : 'Partial Refund'}
                  </Button>
                </div>
                {showPartialRefundPanel && (
                  <div className="mb-6">
                    <PartialRefundPanel onDone={() => {
                      setShowPartialRefundPanel(false);
                      queryClient.invalidateQueries({ queryKey: ['/api/support/orders'] });
                    }} />
                  </div>
                )}

                {refundsError ? (
                  <LoadingFallback type="error" title="Failed to load refund data" description="Please try again." />
                ) : refundsLoading ? (
                  <div className="flex justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-primary" />
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                              <Clock className="w-5 h-5 text-yellow-600 dark:text-yellow-400" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Pending Review</p>
                              <p className="text-2xl font-bold">{allOrdersForRefunds.filter(o => o.disputeStatus === 'PENDING').length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                              <ArrowLeftRight className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Partially Refunded</p>
                              <p className="text-2xl font-bold">{allOrdersForRefunds.filter(o => o.paymentStatus === 'PARTIAL').length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                              <CheckCircle className="w-5 h-5 text-green-600 dark:text-green-400" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Fully Refunded</p>
                              <p className="text-2xl font-bold">{allOrdersForRefunds.filter(o => o.paymentStatus === 'REFUNDED').length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                              <XCircle className="w-5 h-5 text-red-600 dark:text-red-400" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Rejected</p>
                              <p className="text-2xl font-bold">{allOrdersForRefunds.filter(o => o.disputeStatus === 'REJECTED').length}</p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                      <Card>
                        <CardContent className="p-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                              <DollarSign className="w-5 h-5 text-orange-600 dark:text-orange-400" />
                            </div>
                            <div>
                              <p className="text-sm text-muted-foreground">Total Refunded</p>
                              <p className="text-2xl font-bold">
                                ${allOrdersForRefunds
                                  .filter(o => o.paymentStatus === 'REFUNDED' || o.paymentStatus === 'PARTIAL')
                                  .reduce((sum: number, o: any) => sum + parseFloat(o.refundAmount || o.totalAmount || '0'), 0)
                                  .toFixed(2)}
                              </p>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>

                    <Card className="mb-6">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-orange-500" />
                          Pending Refund Requests
                        </CardTitle>
                        <CardDescription>
                          Customers have requested refunds for these orders. Review each request and approve or reject it.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {allOrdersForRefunds.filter(o => o.disputeStatus === 'PENDING').length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground">
                            <CheckCircle className="w-12 h-12 mx-auto mb-3 opacity-20" />
                            <p>No pending refund requests</p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead>
                                <tr className="border-b text-sm text-muted-foreground">
                                  <th className="p-3 text-left">Order #</th>
                                  <th className="p-3 text-left">Customer</th>
                                  <th className="p-3 text-left">Amount</th>
                                  <th className="p-3 text-left">Date</th>
                                  <th className="p-3 text-left">Reason</th>
                                  <th className="p-3 text-left">Decision</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allOrdersForRefunds
                                  .filter(o => o.disputeStatus === 'PENDING')
                                  .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                                  .map((order: any) => (
                                    <tr key={order.id} className="border-b hover:bg-muted/50">
                                      <td className="p-3 font-medium">#{order.orderNumber || order.id}</td>
                                      <td className="p-3 text-sm">{order.customerName || `User #${order.userId}`}</td>
                                      <td className="p-3 font-semibold">${parseFloat(order.totalAmount || '0').toFixed(2)}</td>
                                      <td className="p-3 text-sm text-muted-foreground">{order.createdAt ? format(new Date(order.createdAt), 'MMM d, yyyy HH:mm') : '-'}</td>
                                      <td className="p-3 text-sm text-muted-foreground">
                                        {order.disputeReason || '-'}
                                      </td>
                                      <td className="p-3">
                                        <div className="flex gap-2">
                                          <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => { setSelectedOrder(order); setIsOrderDetailOpen(true); }}
                                          >
                                            <Eye className="w-4 h-4" />
                                          </Button>
                                          <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                              <Button
                                                variant="outline"
                                                size="sm"
                                                className="text-green-600 border-green-200 hover:bg-green-50"
                                                disabled={refundOrderMutation.isPending}
                                              >
                                                <CheckCircle className="w-4 h-4 mr-1" />
                                                Approve
                                              </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                              <AlertDialogHeader>
                                                <AlertDialogTitle>Approve Refund for Order #{order.orderNumber || order.id}</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                  This will refund <strong>${parseFloat(order.totalAmount || '0').toFixed(2)}</strong> to the customer's inWallet.
                                                  The order status will be updated to CANCELLED and payment status to REFUNDED.
                                                  This action cannot be undone.
                                                </AlertDialogDescription>
                                              </AlertDialogHeader>
                                              <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction
                                                  onClick={() => refundOrderMutation.mutate(order.id)}
                                                  className="bg-green-600 hover:bg-green-700"
                                                >
                                                  {refundOrderMutation.isPending ? (
                                                    <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Processing...</>
                                                  ) : (
                                                    <>Approve Refund</>
                                                  )}
                                                </AlertDialogAction>
                                              </AlertDialogFooter>
                                            </AlertDialogContent>
                                          </AlertDialog>
                                          <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                              <Button
                                                variant="outline"
                                                size="sm"
                                                className="text-red-600 border-red-200 hover:bg-red-50"
                                                disabled={rejectRefundMutation.isPending}
                                              >
                                                <XCircle className="w-4 h-4 mr-1" />
                                                Reject
                                              </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                              <AlertDialogHeader>
                                                <AlertDialogTitle>Reject Refund for Order #{order.orderNumber || order.id}</AlertDialogTitle>
                                                <AlertDialogDescription>
                                                  This order will be marked as rejected for refund. The customer will not receive a refund.
                                                  This decision is final and the customer will not be able to re-request a refund.
                                                </AlertDialogDescription>
                                              </AlertDialogHeader>
                                              <AlertDialogFooter>
                                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                <AlertDialogAction
                                                  onClick={() => rejectRefundMutation.mutate({ orderId: order.id, reason: 'Refund request rejected by support' })}
                                                  className="bg-red-600 hover:bg-red-700"
                                                >
                                                  {rejectRefundMutation.isPending ? (
                                                    <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Processing...</>
                                                  ) : (
                                                    <>Reject Refund</>
                                                  )}
                                                </AlertDialogAction>
                                              </AlertDialogFooter>
                                            </AlertDialogContent>
                                          </AlertDialog>
                                        </div>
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
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500" />
                          Processed Refunds
                        </CardTitle>
                        <CardDescription>
                          History of all full and partial refunds issued. Amounts have been credited back to customers' wallets.
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        {allOrdersForRefunds.filter(o => o.paymentStatus === 'REFUNDED' || o.paymentStatus === 'PARTIAL').length === 0 ? (
                          <div className="text-center py-8 text-muted-foreground">
                            <DollarSign className="w-12 h-12 mx-auto mb-3 opacity-20" />
                            <p>No refunds have been processed yet</p>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead>
                                <tr className="border-b text-sm text-muted-foreground">
                                  <th className="p-3 text-left">Order #</th>
                                  <th className="p-3 text-left">Customer</th>
                                  <th className="p-3 text-left">Refunded</th>
                                  <th className="p-3 text-left">Order Total</th>
                                  <th className="p-3 text-left">Original Date</th>
                                  <th className="p-3 text-left">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allOrdersForRefunds
                                  .filter(o => o.paymentStatus === 'REFUNDED' || o.paymentStatus === 'PARTIAL')
                                  .sort((a: any, b: any) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
                                  .map((order: any) => (
                                    <tr key={order.id} className="border-b hover:bg-muted/50 cursor-pointer" onClick={() => { setSelectedOrder(order); setIsOrderDetailOpen(true); }}>
                                      <td className="p-3 font-medium">#{order.orderNumber || order.id}</td>
                                      <td className="p-3 text-sm">{order.customerName || `User #${order.userId}`}</td>
                                      <td className="p-3 font-semibold text-orange-600">
                                        ${parseFloat(order.refundAmount || order.totalAmount || '0').toFixed(2)}
                                      </td>
                                      <td className="p-3 text-sm text-muted-foreground">
                                        ${parseFloat(order.totalAmount || '0').toFixed(2)}
                                      </td>
                                      <td className="p-3 text-sm text-muted-foreground">{order.createdAt ? format(new Date(order.createdAt), 'MMM d, yyyy') : '-'}</td>
                                      <td className="p-3">
                                        {order.paymentStatus === 'PARTIAL' ? (
                                          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                            Partial — ${parseFloat(order.refundAmount || '0').toFixed(2)}
                                          </Badge>
                                        ) : (
                                          <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">Refunded</Badge>
                                        )}
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                    {allOrdersForRefunds.filter(o => o.disputeStatus === 'REJECTED').length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <XCircle className="w-4 h-4 text-red-500" />
                            Rejected Refund Requests
                          </CardTitle>
                          <CardDescription>
                            Orders where refund requests were reviewed and rejected.
                          </CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="overflow-x-auto">
                            <table className="w-full">
                              <thead>
                                <tr className="border-b text-sm text-muted-foreground">
                                  <th className="p-3 text-left">Order #</th>
                                  <th className="p-3 text-left">Customer</th>
                                  <th className="p-3 text-left">Amount</th>
                                  <th className="p-3 text-left">Reason</th>
                                  <th className="p-3 text-left">Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {allOrdersForRefunds
                                  .filter(o => o.disputeStatus === 'REJECTED')
                                  .sort((a: any, b: any) => new Date(b.disputeResolvedAt || b.createdAt).getTime() - new Date(a.disputeResolvedAt || a.createdAt).getTime())
                                  .map((order: any) => (
                                    <tr key={order.id} className="border-b hover:bg-muted/50 cursor-pointer" onClick={() => { setSelectedOrder(order); setIsOrderDetailOpen(true); }}>
                                      <td className="p-3 font-medium">#{order.orderNumber || order.id}</td>
                                      <td className="p-3 text-sm">{order.customerName || `User #${order.userId}`}</td>
                                      <td className="p-3 text-sm">${parseFloat(order.totalAmount || '0').toFixed(2)}</td>
                                      <td className="p-3 text-sm text-muted-foreground">{order.disputeReason || '-'}</td>
                                      <td className="p-3">
                                        <Badge className="bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">Rejected</Badge>
                                      </td>
                                    </tr>
                                  ))}
                              </tbody>
                            </table>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </>
                )}
              </TabsContent>

              <TabsContent value="returns" className="flex-1 p-6 overflow-auto">
                <ReturnsSection />
              </TabsContent>

              <TabsContent value="businesses" className="flex-1 p-6 overflow-auto">
                <div className="flex items-center gap-2 mb-6">
                  <Building2 className="w-5 h-5" />
                  <h2 className="text-xl font-semibold">{t('support.businesses', 'Businesses')}</h2>
                </div>
                <div className="relative mb-6">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <Input
                    placeholder={t('support.searchBusinesses', 'Search businesses...')}
                    className="pl-9"
                    value={businessSearchQuery}
                    onChange={(e) => setBusinessSearchQuery(e.target.value)}
                  />
                </div>
                {businessesLoading ? (
                  <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
                ) : businesses.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 bg-muted/30 rounded-lg border-2 border-dashed">
                    <Building2 className="w-12 h-12 mb-4 text-muted-foreground opacity-20" />
                    <p className="text-muted-foreground font-medium">{t('support.noBusinessesFound', 'No businesses found')}</p>
                    <p className="text-sm text-muted-foreground">{t('support.tryDifferentSearch', 'Try a different search query')}</p>
                  </div>
                ) : (
                  <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {businesses.map((biz) => (
                      <Card key={biz.id} className="hover:shadow-md transition-shadow">
                        <CardHeader className="pb-2">
                          <div className="flex items-center justify-between">
                            <CardTitle className="text-lg cursor-pointer" onClick={() => setSelectedBusiness(biz)}>{biz.name}</CardTitle>
                            <div className="flex items-center gap-1">
                              <Badge variant="outline">{biz.status || 'active'}</Badge>
                              {/* Business moderation menu */}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={(e) => e.stopPropagation()}>
                                    <MoreHorizontal className="w-3.5 h-3.5" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem
                                    onClick={() => setBusinessActionModal({ business: biz as any, action: 'warn', note: '' })}
                                  >
                                    <AlertTriangle className="w-3.5 h-3.5 mr-2 text-yellow-600" />
                                    Send Warning
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => setBusinessActionModal({ business: biz as any, action: 'flag', note: '' })}
                                  >
                                    <Flag className="w-3.5 h-3.5 mr-2 text-orange-600" />
                                    Flag for Review
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    className="text-red-600"
                                    onClick={() => setBusinessActionModal({ business: biz as any, action: 'suspend', note: '' })}
                                  >
                                    <ShieldAlert className="w-3.5 h-3.5 mr-2" />
                                    Suspend Business
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          <Badge variant="secondary" className="w-fit">{biz.type}</Badge>
                        </CardHeader>
                        <CardContent className="cursor-pointer" onClick={() => setSelectedBusiness(biz)}>
                          <div className="space-y-2">
                            {biz.address && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <MapPin className="w-4 h-4 flex-shrink-0" />
                                <span className="truncate">{biz.address}</span>
                              </div>
                            )}
                            {biz.phone && (
                              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                <Phone className="w-4 h-4 flex-shrink-0" />
                                <span>{biz.phone}</span>
                              </div>
                            )}
                            <div className="flex items-center gap-1 mt-2">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-4 h-4 ${s <= Math.round(biz.rating || 0) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground/30'}`}
                                />
                              ))}
                              <span className="text-xs text-muted-foreground ml-1">({biz.reviewCount || 0})</span>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Business action confirmation dialog */}
                  <Dialog open={!!businessActionModal.action} onOpenChange={(open) => { if (!open) setBusinessActionModal({ business: null, action: null, note: '' }); }}>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>
                          {businessActionModal.action === 'suspend' && '🚫 Suspend Business'}
                          {businessActionModal.action === 'flag' && '🚩 Flag Business for Review'}
                          {businessActionModal.action === 'warn' && '⚠️ Send Warning to Business'}
                        </DialogTitle>
                      </DialogHeader>
                      <div className="space-y-3 py-2">
                        <p className="text-sm text-muted-foreground">
                          {businessActionModal.action === 'suspend'
                            ? `Suspend "${businessActionModal.business?.name}"? This will prevent them from receiving orders.`
                            : businessActionModal.action === 'flag'
                            ? `Flag "${businessActionModal.business?.name}" for admin review.`
                            : `Send a policy warning to "${businessActionModal.business?.name}".`}
                        </p>
                        <Textarea
                          placeholder="Add a note or reason (optional)..."
                          value={businessActionModal.note}
                          onChange={(e) => setBusinessActionModal(prev => ({ ...prev, note: e.target.value }))}
                          className="min-h-[80px]"
                        />
                        <div className="flex gap-2 justify-end">
                          <Button variant="outline" onClick={() => setBusinessActionModal({ business: null, action: null, note: '' })}>
                            Cancel
                          </Button>
                          <Button
                            variant={businessActionModal.action === 'suspend' ? 'destructive' : 'default'}
                            disabled={businessActionMutation.isPending}
                            onClick={() => {
                              if (businessActionModal.business && businessActionModal.action) {
                                businessActionMutation.mutate({
                                  businessId: businessActionModal.business.id,
                                  action: businessActionModal.action,
                                  note: businessActionModal.note,
                                });
                              }
                            }}
                          >
                            {businessActionMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Confirm'}
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                  <Dialog open={!!selectedBusiness} onOpenChange={(open) => { if (!open) setSelectedBusiness(null); }}>
                    <DialogContent className="max-w-md">
                      <DialogHeader>
                        <DialogTitle>{selectedBusiness?.name}</DialogTitle>
                      </DialogHeader>
                      {selectedBusiness && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">{selectedBusiness.type}</Badge>
                            <Badge variant="outline">{selectedBusiness.status || 'active'}</Badge>
                          </div>
                          {selectedBusiness.description && (
                            <p className="text-sm text-muted-foreground">{selectedBusiness.description}</p>
                          )}
                          <Separator />
                          <div className="space-y-2">
                            {selectedBusiness.address && (
                              <div className="flex items-center gap-2 text-sm">
                                <MapPin className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <span>{selectedBusiness.address}</span>
                              </div>
                            )}
                            {selectedBusiness.phone && (
                              <div className="flex items-center gap-2 text-sm">
                                <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <span>{selectedBusiness.phone}</span>
                              </div>
                            )}
                            {selectedBusiness.email && (
                              <div className="flex items-center gap-2 text-sm">
                                <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                                <span>{selectedBusiness.email}</span>
                              </div>
                            )}
                          </div>
                          <Separator />
                          <div className="flex items-center gap-2">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={`w-4 h-4 ${s <= Math.round(selectedBusiness.rating || 0) ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground/30'}`}
                                />
                              ))}
                            </div>
                            <span className="text-sm text-muted-foreground">({selectedBusiness.reviewCount || 0} reviews)</span>
                          </div>
                          {selectedBusiness.ownerId && (
                            <div className="flex flex-col gap-3">
                              <div className="flex items-center gap-2 text-sm">
                                <User className="w-4 h-4 text-muted-foreground" />
                                <span>Owner ID: {selectedBusiness.ownerId}</span>
                              </div>
                              <div className="flex items-center gap-2 pt-2 border-t">
                                <Button 
                                  variant="outline" 
                                  className="flex-1" 
                                  size="sm"
                                  onClick={() => setLocation(`/business/${selectedBusiness.id}`)}
                                >
                                  <Eye className="w-4 h-4 mr-2" />
                                  {t('support.viewBusinessProfile', 'View Profile')}
                                </Button>
                                <Button 
                                  variant="outline" 
                                  className="flex-1" 
                                  size="sm"
                                  onClick={() => setLocation(`/chat?userId=${selectedBusiness.ownerId}`)}
                                >
                                  <MessageSquare className="w-4 h-4 mr-2" />
                                  {t('support.contactOwner', 'Contact Owner')}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </DialogContent>
                  </Dialog>
                  </>
                )}
              </TabsContent>

              <TabsContent value="knowledge-base" className="flex-1 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold">{t('support.knowledgeBaseArticles', 'Knowledge Base Articles')}</h2>
                  <Dialog open={isArticleDialogOpen} onOpenChange={(open) => {
                      setIsArticleDialogOpen(open);
                      if (!open) {
                        setEditingArticle(null);
                        setNewArticle({ title: "", content: "", category: "GENERAL", isPublished: true, tags: "" });
                      }
                    }}>
                    <DialogTrigger asChild>
                      <Button data-testid="button-create-article">
                        <Plus className="w-4 h-4 mr-2" />
                        {t('support.createArticle', 'Create Article')}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>{editingArticle ? t('support.editKBArticle', 'Edit Knowledge Base Article') : t('support.createKBArticle', 'Create Knowledge Base Article')}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div>
                          <label className="text-sm font-medium">Title</label>
                          <Input
                            value={newArticle.title}
                            onChange={(e) => setNewArticle(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Article title..."
                            data-testid="input-article-title"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Category</label>
                          <Select
                            value={newArticle.category}
                            onValueChange={(value) => setNewArticle(prev => ({ ...prev, category: value }))}
                          >
                            <SelectTrigger data-testid="select-article-category">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="ORDERS">Orders</SelectItem>
                              <SelectItem value="PAYMENTS">Payments</SelectItem>
                              <SelectItem value="ACCOUNT">Account</SelectItem>
                              <SelectItem value="BUSINESSES">Businesses</SelectItem>
                              <SelectItem value="GENERAL">General</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Content</label>
                          <Textarea
                            value={newArticle.content}
                            onChange={(e) => setNewArticle(prev => ({ ...prev, content: e.target.value }))}
                            placeholder="Article content..."
                            className="min-h-[200px]"
                            data-testid="textarea-article-content"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Tags (comma-separated)</label>
                          <Input
                            value={newArticle.tags}
                            onChange={(e) => setNewArticle(prev => ({ ...prev, tags: e.target.value }))}
                            placeholder="e.g. shipping, returns, payment"
                          />
                        </div>
                        <div className="flex items-center justify-between py-2 border-t border-b">
                          <div className="space-y-0.5">
                            <label className="text-sm font-medium">Published</label>
                            <p className="text-xs text-muted-foreground">
                              Make this article visible to users
                            </p>
                          </div>
                          <Switch
                            checked={newArticle.isPublished}
                            onCheckedChange={(checked) => setNewArticle(prev => ({ ...prev, isPublished: checked }))}
                            data-testid="switch-article-published"
                          />
                        </div>
                        <Button
                          onClick={() => {
                            if (editingArticle) {
                              updateArticleMutation.mutate({ id: editingArticle.id, ...newArticle });
                            } else {
                              createArticleMutation.mutate(newArticle);
                            }
                          }}
                          disabled={!newArticle.title || !newArticle.content || createArticleMutation.isPending || updateArticleMutation.isPending}
                          className="w-full"
                          data-testid="button-save-article"
                        >
                          {editingArticle ? t('support.updateArticle', 'Update Article') : t('support.createArticle', 'Create Article')}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {articlesLoading ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">{t('common.loading', 'Loading...')}</div>
                  ) : articles.length === 0 ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">
                      <BookOpen className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>{t('support.noArticlesYet', 'No articles yet. Create your first article to help customers.')}</p>
                    </div>
                  ) : (
                    articles.map((article) => (
                      <Card key={article.id} data-testid={`article-card-${article.id}`}>
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">{article.category}</Badge>
                            <div className="flex items-center gap-1">
                              <Badge variant={article.isPublished ? "default" : "secondary"}>
                                {article.isPublished ? t('support.published', 'Published') : t('support.draft', 'Draft')}
                              </Badge>
                            </div>
                          </div>
                          <CardTitle className="text-lg">{article.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground line-clamp-3">{article.content}</p>
                          <div className="flex items-center justify-between mt-4">
                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                              <span>{article.viewCount} views</span>
                              <span className="flex items-center gap-1">
                                <ThumbsUp className="w-3 h-3 text-green-600" />
                                {article.helpfulCount} helpful
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => {
                                  setEditingArticle(article);
                                  setNewArticle({ title: article.title, content: article.content, category: article.category, isPublished: article.isPublished, tags: (article.tags || []).join(', ') });
                                  setIsArticleDialogOpen(true);
                                }}
                                data-testid={`button-edit-article-${article.id}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    data-testid={`button-delete-article-${article.id}`}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete Article</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to delete "{article.title}"? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      onClick={() => deleteArticleMutation.mutate(article.id)}
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    >
                                      Delete
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

              <TabsContent value="canned-responses" className="flex-1 p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-xl font-semibold flex items-center gap-2">
                    <Zap className="w-5 h-5" />
                    {t('support.cannedResponses', 'Canned Responses')}
                  </h2>
                  <Dialog open={isCannedDialogOpen} onOpenChange={(open) => {
                    setIsCannedDialogOpen(open);
                    if (!open) {
                      setEditingCanned(null);
                      setNewCannedResponse({ title: "", content: "", category: "general" });
                    }
                  }}>
                    <DialogTrigger asChild>
                      <Button data-testid="button-create-canned">
                        <Plus className="w-4 h-4 mr-2" />
                        {t('support.createResponse', 'Create Response')}
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>{editingCanned ? t('support.editCannedResponse', 'Edit Canned Response') : t('support.createCannedResponse', 'Create Canned Response')}</DialogTitle>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div>
                          <label className="text-sm font-medium">Title</label>
                          <Input
                            value={newCannedResponse.title}
                            onChange={(e) => setNewCannedResponse(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Response title..."
                            data-testid="input-canned-title"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Category</label>
                          <Select
                            value={newCannedResponse.category}
                            onValueChange={(value) => setNewCannedResponse(prev => ({ ...prev, category: value }))}
                          >
                            <SelectTrigger data-testid="select-canned-category">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="greeting">Greeting</SelectItem>
                              <SelectItem value="closing">Closing</SelectItem>
                              <SelectItem value="common-issue">Common Issue</SelectItem>
                              <SelectItem value="billing">Billing</SelectItem>
                              <SelectItem value="technical">Technical</SelectItem>
                              <SelectItem value="general">General</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Content</label>
                          <Textarea
                            value={newCannedResponse.content}
                            onChange={(e) => setNewCannedResponse(prev => ({ ...prev, content: e.target.value }))}
                            placeholder="Response content..."
                            className="min-h-[150px]"
                            data-testid="textarea-canned-content"
                          />
                        </div>
                        <Button
                          onClick={() => {
                            if (editingCanned) {
                              updateCannedMutation.mutate({ id: editingCanned.id, ...newCannedResponse });
                            } else {
                              createCannedMutation.mutate(newCannedResponse);
                            }
                          }}
                          disabled={!newCannedResponse.title || !newCannedResponse.content || createCannedMutation.isPending || updateCannedMutation.isPending}
                          className="w-full"
                          data-testid="button-save-canned"
                        >
                          {editingCanned ? t('support.updateResponse', 'Update Response') : t('support.createResponse', 'Create Response')}
                        </Button>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {cannedLoading ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">{t('common.loading', 'Loading...')}</div>
                  ) : cannedResponses.length === 0 ? (
                    <div className="col-span-full text-center text-muted-foreground py-8">
                      <Zap className="w-12 h-12 mx-auto mb-4 opacity-50" />
                      <p>{t('support.noCannedResponses', 'No canned responses yet. Create your first response to speed up support.')}</p>
                    </div>
                  ) : (
                    cannedResponses.map((response: any) => (
                      <Card key={response.id} data-testid={`canned-card-${response.id}`}>
                        <CardHeader>
                          <div className="flex items-center justify-between">
                            <Badge variant="outline">{response.category}</Badge>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => {
                                  setEditingCanned(response);
                                  setNewCannedResponse({ title: response.title, content: response.content, category: response.category });
                                  setIsCannedDialogOpen(true);
                                }}
                                data-testid={`button-edit-canned-${response.id}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                onClick={() => deleteCannedMutation.mutate(response.id)}
                                data-testid={`button-delete-canned-${response.id}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                          <CardTitle className="text-lg">{response.title}</CardTitle>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-muted-foreground line-clamp-3">{response.content}</p>
                          <div className="flex items-center gap-2 mt-4 text-xs text-muted-foreground">
                            <Zap className="w-3 h-3" />
                            <span>{response.usageCount || 0} uses</span>
                          </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
                </div>
              </TabsContent>

            </Tabs>
          )}
        </div>
      </div>

      <Dialog open={isOrderDetailOpen} onOpenChange={setIsOrderDetailOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Order #{selectedOrder?.id}</DialogTitle>
          </DialogHeader>
          {selectedOrder && (
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">Customer</p>
                  <p className="text-sm font-medium">{selectedOrder.customerName || selectedOrder.userName || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Business</p>
                  <p className="text-sm font-medium">{selectedOrder.businessName || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge className={orderStatusColors[selectedOrder.status] || ''}>{selectedOrder.status}</Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total</p>
                  <p className="text-sm font-medium">${parseFloat(selectedOrder.total || '0').toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Date</p>
                  <p className="text-sm">{selectedOrder.createdAt ? format(new Date(selectedOrder.createdAt), 'MMM d, yyyy h:mm a') : '-'}</p>
                </div>
                {selectedOrder.orderType && (
                  <div>
                    <p className="text-xs text-muted-foreground">Order Type</p>
                    <p className="text-sm">{selectedOrder.orderType}</p>
                  </div>
                )}
              </div>

              {selectedOrder.customerEmail && (
                <div>
                  <p className="text-xs text-muted-foreground">Customer Email</p>
                  <p className="text-sm">{selectedOrder.customerEmail}</p>
                </div>
              )}
              {selectedOrder.customerPhone && (
                <div>
                  <p className="text-xs text-muted-foreground">Customer Phone</p>
                  <p className="text-sm">{selectedOrder.customerPhone}</p>
                </div>
              )}

              {Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0 && (
                <div>
                  <p className="text-sm font-medium mb-2 flex items-center gap-2"><Package className="w-4 h-4" /> Line Items</p>
                  <div className="border rounded-lg divide-y">
                    {selectedOrder.items.map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-3 text-sm">
                        <div>
                          <p className="font-medium">{item.name || item.title || `Item ${idx + 1}`}</p>
                          {item.quantity && <p className="text-xs text-muted-foreground">Qty: {item.quantity}</p>}
                        </div>
                        {item.price && <span className="text-sm">${parseFloat(item.price).toFixed(2)}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedOrder.notes && (
                <div>
                  <p className="text-xs text-muted-foreground">Notes</p>
                  <p className="text-sm">{selectedOrder.notes}</p>
                </div>
              )}

              {selectedOrder.status !== 'CANCELLED' && selectedOrder.status !== 'COMPLETED' && (
                <div className="pt-2 border-t">
                  <Button
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => cancelOrderMutation.mutate(selectedOrder.id)}
                    disabled={cancelOrderMutation.isPending}
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    {t('support.cancelOrder', 'Cancel Order')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
