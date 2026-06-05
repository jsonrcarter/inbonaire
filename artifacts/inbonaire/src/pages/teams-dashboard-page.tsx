import { useState, useEffect, useRef, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useWebSocket } from "@/hooks/use-websocket";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { UpgradeRequiredAlert } from "@/components/upgrade-required-alert";
import { ClockQRScanner } from "@/components/teams/clock-qr-scanner";
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  ShoppingCart,
  ShoppingBag,
  ClipboardList,
  Package,
  Users,
  Clock,
  Phone,
  MessageSquare,
  Truck,
  User,
  Send,
  Bell,
  CheckCircle,
  AlertCircle,
  Timer,
  ChevronLeft,
  QrCode,
  ScanLine,
  MapPin,
  CameraOff,
  Navigation,
  Loader2,
  Calendar,
  XCircle,
  Plus,
  Ticket,
} from "lucide-react";
import { QuickSellDashboard } from "@/components/business/pos/quick-sell-dashboard";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { EnhancedStaffManagement } from "@/components/business/enhanced-staff-management";
import { RestaurantPOS } from "@/components/business/pos/restaurant-pos";
import { RetailPOS } from "@/components/business/pos/retail-pos";
import { ServicesPOS } from "@/components/business/pos/services-pos";
import { EventsPOS } from "@/components/business/pos/events-pos";
import { DoorScanner } from "@/components/events/DoorScanner";
import { 
  EmployeeClockWidget, 
  EmployeeScheduleWidget, 
  EmployeePerformanceWidget,
  EmployeeQuickActions 
} from "@/components/teams/employee-dashboard-widgets";
import { Home, BarChart3, CalendarDays } from "lucide-react";
import { canAccessInventory, canAccessPeople } from "@/lib/teams-permissions";

interface PortalData {
  session: {
    id: number;
    userId: number;
    clockInTime: string;
    businessId: number;
  };
  business: {
    id: number;
    name: string;
    businessType: string;
    address: string;
    phone: string;
  };
  employee: {
    id: number;
    position: string;
    posRole?: string;
  };
  businessAccount?: {
    id: number;
    subscriptionTier: string;
  };
  capabilities?: {
    pos: boolean;
    orders: boolean;
    inventory: boolean;
    myPeople: boolean;
  };
}

interface OrderMessage {
  id: number;
  orderId: number;
  senderId: number;
  senderType: 'employee' | 'customer';
  content: string;
  messageType: 'text' | 'quick';
  createdAt: string;
}

const QUICK_MESSAGES = [
  { id: 'ready', label: 'Order Ready', icon: CheckCircle, message: 'Your order is ready for pickup!', color: 'bg-green-600 hover:bg-green-700' },
  { id: 'preparing', label: 'Preparing', icon: Timer, message: 'We are preparing your order now.', color: 'bg-blue-600 hover:bg-blue-700' },
  { id: 'late', label: 'Running Late', icon: AlertCircle, message: 'Sorry, your order is running about 10 minutes late.', color: 'bg-orange-600 hover:bg-orange-700' },
  { id: 'onway', label: 'Driver On Way', icon: Truck, message: 'Your driver is on the way with your order!', color: 'bg-purple-600 hover:bg-purple-700' },
];

type LeaveType = 'ANNUAL' | 'SICK' | 'PERSONAL' | 'PAID' | 'UNPAID';

const LEAVE_TYPE_LABELS: Record<string, string> = {
  ANNUAL: 'Annual Leave',
  SICK: 'Sick Leave',
  PERSONAL: 'Personal',
  PAID: 'Paid Leave',
  UNPAID: 'Unpaid Leave',
};

const LEAVE_TYPE_COLORS: Record<string, string> = {
  ANNUAL: 'text-blue-700 border-blue-300',
  SICK: 'text-red-600 border-red-300',
  PERSONAL: 'text-purple-600 border-purple-300',
  PAID: 'text-green-700 border-green-300',
  UNPAID: 'text-orange-600 border-orange-300',
};

type TimeOffRequest = {
  id: number;
  startDate: string;
  endDate: string;
  leaveType: LeaveType | null;
  reason: string | null;
  status: 'PENDING' | 'APPROVED' | 'DENIED' | 'CANCELLED';
  reviewNote: string | null;
  createdAt: string | null;
};

function TimeOffDashboardPanel({ businessId }: { businessId?: number }) {
  const [showForm, setShowForm] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [leaveType, setLeaveType] = useState<'ANNUAL' | 'SICK' | 'PERSONAL'>('ANNUAL');
  const [reason, setReason] = useState('');
  const { toast } = useToast();

  const { data: timeOffData, isLoading } = useQuery<{ requests: TimeOffRequest[] }>({
    queryKey: ['/api/teams/time-off/mine'],
    queryFn: async () => {
      const res = await fetch('/api/teams/time-off/mine', { credentials: 'include' });
      if (!res.ok) return { requests: [] };
      const json = await res.json();
      if (Array.isArray(json)) return { requests: json };
      return json;
    },
    enabled: !!businessId,
    refetchInterval: 30000,
  });
  const requests = timeOffData?.requests ?? [];

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/teams/time-off', {
        startDate,
        endDate,
        leaveType,
        reason: reason || null,
        ...(businessId ? { businessId } : {}),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to submit');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/teams/time-off/mine'] });
      toast({ title: 'Time-off request submitted', description: 'Your manager will review it shortly.' });
      setShowForm(false);
      setStartDate('');
      setEndDate('');
      setLeaveType('ANNUAL');
      setReason('');
    },
    onError: (err: Error) => {
      toast({ title: 'Could not submit', description: err.message, variant: 'destructive' });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest('PATCH', `/api/teams/time-off/${id}/cancel`, {});
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to cancel');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/teams/time-off/mine'] });
      toast({ title: 'Request cancelled' });
    },
    onError: (err: Error) => {
      toast({ title: 'Could not cancel', description: err.message, variant: 'destructive' });
    },
  });

  const pendingCount = requests.filter((r) => r.status === 'PENDING').length;
  const today = new Date().toISOString().split('T')[0];

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-green-600" />
                My Time Off
                {pendingCount > 0 && (
                  <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50 text-xs">
                    {pendingCount} pending
                  </Badge>
                )}
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">Request time off directly from here</CardDescription>
            </div>
            <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white h-8 gap-1 text-xs" onClick={() => setShowForm(true)}>
              <Plus className="h-3.5 w-3.5" />
              Request
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          {isLoading ? (
            <p className="text-muted-foreground text-xs text-center py-4">Loading…</p>
          ) : requests.length === 0 ? (
            <p className="text-muted-foreground text-xs text-center py-4">No time-off requests yet.</p>
          ) : (
            <div className="space-y-2">
              {requests.slice(0, 5).map((req) => (
                <div key={req.id} className="rounded-lg border p-3 space-y-2">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {req.status === 'APPROVED' ? (
                        <CheckCircle className="h-4 w-4 text-green-600" />
                      ) : req.status === 'DENIED' ? (
                        <XCircle className="h-4 w-4 text-red-500" />
                      ) : req.status === 'CANCELLED' ? (
                        <XCircle className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <AlertCircle className="h-4 w-4 text-amber-500" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium leading-tight">
                        {req.startDate === req.endDate ? req.startDate : `${req.startDate} → ${req.endDate}`}
                      </p>
                      {req.reason && (
                        <p className="text-xs text-muted-foreground truncate">{req.reason}</p>
                      )}
                      {req.reviewNote && (
                        <p className={`text-xs mt-1 rounded px-2 py-1 ${req.status === 'APPROVED' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                          <span className="font-medium">Manager: </span>{req.reviewNote}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge
                        variant={req.status === 'APPROVED' ? 'default' : req.status === 'DENIED' ? 'destructive' : 'outline'}
                        className="text-[10px]"
                      >
                        {req.status}
                      </Badge>
                      {req.leaveType && (
                        <Badge variant="outline" className={`text-[10px] ${LEAVE_TYPE_COLORS[req.leaveType] ?? 'text-muted-foreground'}`}>
                          {LEAVE_TYPE_LABELS[req.leaveType] ?? req.leaveType}
                        </Badge>
                      )}
                    </div>
                  </div>
                  {req.status === 'PENDING' && (
                    <div className="flex justify-end">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-muted-foreground hover:text-red-600 hover:bg-red-50 px-2"
                        disabled={cancelMutation.isPending}
                        onClick={() => cancelMutation.mutate(req.id)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Cancel request
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-green-600" />
              Request Time Off
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-1">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Start date</label>
                <input
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium">End date</label>
                <input
                  type="date"
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Leave type</label>
              <div className="flex gap-2">
                {(['ANNUAL', 'SICK', 'PERSONAL'] as const).map((type) => {
                  const activeClass = type === 'ANNUAL'
                    ? 'bg-blue-600 text-white border-blue-600'
                    : type === 'SICK'
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-purple-600 text-white border-purple-600';
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setLeaveType(type)}
                      className={`flex-1 h-9 rounded-md border text-sm font-medium transition-colors ${leaveType === type ? activeClass : 'bg-background border-input text-muted-foreground hover:bg-muted'}`}
                    >
                      {LEAVE_TYPE_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Reason (optional)</label>
              <textarea
                rows={2}
                placeholder="e.g. Family event, medical appointment…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                disabled={!startDate || !endDate || submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
              >
                {submitMutation.isPending ? 'Submitting…' : 'Submit'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function TeamsDashboardPage() {
  const [, navigate] = useLocation();
  const validTabs = ["dashboard", "orders", "messages", "pos", "inventory", "events", "deliveries", "quicksell", "team", "chat", "payroll"];
  const urlTab = new URLSearchParams(window.location.search).get("tab");
  const [activeTab, setActiveTab] = useState(urlTab && validTabs.includes(urlTab) ? urlTab : "dashboard");
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [customMessage, setCustomMessage] = useState("");
  const [chatMessage, setChatMessage] = useState("");
  const [elapsedTime, setElapsedTime] = useState("");
  const [showClockInScanner, setShowClockInScanner] = useState(false);
  const [showClockOutScanner, setShowClockOutScanner] = useState(false);
  const [showDeliveryScanner, setShowDeliveryScanner] = useState(false);
  const [selectedDelivery, setSelectedDelivery] = useState<any>(null);
  const [showDropoffQR, setShowDropoffQR] = useState(false);
  const [dropoffQrImage, setDropoffQrImage] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState<'all' | 'mine'>('mine');
  const [scannerEventId, setScannerEventId] = useState<number | null>(null);
  const [scannerEventTitle, setScannerEventTitle] = useState("");
  const { toast } = useToast();
  const { subscribe, connectionStatus } = useWebSocket();

  const [upgradeRequired, setUpgradeRequired] = useState<{ requiredTier: string; businessId?: number } | null>(null);

  const { data: portalData, isLoading: portalLoading, isError: portalError, error: portalErrorObj } = useQuery<PortalData>({
    queryKey: ["/api/teams/portal"],
    queryFn: async () => {
      const res = await fetch('/api/teams/portal', { credentials: 'include' });
      if (res.status === 403) {
        const body = await res.json();
        if (body.error === 'SUBSCRIPTION_REQUIRED') {
          setUpgradeRequired({ requiredTier: body.requiredTier, businessId: body.businessId });
          throw new Error('SUBSCRIPTION_REQUIRED');
        }
        throw new Error(body.error || 'Forbidden');
      }
      if (!res.ok) throw new Error('Failed to fetch portal data');
      return res.json();
    },
    retry: false,
  });

  const isNotClockedIn = portalError && !upgradeRequired && (
    !portalErrorObj ||
    (portalErrorObj instanceof Error && (
      portalErrorObj.message.includes('401') ||
      portalErrorObj.message.includes('403') ||
      portalErrorObj.message.toLowerCase().includes('authentication') ||
      portalErrorObj.message.toLowerCase().includes('not clocked') ||
      portalErrorObj.message.toLowerCase().includes('clock-in') ||
      portalErrorObj.message.toLowerCase().includes('clock in') ||
      portalErrorObj.message.toLowerCase().includes('active clock') ||
      portalErrorObj.message.toLowerCase().includes('unauthorized')
    ))
  );

  const { data: orders = [], isLoading: ordersLoading, refetch: refetchOrders } = useQuery<any[]>({
    queryKey: ["/api/teams/orders"],
    enabled: !!portalData,
  });

  const { data: deliveries = [], isLoading: deliveriesLoading } = useQuery<any[]>({
    queryKey: ["/api/teams/deliveries"],
    enabled: !!portalData,
  });

  const { data: members = [], isLoading: membersLoading } = useQuery<any[]>({
    queryKey: ["/api/teams/members"],
    enabled: !!portalData && (activeTab === "team" || activeTab === "chat"),
  });

  const { data: chatMessages = [], isLoading: chatLoading, refetch: refetchChat } = useQuery<any[]>({
    queryKey: ["/api/teams/chat"],
    enabled: !!portalData && activeTab === "chat",
    // Poll as fallback when WebSocket is disconnected; rely on WS push events otherwise
    refetchInterval: (activeTab === "chat" && connectionStatus !== 'connected') ? 5000 : false,
  });

  const { data: orderMessages = [], refetch: refetchMessages } = useQuery<OrderMessage[]>({
    queryKey: [`/api/teams/orders/${selectedOrder?.id}/messages`],
    enabled: !!selectedOrder,
  });

  const sendMessageMutation = useMutation({
    mutationFn: async ({ orderId, message, messageType }: { orderId: number; message: string; messageType: string }) => {
      return apiRequest("POST", `/api/teams/orders/${orderId}/message`, { content: message, messageType });
    },
    onSuccess: () => {
      toast({ title: "Message sent to customer" });
      setCustomMessage("");
      refetchMessages();
    },
    onError: () => {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  });

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: number; status: string }) => {
      return apiRequest("PATCH", `/api/teams/orders/${orderId}/status`, { status });
    },
    onSuccess: () => {
      toast({ title: "Order status updated" });
      refetchOrders();
    },
    onError: () => {
      toast({ title: "Failed to update order", variant: "destructive" });
    }
  });

  // Single resolved permission booleans — all UI gates derive from these.
  // Combines server-side capabilities (subscription + DB role) with client-side role check.
  const hasInventoryAccess = !!(portalData?.capabilities?.inventory || canAccessInventory(portalData?.employee?.posRole));
  const hasStaffAccess = !!(portalData?.capabilities?.myPeople || canAccessPeople(portalData?.employee?.posRole));
  const hasPayrollAccess = canAccessPeople(portalData?.employee?.posRole);
  const isOwnerOrManager = ['OWNER', 'MANAGER'].includes(portalData?.employee?.posRole || '');

  const sendChatMutation = useMutation({
    mutationFn: async (content: string) => {
      return apiRequest("POST", "/api/teams/chat", { content });
    },
    onSuccess: () => {
      setChatMessage("");
      refetchChat();
    },
    onError: () => {
      toast({ title: "Failed to send message", variant: "destructive" });
    }
  });

  const deliveryScanMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await apiRequest("POST", "/api/delivery/scan-qr", { token });
      return response.json();
    },
    onSuccess: (data: any) => {
      toast({ title: data.message || "Delivery scan successful" });
      setShowDeliveryScanner(false);
      queryClient.invalidateQueries({ queryKey: ["/api/teams/deliveries"] });
    },
    onError: (error: Error) => {
      toast({ title: "Scan failed", description: error.message, variant: "destructive" });
    }
  });

  const loadDropoffQR = useCallback(async (delivery: any) => {
    if (!delivery?.orderId) return;
    try {
      const res = await fetch(`/api/business/deliveries/${delivery.orderId}/qr-codes`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load QR codes');
      const data = await res.json();
      if (data.dropoffQr?.token) {
        const qrImg = await QRCode.toDataURL(data.dropoffQr.token, { width: 280, margin: 2 });
        setDropoffQrImage(qrImg);
        setSelectedDelivery(delivery);
        setShowDropoffQR(true);
      } else {
        toast({ title: "No dropoff QR available", description: "QR code has not been generated yet", variant: "destructive" });
      }
    } catch {
      toast({ title: "Failed to load QR code", variant: "destructive" });
    }
  }, [toast]);

  // Real-time chat: invalidate messages on WS push, fallback polling handles the rest
  useEffect(() => {
    return subscribe("teams:chat-new", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/chat"] });
    });
  }, [subscribe]);

  // Real-time orders: invalidate orders query when a coworker updates order status
  useEffect(() => {
    return subscribe("teams:order-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/orders"] });
    });
  }, [subscribe]);

  useEffect(() => {
    if (!portalData?.session) return;

    const updateElapsed = () => {
      const clockInTime = new Date(portalData.session.clockInTime);
      if (isNaN(clockInTime.getTime())) {
        setElapsedTime('');
        return;
      }
      const now = new Date();
      const diff = now.getTime() - clockInTime.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      
      if (hours > 0) {
        setElapsedTime(`${hours}h ${minutes}m`);
      } else {
        setElapsedTime(`${minutes}m`);
      }
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 60000);
    return () => clearInterval(interval);
  }, [portalData]);

  if (portalLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-green-100">
        <div className="text-center">
          <Clock className="h-16 w-16 animate-spin text-green-600 mx-auto mb-4" />
          <p className="text-xl font-semibold text-green-800">Loading inBonaireTeams...</p>
        </div>
      </div>
    );
  }

  if (upgradeRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-amber-50 to-orange-50 p-4">
        <div className="max-w-md w-full space-y-4">
          <UpgradeRequiredAlert
            requiredTier={upgradeRequired.requiredTier}
            businessId={upgradeRequired.businessId}
            featureName="inBonaire Teams Portal"
          />
          <Button onClick={() => navigate("/")} variant="outline" className="w-full">
            <ChevronLeft className="h-4 w-4 mr-2" />
            Return Home
          </Button>
        </div>
      </div>
    );
  }

  if (portalError && !isNotClockedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-50 to-red-100">
        <div className="text-center max-w-md p-8">
          <AlertCircle className="h-16 w-16 text-red-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-red-800 mb-2">Unable to Load Portal</h1>
          <p className="text-red-600 mb-6">
            There was a problem connecting to the inBonaireTeams portal. Please check your connection and try again.
          </p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => navigate("/")} variant="outline">
              <ChevronLeft className="h-4 w-4 mr-2" />
              Return Home
            </Button>
            <Button onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] })}>
              Try Again
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (isNotClockedIn || (!portalLoading && !portalData)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-green-100">
        <div className="text-center max-w-md w-full p-8">
          <div className="mb-6">
            <QrCode className="h-16 w-16 text-green-500 mx-auto mb-4" />
            <h1 className="text-2xl font-bold text-green-800 mb-2">Clock In to Start Your Shift</h1>
            <p className="text-green-700">
              Scan the Clock IN QR code at your workplace to access the inBonaireTeams portal.
            </p>
          </div>

          <Button
            size="lg"
            className="w-full bg-green-600 hover:bg-green-700 text-white mb-4 py-6 text-lg"
            onClick={() => setShowClockInScanner(true)}
          >
            <ScanLine className="h-6 w-6 mr-3" />
            Scan QR Code
          </Button>

          <Button onClick={() => navigate("/")} variant="outline" className="w-full">
            <ChevronLeft className="h-4 w-4 mr-2" />
            Return Home
          </Button>
        </div>

        <Dialog open={showClockInScanner} onOpenChange={(open) => { if (!open) setShowClockInScanner(false); }}>
          <DialogContent className="max-w-sm p-4">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <ScanLine className="h-5 w-5 text-green-600" />
                Clock In
              </DialogTitle>
            </DialogHeader>
            <ClockQRScanner
              mode="clock-in-only"
              onClockIn={() => {
                setTimeout(() => {
                  setShowClockInScanner(false);
                  queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] });
                }, 2000);
              }}
              onClose={() => setShowClockInScanner(false)}
            />
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  const getOrderStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'PREPARING': return 'bg-blue-100 text-blue-800';
      case 'READY': return 'bg-green-100 text-green-800';
      case 'COMPLETED': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getDeliveryStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'PREPARING': return 'bg-blue-100 text-blue-800';
      case 'OUT_FOR_DELIVERY': return 'bg-purple-100 text-purple-800';
      case 'DELIVERED': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const { data: quickMessages = QUICK_MESSAGES } = useQuery<any[]>({
    queryKey: [`/api/business/${portalData?.business.id}/quick-messages`],
    enabled: !!portalData?.business.id,
  });

  const handleSendQuickMessage = (orderId: number, message: string) => {
    sendMessageMutation.mutate({ orderId, message, messageType: 'quick' });
  };

  const handleSendCustomMessage = (orderId: number) => {
    if (!customMessage.trim()) return;
    sendMessageMutation.mutate({ orderId, message: customMessage, messageType: 'text' });
  };

  const renderPOS = () => {
    if (!portalData) return null;
    const businessType = portalData.business.businessType?.toUpperCase();
    const posProps = {
      businessAccount: portalData.businessAccount || { id: portalData.session.businessId },
      business: portalData.business,
    };

    switch (businessType) {
      case 'RESTAURANT':
      case 'FOOD':
        return <RestaurantPOS {...posProps} />;
      case 'RETAIL':
      case 'SHOPPING':
        return <RetailPOS {...posProps} />;
      case 'SERVICE':
      case 'SERVICES':
        return <ServicesPOS {...posProps} />;
      case 'EVENTS':
      case 'EVENT':
        return <EventsPOS {...posProps} />;
      case 'TOUR':
      case 'TOURS':
      case 'ISLAND_TOURS':
        return <ServicesPOS {...posProps} />; // RentalPOS or customized if available
      case 'RENTAL':
      case 'RENTALS':
        return <ServicesPOS {...posProps} />; // RentalPOS
      default:
        return <ServicesPOS {...posProps} />;
    }
  };

  if (!portalData) return null;

  return (
    <div className="min-h-screen bg-background pb-nav-safe">
      <header className="sticky top-0 z-50 bg-gradient-to-r from-green-600 to-green-700 text-white shadow-lg">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate("/")}
                className="text-white hover:bg-green-500/50"
              >
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <div>
                <h1 className="text-2xl font-bold">inBonaireTeams</h1>
                <div className="flex items-center gap-2 text-green-100 text-sm">
                  <span>{portalData.business.name}</span>
                  <span>•</span>
                  <Badge variant="secondary" className="bg-green-500/30 text-white border-0">
                    {portalData.employee.position || "Team Member"}
                  </Badge>
                  <span>•</span>
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    <span>{elapsedTime}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowClockOutScanner(true)}
                className="bg-green-500/30 text-white hover:bg-green-500/50 border-0"
              >
                <ScanLine className="h-4 w-4 mr-1" />
                Scan Out
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="w-full justify-start mb-6 bg-muted/50 p-1 h-auto flex-wrap">
            <TabsTrigger value="dashboard" className="flex items-center gap-2 py-3 px-4">
              <Home className="h-4 w-4" />
              My Dashboard
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2 py-3 px-4">
              <ClipboardList className="h-4 w-4" />
              Orders
            </TabsTrigger>
            <TabsTrigger value="messages" className="flex items-center gap-2 py-3 px-4">
              <MessageSquare className="h-4 w-4" />
              Messages
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex items-center gap-2 py-3 px-4">
              <ShoppingCart className="h-4 w-4" />
              POS
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2 py-3 px-4">
              <Package className="h-4 w-4" />
              Inventory
            </TabsTrigger>
            <TabsTrigger value="events" className="flex items-center gap-2 py-3 px-4">
              <Ticket className="h-4 w-4" />
              Events
            </TabsTrigger>
            <TabsTrigger value="deliveries" className="flex items-center gap-2 py-3 px-4">
              <Truck className="h-4 w-4" />
              Deliveries
            </TabsTrigger>
            <TabsTrigger value="quicksell" className="flex items-center gap-2 py-3 px-4">
              <ShoppingBag className="h-4 w-4" />
              Quick Sell
            </TabsTrigger>
            <TabsTrigger value="team" className="flex items-center gap-2 py-3 px-4">
              <Users className="h-4 w-4" />
              My Team
            </TabsTrigger>
            <TabsTrigger value="chat" className="flex items-center gap-2 py-3 px-4">
              <MessageSquare className="h-4 w-4" />
              Team Chat
            </TabsTrigger>
            {hasPayrollAccess && (
              <TabsTrigger value="payroll" className="flex items-center gap-2 py-3 px-4">
                <BarChart3 className="h-4 w-4" />
                Payroll
              </TabsTrigger>
            )}
          </TabsList>

          {/* Employee Dashboard Tab */}
          <TabsContent value="dashboard" className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold">My Dashboard</h2>
              <p className="text-muted-foreground">Your personal work overview</p>
            </div>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <EmployeeClockWidget />
              <EmployeeScheduleWidget />
              <EmployeePerformanceWidget />
            </div>

            <EmployeeQuickActions posRole={portalData?.employee?.posRole} permissions={[
              ...(portalData?.capabilities?.orders ? ['orders'] : []),
              ...(hasInventoryAccess ? ['inventory'] : []),
              ...(portalData?.capabilities?.pos ? ['pos'] : []),
              ...(hasStaffAccess ? ['staff'] : [])
            ]} />

            <TimeOffDashboardPanel businessId={portalData?.business?.id} />
          </TabsContent>

          <TabsContent value="orders" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5" />
                  Active Orders
                </CardTitle>
                <CardDescription>Manage incoming and in-progress orders</CardDescription>
              </CardHeader>
              <CardContent>
                {ordersLoading ? (
                  <p className="text-muted-foreground text-center py-4">Loading orders...</p>
                ) : orders.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No active orders</p>
                ) : (
                  <div className="space-y-3">
                    {orders.map((order: any) => (
                      <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                        <div className="flex-1">
                          <div className="flex items-center gap-3">
                            <p className="font-semibold text-lg">Order #{order.id}</p>
                            <Badge className={getOrderStatusColor(order.status)}>
                              {order.status}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {order.customerName || 'Customer'} • ${parseFloat(order.total || 0).toFixed(2)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedOrder(order)}
                          >
                            <MessageSquare className="h-4 w-4 mr-1" />
                            Message
                          </Button>
                          {order.status === 'PENDING' && (
                            <Button
                              size="sm"
                              onClick={() => updateOrderStatusMutation.mutate({ orderId: order.id, status: 'PREPARING' })}
                            >
                              Start Preparing
                            </Button>
                          )}
                          {order.status === 'PREPARING' && (
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700"
                              onClick={() => updateOrderStatusMutation.mutate({ orderId: order.id, status: 'READY' })}
                            >
                              Mark Ready
                            </Button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {selectedOrder && (
              <Card className="border-green-200 bg-green-50/30">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2">
                      <MessageSquare className="h-5 w-5 text-green-600" />
                      Message Customer - Order #{selectedOrder.id}
                    </CardTitle>
                    <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(null)}>
                      Close
                    </Button>
                  </div>
                  <CardDescription>Send updates to {selectedOrder.customerName || 'Customer'}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {quickMessages.map((qm) => (
                      <Button
                        key={qm.id}
                        className={`${qm.color} text-white flex items-center gap-2`}
                        onClick={() => handleSendQuickMessage(selectedOrder.id, qm.message)}
                        disabled={sendMessageMutation.isPending}
                      >
                        {qm.label}
                      </Button>
                    ))}
                    {isOwnerOrManager && (
                      <Button
                        variant="outline"
                        className="border-dashed flex items-center gap-2"
                        onClick={() => navigate("/business-dashboard?tab=settings")}
                      >
                        + Add Quick Response
                      </Button>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Textarea
                      placeholder="Type a custom message..."
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      className="flex-1"
                    />
                    <Button
                      onClick={() => handleSendCustomMessage(selectedOrder.id)}
                      disabled={!customMessage.trim() || sendMessageMutation.isPending}
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="messages" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Order Messages
                </CardTitle>
                <CardDescription>Send quick notifications to customers about their orders</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="mb-6">
                  <h3 className="font-semibold mb-3">Quick Message Buttons</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {quickMessages.map((qm) => (
                      <div key={qm.id} className="text-center p-4 border rounded-lg">
                        <Button
                          className={`${qm.color} text-white w-full mb-2`}
                          disabled={!selectedOrder || sendMessageMutation.isPending}
                          onClick={() => selectedOrder && handleSendQuickMessage(selectedOrder.id, qm.message)}
                        >
                          {qm.label}
                        </Button>
                        <p className="text-xs text-muted-foreground">{qm.message}</p>
                      </div>
                    ))}
                    {isOwnerOrManager && (
                      <div className="text-center p-4 border border-dashed rounded-lg flex items-center justify-center">
                        <Button 
                          variant="ghost" 
                          className="w-full h-full flex flex-col gap-1"
                          onClick={() => navigate("/business-dashboard?tab=settings")}
                        >
                          <span className="font-semibold text-primary">+ Add</span>
                          <span className="text-xs text-muted-foreground text-center">Quick Response</span>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="font-semibold">Select an order to message:</h3>
                  {ordersLoading ? (
                    <p className="text-muted-foreground text-center py-4">Loading orders...</p>
                  ) : orders.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No active orders to message</p>
                  ) : (
                    orders.map((order: any) => (
                      <div
                        key={order.id}
                        className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-colors ${
                          selectedOrder?.id === order.id ? 'border-green-500 bg-green-50' : 'hover:bg-muted/50'
                        }`}
                        onClick={() => setSelectedOrder(order)}
                      >
                        <div>
                          <p className="font-semibold">Order #{order.id}</p>
                          <p className="text-sm text-muted-foreground">
                            {order.customerName || 'Customer'}
                          </p>
                        </div>
                        <Badge className={getOrderStatusColor(order.status)}>{order.status}</Badge>
                      </div>
                    ))
                  )}
                </div>

                {selectedOrder && (
                  <div className="mt-6 p-4 border-2 border-green-200 rounded-lg bg-green-50/50">
                    <h3 className="font-semibold mb-3">Message Order #{selectedOrder.id}</h3>
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      {quickMessages.map((qm) => (
                        <Button
                          key={qm.id}
                          className={`${qm.color} text-white`}
                          onClick={() => handleSendQuickMessage(selectedOrder.id, qm.message)}
                          disabled={sendMessageMutation.isPending}
                        >
                          {qm.label}
                        </Button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Textarea
                        placeholder="Type a custom message..."
                        value={customMessage}
                        onChange={(e) => setCustomMessage(e.target.value)}
                      />
                      <Button
                        onClick={() => handleSendCustomMessage(selectedOrder.id)}
                        disabled={!customMessage.trim() || sendMessageMutation.isPending}
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pos" className="space-y-4">
            <div className="bg-white rounded-lg shadow-sm">
              {renderPOS()}
            </div>
          </TabsContent>

          <TabsContent value="inventory" className="space-y-4">
            <InventoryTabContent
              businessAccount={{ businessId: portalData?.business?.id }}
              skipPasscode={hasInventoryAccess}
            />
          </TabsContent>

          <TabsContent value="events" className="space-y-4">
            <EventsTabContent
              businessId={portalData?.business?.id}
              onScanTickets={(eventId, eventTitle) => {
                setScannerEventId(eventId);
                setScannerEventTitle(eventTitle);
              }}
            />
          </TabsContent>

          <TabsContent value="quicksell" className="space-y-4">
            {portalData?.business?.id && <QuickSellDashboard businessId={portalData.business.id} />}
          </TabsContent>

          <TabsContent value="deliveries" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Truck className="h-5 w-5" />
                      Deliveries
                    </CardTitle>
                    <CardDescription>Track and manage delivery orders</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex rounded-lg border overflow-hidden">
                      <Button
                        variant={deliveryFilter === 'mine' ? 'default' : 'ghost'}
                        size="sm"
                        className="rounded-none"
                        onClick={() => setDeliveryFilter('mine')}
                      >
                        My Deliveries
                      </Button>
                      <Button
                        variant={deliveryFilter === 'all' ? 'default' : 'ghost'}
                        size="sm"
                        className="rounded-none"
                        onClick={() => setDeliveryFilter('all')}
                      >
                        All
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                      onClick={() => setShowDeliveryScanner(true)}
                    >
                      <ScanLine className="h-4 w-4 mr-1" />
                      Scan Pickup
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {deliveriesLoading ? (
                  <p className="text-muted-foreground text-center py-4">Loading deliveries...</p>
                ) : deliveries.length === 0 ? (
                  <div className="text-center py-8">
                    <Truck className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                    <p className="text-muted-foreground">No active deliveries</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {deliveries
                      .filter((d: any) => {
                        if (deliveryFilter === 'mine') {
                          return d.driverUserId === portalData?.session?.userId || d.driver?.userId === portalData?.session?.userId;
                        }
                        return true;
                      })
                      .map((delivery: any) => {
                        const isMyDelivery = delivery.driverUserId === portalData?.session?.userId || delivery.driver?.userId === portalData?.session?.userId;
                        const isOutForDelivery = delivery.deliveryStatus === 'OUT_FOR_DELIVERY';
                        const isAssigned = delivery.deliveryStatus === 'ASSIGNED' || delivery.deliveryStatus === 'PICKED_UP';
                        const isPending = delivery.deliveryStatus === 'PENDING';
                        const addr = typeof delivery.deliveryAddress === 'string'
                          ? delivery.deliveryAddress
                          : delivery.deliveryAddress?.address || '';

                        return (
                          <div key={delivery.id} className={`p-4 border rounded-lg transition-colors ${isMyDelivery ? 'border-purple-200 bg-purple-50/30' : 'hover:bg-muted/50'}`}>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 space-y-1">
                                <div className="flex items-center gap-2">
                                  <p className="font-semibold text-lg">Order #{delivery.orderId}</p>
                                  <Badge className={getDeliveryStatusColor(delivery.deliveryStatus)}>
                                    {delivery.deliveryStatus?.replace(/_/g, ' ')}
                                  </Badge>
                                  {isMyDelivery && (
                                    <Badge variant="outline" className="border-purple-300 text-purple-700 text-xs">
                                      Assigned to you
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  <User className="h-3 w-3 inline mr-1" />
                                  {delivery.customer?.fullName || 'Customer'}
                                  {delivery.driver && !isMyDelivery && ` • Driver: ${delivery.driver.name}`}
                                </p>
                                {addr && (
                                  <p className="text-sm text-muted-foreground">
                                    <MapPin className="h-3 w-3 inline mr-1" />
                                    {addr}
                                  </p>
                                )}
                                {delivery.deliveryNotes && (
                                  <p className="text-xs text-muted-foreground italic mt-1">
                                    Note: {delivery.deliveryNotes}
                                  </p>
                                )}
                              </div>
                              <div className="flex flex-col items-end gap-2">
                                {isMyDelivery && (isPending || isAssigned) && (
                                  <Button
                                    size="sm"
                                    className="bg-purple-600 hover:bg-purple-700 text-white"
                                    onClick={() => setShowDeliveryScanner(true)}
                                  >
                                    <ScanLine className="h-4 w-4 mr-1" />
                                    Scan Pickup
                                  </Button>
                                )}
                                {isMyDelivery && isOutForDelivery && (
                                  <Button
                                    size="sm"
                                    className="bg-green-600 hover:bg-green-700 text-white"
                                    onClick={() => loadDropoffQR(delivery)}
                                  >
                                    <QrCode className="h-4 w-4 mr-1" />
                                    Show Dropoff QR
                                  </Button>
                                )}
                                <div className="flex items-center gap-1">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8"
                                    onClick={() => setSelectedOrder({ id: delivery.orderId, customerName: delivery.customer?.fullName })}
                                  >
                                    <MessageSquare className="h-4 w-4" />
                                  </Button>
                                  {delivery.customer?.phone && (
                                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => window.open(`tel:${delivery.customer.phone}`)}>
                                      <Phone className="h-4 w-4" />
                                    </Button>
                                  )}
                                  {addr && (
                                    <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => window.open(`https://maps.google.com/?q=${encodeURIComponent(addr)}`)}>
                                      <Navigation className="h-4 w-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    {deliveries.filter((d: any) => {
                      if (deliveryFilter === 'mine') {
                        return d.driverUserId === portalData?.session?.userId || d.driver?.userId === portalData?.session?.userId;
                      }
                      return true;
                    }).length === 0 && (
                      <div className="text-center py-8">
                        <Truck className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-muted-foreground">
                          {deliveryFilter === 'mine' ? 'No deliveries assigned to you' : 'No active deliveries'}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="team" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Team Members on Shift
                </CardTitle>
                <CardDescription>See who else is working right now</CardDescription>
              </CardHeader>
              <CardContent>
                {membersLoading ? (
                  <p className="text-muted-foreground text-center py-4">Loading team members...</p>
                ) : members.length === 0 ? (
                  <p className="text-muted-foreground text-center py-8">No other team members on shift</p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {members.map((member: any) => (
                      <div key={member.id} className="flex items-center gap-3 p-4 border rounded-lg">
                        <div className="h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                          <User className="h-6 w-6 text-green-600" />
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold">{member.user?.fullName || member.userName}</p>
                          <p className="text-sm text-muted-foreground">{member.position}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                          <span className="text-xs text-green-600">On Shift</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="chat" className="space-y-4">
            <Card className="flex flex-col" style={{ height: 'calc(100vh - 280px)', minHeight: '400px' }}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="h-5 w-5" />
                  Team Chat
                </CardTitle>
                <CardDescription>
                  Chat with team members currently on shift at {portalData?.business?.name}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col overflow-hidden">
                <ScrollArea className="flex-1 pr-4 mb-4">
                  {chatLoading ? (
                    <p className="text-muted-foreground text-center py-4">Loading messages...</p>
                  ) : chatMessages.length === 0 ? (
                    <div className="text-center py-12">
                      <MessageSquare className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                      <p className="text-muted-foreground">No messages yet. Start a conversation with your team!</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {chatMessages.map((msg: any) => {
                        const fromMe = msg.senderUserId === portalData?.session?.userId;
                        return (
                          <div key={msg.id} className={`flex ${fromMe ? 'justify-end' : 'justify-start'}`}>
                            <div className={`max-w-[75%] rounded-lg px-3 py-2 ${fromMe ? 'bg-green-600 text-white' : 'bg-muted'}`}>
                              {!fromMe && (
                                <p className="text-xs font-medium mb-1 opacity-70">{msg.senderName}</p>
                              )}
                              <p className="text-sm">{msg.content}</p>
                              <p className={`text-[10px] mt-1 ${fromMe ? 'text-green-200' : 'text-muted-foreground'}`}>
                                {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
                <div className="flex gap-2 pt-3 border-t">
                  <Input
                    placeholder="Type a message to your team..."
                    value={chatMessage}
                    onChange={(e) => setChatMessage(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && chatMessage.trim()) {
                        sendChatMutation.mutate(chatMessage.trim());
                      }
                    }}
                    className="flex-1"
                  />
                  <Button
                    onClick={() => chatMessage.trim() && sendChatMutation.mutate(chatMessage.trim())}
                    disabled={!chatMessage.trim() || sendChatMutation.isPending}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Payroll tab — MANAGER / OWNER only */}
          {hasPayrollAccess && (
            <TabsContent value="payroll" className="space-y-4">
              <EnhancedStaffManagement businessId={portalData?.business?.id} />
            </TabsContent>
          )}
        </Tabs>
      </div>

      <Dialog open={showClockOutScanner} onOpenChange={(open) => { if (!open) setShowClockOutScanner(false); }}>
        <DialogContent className="max-w-sm p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScanLine className="h-5 w-5 text-green-600" />
              Scan to Clock Out
            </DialogTitle>
          </DialogHeader>
          <ClockQRScanner
            mode="clock-out-only"
            onClockOut={() => {
              setTimeout(() => {
                setShowClockOutScanner(false);
                queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] });
                navigate("/");
              }, 2000);
            }}
            onClose={() => setShowClockOutScanner(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showDeliveryScanner} onOpenChange={(open) => { if (!open) setShowDeliveryScanner(false); }}>
        <DialogContent className="max-w-sm p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ScanLine className="h-5 w-5 text-purple-600" />
              Scan Pickup QR
            </DialogTitle>
          </DialogHeader>
          <DeliveryQRScanner
            onScan={(token: string) => deliveryScanMutation.mutate(token)}
            isPending={deliveryScanMutation.isPending}
            onClose={() => setShowDeliveryScanner(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showDropoffQR} onOpenChange={(open) => { if (!open) { setShowDropoffQR(false); setSelectedDelivery(null); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-green-600" />
              Delivery Dropoff QR
            </DialogTitle>
          </DialogHeader>
          <div className="text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              Show this QR code to the customer for Order #{selectedDelivery?.orderId}
            </p>
            {dropoffQrImage && (
              <img src={dropoffQrImage} alt="Dropoff QR Code" className="mx-auto rounded-lg border" />
            )}
            <p className="text-xs text-muted-foreground">
              Customer scans this to confirm delivery receipt
            </p>
            <Button
              variant="outline"
              className="w-full"
              onClick={() => { setShowDropoffQR(false); setSelectedDelivery(null); }}
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {scannerEventId !== null && (
        <DoorScanner
          eventId={scannerEventId}
          eventTitle={scannerEventTitle}
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setScannerEventId(null);
              setScannerEventTitle("");
            }
          }}
        />
      )}
    </div>
  );
}

function EventsTabContent({ businessId, onScanTickets }: { businessId?: number; onScanTickets: (eventId: number, eventTitle: string) => void }) {
  const { data: events = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/events/business", businessId],
    enabled: !!businessId,
    queryFn: async () => {
      const res = await fetch(`/api/events/business/${businessId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-5 w-5" />
          Event Door Scanner
        </CardTitle>
        <CardDescription>
          Scan tickets at the door for your business events
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-muted-foreground text-center py-8">Loading events...</p>
        ) : events.length === 0 ? (
          <div className="text-center py-12">
            <Ticket className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-muted-foreground">No upcoming events</p>
            <p className="text-sm text-muted-foreground mt-1">Events you create will appear here for ticket scanning</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {events.map((event: any) => (
              <div key={event.id} className="border rounded-lg p-4 hover:bg-muted/30 transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold">{event.title}</p>
                    <p className="text-sm text-muted-foreground">
                      {event.startDate ? new Date(event.startDate).toLocaleDateString() : "No date"}
                    </p>
                  </div>
                  <Button size="sm" onClick={() => onScanTickets(event.id, event.title)}>
                    <ScanLine className="h-4 w-4 mr-1" />
                    Scan Tickets
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DeliveryQRScanner({ onScan, isPending, onClose }: { onScan: (token: string) => void; isPending: boolean; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const scannedRef = useRef(false);
  const [manualToken, setManualToken] = useState("");
  const [cameraError, setCameraError] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      scannedRef.current = false;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        scanFrame();
      }
    } catch {
      setCameraError(true);
    }
  }, []);

  const scanFrame = useCallback(() => {
    if (scannedRef.current || !videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationRef.current = requestAnimationFrame(scanFrame);
      return;
    }
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height);
    if (code?.data && !scannedRef.current) {
      scannedRef.current = true;
      stopCamera();
      onScan(code.data);
      return;
    }
    animationRef.current = requestAnimationFrame(scanFrame);
  }, [onScan, stopCamera]);

  useEffect(() => {
    startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  return (
    <div className="space-y-4">
      {isPending ? (
        <div className="text-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-purple-600 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">Processing scan...</p>
        </div>
      ) : cameraError ? (
        <div className="text-center py-6">
          <CameraOff className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-sm text-muted-foreground mb-4">Camera not available. Enter QR code manually:</p>
          <div className="flex gap-2">
            <Input
              placeholder="Paste QR token..."
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
            />
            <Button onClick={() => manualToken.trim() && onScan(manualToken.trim())} disabled={!manualToken.trim()}>
              Submit
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="relative rounded-lg overflow-hidden bg-black aspect-square">
            <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-48 h-48 border-2 border-purple-400 rounded-lg opacity-70" />
            </div>
          </div>
          <p className="text-xs text-center text-muted-foreground">
            Point your camera at the pickup QR code at the business
          </p>
          <div className="flex gap-2">
            <Input
              placeholder="Or paste token manually..."
              value={manualToken}
              onChange={(e) => setManualToken(e.target.value)}
              className="flex-1"
            />
            <Button size="sm" onClick={() => manualToken.trim() && onScan(manualToken.trim())} disabled={!manualToken.trim()}>
              Submit
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
