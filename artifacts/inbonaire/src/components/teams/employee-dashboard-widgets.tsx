import * as React from "react";
import { useState, useEffect, useRef, useCallback } from "react";
import jsQR from "jsqr";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useWebSocket } from "@/hooks/use-websocket";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { format, formatDistanceToNow } from "date-fns";
import {
  Clock,
  Calendar,
  Star,
  TrendingUp,
  CheckCircle,
  AlertCircle,
  Coffee,
  LogIn,
  LogOut,
  BarChart3,
  Target,
  Award,
  ScanLine,
  X,
  BookOpen,
  Camera,
  CameraOff,
  CheckCircle2,
  User as UserIcon,
  ToggleLeft,
  ToggleRight
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";
import { ClockQRScanner } from "@/components/teams/clock-qr-scanner";
import { canAccessInventory } from "@/lib/teams-permissions";

interface EmployeeSchedule {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
}

interface ClockSession {
  id: number;
  clockInTime: string;
  clockOutTime: string | null;
  isActive: boolean;
  totalMinutes: number | null;
}

interface PerformanceMetrics {
  ordersProcessed: number;
  avgOrderTime: number;
  customerRating: number;
  attendance: number;
  weeklyTarget: number;
  weeklyActual: number;
  totalShifts: number;
  totalHours: number;
}

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const defaultClockStatus = { isClockedIn: false, session: undefined };
const defaultRecentSessions: ClockSession[] = [];

export function EmployeeClockWidget() {
  const [, navigate] = useLocation();
  const [showScanOut, setShowScanOut] = useState(false);
  const { subscribe, connectionStatus } = useWebSocket();

  // Poll as fallback when WebSocket is disconnected; rely on WS events otherwise
  const { data: apiClockStatus } = useQuery<{ isClockedIn: boolean; session?: ClockSession }>({
    queryKey: ["/api/teams/clock-status"],
    staleTime: 60000,
    refetchInterval: connectionStatus !== 'connected' ? 30000 : false,
  });

  // Real-time clock status updates via WebSocket
  useEffect(() => {
    return subscribe("teams:clock-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-sessions"] });
    });
  }, [subscribe]);

  const { data: apiRecentSessions = [] } = useQuery<ClockSession[]>({
    queryKey: ["/api/teams/clock-sessions"],
  });

  const clockStatus = apiClockStatus || defaultClockStatus;
  const recentSessions = apiRecentSessions.length > 0 ? apiRecentSessions : defaultRecentSessions;

  const formatDuration = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}m`;
    return `${hours}h ${mins}m`;
  };

  const getCurrentShiftDuration = (): string => {
    if (!clockStatus?.session?.clockInTime) return "0m";
    const startTime = new Date(clockStatus.session.clockInTime);
    const now = new Date();
    const diffMins = Math.floor((now.getTime() - startTime.getTime()) / 60000);
    return formatDuration(diffMins);
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4" />
            Clock Status
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className={`p-4 rounded-lg text-center ${clockStatus?.isClockedIn ? 'bg-green-50 dark:bg-green-950/20 border border-green-200' : 'bg-gray-50 dark:bg-gray-900/20 border border-gray-200'}`}>
            <div className="flex items-center justify-center gap-2 mb-2">
              {clockStatus?.isClockedIn ? (
                <Badge className="bg-green-500 text-lg px-4 py-1">
                  <CheckCircle className="h-4 w-4 mr-2" />
                  Clocked In
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-lg px-4 py-1">
                  <AlertCircle className="h-4 w-4 mr-2" />
                  Clocked Out
                </Badge>
              )}
            </div>
            {clockStatus?.isClockedIn && clockStatus.session && (
              <div className="text-sm text-muted-foreground">
                <p>Started at {format(new Date(clockStatus.session.clockInTime), "h:mm a")}</p>
                <p className="font-medium text-lg mt-1">{getCurrentShiftDuration()}</p>
              </div>
            )}
          </div>

          {clockStatus?.isClockedIn && (
            <Button
              variant="outline"
              size="sm"
              className="w-full border-green-300 text-green-700 hover:bg-green-50"
              onClick={() => setShowScanOut(true)}
            >
              <ScanLine className="h-4 w-4 mr-2" />
              Scan to Clock Out
            </Button>
          )}

          {recentSessions.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Recent Shifts</p>
              {recentSessions.slice(0, 3).map((session) => (
                <div key={session.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded">
                  <div className="flex items-center gap-2">
                    {session.isActive ? (
                      <LogIn className="h-4 w-4 text-green-500" />
                    ) : (
                      <LogOut className="h-4 w-4 text-gray-500" />
                    )}
                    <span>{format(new Date(session.clockInTime), "EEE, MMM d")}</span>
                  </div>
                  <span className="font-medium">
                    {session.totalMinutes ? formatDuration(session.totalMinutes) : 'Active'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showScanOut} onOpenChange={(open) => { if (!open) setShowScanOut(false); }}>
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
                setShowScanOut(false);
                queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] });
                navigate("/");
              }, 2000);
            }}
            onClose={() => setShowScanOut(false)}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}


export function EmployeeScheduleWidget() {
  const { data: apiSchedule = [] } = useQuery<EmployeeSchedule[]>({
    queryKey: ["/api/teams/my-schedule"],
  });

  const schedule = apiSchedule;

  const today = new Date().getDay();
  const todaySchedule = schedule.find(s => s.dayOfWeek === today);

  const getNextShift = (): { day: string; time: string } | null => {
    for (let i = 1; i <= 7; i++) {
      const dayIndex = (today + i) % 7;
      const daySchedule = schedule.find(s => s.dayOfWeek === dayIndex);
      if (daySchedule && !daySchedule.isOff) {
        return {
          day: DAYS_OF_WEEK[dayIndex],
          time: `${daySchedule.startTime} - ${daySchedule.endTime}`
        };
      }
    }
    return null;
  };

  const nextShift = getNextShift();

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          My Schedule
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Today's Shift */}
        <div className="p-4 bg-primary/5 rounded-lg border border-primary/20">
          <p className="text-xs text-muted-foreground mb-1">Today ({DAYS_OF_WEEK[today]})</p>
          {todaySchedule ? (
            todaySchedule.isOff ? (
              <div className="flex items-center gap-2">
                <Coffee className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">Day Off</span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary" />
                <span className="font-bold text-lg">{todaySchedule.startTime} - {todaySchedule.endTime}</span>
              </div>
            )
          ) : (
            <span className="text-muted-foreground">No schedule set</span>
          )}
        </div>

        {/* Next Shift */}
        {nextShift && (
          <div className="text-sm">
            <p className="text-muted-foreground">Next shift:</p>
            <p className="font-medium">{nextShift.day} • {nextShift.time}</p>
          </div>
        )}

        {/* Weekly Overview */}
        <div className="grid grid-cols-7 gap-1">
          {DAYS_OF_WEEK.map((day, idx) => {
            const daySchedule = schedule.find(s => s.dayOfWeek === idx);
            const isToday = idx === today;
            return (
              <div
                key={day}
                className={`text-center p-1 rounded text-xs ${isToday ? 'bg-primary text-primary-foreground' : daySchedule?.isOff ? 'bg-muted' : daySchedule ? 'bg-green-100 dark:bg-green-900/30' : 'bg-muted/50'}`}
              >
                <p className="font-medium">{day.slice(0, 1)}</p>
                {daySchedule && !daySchedule.isOff && (
                  <p className="text-[10px] opacity-80">{daySchedule.startTime.slice(0, 5)}</p>
                )}
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeePerformanceWidget() {
  const { data: apiPerformance, isLoading } = useQuery<PerformanceMetrics>({
    queryKey: ["/api/teams/my-performance"],
  });

  const hasData = !!apiPerformance && (apiPerformance.totalShifts > 0 || apiPerformance.weeklyActual > 0);
  const metrics = apiPerformance;
  const targetProgress = metrics && metrics.weeklyTarget > 0 ? Math.min((metrics.weeklyActual / metrics.weeklyTarget) * 100, 100) : 0;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="h-4 w-4" />
          My Performance
        </CardTitle>
        <CardDescription>This week's metrics</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : !hasData ? (
          <div className="flex flex-col items-center justify-center py-8 text-center gap-2">
            <BarChart3 className="h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm font-medium text-muted-foreground">No shifts recorded yet</p>
            <p className="text-xs text-muted-foreground">Your performance data will appear here once you complete your first shift.</p>
          </div>
        ) : (
          <>
            {/* Weekly Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1">
                  <Target className="h-4 w-4" />
                  Weekly Target
                </span>
                <span className="font-medium">{metrics!.weeklyActual}h / {metrics!.weeklyTarget}h</span>
              </div>
              <Progress value={targetProgress} className="h-2" />
            </div>

            <Separator />

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.ordersProcessed}</p>
                <p className="text-xs text-muted-foreground">Orders This Week</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.avgOrderTime > 0 ? `${metrics!.avgOrderTime}m` : '—'}</p>
                <p className="text-xs text-muted-foreground">Avg Completion</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.attendance}%</p>
                <p className="text-xs text-muted-foreground">Attendance</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.totalShifts}</p>
                <p className="text-xs text-muted-foreground">Total Shifts</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.totalHours}h</p>
                <p className="text-xs text-muted-foreground">Total Hours</p>
              </div>
              <div className="p-3 bg-muted/50 rounded-lg text-center">
                <p className="text-2xl font-bold">{metrics!.customerRating > 0 ? metrics!.customerRating.toFixed(1) : '—'}</p>
                <p className="text-xs text-muted-foreground">Rating</p>
              </div>
            </div>

            {/* Achievement Badge */}
            {metrics!.attendance >= 90 && metrics!.totalShifts > 0 && (
              <div className="flex items-center gap-2 p-2 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg border border-yellow-200">
                <Award className="h-5 w-5 text-yellow-600" />
                <div>
                  <p className="text-sm font-medium">Great Attendance!</p>
                  <p className="text-xs text-muted-foreground">Keep up the great work</p>
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function EmployeeQuickActions({ permissions = [], posRole }: { permissions?: string[]; posRole?: string }) {
  // permissions array is pre-resolved by the parent using both capabilities and posRole;
  // use it as the single source of truth here.
  const inventoryAllowed = permissions.includes('inventory');
  const { toast } = useToast();
  const [showTimeOffDialog, setShowTimeOffDialog] = useState(false);
  const [timeOffStartDate, setTimeOffStartDate] = useState("");
  const [timeOffEndDate, setTimeOffEndDate] = useState("");
  const [timeOffReason, setTimeOffReason] = useState("");

  const { data: timeOffData } = useQuery<{ requests: any[]; balances: any[] }>({
    queryKey: ["/api/teams/time-off"],
    queryFn: async () => {
      const res = await fetch("/api/teams/time-off", { credentials: "include" });
      if (!res.ok) return { requests: [], balances: [] };
      const json = await res.json();
      if (Array.isArray(json)) return { requests: json, balances: [] };
      return json;
    },
  });
  const myTimeOffRequests = timeOffData?.requests ?? [];

  const submitTimeOffMutation = useMutation({
    mutationFn: async (data: { startDate: string; endDate: string; reason: string }) => {
      return apiRequest("POST", "/api/teams/time-off", data);
    },
    onSuccess: () => {
      toast({ title: "Time-off request submitted", description: "Your manager will review your request." });
      setShowTimeOffDialog(false);
      setTimeOffStartDate("");
      setTimeOffEndDate("");
      setTimeOffReason("");
      queryClient.invalidateQueries({ queryKey: ["/api/teams/time-off"] });
    },
    onError: () => {
      toast({ title: "Failed to submit request", variant: "destructive" });
    },
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'APPROVED': return <Badge className="bg-green-100 text-green-800">Approved</Badge>;
      case 'DENIED': return <Badge className="bg-red-100 text-red-800">Denied</Badge>;
      case 'CANCELLED': return <Badge className="bg-gray-100 text-gray-800">Cancelled</Badge>;
      default: return <Badge className="bg-yellow-100 text-yellow-800">Pending</Badge>;
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {permissions.includes('orders') && (
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/teams?tab=orders'; }}>
                <TrendingUp className="h-5 w-5" />
                <span className="text-xs">View Orders</span>
              </Button>
            )}
            <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => setShowTimeOffDialog(true)}>
              <Calendar className="h-5 w-5" />
              <span className="text-xs">Request Off</span>
            </Button>
            <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/teams?tab=team'; }}>
              <Clock className="h-5 w-5" />
              <span className="text-xs">Time Sheets</span>
            </Button>
            {inventoryAllowed && (
              <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/teams?tab=inventory'; }}>
                <BarChart3 className="h-5 w-5" />
                <span className="text-xs">Inventory</span>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Dialog open={showTimeOffDialog} onOpenChange={setShowTimeOffDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Request Time Off
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Start Date</Label>
                <Input type="date" value={timeOffStartDate} onChange={(e) => setTimeOffStartDate(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>End Date</Label>
                <Input type="date" value={timeOffEndDate} onChange={(e) => setTimeOffEndDate(e.target.value)} min={timeOffStartDate} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Reason (optional)</Label>
              <Textarea placeholder="Brief reason for your time-off request..." value={timeOffReason} onChange={(e) => setTimeOffReason(e.target.value)} rows={3} />
            </div>

            {myTimeOffRequests.length > 0 && (
              <div className="border-t pt-3">
                <p className="text-sm font-medium mb-2">Recent Requests</p>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {myTimeOffRequests.slice(0, 5).map((req: any) => (
                    <div key={req.id} className="flex items-center justify-between text-sm p-2 bg-muted/50 rounded">
                      <span>{req.startDate} — {req.endDate}</span>
                      {getStatusBadge(req.status)}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTimeOffDialog(false)}>Cancel</Button>
            <Button
              onClick={() => submitTimeOffMutation.mutate({ startDate: timeOffStartDate, endDate: timeOffEndDate, reason: timeOffReason })}
              disabled={!timeOffStartDate || !timeOffEndDate || submitTimeOffMutation.isPending}
            >
              {submitTimeOffMutation.isPending ? "Submitting..." : "Submit Request"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface StaffRecord {
  id: number;
  businessId: number;
  name: string;
  weeklySchedule: Array<{ dayOfWeek: number; startTime: string; endTime: string; isOff: boolean }> | null;
}

interface StaffBooking {
  id: number;
  startTime: string;
  endTime: string;
  status: string;
  serviceName: string | null;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
}

export function EmployeeMyBookingsWidget() {
  const { toast } = useToast();
  const [showScanner, setShowScanner] = useState(false);
  const [scannedBookingId, setScannedBookingId] = useState<number | null>(null);
  const [scannedBooking, setScannedBooking] = useState<StaffBooking | null>(null);
  const [scanError, setScanError] = useState("");
  const [isUnavailableToday, setIsUnavailableToday] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const scannedRef = useRef(false);
  const [isScanning, setIsScanning] = useState(false);

  const { data: staffRecord } = useQuery<StaffRecord | null>({
    queryKey: ["/api/teams/my-staff-record"],
    queryFn: async () => {
      const res = await fetch('/api/teams/my-staff-record', { credentials: 'include' });
      if (!res.ok) return null;
      return res.json();
    },
  });

  const { data: myBookings = [], refetch: refetchBookings } = useQuery<StaffBooking[]>({
    queryKey: [`/api/staff/${staffRecord?.id}/bookings`],
    queryFn: async () => {
      if (!staffRecord?.id) return [];
      const res = await fetch(`/api/staff/${staffRecord.id}/bookings`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!staffRecord?.id,
  });

  const confirmArrivalMutation = useMutation({
    mutationFn: async (bookingId: number) => {
      const res = await apiRequest("PATCH", `/api/bookings/${bookingId}/confirm-arrival`, {});
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Arrival confirmed!" });
      setScannedBookingId(null);
      setScannedBooking(null);
      setShowScanner(false);
      refetchBookings();
    },
    onError: () => toast({ title: "Failed to confirm arrival", variant: "destructive" }),
  });

  const toggleUnavailableMutation = useMutation({
    mutationFn: async (unavailable: boolean) => {
      if (!staffRecord?.id) throw new Error("No staff record");
      const schedule = (staffRecord.weeklySchedule ?? []).map(d => {
        const today = new Date().getDay();
        if (d.dayOfWeek === today) return { ...d, isOff: unavailable };
        return d;
      });
      const res = await apiRequest("PATCH", `/api/staff/${staffRecord.id}`, { weeklySchedule: schedule });
      return res.json();
    },
    onSuccess: (_, unavailable) => {
      setIsUnavailableToday(unavailable);
      queryClient.invalidateQueries({ queryKey: ["/api/teams/my-staff-record"] });
      toast({ title: unavailable ? "Marked as unavailable today" : "Marked as available today" });
    },
  });

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setIsScanning(false);
  }, []);

  const startScanning = useCallback(async () => {
    scannedRef.current = false;
    setScanError("");
    setScannedBookingId(null);
    setScannedBooking(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setIsScanning(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      const scan = () => {
        if (!videoRef.current || !canvasRef.current || scannedRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height);
            if (code?.data) {
              scannedRef.current = true;
              stopCamera();
              const match = code.data.match(/^booking:(\d+)$/);
              if (match) {
                const bId = parseInt(match[1]);
                setScannedBookingId(bId);
                const found = myBookings.find(b => b.id === bId) || null;
                setScannedBooking(found);
              } else {
                setScanError("Invalid QR code — not a booking check-in code");
              }
              return;
            }
          }
        }
        animationRef.current = requestAnimationFrame(scan);
      };
      animationRef.current = requestAnimationFrame(scan);
    } catch {
      setScanError("Camera access denied. Please allow camera permission and try again.");
    }
  }, [myBookings, stopCamera]);

  useEffect(() => {
    if (showScanner) startScanning();
    else stopCamera();
    return () => stopCamera();
  }, [showScanner, startScanning, stopCamera]);

  React.useEffect(() => {
    if (staffRecord?.weeklySchedule) {
      const today = new Date().getDay();
      const todayEntry = staffRecord.weeklySchedule.find(d => d.dayOfWeek === today);
      setIsUnavailableToday(todayEntry?.isOff ?? false);
    }
  }, [staffRecord]);

  if (!staffRecord) return null;

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED': return 'bg-green-100 text-green-800';
      case 'CANCELLED': return 'bg-red-100 text-red-800';
      default: return 'bg-yellow-100 text-yellow-800';
    }
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              My Bookings
            </CardTitle>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => toggleUnavailableMutation.mutate(!isUnavailableToday)}
                disabled={toggleUnavailableMutation.isPending}
                className={`flex items-center gap-1.5 text-xs px-2 py-1 rounded-full border transition-colors ${
                  isUnavailableToday
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-green-50 text-green-700 border-green-200"
                }`}
              >
                {isUnavailableToday ? <ToggleRight className="h-3.5 w-3.5" /> : <ToggleLeft className="h-3.5 w-3.5" />}
                {isUnavailableToday ? "Unavailable today" : "Available today"}
              </button>
            </div>
          </div>
          <CardDescription>Your upcoming appointments</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {myBookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center gap-2">
              <BookOpen className="h-10 w-10 text-muted-foreground/40" />
              <p className="text-sm text-muted-foreground">No upcoming appointments</p>
            </div>
          ) : (
            <div className="space-y-2">
              {myBookings.map(b => (
                <div key={b.id} className="p-3 border rounded-lg space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium">{b.serviceName || "Appointment"}</p>
                    <Badge className={`text-xs ${getStatusColor(b.status)}`} variant="outline">
                      {b.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {format(new Date(b.startTime), "EEE, MMM d · h:mm a")}
                    {b.endTime && ` – ${format(new Date(b.endTime), "h:mm a")}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    <UserIcon className="h-3 w-3 inline mr-1" />
                    {b.fullName.split(' ')[0]}
                  </p>
                </div>
              ))}
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            className="w-full gap-2 mt-2"
            onClick={() => setShowScanner(true)}
          >
            <Camera className="h-4 w-4" />
            Scan Check-in QR
          </Button>
        </CardContent>
      </Card>

      {/* QR Scanner Dialog */}
      <Dialog open={showScanner} onOpenChange={(open) => { if (!open) { setShowScanner(false); stopCamera(); setScannedBookingId(null); setScannedBooking(null); setScanError(""); } }}>
        <DialogContent className="max-w-sm p-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Camera className="h-5 w-5" />
              Scan Customer QR Code
            </DialogTitle>
          </DialogHeader>

          {!scannedBookingId && !scanError && (
            <div className="space-y-3">
              <div className="relative rounded-lg overflow-hidden bg-black aspect-square">
                <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
                <canvas ref={canvasRef} className="hidden" />
                {!isScanning && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-white text-sm">Starting camera...</div>
                  </div>
                )}
              </div>
              <p className="text-xs text-center text-muted-foreground">Point at the customer's booking QR code</p>
            </div>
          )}

          {scanError && (
            <div className="space-y-3">
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-center">
                <p className="text-sm text-red-700">{scanError}</p>
              </div>
              <Button variant="outline" className="w-full" onClick={() => { setScanError(""); setShowScanner(false); setTimeout(() => setShowScanner(true), 100); }}>
                Try Again
              </Button>
            </div>
          )}

          {scannedBookingId && (
            <div className="space-y-4">
              {scannedBooking ? (
                <>
                  <div className="p-4 bg-muted/50 rounded-lg space-y-2">
                    <p className="text-xs text-muted-foreground">Booking #{scannedBookingId}</p>
                    <p className="font-semibold">{scannedBooking.serviceName || "Appointment"}</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(scannedBooking.startTime), "MMMM d, yyyy · h:mm a")}
                    </p>
                    <div className="border-t pt-2 mt-2 space-y-1">
                      <p className="text-sm font-medium">{scannedBooking.fullName}</p>
                      <p className="text-xs text-muted-foreground">{scannedBooking.phone}</p>
                      {scannedBooking.email && <p className="text-xs text-muted-foreground">{scannedBooking.email}</p>}
                      {scannedBooking.notes && <p className="text-xs text-muted-foreground italic">"{scannedBooking.notes}"</p>}
                    </div>
                  </div>
                  <Button
                    className="w-full gap-2 bg-green-600 hover:bg-green-700"
                    onClick={() => confirmArrivalMutation.mutate(scannedBookingId)}
                    disabled={confirmArrivalMutation.isPending}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {confirmArrivalMutation.isPending ? "Confirming..." : "Confirm Arrival"}
                  </Button>
                </>
              ) : (
                <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-center space-y-2">
                  <p className="text-sm font-medium">Booking #{scannedBookingId}</p>
                  <p className="text-xs text-muted-foreground">This booking isn't assigned to you. Contact your manager.</p>
                </div>
              )}
              <Button variant="outline" className="w-full" onClick={() => { setScannedBookingId(null); setScannedBooking(null); setScanError(""); setShowScanner(false); setTimeout(() => setShowScanner(true), 100); }}>
                Scan Again
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function EmployeeDashboardSection({ posRole }: { posRole?: string }) {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">My Dashboard</h2>
        <p className="text-muted-foreground">Your work overview and schedule</p>
      </div>
      
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <EmployeeClockWidget />
        <EmployeeScheduleWidget />
        <EmployeePerformanceWidget />
      </div>

      <EmployeeMyBookingsWidget />

      <EmployeeQuickActions permissions={['orders']} posRole={posRole} />
    </div>
  );
}
