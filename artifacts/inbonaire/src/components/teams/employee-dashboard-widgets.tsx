import * as React from "react";
import { useState, useEffect } from "react";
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
  X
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

  const { data: myTimeOffRequests = [] } = useQuery<any[]>({
    queryKey: ["/api/teams/time-off"],
  });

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

      <EmployeeQuickActions permissions={['orders']} posRole={posRole} />
    </div>
  );
}
