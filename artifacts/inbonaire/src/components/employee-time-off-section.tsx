import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Calendar, Plus, Clock, CheckCircle, XCircle, AlertCircle, Building2,
  Sun, AlertTriangle, ChevronDown, ChevronUp, Briefcase, BookOpen,
  CalendarDays, DollarSign, Ban, Users, Palmtree, Coffee, LogIn, LogOut as LogOutIcon,
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

type Employment = {
  employeeId: number;
  businessId: number;
  businessName: string;
  businessIsOnVacation?: boolean;
  position: string | null;
  annualLeaveAllowance: number | null;
  annualLeaveAllowanceHours: number | null;
  leaveYearStart: string;
  leaveUsed: number;
  leaveRemaining: number | null;
  paidUsed: number;
  unpaidUsed: number;
  paidRemaining: number | null;
  paidUsedHours: number;
  unpaidUsedHours: number;
  paidRemainingHours: number | null;
};

type TimeOffRequest = {
  id: number;
  employeeId: number;
  businessId: number;
  startDate: string;
  endDate: string;
  reason: string | null;
  leaveType: "PAID" | "UNPAID";
  status: "PENDING" | "APPROVED" | "DENIED" | "CANCELLED";
  reviewNote: string | null;
  createdAt: string | null;
};

type LeaveBalance = {
  employeeId: number;
  annualLeaveAllowance: number | null;
  annualLeaveAllowanceHours: number | null;
  leaveYearStart: string;
  leaveUsed: number;
  leaveRemaining: number | null;
  paidUsed: number;
  unpaidUsed: number;
  paidRemaining: number | null;
  paidUsedHours: number;
  unpaidUsedHours: number;
  paidRemainingHours: number | null;
};

type ScheduleEntry = {
  id: number;
  employeeId: number;
  businessId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
};

type StaffRecord = {
  id: number;
  name: string;
  businessId: number;
};

type WorkBooking = {
  id: number;
  startTime: string;
  endTime: string;
  status: string;
  serviceName?: string;
  customerName?: string;
  fullName?: string;
};

type ClockStatusSession = {
  id: number;
  businessId: number;
  businessName: string;
  businessType?: string;
  employeeId: number;
  position?: string;
  clockInTime: string;
  isOnBreak: boolean;
  breakStartTime: string | null;
  totalBreakMinutes: number;
};

type ClockStatus = {
  clockedIn: boolean;
  session: ClockStatusSession | null;
};

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function statusBadge(status: TimeOffRequest["status"]) {
  if (status === "APPROVED")
    return (
      <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100 gap-1">
        <CheckCircle className="h-3 w-3" />
        Approved
      </Badge>
    );
  if (status === "DENIED")
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="h-3 w-3" />
        Denied
      </Badge>
    );
  if (status === "CANCELLED")
    return (
      <Badge variant="secondary" className="gap-1">
        <AlertTriangle className="h-3 w-3" />
        Cancelled
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1">
      <AlertCircle className="h-3 w-3" />
      Pending
    </Badge>
  );
}

function formatDate(d: string) {
  try {
    return new Date(d + "T00:00:00").toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

function formatTime(t: string) {
  if (!t) return t;
  try {
    const [h, m] = t.split(":");
    const date = new Date();
    date.setHours(parseInt(h), parseInt(m));
    return date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  } catch {
    return t;
  }
}

function formatElapsed(fromIso: string | null | undefined): string {
  if (!fromIso) return "";
  const diffMs = Date.now() - new Date(fromIso).getTime();
  if (diffMs < 0) return "";
  const totalMins = Math.floor(diffMs / 60000);
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function ClockStatusPill({ emp, clockStatus, now }: { emp: Employment; clockStatus: ClockStatus | undefined; now: number }) {
  const session = clockStatus?.session;
  const isCurrentBusiness = session?.businessId === emp.businessId;

  if (emp.businessIsOnVacation) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200">
        <Palmtree className="h-3 w-3" />
        Business on Vacation
      </span>
    );
  }

  if (isCurrentBusiness && session?.isOnBreak) {
    const elapsed = formatElapsed(session.breakStartTime);
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-orange-50 text-orange-700 border border-orange-200">
        <Coffee className="h-3 w-3" />
        On Break{elapsed ? ` · ${elapsed}` : ""}
      </span>
    );
  }

  if (isCurrentBusiness && clockStatus?.clockedIn) {
    const elapsed = formatElapsed(session?.clockInTime);
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-50 text-green-700 border border-green-200">
        <LogIn className="h-3 w-3" />
        Clocked In{elapsed ? ` · ${elapsed}` : ""}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border">
      <LogOutIcon className="h-3 w-3" />
      Clocked Out
    </span>
  );
}

export function EmployeeTimeOffSection() {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [leaveType, setLeaveType] = useState<"PAID" | "UNPAID">("PAID");
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"leave" | "schedule" | "bookings">("leave");
  // Live ticker — updates every 60s so elapsed time stays fresh without a refetch
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const { data: employments = [], isLoading: employmentsLoading, isError: employmentsError, refetch: refetchEmployments } = useQuery<Employment[]>({
    queryKey: ["/api/teams/my-employments"],
    queryFn: async () => {
      const res = await fetch("/api/teams/my-employments", { credentials: "include" });
      if (res.status === 403 || res.status === 401) return [];
      if (!res.ok) throw new Error(`Failed to load work data (${res.status})`);
      return res.json();
    },
    retry: 1,
  });

  const { data: clockStatus } = useQuery<ClockStatus>({
    queryKey: ["/api/teams/clock-status"],
    queryFn: async () => {
      const res = await fetch("/api/teams/clock-status", { credentials: "include" });
      if (!res.ok) return { clockedIn: false, session: null };
      return res.json();
    },
    enabled: employments.length > 0,
    refetchInterval: 60_000,
    retry: false,
  });

  const { data: timeOffData, isLoading: requestsLoading } = useQuery<{ requests: TimeOffRequest[]; balances: LeaveBalance[] }>({
    queryKey: ["/api/teams/time-off"],
    queryFn: async () => {
      const res = await fetch("/api/teams/time-off", { credentials: "include" });
      if (res.status === 403 || res.status === 401) return { requests: [], balances: [] };
      if (!res.ok) return { requests: [], balances: [] };
      const json = await res.json();
      if (Array.isArray(json)) return { requests: json, balances: [] };
      return json as { requests: TimeOffRequest[]; balances: LeaveBalance[] };
    },
    enabled: employments.length > 0,
    retry: false,
  });

  const { data: scheduleEntries = [] } = useQuery<ScheduleEntry[]>({
    queryKey: ["/api/teams/my-schedule"],
    queryFn: async () => {
      const res = await fetch("/api/teams/my-schedule", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: employments.length > 0 && open,
    retry: false,
  });

  const { data: staffRecord } = useQuery<StaffRecord | null>({
    queryKey: ["/api/teams/my-staff-record"],
    queryFn: async () => {
      const res = await fetch("/api/teams/my-staff-record", { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: employments.length > 0 && open,
    retry: false,
  });

  const { data: workBookings = [] } = useQuery<WorkBooking[]>({
    queryKey: ["/api/staff", staffRecord?.id, "bookings"],
    queryFn: async () => {
      if (!staffRecord?.id) return [];
      const res = await fetch(`/api/staff/${staffRecord.id}/bookings`, { credentials: "include" });
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : data.bookings ?? [];
    },
    enabled: !!staffRecord?.id && open,
    retry: false,
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = {
        startDate,
        endDate,
        reason: reason || null,
        leaveType,
      };
      if (employments.length > 1 && selectedBusinessId) {
        body.businessId = parseInt(selectedBusinessId);
      }
      const res = await apiRequest("POST", "/api/teams/time-off", body);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit request");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/time-off"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/my-employments"] });
      toast({ title: "Time-off request submitted", description: "Your manager will review it shortly." });
      setShowForm(false);
      setStartDate("");
      setEndDate("");
      setReason("");
      setLeaveType("PAID");
      setSelectedBusinessId("");
    },
    onError: (err: Error) => {
      toast({ title: "Could not submit request", description: err.message, variant: "destructive" });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (requestId: number) => {
      const res = await apiRequest("PATCH", `/api/teams/time-off/${requestId}/cancel`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to cancel request");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/time-off"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/my-employments"] });
      toast({ title: "Request cancelled", description: "Your pending time-off request has been withdrawn." });
    },
    onError: (err: Error) => {
      toast({ title: "Could not cancel request", description: err.message, variant: "destructive" });
    },
  });

  if (employmentsLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
        </CardHeader>
      </Card>
    );
  }
  if (employmentsError) {
    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-red-700">
            <Briefcase className="h-4 w-4 shrink-0" />
            <p className="text-sm">Couldn't load your work info.</p>
          </div>
          <Button size="sm" variant="outline" className="shrink-0 text-xs border-red-300 text-red-700 hover:bg-red-100" onClick={() => refetchEmployments()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }
  if (employments.length === 0) return null;

  const today = new Date().toISOString().split("T")[0];
  const todayDow = new Date().getDay();

  const requests = timeOffData?.requests ?? [];
  const balances = timeOffData?.balances ?? [];
  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  const businessNameById = (bid: number) =>
    employments.find((e) => e.businessId === bid)?.businessName || `Business #${bid}`;

  const todaySchedule = scheduleEntries.find(s => s.dayOfWeek === todayDow && !s.isOff);
  const upcomingSchedule = [...Array(7)].map((_, i) => {
    const dow = (todayDow + i + 1) % 7;
    return scheduleEntries.find(s => s.dayOfWeek === dow && !s.isOff);
  }).filter(Boolean).slice(0, 3) as ScheduleEntry[];

  const upcomingBookings = workBookings
    .filter(b => b.status !== "CANCELLED" && b.status !== "COMPLETED" && new Date(b.startTime) > new Date())
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
    .slice(0, 5);

  return (
    <>
      <Collapsible open={open} onOpenChange={setOpen}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors rounded-t-lg">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-green-100 flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-green-600" />
                  </div>
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      My Work
                      {pendingCount > 0 && (
                        <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">
                          {pendingCount} pending
                        </Badge>
                      )}
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      {employments.map(e => e.businessName).join(" · ")}
                      {todaySchedule && ` · Today: ${formatTime(todaySchedule.startTime)}–${formatTime(todaySchedule.endTime)}`}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="pt-0 space-y-5">
              {/* Tab strip */}
              <div className="flex gap-1 border-b">
                {(["leave", "schedule", "bookings"] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors ${
                      activeTab === tab
                        ? "border-green-600 text-green-700"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {tab === "leave" ? "Leave" : tab === "schedule" ? "Schedule" : "Bookings"}
                  </button>
                ))}
              </div>

              {/* ─── LEAVE TAB ─── */}
              {activeTab === "leave" && (
                <div className="space-y-4">
                  {/* Per-employer balance cards */}
                  {balances.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {balances.map(bal => {
                        const emp = employments.find(e => e.employeeId === bal.employeeId);
                        const hasAllowance = bal.annualLeaveAllowance !== null;
                        return (
                          <div key={bal.employeeId} className="border rounded-lg p-4 bg-muted/20 space-y-3">
                            {/* Business name + position + status pill */}
                            <div className="flex items-start justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 min-w-0">
                                <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                                <span className="text-sm font-semibold truncate">{emp?.businessName || `Business #${bal.employeeId}`}</span>
                                {emp?.position && <Badge variant="secondary" className="text-xs shrink-0">{emp.position}</Badge>}
                              </div>
                              {emp && (
                                <ClockStatusPill emp={emp} clockStatus={clockStatus} now={now} />
                              )}
                            </div>

                            {/* Paid leave */}
                            <div>
                              <div className="flex items-center gap-1.5 mb-2">
                                <DollarSign className="h-3.5 w-3.5 text-green-600" />
                                <span className="text-xs font-medium text-green-700">Paid Leave</span>
                              </div>
                              {hasAllowance ? (
                                <div className="grid grid-cols-3 gap-2 text-center">
                                  <div className="bg-white rounded-md p-2 border">
                                    <p className="text-lg font-bold">{bal.annualLeaveAllowance}</p>
                                    <p className="text-xs text-muted-foreground">Allowance</p>
                                    <p className="text-xs text-muted-foreground/70">days/yr</p>
                                    {bal.annualLeaveAllowanceHours !== null && (
                                      <p className="text-[10px] text-muted-foreground/60 mt-0.5">{bal.annualLeaveAllowanceHours} hrs</p>
                                    )}
                                  </div>
                                  <div className="bg-white rounded-md p-2 border">
                                    <p className="text-lg font-bold text-blue-600">{bal.paidUsed ?? bal.leaveUsed}</p>
                                    <p className="text-xs text-muted-foreground">Used</p>
                                    <p className="text-xs text-muted-foreground/70">days</p>
                                    {(bal.paidUsedHours ?? 0) > 0 && (
                                      <p className="text-[10px] text-blue-500/70 mt-0.5">{Math.round(bal.paidUsedHours)} hrs</p>
                                    )}
                                  </div>
                                  <div className="bg-white rounded-md p-2 border">
                                    <p className={`text-lg font-bold ${(bal.paidRemaining ?? bal.leaveRemaining ?? 0) <= 0 ? "text-red-600" : "text-green-600"}`}>
                                      {bal.paidRemaining ?? bal.leaveRemaining}
                                    </p>
                                    <p className="text-xs text-muted-foreground">Left</p>
                                    <p className="text-xs text-muted-foreground/70">days</p>
                                    {bal.paidRemainingHours !== null && (
                                      <p className={`text-[10px] mt-0.5 ${(bal.paidRemainingHours ?? 0) <= 0 ? "text-red-500/70" : "text-green-600/70"}`}>
                                        {Math.round(bal.paidRemainingHours)} hrs
                                      </p>
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <p className="text-xs text-muted-foreground italic">No paid leave allowance set by manager yet.</p>
                              )}
                            </div>

                            {/* Unpaid leave */}
                            {(bal.unpaidUsed ?? 0) > 0 && (
                              <div>
                                <div className="flex items-center gap-1.5 mb-1">
                                  <Ban className="h-3.5 w-3.5 text-orange-500" />
                                  <span className="text-xs font-medium text-orange-600">Unpaid Leave Taken</span>
                                </div>
                                <div className="flex items-center gap-2 bg-orange-50 border border-orange-100 rounded-md px-3 py-2">
                                  <span className="text-sm font-bold text-orange-700">{bal.unpaidUsed}</span>
                                  <span className="text-xs text-orange-600">days of unpaid leave approved this year</span>
                                  {(bal.unpaidUsedHours ?? 0) > 0 && (
                                    <span className="text-[10px] text-orange-500/70 ml-1">({Math.round(bal.unpaidUsedHours)} hrs)</span>
                                  )}
                                </div>
                              </div>
                            )}

                            <p className="text-xs text-muted-foreground">
                              Leave year from {bal.leaveYearStart}
                              {(bal.paidUsedHours ?? 0) > 0 && " · Hours based on your work schedule"}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* When balances haven't loaded yet but we have employments, show per-employer status pills */}
                  {balances.length === 0 && employments.length > 0 && !requestsLoading && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {employments.map(emp => (
                        <div key={emp.employeeId} className="border rounded-lg p-4 bg-muted/20 space-y-2">
                          <div className="flex items-start justify-between gap-2 flex-wrap">
                            <div className="flex items-center gap-2 min-w-0">
                              <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
                              <span className="text-sm font-semibold truncate">{emp.businessName}</span>
                              {emp.position && <Badge variant="secondary" className="text-xs shrink-0">{emp.position}</Badge>}
                            </div>
                            <ClockStatusPill emp={emp} clockStatus={clockStatus} now={now} />
                          </div>
                          <p className="text-xs text-muted-foreground italic">No leave allowance set by manager yet.</p>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Time-off requests list */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm font-semibold flex items-center gap-1.5">
                        <CalendarDays className="h-4 w-4" />
                        My Requests
                      </h4>
                      <Button size="sm" variant="outline" className="h-7 text-xs gap-1" onClick={() => setShowForm(true)}>
                        <Plus className="h-3.5 w-3.5" />
                        New
                      </Button>
                    </div>

                    {requestsLoading ? (
                      <p className="text-muted-foreground text-sm text-center py-4">Loading…</p>
                    ) : requests.length === 0 ? (
                      <div className="text-center py-8 border rounded-lg bg-muted/10">
                        <Clock className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                        <p className="text-muted-foreground text-sm">No time-off requests yet.</p>
                        <Button variant="outline" size="sm" className="mt-3 text-xs" onClick={() => setShowForm(true)}>
                          Submit your first request
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {requests.map(req => (
                          <div key={req.id} className="border rounded-lg p-3 space-y-1.5 hover:bg-muted/20 transition-colors">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 min-w-0">
                                {employments.length > 1 && (
                                  <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                                    <Building2 className="h-3 w-3" />
                                    {businessNameById(req.businessId)}
                                  </div>
                                )}
                                <p className="font-medium text-sm">
                                  {formatDate(req.startDate)}
                                  {req.startDate !== req.endDate && (
                                    <span className="text-muted-foreground"> → {formatDate(req.endDate)}</span>
                                  )}
                                </p>
                                <div className="flex items-center gap-2 mt-0.5">
                                  {req.leaveType === "UNPAID" ? (
                                    <Badge variant="outline" className="text-xs h-4 px-1.5 text-orange-600 border-orange-300">Unpaid</Badge>
                                  ) : (
                                    <Badge variant="outline" className="text-xs h-4 px-1.5 text-green-600 border-green-300">Paid</Badge>
                                  )}
                                  {req.reason && <p className="text-xs text-muted-foreground truncate">{req.reason}</p>}
                                </div>
                              </div>
                              {statusBadge(req.status)}
                            </div>
                            {req.reviewNote && (
                              <div className={`rounded-md px-2.5 py-1.5 text-xs border-l-2 ${
                                req.status === "APPROVED"
                                  ? "bg-green-50 border-green-400 text-green-800"
                                  : req.status === "DENIED"
                                  ? "bg-red-50 border-red-400 text-red-800"
                                  : "bg-muted border-muted-foreground/30"
                              }`}>
                                <span className="font-medium">Manager: </span>{req.reviewNote}
                              </div>
                            )}
                            {req.status === "PENDING" && (
                              <div className="flex justify-end">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                  disabled={cancelMutation.isPending}
                                  onClick={() => {
                                    if (confirm("Cancel this pending time-off request?")) {
                                      cancelMutation.mutate(req.id);
                                    }
                                  }}
                                >
                                  Cancel request
                                </Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ─── SCHEDULE TAB ─── */}
              {activeTab === "schedule" && (
                <div className="space-y-4">
                  {/* Today */}
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-green-600 text-white px-4 py-2 text-sm font-semibold flex items-center gap-2">
                      <Sun className="h-4 w-4" />
                      Today — {DAY_NAMES[todayDow]}
                    </div>
                    <div className="p-4">
                      {todaySchedule ? (
                        <div className="flex items-center gap-3">
                          <Clock className="h-5 w-5 text-green-600" />
                          <div>
                            <p className="font-semibold">{formatTime(todaySchedule.startTime)} – {formatTime(todaySchedule.endTime)}</p>
                            <p className="text-xs text-muted-foreground">Working today</p>
                          </div>
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">You are off today.</p>
                      )}
                    </div>
                  </div>

                  {/* Weekly overview */}
                  <div>
                    <h4 className="text-sm font-semibold mb-2 text-muted-foreground">This Week</h4>
                    <div className="grid grid-cols-7 gap-1">
                      {[...Array(7)].map((_, dow) => {
                        const entry = scheduleEntries.find(s => s.dayOfWeek === dow);
                        const isToday = dow === todayDow;
                        return (
                          <div
                            key={dow}
                            className={`rounded-lg p-2 text-center text-xs border ${
                              isToday ? "border-green-400 bg-green-50" :
                              entry && !entry.isOff ? "border-border bg-muted/20" : "border-dashed border-muted-foreground/30 opacity-60"
                            }`}
                          >
                            <p className={`font-semibold ${isToday ? "text-green-700" : "text-foreground"}`}>{DAY_SHORT[dow]}</p>
                            {entry && !entry.isOff ? (
                              <p className="text-muted-foreground mt-0.5 leading-tight">
                                {formatTime(entry.startTime)}<br />{formatTime(entry.endTime)}
                              </p>
                            ) : (
                              <p className="text-muted-foreground/50 mt-0.5">Off</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Upcoming working days */}
                  {upcomingSchedule.length > 0 && (
                    <div>
                      <h4 className="text-sm font-semibold mb-2 text-muted-foreground">Coming Up</h4>
                      <div className="space-y-2">
                        {upcomingSchedule.map((entry, i) => (
                          <div key={i} className="flex items-center justify-between border rounded-lg px-3 py-2">
                            <span className="text-sm font-medium">{DAY_NAMES[entry.dayOfWeek]}</span>
                            <span className="text-sm text-muted-foreground">
                              {formatTime(entry.startTime)} – {formatTime(entry.endTime)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {scheduleEntries.length === 0 && (
                    <div className="text-center py-8 border rounded-lg bg-muted/10">
                      <CalendarDays className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No schedule set yet. Ask your manager to set up your shifts.</p>
                    </div>
                  )}

                  <div className="pt-4 border-t">
                    <Button
                      className="w-full gap-2 bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => setShowForm(true)}
                    >
                      <Plus className="h-4 w-4" />
                      Request Leave
                    </Button>
                  </div>
                </div>
              )}

              {/* ─── BOOKINGS TAB ─── */}
              {activeTab === "bookings" && (
                <div className="space-y-3">
                  {upcomingBookings.length === 0 ? (
                    <div className="text-center py-8 border rounded-lg bg-muted/10">
                      <BookOpen className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No upcoming customer bookings assigned to you.</p>
                    </div>
                  ) : (
                    upcomingBookings.map(booking => (
                      <div key={booking.id} className="border rounded-lg p-3 space-y-1">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="text-sm font-medium">{booking.serviceName || "Appointment"}</p>
                            <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                              <Users className="h-3 w-3" />
                              {booking.customerName || booking.fullName || "Customer"}
                            </p>
                          </div>
                          <Badge variant="secondary" className="text-xs capitalize">{booking.status?.toLowerCase()}</Badge>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Clock className="h-3 w-3" />
                          {new Date(booking.startTime).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                          {" at "}
                          {new Date(booking.startTime).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                          {booking.endTime && ` – ${new Date(booking.endTime).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}`}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Request Time Off Dialog */}
      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-green-600" />
              Request Time Off
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {employments.length > 1 && (
              <div className="space-y-1.5">
                <Label>Business</Label>
                <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a business…" />
                  </SelectTrigger>
                  <SelectContent>
                    {employments.map(e => (
                      <SelectItem key={e.businessId} value={String(e.businessId)}>
                        {e.businessName}{e.position ? ` — ${e.position}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Leave Type</Label>
              <Select value={leaveType} onValueChange={(v) => setLeaveType(v as "PAID" | "UNPAID")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="PAID">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-3.5 w-3.5 text-green-600" />
                      Paid leave (deducted from allowance)
                    </div>
                  </SelectItem>
                  <SelectItem value="UNPAID">
                    <div className="flex items-center gap-2">
                      <Ban className="h-3.5 w-3.5 text-orange-500" />
                      Unpaid leave (no pay during absence)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="start-date">Start date</Label>
                <Input
                  id="start-date"
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end-date">End date</Label>
                <Input
                  id="end-date"
                  type="date"
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason (optional)</Label>
              <Textarea
                id="reason"
                placeholder="e.g. Family event, medical appointment…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                disabled={
                  !startDate ||
                  !endDate ||
                  (employments.length > 1 && !selectedBusinessId) ||
                  submitMutation.isPending
                }
                onClick={() => submitMutation.mutate()}
              >
                {submitMutation.isPending ? "Submitting…" : "Submit Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
