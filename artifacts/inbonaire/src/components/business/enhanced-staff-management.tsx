import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import { UserSearchInput, SearchUser } from "@/components/business/user-search-input";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useWebSocket } from "@/hooks/use-websocket";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { format, formatDistanceToNow, addDays, startOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isToday } from "date-fns";
import { 
  Clock, 
  Users, 
  QrCode, 
  Calendar, 
  Plus, 
  Check, 
  X,
  LogIn,
  LogOut,
  Lock,
  Unlock,
  RefreshCw,
  Trash2,
  Edit,
  User as UserIcon,
  ChevronLeft,
  ChevronRight,
  Star,
  Coffee,
  Timer,
  AlertCircle,
  Shield,
  Eye,
  TrendingUp,
  BarChart3,
  Phone,
  Mail,
  Undo2,
  FileDown,
  DollarSign,
  Wallet,
  Split,
  Sun
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { isBusinessPro } from "@/lib/subscription";
import { UpgradeRequiredAlert } from "@/components/upgrade-required-alert";

interface Employee {
  id: number;
  businessId: number;
  userId: number;
  position: string;
  hourlyRate: string | null;
  status: string;
  notes: string | null;
  hireDate: string;
  annualLeaveAllowance: number | null;
  annualLeaveAllowanceHours: number | null;
  leaveYearStart: string | null;
  createdAt: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    profilePicture: string | null;
    email?: string;
    phone?: string;
  } | null;
  performance?: PerformanceMetrics;
  permissions?: string[];
}

interface PerformanceMetrics {
  ordersProcessed: number;
  avgOrderTime: number;
  customerRating: number;
  attendance: number;
}

interface TimeRecord {
  id: number;
  employeeId: number;
  businessId: number;
  recordType: string;
  timestamp: string;
  notes: string | null;
  employee: {
    id: number;
    position: string;
    userName: string;
  } | null;
}

interface Schedule {
  id: number;
  employeeId: number;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
}

interface ShiftTemplate {
  id: string;
  name: string;
  startTime: string;
  endTime: string;
  color: string;
}

interface ClockStatus {
  employeeId: number;
  status: 'active' | 'inactive' | 'break' | 'lunch';
  clockInTime?: string;
  lastAction?: string;
}

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SHORT_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const SHIFT_TEMPLATES: ShiftTemplate[] = [
  { id: "morning", name: "Morning Shift", startTime: "07:00", endTime: "15:00", color: "#9333ea" },
  { id: "mid", name: "Mid Shift", startTime: "11:00", endTime: "19:00", color: "#2563eb" },
  { id: "evening", name: "Evening Shift", startTime: "16:00", endTime: "00:00", color: "#f97316" },
  { id: "closing", name: "Closing Shift", startTime: "17:00", endTime: "01:00", color: "#ef4444" },
];

const PERMISSIONS = [
  { id: "admin", label: "Admin", icon: Shield },
  { id: "inventory", label: "Inventory", icon: BarChart3 },
  { id: "orders", label: "Orders", icon: Clock },
  { id: "staff", label: "Staff", icon: Users },
  { id: "reports", label: "Reports", icon: TrendingUp },
];

const EDIT_MODE_DURATION = 30 * 60; // 30 minutes in seconds

// Tips Summary Card Component
function TipsSummaryCard() {
  interface TipsData {
    today: string;
    thisWeek: string;
    thisMonth: string;
  }
  interface EmployeeTipsData {
    employeeId: number;
    employeeName: string;
    position: string;
    today: string;
    thisWeek: string;
    thisMonth: string;
  }
  const { t } = useLanguage();
  const [showEmployeeTips, setShowEmployeeTips] = useState(false);
  
  const { data: tipsData, isLoading } = useQuery<TipsData>({
    queryKey: ["/api/business/tips-summary"],
  });
  
  const { data: employeeTips, isLoading: loadingEmployeeTips } = useQuery<EmployeeTipsData[]>({
    queryKey: ["/api/business/employee-tips"],
    enabled: showEmployeeTips,
  });

  const displayData = tipsData || { today: '0.00', thisWeek: '0.00', thisMonth: '0.00' };

  return (
    <Card className="border-green-200 bg-green-50/30">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <Star className="h-4 w-4 text-green-600" />
              {t('staff.tipsSummary', 'Tips Summary')}
            </CardTitle>
            <CardDescription>{t('staff.trackTips', 'Track tips collected from customer orders')}</CardDescription>
          </div>
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => setShowEmployeeTips(!showEmployeeTips)}
          >
            {showEmployeeTips ? t('staff.hide', 'Hide') : t('staff.show', 'Show')} {t('staff.byEmployee', 'By Employee')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex gap-8 animate-pulse">
            <div className="h-10 w-20 bg-muted rounded"></div>
            <div className="h-10 w-20 bg-muted rounded"></div>
            <div className="h-10 w-20 bg-muted rounded"></div>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-8 mb-4">
              <div>
                <p className="text-sm text-muted-foreground">{t('staff.today', 'Today')}</p>
                <p className="text-2xl font-bold text-green-600">${displayData.today}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t('staff.thisWeek', 'This Week')}</p>
                <p className="text-2xl font-bold text-green-600">${displayData.thisWeek}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">{t('staff.thisMonth', 'This Month')}</p>
                <p className="text-2xl font-bold text-green-600">${displayData.thisMonth}</p>
              </div>
            </div>
            
            {showEmployeeTips && (
              <div className="border-t pt-4 mt-4">
                <p className="text-sm font-medium mb-3">{t('staff.tipsByEmployee', 'Tips by Employee')}</p>
                {loadingEmployeeTips ? (
                  <div className="text-sm text-muted-foreground">{t('staff.loading', 'Loading...')}</div>
                ) : employeeTips && employeeTips.length > 0 ? (
                  <div className="space-y-2">
                    {employeeTips.map(emp => (
                      <div key={emp.employeeId} className="flex items-center justify-between bg-white rounded-lg p-2 border">
                        <div>
                          <p className="font-medium text-sm">{emp.employeeName}</p>
                          <p className="text-xs text-muted-foreground">{emp.position}</p>
                        </div>
                        <div className="flex gap-4 text-right">
                          <div>
                            <p className="text-xs text-muted-foreground">{t('staff.today', 'Today')}</p>
                            <p className="text-sm font-medium text-green-600">${emp.today}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{t('staff.week', 'Week')}</p>
                            <p className="text-sm font-medium text-green-600">${emp.thisWeek}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground">{t('staff.month', 'Month')}</p>
                            <p className="text-sm font-medium text-green-600">${emp.thisMonth}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t('staff.noEmployeeTipsData', 'No employee tips data available. Tips will appear here as they are allocated to staff.')}</p>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function EnhancedStaffManagement({ businessId, subscriptionType }: { businessId?: number; subscriptionType?: string | null } = {}) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const { subscribe } = useWebSocket();

  // Internal fallback: when subscriptionType is not passed by caller, fetch it from the
  // business account query (already cached in React Query for logged-in business owners).
  const { data: fallbackBusinessData } = useQuery<{ businessAccount: any }>({
    queryKey: ["/api/user/business"],
    enabled: subscriptionType === undefined,
  });
  const effectiveSubscriptionType: string | null | undefined =
    subscriptionType !== undefined
      ? subscriptionType
      : fallbackBusinessData?.businessAccount?.subscriptionType ?? null;

  // Refresh the Time Record Corrections / clock-sessions list when staff clock in or out
  useEffect(() => {
    return subscribe("teams:clock-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/clock-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/time-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/clock-sessions"] });
    });
  }, [subscribe, queryClient]);

  // Refresh both staff lists when another session creates/updates/removes an employee
  useEffect(() => {
    return subscribe("teams:staff-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      if (businessId) {
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/staff`] });
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/employees`] });
      }
    });
  }, [subscribe, queryClient, businessId]);
  
  // Tab state - Clock-In/Out is now the first tab
  const urlSection = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('section')
    : null;
  const initialTab: "clock" | "staff" | "scheduling" | "tips" | "timeoff" | "payroll" =
    urlSection === 'timeoff' ? 'timeoff' :
    urlSection === 'staff' ? 'staff' :
    urlSection === 'scheduling' ? 'scheduling' :
    urlSection === 'tips' ? 'tips' :
    urlSection === 'payroll' ? 'payroll' :
    'clock';
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Edit mode state
  const [isEditMode, setIsEditMode] = useState(false);
  const [editTimeLeft, setEditTimeLeft] = useState(EDIT_MODE_DURATION);
  const [showPasscodeDialog, setShowPasscodeDialog] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState("");
  const [passcodeAttempts, setPasscodeAttempts] = useState(0);
  const [isPasscodeLocked, setIsPasscodeLocked] = useState(false);
  
  // Staff dialog state
  const [selectedStaff, setSelectedStaff] = useState<Employee | null>(null);
  const [showStaffDetails, setShowStaffDetails] = useState(false);
  const [showAddEmployee, setShowAddEmployee] = useState(false);
  const [staffEditMode, setStaffEditMode] = useState(false);
  
  // Scheduling state
  const [calendarView, setCalendarView] = useState<"day" | "week" | "month">("week");
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [showShiftDialog, setShowShiftDialog] = useState(false);
  const [selectedShiftEmployee, setSelectedShiftEmployee] = useState<number | null>(null);
  const [selectedShiftTemplate, setSelectedShiftTemplate] = useState<string>("");

  // Per-request review note inputs (keyed by request id)
  const [reviewNotes, setReviewNotes] = useState<Record<number, string>>({});

  // Time record correction state
  const [showAdjustDialog, setShowAdjustDialog] = useState(false);
  const [adjustingSession, setAdjustingSession] = useState<any>(null);
  const [adjustClockIn, setAdjustClockIn] = useState("");
  const [adjustClockOut, setAdjustClockOut] = useState("");
  const [adjustNotes, setAdjustNotes] = useState("");

  // Payroll state
  const [payrollPeriod, setPayrollPeriod] = useState<"weekly" | "biweekly" | "custom">("biweekly");
  const [payrollStartDate, setPayrollStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 13);
    return d.toISOString().split('T')[0];
  });
  const [payrollEndDate, setPayrollEndDate] = useState(() => new Date().toISOString().split('T')[0]);
  
    
  // New employee form
  const [newEmployeeData, setNewEmployeeData] = useState({
    userId: "",
    position: "",
    hourlyRate: "",
    notes: "",
    annualLeaveAllowance: "",
    annualLeaveAllowanceHours: "",
    leaveYearStart: "",
  });
  const [selectedEmployee, setSelectedEmployee] = useState<SearchUser | null>(null);


  // Queries
  const { data: apiEmployees = [], isLoading: employeesLoading, isError: employeesError } = useQuery<Employee[]>({
    queryKey: ["/api/business/staff"],
  });

  const { data: apiTimeRecords = [], refetch: refetchRecords, isError: recordsError } = useQuery<TimeRecord[]>({
    queryKey: ["/api/business/staff/time-records"],
  });

  const { data: apiSchedules = [] } = useQuery<Schedule[]>({
    queryKey: ["/api/business/staff/schedules"],
  });

  const { data: clockSessions = [], isLoading: sessionsLoading } = useQuery<any[]>({
    queryKey: ["/api/business/staff/clock-sessions"],
    enabled: activeTab === "clock",
  });

  const { data: timeOffData, isLoading: timeOffLoading } = useQuery<{ requests: any[]; employeeSummaries: any[] }>({
    queryKey: ["/api/business/staff/time-off"],
    enabled: activeTab === "timeoff",
  });
  const timeOffRequests = timeOffData?.requests ?? [];
  const employeeSummaries = timeOffData?.employeeSummaries ?? [];

  const { data: payrollData, isLoading: payrollLoading } = useQuery<any>({
    queryKey: [businessId ? `/api/business/${businessId}/payroll-summary` : "/api/business/staff/payroll-summary", payrollStartDate, payrollEndDate, payrollPeriod],
    queryFn: async () => {
      // Use manager endpoint when businessId is explicitly provided (e.g. from Teams portal),
      // otherwise use the owner auto-discover endpoint.
      const url = businessId
        ? `/api/business/${businessId}/payroll-summary?startDate=${payrollStartDate}&endDate=${payrollEndDate}&period=${payrollPeriod}`
        : `/api/business/staff/payroll-summary?startDate=${payrollStartDate}&endDate=${payrollEndDate}&period=${payrollPeriod}`;
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch payroll');
      return res.json();
    },
    enabled: activeTab === "payroll" && !!payrollStartDate && !!payrollEndDate,
  });

  // Staff settings for work hours configuration
  interface StaffSettings {
    regularHoursPerWeek: number;
    overtimeMultiplier: string;
    maxConcurrentTimeOff: number | null;
  }
  const { data: staffSettings } = useQuery<StaffSettings>({
    queryKey: ["/api/business/staff/settings"],
  });
  const [editingWorkHours, setEditingWorkHours] = useState(false);
  const [workHoursInput, setWorkHoursInput] = useState(40);
  const [overtimeMultiplierInput, setOvertimeMultiplierInput] = useState("1.50");
  const [maxConcurrentTimeOffInput, setMaxConcurrentTimeOffInput] = useState<string>("");

  const employees = apiEmployees;
  const timeRecords = apiTimeRecords;
  const schedules = apiSchedules;

  const { data: passwordStatus } = useQuery<{ hasPassword: boolean }>({
    queryKey: ["/api/business/staff/password-status"],
  });

  const { data: clockQr } = useQuery<any>({
    queryKey: ["/api/business/clock-qr"],
  });

  // Edit mode timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isEditMode && editTimeLeft > 0) {
      interval = setInterval(() => {
        setEditTimeLeft((prev) => {
          if (prev <= 1) {
            setIsEditMode(false);
            toast({
              title: t('staff.editModeExpired', 'Edit Mode Expired'),
              description: t('staff.editSessionTimedOut', 'Your edit session has timed out due to inactivity'),
            });
            return EDIT_MODE_DURATION;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isEditMode, editTimeLeft, toast]);

  // Mutations
  const addEmployeeMutation = useMutation({
    mutationFn: async (data: typeof newEmployeeData) => {
      const payload: Record<string, unknown> = {
        userId: data.userId,
        position: data.position,
        hourlyRate: data.hourlyRate || undefined,
        notes: data.notes || undefined,
      };
      if (data.annualLeaveAllowance) payload.annualLeaveAllowance = parseInt(data.annualLeaveAllowance, 10);
      if (data.annualLeaveAllowanceHours) payload.annualLeaveAllowanceHours = parseInt(data.annualLeaveAllowanceHours, 10);
      if (data.leaveYearStart) payload.leaveYearStart = data.leaveYearStart;
      const res = await apiRequest("POST", "/api/business/staff", payload);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      if (businessId) {
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/staff`] });
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/employees`] });
      }
      setShowAddEmployee(false);
      setNewEmployeeData({ userId: "", position: "", hourlyRate: "", notes: "", annualLeaveAllowance: "", annualLeaveAllowanceHours: "", leaveYearStart: "" });
      setSelectedEmployee(null);
      toast({ title: t('staff.employeeAddedSuccessfully', 'Employee added successfully') });
    },
    onError: (error: any) => toast({ title: error.message || t('staff.failedToAddEmployee', 'Failed to add employee'), variant: "destructive" })
  });

  const deleteEmployeeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/business/staff/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      if (businessId) {
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/staff`] });
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/employees`] });
      }
      toast({ title: t('staff.employeeRemoved', 'Employee removed') });
    },
  });

  const verifyPasswordMutation = useMutation({
    mutationFn: async (pwd: string) => {
      const res = await apiRequest("POST", "/api/business/staff/verify-password", { password: pwd });
      return res.json();
    },
    onSuccess: (data: { valid: boolean }) => {
      if (data.valid) {
        setIsEditMode(true);
        setEditTimeLeft(EDIT_MODE_DURATION);
        setShowPasscodeDialog(false);
        setPasscode("");
        setPasscodeError("");
        setPasscodeAttempts(0);
        toast({
          title: t('staff.editModeEnabled', 'Edit Mode Enabled'),
          description: t('staff.canMakeChanges', 'You can now make changes to staff settings'),
        });
      } else {
        setPasscodeAttempts((prev) => prev + 1);
        if (passcodeAttempts >= 2) {
          setIsPasscodeLocked(true);
          setTimeout(() => setIsPasscodeLocked(false), 15 * 60 * 1000);
          toast({
            title: t('staff.tooManyAttempts', 'Too Many Attempts'),
            description: t('staff.tryAgain15Min', 'Please try again in 15 minutes'),
            variant: "destructive"
          });
        } else {
          setPasscodeError(t('staff.invalidPasscode', 'Invalid passcode'));
        }
      }
    },
  });

  const updateScheduleMutation = useMutation({
    mutationFn: async (data: { employeeId: number; dayOfWeek: number; startTime: string; endTime: string; isOff: boolean }) => {
      const res = await apiRequest("POST", "/api/business/staff/schedules", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/schedules"] });
      setShowShiftDialog(false);
      toast({ title: t('staff.scheduleUpdated', 'Schedule updated') });
    },
  });

  const reviewTimeOffMutation = useMutation({
    mutationFn: async ({ id, status, reviewNote }: { id: number; status: string; reviewNote?: string }) => {
      const res = await apiRequest("PATCH", `/api/teams/time-off/${id}`, { status, reviewNote });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/time-off"] });
      if (data?.concurrentTimeOffWarning) {
        toast({
          title: t('staff.timeOffApprovedConcurrentWarning', 'Time-off approved — staffing limit exceeded'),
          description: data.concurrentTimeOffWarning,
          variant: 'destructive',
        });
      } else if (data?.scheduleConflicts?.length > 0) {
        toast({
          title: t('staff.timeOffApprovedWithConflicts', 'Time-off approved — schedule conflicts detected'),
          description: `Conflicting shifts: ${data.scheduleConflicts.join(', ')}. Please update the schedule.`,
        });
      } else {
        toast({ title: t('staff.timeOffUpdated', 'Time-off request updated') });
      }
    },
    onError: () => {
      toast({ title: t('staff.failedToUpdateTimeOff', 'Failed to update time-off request'), variant: "destructive" });
    },
  });

  const adjustSessionMutation = useMutation({
    mutationFn: async ({ sessionId, data }: { sessionId: number; data: { clockInTime?: string; clockOutTime?: string | null; notes?: string } }) => {
      const res = await apiRequest("PATCH", `/api/business/staff/clock-sessions/${sessionId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/clock-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/time-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/payroll-summary"] });
      setShowAdjustDialog(false);
      setAdjustingSession(null);
      toast({ title: t('staff.sessionAdjusted', 'Clock session adjusted successfully') });
    },
    onError: () => {
      toast({ title: t('staff.failedToAdjust', 'Failed to adjust clock session'), variant: "destructive" });
    },
  });

  const forceClockOutMutation = useMutation({
    mutationFn: async (sessionId: number) => {
      const res = await apiRequest("POST", `/api/business/staff/clock-sessions/${sessionId}/force-clock-out`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/clock-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/time-records"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/clock-sessions"] });
      toast({ title: t('staff.forceClockOutSuccess', 'Employee force clocked out successfully') });
    },
    onError: (err: any) => {
      toast({ title: t('staff.forceClockOutFailed', 'Failed to force clock out'), description: err.message, variant: "destructive" });
    },
  });

  const updateStaffSettingsMutation = useMutation({
    mutationFn: async (data: { regularHoursPerWeek: number; overtimeMultiplier: string; maxConcurrentTimeOff: number | null }) => {
      const res = await apiRequest("POST", "/api/business/staff/settings", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/settings"] });
      setEditingWorkHours(false);
      toast({ title: t('staff.workHoursSettingsUpdated', 'Work hours settings updated') });
    },
    onError: () => {
      toast({ title: t('staff.failedToUpdateSettings', 'Failed to update settings'), variant: "destructive" });
    },
  });

  // Helper functions
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getEmployeeSchedule = (employeeId: number, dayOfWeek: number) => {
    return schedules.find(s => s.employeeId === employeeId && s.dayOfWeek === dayOfWeek);
  };

  const getShiftColor = (startTime: string): string => {
    const hour = parseInt(startTime.split(':')[0]);
    if (hour < 10) return SHIFT_TEMPLATES[0].color;
    if (hour < 14) return SHIFT_TEMPLATES[1].color;
    if (hour < 18) return SHIFT_TEMPLATES[2].color;
    return SHIFT_TEMPLATES[3].color;
  };

  const getTodayShift = (employee: Employee): string => {
    const today = new Date().getDay();
    const schedule = getEmployeeSchedule(employee.id, today);
    if (!schedule) return t('staff.noShift', 'No shift');
    if (schedule.isOff) return t('staff.dayOff', 'Day Off');
    return `${schedule.startTime} - ${schedule.endTime}`;
  };

  const handleEditModeToggle = () => {
    if (isEditMode) {
      setIsEditMode(false);
      setEditTimeLeft(EDIT_MODE_DURATION);
      toast({
        title: t('staff.viewMode', 'View Mode'),
        description: t('staff.switchedToViewOnly', 'Switched back to view-only mode'),
      });
    } else {
      if (passwordStatus?.hasPassword) {
        setShowPasscodeDialog(true);
      } else {
        setIsEditMode(true);
        setEditTimeLeft(EDIT_MODE_DURATION);
        toast({
          title: t('staff.editModeEnabled', 'Edit Mode Enabled'),
          description: t('staff.canMakeChanges', 'You can now make changes to staff settings'),
        });
      }
    }
  };

  
  const navigateCalendar = (direction: number) => {
    if (calendarView === "day") {
      setCurrentDate(addDays(currentDate, direction));
    } else if (calendarView === "week") {
      setCurrentDate(addDays(currentDate, direction * 7));
    } else {
      const newDate = new Date(currentDate);
      newDate.setMonth(newDate.getMonth() + direction);
      setCurrentDate(newDate);
    }
  };

  const getCalendarDays = (): Date[] => {
    if (calendarView === "day") {
      return [currentDate];
    } else if (calendarView === "week") {
      const start = startOfWeek(currentDate, { weekStartsOn: 1 });
      return Array.from({ length: 7 }, (_, i) => addDays(start, i));
    } else {
      const start = startOfMonth(currentDate);
      const end = endOfMonth(currentDate);
      const startWeek = startOfWeek(start, { weekStartsOn: 1 });
      return eachDayOfInterval({ start: startWeek, end: addDays(end, 6 - end.getDay()) });
    }
  };

  const activeEmployees = employees.filter(e => e.status === "ACTIVE");
  const inactiveEmployees = employees.filter(e => e.status !== "ACTIVE");

  return (
    <div className="space-y-6">
      {/* Header with Edit Mode Toggle */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Users className="h-6 w-6" />
            {t('staff.staffManagement', 'Staff Management')}
          </h2>
          <p className="text-muted-foreground text-sm">{t('staff.manageEmployees', 'Manage employees, schedules, and time tracking')}</p>
        </div>
        <div className="flex items-center gap-3">
          {isEditMode && (
            <Badge variant="outline" className="text-primary border-primary px-3 py-1">
              <Timer className="h-3 w-3 mr-1" />
              {formatTime(editTimeLeft)}
            </Badge>
          )}
          <Button
            variant={isEditMode ? "default" : "outline"}
            onClick={handleEditModeToggle}
            disabled={isPasscodeLocked}
          >
            {isEditMode ? (
              <>
                <Unlock className="h-4 w-4 mr-2" />
                {t('staff.exitEditMode', 'Exit Edit Mode')}
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 mr-2" />
                {t('staff.enterEditMode', 'Enter Edit Mode')}
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="flex w-full overflow-x-auto">
          <TabsTrigger value="clock" className="gap-2 shrink-0">
            <Clock className="h-4 w-4" />
            {t('staff.clockInOut', 'Clock-In/Out')}
          </TabsTrigger>
          <TabsTrigger value="staff" className="gap-2 shrink-0">
            <Users className="h-4 w-4" />
            {t('staff.staff', 'Staff')}
          </TabsTrigger>
          <TabsTrigger value="scheduling" className="gap-2 shrink-0">
            <Calendar className="h-4 w-4" />
            {t('staff.scheduling', 'Scheduling')}
          </TabsTrigger>
          <TabsTrigger value="tips" className="gap-2 shrink-0">
            <DollarSign className="h-4 w-4" />
            {t('staff.tips', 'Tips')}
          </TabsTrigger>
          <TabsTrigger value="timeoff" className="gap-2 shrink-0">
            <Calendar className="h-4 w-4" />
            {t('staff.timeOff', 'Time Off')}
          </TabsTrigger>
          <TabsTrigger value="payroll" className="gap-2 shrink-0">
            <Wallet className="h-4 w-4" />
            {t('staff.payroll', 'Payroll')}
          </TabsTrigger>
        </TabsList>

        {/* Staff Tab */}
        <TabsContent value="staff" className="space-y-6 mt-6">
          {/* Work Hours Settings Card */}
          <Card className="border-blue-200 bg-blue-50/30">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Timer className="h-4 w-4" />
                    {t('staff.workHoursSettings', 'Work Hours Settings')}
                  </CardTitle>
                  <CardDescription>{t('staff.configureWorkHours', 'Configure regular work hours for overtime tracking')}</CardDescription>
                </div>
                {isEditMode && !editingWorkHours && (
                  <Button variant="outline" size="sm" onClick={() => {
                    setWorkHoursInput(staffSettings?.regularHoursPerWeek || 40);
                    setOvertimeMultiplierInput(staffSettings?.overtimeMultiplier || "1.50");
                    setMaxConcurrentTimeOffInput(staffSettings?.maxConcurrentTimeOff != null ? String(staffSettings.maxConcurrentTimeOff) : "");
                    setEditingWorkHours(true);
                  }}>
                    <Edit className="h-3 w-3 mr-1" />
                    {t('staff.edit', 'Edit')}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {editingWorkHours ? (
                <div className="flex flex-wrap gap-4 items-end">
                  <div className="space-y-1">
                    <Label className="text-sm">{t('staff.regularHoursWeek', 'Regular Hours/Week')}</Label>
                    <Input
                      type="number"
                      value={workHoursInput}
                      onChange={(e) => setWorkHoursInput(Number(e.target.value))}
                      className="w-28"
                      min={1}
                      max={168}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">{t('staff.overtimeMultiplier', 'Overtime Multiplier')}</Label>
                    <Input
                      type="number"
                      step="0.25"
                      value={overtimeMultiplierInput}
                      onChange={(e) => setOvertimeMultiplierInput(e.target.value)}
                      className="w-28"
                      min={1}
                      max={5}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-sm">{t('staff.maxConcurrentTimeOff', 'Max Staff Off at Once')}</Label>
                    <Input
                      type="number"
                      value={maxConcurrentTimeOffInput}
                      onChange={(e) => setMaxConcurrentTimeOffInput(e.target.value)}
                      className="w-28"
                      min={1}
                      max={100}
                      placeholder={t('staff.noLimit', 'No limit')}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={() => updateStaffSettingsMutation.mutate({
                        regularHoursPerWeek: workHoursInput,
                        overtimeMultiplier: overtimeMultiplierInput,
                        maxConcurrentTimeOff: maxConcurrentTimeOffInput === '' ? null : parseInt(maxConcurrentTimeOffInput),
                      })}
                      disabled={updateStaffSettingsMutation.isPending}
                    >
                      <Check className="h-3 w-3 mr-1" />
                      {t('staff.save', 'Save')}
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setEditingWorkHours(false)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-8">
                  <div>
                    <p className="text-sm text-muted-foreground">{t('staff.regularHoursWeek', 'Regular Hours/Week')}</p>
                    <p className="text-2xl font-bold text-blue-600">{staffSettings?.regularHoursPerWeek || 40}h</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('staff.overtimeRate', 'Overtime Rate')}</p>
                    <p className="text-2xl font-bold text-orange-600">{staffSettings?.overtimeMultiplier || "1.50"}x</p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">{t('staff.maxConcurrentTimeOff', 'Max Staff Off at Once')}</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {staffSettings?.maxConcurrentTimeOff != null ? staffSettings.maxConcurrentTimeOff : <span className="text-base font-medium text-muted-foreground">{t('staff.noLimit', 'No limit')}</span>}
                    </p>
                  </div>
                  <div className="text-xs text-muted-foreground mt-auto">
                    {t('staff.hoursExceedingOvertime', 'Hours exceeding {{hours}}/week are flagged as overtime').replace('{{hours}}', String(staffSettings?.regularHoursPerWeek || 40))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">{t('staff.staffDirectory', 'Staff Directory')}</h3>
            {isEditMode && (
              <Button onClick={() => setShowAddEmployee(true)}>
                <Plus className="h-4 w-4 mr-2" />
                {t('staff.addStaff', 'Add Staff')}
              </Button>
            )}
          </div>

          {employeesLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 animate-spin" />
              {t('staff.loadingStaff', 'Loading staff...')}
            </div>
          ) : (
            <div className="space-y-6">
              {/* Active Staff Grid */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {activeEmployees.map((employee) => (
                  <Card key={employee.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => { setSelectedStaff(employee); setShowStaffDetails(true); }}>
                    <CardHeader className="pb-2">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                            {employee.user?.profilePicture ? (
                              <img src={employee.user.profilePicture} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                            ) : (
                              <UserIcon className="h-6 w-6 text-primary" />
                            )}
                          </div>
                          <div>
                            <CardTitle className="text-base">{employee.user?.fullName || employee.user?.username}</CardTitle>
                            <p className="text-sm text-muted-foreground">{employee.position}</p>
                          </div>
                        </div>
                        <Badge variant="default" className="bg-green-500">{t('staff.active', 'Active')}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      {employee.user?.email && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Mail className="h-3 w-3" />
                          {employee.user.email}
                        </div>
                      )}
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        {t('staff.today', 'Today')}: {getTodayShift(employee)}
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2 flex justify-between">
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedStaff(employee); setShowStaffDetails(true); }}>
                        <Eye className="h-4 w-4 mr-1" />
                        {t('staff.viewDetails', 'View Details')}
                      </Button>
                      {isEditMode && (
                        <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedStaff(employee); setStaffEditMode(true); setShowStaffDetails(true); }}>
                          <Edit className="h-4 w-4" />
                        </Button>
                      )}
                    </CardFooter>
                  </Card>
                ))}
              </div>

              {/* Inactive Staff */}
              {inactiveEmployees.length > 0 && (
                <div className="space-y-3">
                  <h4 className="text-sm font-medium text-muted-foreground">{t('staff.inactiveStaff', 'Inactive Staff')}</h4>
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {inactiveEmployees.map((employee) => (
                      <Card key={employee.id} className="opacity-60">
                        <CardHeader className="pb-2">
                          <div className="flex items-start justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                                <UserIcon className="h-5 w-5 text-muted-foreground" />
                              </div>
                              <div>
                                <CardTitle className="text-sm">{employee.user?.fullName || employee.user?.username}</CardTitle>
                                <p className="text-xs text-muted-foreground">{employee.position}</p>
                              </div>
                            </div>
                            <Badge variant="outline">{t('staff.inactive', 'Inactive')}</Badge>
                          </div>
                        </CardHeader>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        {/* Scheduling Tab */}
        <TabsContent value="scheduling" className="space-y-6 mt-6">
          {!isBusinessPro(effectiveSubscriptionType) ? (
            <UpgradeRequiredAlert
              requiredTier="INBONAIRE_TEAMS"
              featureName="Employee Schedules"
              businessId={businessId}
            />
          ) : (<>
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('staff.staffSchedule', 'Staff Schedule')}</CardTitle>
                  <CardDescription>{format(currentDate, "MMMM yyyy")}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex border rounded-lg">
                    <Button variant={calendarView === "day" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("day")}>{t('staff.day', 'Day')}</Button>
                    <Button variant={calendarView === "week" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("week")}>{t('staff.week', 'Week')}</Button>
                    <Button variant={calendarView === "month" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("month")}>{t('staff.month', 'Month')}</Button>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="outline" size="icon" onClick={() => navigateCalendar(-1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>{t('staff.today', 'Today')}</Button>
                    <Button variant="outline" size="icon" onClick={() => navigateCalendar(1)}>
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {/* Shift Templates Legend */}
              <div className="flex gap-4 mb-4 flex-wrap">
                {SHIFT_TEMPLATES.map((template) => (
                  <div key={template.id} className="flex items-center gap-2 text-xs">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: template.color }} />
                    <span>{t(`staff.shift_${template.id}`, template.name)}</span>
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className={`grid gap-1 ${calendarView === "month" ? "grid-cols-7" : calendarView === "week" ? "grid-cols-7" : "grid-cols-1"}`}>
                {/* Day Headers */}
                {calendarView !== "day" && SHORT_DAYS.map((day, idx) => (
                  <div key={day} className="text-center text-xs font-medium text-muted-foreground py-2">
                    {calendarView === "week" ? DAYS_OF_WEEK[(idx + 1) % 7] : day}
                  </div>
                ))}
                
                {/* Calendar Days */}
                {getCalendarDays().map((day, idx) => {
                  const dayOfWeek = day.getDay();
                  const daySchedules = employees.map(emp => ({
                    employee: emp,
                    schedule: getEmployeeSchedule(emp.id, dayOfWeek)
                  })).filter(s => s.schedule && !s.schedule.isOff);

                  return (
                    <div
                      key={idx}
                      className={`min-h-[100px] border rounded-lg p-2 ${isToday(day) ? 'bg-primary/5 border-primary' : ''} ${calendarView === "month" && day.getMonth() !== currentDate.getMonth() ? 'opacity-40' : ''} cursor-pointer hover:bg-muted/50`}
                      onClick={() => { if (isEditMode) { setSelectedDate(day); setShowShiftDialog(true); } }}
                    >
                      <div className={`text-sm font-medium mb-1 ${isToday(day) ? 'text-primary' : ''}`}>
                        {calendarView === "day" ? format(day, "EEEE, MMMM d") : format(day, "d")}
                      </div>
                      <div className="space-y-1">
                        {daySchedules.slice(0, calendarView === "month" ? 2 : 10).map(({ employee, schedule }) => (
                          <div
                            key={employee.id}
                            className="text-xs p-1 rounded truncate"
                            style={{ backgroundColor: `${getShiftColor(schedule!.startTime)}20`, borderLeft: `3px solid ${getShiftColor(schedule!.startTime)}` }}
                          >
                            <span className="font-medium">{employee.user?.fullName?.split(' ')[0] || employee.user?.username}</span>
                            <span className="text-muted-foreground ml-1">{schedule!.startTime}</span>
                          </div>
                        ))}
                        {calendarView === "month" && daySchedules.length > 2 && (
                          <div className="text-xs text-muted-foreground">+{daySchedules.length - 2} {t('staff.more', 'more')}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
          </>)}
        </TabsContent>

        {/* Clock Tab */}
        <TabsContent value="clock" className="space-y-6 mt-6">
          {!isBusinessPro(effectiveSubscriptionType) ? (
            <UpgradeRequiredAlert
              requiredTier="INBONAIRE_TEAMS"
              featureName="Employee Clock-In/Out"
              businessId={businessId}
            />
          ) : (<>
          <div>
            <h3 className="text-lg font-semibold">{t('staff.clockInOutManagement', 'Clock-In/Out Management')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('staff.displayQrCodesDesc', 'Display QR codes for employees to scan when clocking in or out')}
            </p>
          </div>

          {/* Tips Summary Card */}
          <TipsSummaryCard />

          {/* QR Codes Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <QrCode className="h-5 w-5" />
                {t('staff.clockQrCodes', 'Clock QR Codes')}
              </CardTitle>
              <CardDescription>
                {t('staff.displayForScanning', 'Display these for employees to scan.')} {clockQr?.rotationCycle ? t('staff.codesRotateEvery', 'Codes rotate every {{days}} days.').replace('{{days}}', String(clockQr.rotationCycle)) : t('staff.employeesScanToClockInOut', 'Employees scan to clock in or out.')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex flex-col items-center gap-3 p-4 border-2 border-green-500 rounded-xl bg-green-50 dark:bg-green-950/20">
                  <div className="flex items-center gap-2">
                    <LogIn className="h-5 w-5 text-green-600" />
                    <span className="font-bold text-green-700 dark:text-green-400">{t('staff.clockIn', 'CLOCK IN')}</span>
                  </div>
                  <div className="bg-white p-3 rounded-lg">
                    <QRCodeSVG value={clockQr?.clockIn?.token || `clock-in-${Date.now()}`} size={180} fgColor="#16a34a" />
                  </div>
                </div>
                <div className="flex flex-col items-center gap-3 p-4 border-2 border-red-500 rounded-xl bg-red-50 dark:bg-red-950/20">
                  <div className="flex items-center gap-2">
                    <LogOut className="h-5 w-5 text-red-600" />
                    <span className="font-bold text-red-700 dark:text-red-400">{t('staff.clockOut', 'CLOCK OUT')}</span>
                  </div>
                  <div className="bg-white p-3 rounded-lg">
                    <QRCodeSVG value={clockQr?.clockOut?.token || `clock-out-${Date.now()}`} size={180} fgColor="#dc2626" />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Employee Status Grid - Who's Currently Working */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-5 w-5" />
                {t('staff.currentlyWorking', 'Currently Working')}
              </CardTitle>
              <CardDescription>{t('staff.realtimeClockStatus', 'Real-time view of employee clock status')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {activeEmployees.map((employee) => {
                  const timeRecord = timeRecords.find(r => r.employeeId === employee.id);
                  const isWorking = timeRecord?.recordType === "CLOCK_IN" || (timeRecord && !timeRecord.recordType?.includes("OUT"));
                  const isOnBreak = timeRecord?.recordType === "BREAK_START";
                  
                  const statusConfig = isOnBreak 
                    ? { border: "border-yellow-500", bg: "bg-yellow-50 dark:bg-yellow-950/20", text: t('staff.onBreak', 'On Break'), icon: Coffee }
                    : isWorking
                    ? { border: "border-green-500", bg: "bg-green-50 dark:bg-green-950/20", text: t('staff.clockedIn', 'Clocked In'), icon: LogIn }
                    : { border: "border-gray-300", bg: "bg-gray-50 dark:bg-gray-900/20", text: t('staff.clockedOut', 'Clocked Out'), icon: LogOut };
                  
                  const StatusIcon = statusConfig.icon;
                  
                  return (
                    <div
                      key={employee.id}
                      className={`${statusConfig.border} border-2 ${statusConfig.bg} rounded-lg p-3`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center overflow-hidden border flex-shrink-0">
                          {employee.user?.profilePicture ? (
                            <img src={employee.user.profilePicture} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          ) : (
                            <UserIcon className="h-5 w-5" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{employee.user?.fullName || employee.user?.username}</p>
                          <p className="text-xs text-muted-foreground">{employee.position}</p>
                        </div>
                        <Badge variant={isWorking ? "default" : "secondary"} className="flex items-center gap-1 flex-shrink-0">
                          <StatusIcon className="h-3 w-3" />
                          {statusConfig.text}
                        </Badge>
                      </div>
                      {isWorking && timeRecord?.timestamp && (
                        <p className="text-xs text-muted-foreground mt-2 pl-13">
                          {t('staff.since', 'Since')} {formatDistanceToNow(new Date(timeRecord.timestamp), { addSuffix: false })} {t('staff.ago', 'ago')}
                        </p>
                      )}
                      {isWorking && isEditMode && (
                        <div className="mt-2 flex justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-red-600 border-red-200 hover:bg-red-50 text-xs"
                            onClick={() => {
                              const session = clockSessions.find((s: any) => s.employeeId === employee.id && s.isActive);
                              if (session) forceClockOutMutation.mutate(session.id);
                            }}
                            disabled={forceClockOutMutation.isPending}
                          >
                            <LogOut className="h-3 w-3 mr-1" />
                            {t('staff.forceClockOut', 'Force Clock Out')}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {activeEmployees.length === 0 && (
                <div className="text-center py-6 text-muted-foreground">
                  <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                  <p>{t('staff.noEmployeesFound', 'No employees found')}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Activity Section - Enhanced with photos and positions */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Clock className="h-5 w-5" />
                    {t('staff.recentActivity', 'Recent Activity')}
                  </CardTitle>
                  <CardDescription>{t('staff.latestClockEvents', 'Latest employee clock-in and clock-out events')}</CardDescription>
                </div>
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => {
                    const dailyHoursLimit = (staffSettings?.regularHoursPerWeek || 40) / 5;
                    const weeklyHoursLimit = staffSettings?.regularHoursPerWeek || 40;
                    const overtimeMultiplier = parseFloat(staffSettings?.overtimeMultiplier || '1.5');
                    
                    const sortedRecords = [...timeRecords].sort((a, b) => 
                      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
                    );
                    
                    interface ShiftEntry { date: string; clockIn: Date; clockOut: Date; hours: number; }
                    const employeeShifts = new Map<number, ShiftEntry[]>();
                    const clockInMap = new Map<number, Date>();
                    const breakStartMap = new Map<number, Date>();
                    const breakMinutes = new Map<number, number>();
                    let warnings: string[] = [];
                    
                    sortedRecords.forEach(record => {
                      const emp = employees.find(e => e.id === record.employeeId);
                      const empName = emp?.user?.fullName || 'Unknown';
                      const ts = new Date(record.timestamp);
                      
                      if (record.recordType === 'CLOCK_IN') {
                        if (clockInMap.has(record.employeeId)) {
                          warnings.push(`${empName}: Consecutive clock-in (missed clock-out)`);
                        }
                        clockInMap.set(record.employeeId, ts);
                        breakMinutes.set(record.employeeId, 0);
                      } else if (record.recordType === 'BREAK_START') {
                        breakStartMap.set(record.employeeId, ts);
                      } else if (record.recordType === 'BREAK_END') {
                        const breakStart = breakStartMap.get(record.employeeId);
                        if (breakStart) {
                          const mins = (ts.getTime() - breakStart.getTime()) / 60000;
                          breakMinutes.set(record.employeeId, (breakMinutes.get(record.employeeId) || 0) + mins);
                          breakStartMap.delete(record.employeeId);
                        }
                      } else if (record.recordType === 'CLOCK_OUT') {
                        const clockIn = clockInMap.get(record.employeeId);
                        if (clockIn) {
                          const totalMins = (ts.getTime() - clockIn.getTime()) / 60000;
                          const breakMins = breakMinutes.get(record.employeeId) || 0;
                          const workedHours = Math.max(0, (totalMins - breakMins) / 60);
                          
                          if (!employeeShifts.has(record.employeeId)) employeeShifts.set(record.employeeId, []);
                          employeeShifts.get(record.employeeId)!.push({
                            date: format(clockIn, 'yyyy-MM-dd'),
                            clockIn,
                            clockOut: ts,
                            hours: workedHours
                          });
                          clockInMap.delete(record.employeeId);
                          breakMinutes.delete(record.employeeId);
                        } else {
                          warnings.push(`${empName}: Clock-out without clock-in`);
                        }
                      }
                    });
                    
                    clockInMap.forEach((_, empId) => {
                      const emp = employees.find(e => e.id === empId);
                      warnings.push(`${emp?.user?.fullName || 'Unknown'}: Still clocked in`);
                    });
                    
                    const payrollRows: string[][] = [];
                    const summaryRows: string[][] = [];
                    
                    employeeShifts.forEach((shifts, empId) => {
                      const emp = employees.find(e => e.id === empId);
                      const rate = parseFloat(emp?.hourlyRate || '15');
                      let weeklyAccum = 0;
                      let totalRegular = 0, totalOvertime = 0, totalPay = 0;
                      
                      shifts.forEach(shift => {
                        const dailyOT = Math.max(0, shift.hours - dailyHoursLimit);
                        const prevWeeklyAccum = weeklyAccum;
                        weeklyAccum += shift.hours;
                        const weeklyOT = weeklyAccum > weeklyHoursLimit 
                          ? Math.min(shift.hours, weeklyAccum - weeklyHoursLimit) 
                          : 0;
                        const overtime = Math.max(dailyOT, weeklyOT);
                        const regular = shift.hours - overtime;
                        const pay = (regular * rate) + (overtime * rate * overtimeMultiplier);
                        
                        totalRegular += regular;
                        totalOvertime += overtime;
                        totalPay += pay;
                        
                        payrollRows.push([
                          emp?.user?.fullName || 'Unknown',
                          emp?.position || 'Staff',
                          shift.date,
                          format(shift.clockIn, 'HH:mm'),
                          format(shift.clockOut, 'HH:mm'),
                          shift.hours.toFixed(2),
                          overtime.toFixed(2),
                          rate.toFixed(2),
                          pay.toFixed(2)
                        ]);
                      });
                      
                      summaryRows.push([
                        emp?.user?.fullName || 'Unknown',
                        emp?.position || 'Staff',
                        'TOTAL',
                        '',
                        '',
                        (totalRegular + totalOvertime).toFixed(2),
                        totalOvertime.toFixed(2),
                        rate.toFixed(2),
                        totalPay.toFixed(2)
                      ]);
                    });
                    
                    const csvContent = [
                      ['Employee', 'Position', 'Date', 'Clock In', 'Clock Out', 'Hours', 'Overtime', 'Rate', 'Pay'],
                      ...payrollRows,
                      [''],
                      ['--- EMPLOYEE TOTALS ---'],
                      ...summaryRows,
                      ...(warnings.length > 0 ? [[''], ['--- WARNINGS ---'], ...warnings.map(w => [w])] : [])
                    ].map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
                    
                    const blob = new Blob([csvContent], { type: 'text/csv' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `payroll-${format(new Date(), 'yyyy-MM-dd')}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast({ 
                      title: t('staff.payrollExported', 'Payroll exported'), 
                      description: `${payrollRows.length} shifts, ${summaryRows.length} employees${warnings.length > 0 ? `, ${warnings.length} warnings` : ''}` 
                    });
                  }}
                >
                  <FileDown className="h-4 w-4 mr-1" />
                  {t('staff.exportPayroll', 'Export Payroll')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[300px]">
                <div className="space-y-3">
                  {timeRecords.slice(0, 15).map((record) => {
                    const emp = employees.find(e => e.id === record.employeeId);
                    return (
                      <div key={record.id} className="flex items-center gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                          {emp?.user?.profilePicture ? (
                            <img src={emp.user.profilePicture} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          ) : (
                            <UserIcon className="h-5 w-5 text-primary" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-sm truncate">{record.employee?.userName || emp?.user?.fullName || "Unknown"}</span>
                            <Badge variant="outline" className="text-xs flex-shrink-0">
                              {record.employee?.position || emp?.position || "Staff"}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-2 mt-0.5">
                            {record.recordType === "CLOCK_IN" ? (
                              <Badge className="bg-green-100 text-green-700 hover:bg-green-100 text-xs">
                                <LogIn className="h-3 w-3 mr-1" />
                                {t('staff.clockedIn', 'Clocked In')}
                              </Badge>
                            ) : record.recordType === "BREAK_START" ? (
                              <Badge className="bg-yellow-100 text-yellow-700 hover:bg-yellow-100 text-xs">
                                <Coffee className="h-3 w-3 mr-1" />
                                {t('staff.onBreak', 'On Break')}
                              </Badge>
                            ) : (
                              <Badge className="bg-red-100 text-red-700 hover:bg-red-100 text-xs">
                                <LogOut className="h-3 w-3 mr-1" />
                                {t('staff.clockedOut', 'Clocked Out')}
                              </Badge>
                            )}
                          </div>
                        </div>
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          {formatDistanceToNow(new Date(record.timestamp), { addSuffix: true })}
                        </span>
                      </div>
                    );
                  })}
                  {timeRecords.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>{t('staff.noRecentActivity', 'No recent activity')}</p>
                    </div>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Past Clock Sessions - Manager Corrections */}
          {isEditMode && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Undo2 className="h-5 w-5" />
                  {t('staff.timeRecordCorrections', 'Time Record Corrections')}
                </CardTitle>
                <CardDescription>{t('staff.adjustPastSessions', 'Adjust past clock-in/out times for employees')}</CardDescription>
              </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <p className="text-muted-foreground text-center py-4">{t('common.loading', 'Loading...')}</p>
                ) : clockSessions.length === 0 ? (
                  <p className="text-muted-foreground text-center py-4">{t('staff.noClockSessions', 'No clock sessions found')}</p>
                ) : (
                  <ScrollArea className="h-[300px]">
                    <div className="space-y-2">
                      {clockSessions.slice(0, 50).map((session: any) => (
                        <div key={session.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm">{session.employeeName}</span>
                              <Badge variant="outline" className="text-xs">{session.position}</Badge>
                              {session.isActive && <Badge className="bg-green-100 text-green-700 text-xs">Active</Badge>}
                            </div>
                            <div className="flex gap-4 mt-1 text-xs text-muted-foreground">
                              <span>{t('staff.in', 'In')}: {format(new Date(session.clockInTime), "MMM d, h:mm a")}</span>
                              {session.clockOutTime && (
                                <span>{t('staff.out', 'Out')}: {format(new Date(session.clockOutTime), "MMM d, h:mm a")}</span>
                              )}
                              {session.totalMinutes != null && (
                                <span className="font-medium">{Math.floor(session.totalMinutes / 60)}h {session.totalMinutes % 60}m</span>
                              )}
                            </div>
                            {session.notes && (
                              <p className="text-xs text-muted-foreground mt-1 italic">{session.notes}</p>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setAdjustingSession(session);
                              const toLocalDatetime = (d: Date) => {
                                const offset = d.getTimezoneOffset();
                                const local = new Date(d.getTime() - offset * 60000);
                                return local.toISOString().slice(0, 16);
                              };
                              setAdjustClockIn(toLocalDatetime(new Date(session.clockInTime)));
                              setAdjustClockOut(session.clockOutTime ? toLocalDatetime(new Date(session.clockOutTime)) : "");
                              setAdjustNotes("");
                              setShowAdjustDialog(true);
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>
          )}
          </>)}
        </TabsContent>

        {/* Tips Tab */}
        <TabsContent value="tips" className="space-y-6 mt-6">
          <TipsSummaryCard />
        </TabsContent>

        <TabsContent value="timeoff" className="space-y-6 mt-6">
          {/* Leave Balance Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sun className="h-5 w-5 text-amber-500" />
                {t('staff.leaveBalances', 'Leave Balances')}
              </CardTitle>
              <CardDescription>{t('staff.leaveBalancesDesc', 'Days used and remaining per employee for the current leave year')}</CardDescription>
            </CardHeader>
            <CardContent>
              {timeOffLoading ? (
                <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
              ) : employeeSummaries.length === 0 ? (
                <div className="text-center py-12">
                  <Sun className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">{t('staff.noEmployeesForLeave', 'No employees to show leave balances')}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {employeeSummaries.map((summary: any) => {
                    const hasAllowance = summary.annualLeaveAllowance !== null;
                    return (
                      <div key={summary.employeeId} className="border rounded-lg p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{summary.employeeName || `Employee #${summary.employeeId}`}</p>
                            <p className="text-xs text-muted-foreground">{summary.position}</p>
                          </div>
                          {hasAllowance ? (
                            <div className="flex items-center gap-3">
                              <div className="text-center">
                                <p className="text-sm font-bold">{summary.annualLeaveAllowance}</p>
                                <p className="text-xs text-muted-foreground">Allowed (days)</p>
                                {summary.annualLeaveAllowanceHours !== null && (
                                  <p className="text-[10px] text-muted-foreground/70">{summary.annualLeaveAllowanceHours} hrs</p>
                                )}
                              </div>
                              <div className="text-center">
                                <p className="text-sm font-bold text-blue-600">{summary.paidUsed ?? summary.leaveUsed}</p>
                                <p className="text-xs text-muted-foreground">Paid used (days)</p>
                                {summary.paidUsedHours !== undefined && summary.paidUsedHours !== 0 && (
                                  <p className="text-[10px] text-blue-500/70">{Math.round(summary.paidUsedHours)} hrs</p>
                                )}
                              </div>
                              <div className="text-center">
                                <p className={`text-sm font-bold ${(summary.paidRemaining ?? summary.leaveRemaining ?? 0) <= 0 ? 'text-red-600' : 'text-green-600'}`}>
                                  {summary.paidRemaining ?? summary.leaveRemaining}
                                </p>
                                <p className="text-xs text-muted-foreground">Remaining (days)</p>
                                {summary.paidRemainingHours !== undefined && summary.paidRemainingHours !== null && (
                                  <p className={`text-[10px] ${(summary.paidRemainingHours ?? 0) <= 0 ? 'text-red-500/70' : 'text-green-600/70'}`}>
                                    {Math.round(summary.paidRemainingHours)} hrs
                                  </p>
                                )}
                              </div>
                              {(summary.unpaidUsed ?? 0) > 0 && (
                                <div className="text-center">
                                  <p className="text-sm font-bold text-orange-500">{summary.unpaidUsed}</p>
                                  <p className="text-xs text-muted-foreground">Unpaid (days)</p>
                                  {summary.unpaidUsedHours !== undefined && summary.unpaidUsedHours !== 0 && (
                                    <p className="text-[10px] text-orange-500/70">{Math.round(summary.unpaidUsedHours)} hrs</p>
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-muted-foreground italic">No allowance set</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                {t('staff.timeOffRequests', 'Time-Off Requests')}
              </CardTitle>
              <CardDescription>{t('staff.reviewTimeOff', 'Review and manage employee time-off requests')}</CardDescription>
            </CardHeader>
            <CardContent>
              {timeOffLoading ? (
                <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
              ) : timeOffRequests.length === 0 ? (
                <div className="text-center py-12">
                  <Calendar className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">{t('staff.noTimeOffRequests', 'No time-off requests')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {timeOffRequests.map((req: any) => (
                    <div key={req.id} className="border rounded-lg p-4 space-y-3">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-semibold">{req.employeeName || `Employee #${req.employeeId}`}</p>
                            <Badge variant={req.status === 'PENDING' ? 'outline' : req.status === 'APPROVED' ? 'default' : req.status === 'CANCELLED' ? 'secondary' : 'destructive'}>
                              {req.status}
                            </Badge>
                            {req.leaveType && (() => {
                              const leaveLabels: Record<string, string> = { ANNUAL: 'Annual Leave', SICK: 'Sick Leave', PERSONAL: 'Personal', PAID: 'Paid Leave', UNPAID: 'Unpaid Leave' };
                              const leaveColors: Record<string, string> = { ANNUAL: 'text-blue-700 border-blue-300', SICK: 'text-red-600 border-red-300', PERSONAL: 'text-purple-600 border-purple-300', PAID: 'text-green-700 border-green-300', UNPAID: 'text-orange-600 border-orange-300' };
                              return <Badge variant="outline" className={`text-xs ${leaveColors[req.leaveType] ?? ''}`}>{leaveLabels[req.leaveType] ?? req.leaveType}</Badge>;
                            })()}
                          </div>
                          <p className="text-sm text-muted-foreground">
                            {req.startDate} — {req.endDate}
                          </p>
                          {req.reason && (
                            <p className="text-sm mt-1">{req.reason}</p>
                          )}
                          {req.reviewNote && (
                            <p className="text-xs text-muted-foreground mt-1 italic">Manager note: {req.reviewNote}</p>
                          )}
                        </div>
                      </div>
                      {req.status === 'PENDING' && (
                        <div className="space-y-2 border-t pt-3">
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                              {t('staff.messageToEmployee', 'Message to employee (optional)')}
                            </label>
                            <textarea
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring resize-none"
                              rows={2}
                              placeholder={t('staff.reviewNotePlaceholder', 'Add a note for the employee — e.g. "Enjoy your break!" or reason for denial…')}
                              value={reviewNotes[req.id] ?? ''}
                              onChange={(e) => setReviewNotes(prev => ({ ...prev, [req.id]: e.target.value }))}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white"
                              onClick={() => reviewTimeOffMutation.mutate({ id: req.id, status: 'APPROVED', reviewNote: reviewNotes[req.id] || undefined })}
                              disabled={reviewTimeOffMutation.isPending}
                            >
                              <Check className="h-4 w-4 mr-1" />
                              {t('staff.approve', 'Approve')}
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-red-600 border-red-600 hover:bg-red-50"
                              onClick={() => reviewTimeOffMutation.mutate({ id: req.id, status: 'DENIED', reviewNote: reviewNotes[req.id] || undefined })}
                              disabled={reviewTimeOffMutation.isPending}
                            >
                              <X className="h-4 w-4 mr-1" />
                              {t('staff.deny', 'Deny')}
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="payroll" className="space-y-6 mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                {t('staff.payrollSummary', 'Payroll Summary')}
              </CardTitle>
              <CardDescription>{t('staff.payrollDesc', 'View staff hours and estimated payroll for a date range')}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-wrap items-end gap-4">
                <div className="space-y-1">
                  <Label>{t('staff.payPeriod', 'Pay Period')}</Label>
                  <Select value={payrollPeriod} onValueChange={(v: "weekly" | "biweekly" | "custom") => {
                    setPayrollPeriod(v);
                    const today = new Date();
                    if (v === 'weekly') {
                      const start = new Date(today);
                      start.setDate(today.getDate() - 6);
                      setPayrollStartDate(start.toISOString().split('T')[0]);
                      setPayrollEndDate(today.toISOString().split('T')[0]);
                    } else if (v === 'biweekly') {
                      const start = new Date(today);
                      start.setDate(today.getDate() - 13);
                      setPayrollStartDate(start.toISOString().split('T')[0]);
                      setPayrollEndDate(today.toISOString().split('T')[0]);
                    }
                  }}>
                    <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="weekly">{t('staff.weekly', 'Weekly')}</SelectItem>
                      <SelectItem value="biweekly">{t('staff.biweekly', 'Bi-Weekly')}</SelectItem>
                      <SelectItem value="custom">{t('staff.custom', 'Custom')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>{t('staff.startDate', 'Start Date')}</Label>
                  <Input type="date" value={payrollStartDate} onChange={(e) => { setPayrollStartDate(e.target.value); setPayrollPeriod('custom'); }} />
                </div>
                <div className="space-y-1">
                  <Label>{t('staff.endDate', 'End Date')}</Label>
                  <Input type="date" value={payrollEndDate} onChange={(e) => { setPayrollEndDate(e.target.value); setPayrollPeriod('custom'); }} />
                </div>
                {payrollData && (
                  <Button
                    variant="outline"
                    className="gap-2"
                    onClick={() => {
                      if (!payrollData?.employees) return;
                      const headers = ['Employee', 'Position', 'Regular Hours', 'Overtime Hours', 'Break Hours', 'Total Hours', 'Hourly Rate', 'Regular Pay', 'Overtime Pay', 'Total Pay', 'Tips'];
                      const rows = payrollData.employees.map((e: any) => [
                        e.employeeName,
                        e.position,
                        e.regularHours.toFixed(2),
                        e.overtimeHours.toFixed(2),
                        (e.breakHours || 0).toFixed(2),
                        e.totalHours.toFixed(2),
                        e.hourlyRate.toFixed(2),
                        e.regularPay.toFixed(2),
                        e.overtimePay.toFixed(2),
                        e.totalPay.toFixed(2),
                        e.totalTips.toFixed(2),
                      ]);
                      const csv = [headers.join(','), ...rows.map((r: string[]) => r.join(','))].join('\n');
                      const blob = new Blob([csv], { type: 'text/csv' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `payroll_${payrollStartDate}_${payrollEndDate}.csv`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <FileDown className="h-4 w-4" />
                    {t('staff.exportCSV', 'Export CSV')}
                  </Button>
                )}
              </div>

              {payrollLoading ? (
                <p className="text-muted-foreground text-center py-8">{t('common.loading', 'Loading...')}</p>
              ) : !payrollData ? (
                <div className="text-center py-12">
                  <Wallet className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground">{t('staff.selectDateRange', 'Select a date range to view payroll')}</p>
                </div>
              ) : payrollData.employees?.length === 0 ? (
                <p className="text-muted-foreground text-center py-8">{t('staff.noPayrollData', 'No payroll data for this period')}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-3 bg-muted/50 rounded-lg text-center">
                      <p className="text-2xl font-bold">{payrollData.totals?.totalHours?.toFixed(1) || '0'}</p>
                      <p className="text-xs text-muted-foreground">{t('staff.totalHours', 'Total Hours')}</p>
                    </div>
                    <div className="p-3 bg-muted/50 rounded-lg text-center">
                      <p className="text-2xl font-bold">{payrollData.totals?.overtimeHours?.toFixed(1) || '0'}</p>
                      <p className="text-xs text-muted-foreground">{t('staff.overtimeHours', 'Overtime Hours')}</p>
                    </div>
                    <div className="p-3 bg-muted/50 rounded-lg text-center">
                      <p className="text-2xl font-bold">${payrollData.totals?.totalPay?.toFixed(2) || '0.00'}</p>
                      <p className="text-xs text-muted-foreground">{t('staff.totalPay', 'Total Pay')}</p>
                    </div>
                    <div className="p-3 bg-muted/50 rounded-lg text-center">
                      <p className="text-2xl font-bold">${payrollData.totals?.totalTips?.toFixed(2) || '0.00'}</p>
                      <p className="text-xs text-muted-foreground">{t('staff.totalTips', 'Total Tips')}</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2 px-2">{t('staff.employee', 'Employee')}</th>
                          <th className="text-left py-2 px-2">{t('staff.position', 'Position')}</th>
                          <th className="text-right py-2 px-2">{t('staff.regHrs', 'Reg Hrs')}</th>
                          <th className="text-right py-2 px-2">{t('staff.otHrs', 'OT Hrs')}</th>
                          <th className="text-right py-2 px-2">{t('staff.breakHrs', 'Break Hrs')}</th>
                          <th className="text-right py-2 px-2">{t('staff.rate', 'Rate')}</th>
                          <th className="text-right py-2 px-2">{t('staff.pay', 'Pay')}</th>
                          <th className="text-right py-2 px-2">{t('staff.tips', 'Tips')}</th>
                          <th className="text-right py-2 px-2 font-bold">{t('staff.total', 'Total')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {payrollData.employees?.map((emp: any, idx: number) => (
                          <tr key={idx} className="border-b last:border-0">
                            <td className="py-2 px-2 font-medium">{emp.employeeName}</td>
                            <td className="py-2 px-2 text-muted-foreground">{emp.position}</td>
                            <td className="py-2 px-2 text-right">{emp.regularHours.toFixed(1)}</td>
                            <td className="py-2 px-2 text-right">{emp.overtimeHours > 0 ? emp.overtimeHours.toFixed(1) : '—'}</td>
                            <td className="py-2 px-2 text-right">{(emp.breakHours || 0) > 0 ? (emp.breakHours || 0).toFixed(1) : '—'}</td>
                            <td className="py-2 px-2 text-right">${emp.hourlyRate.toFixed(2)}</td>
                            <td className="py-2 px-2 text-right">${emp.totalPay.toFixed(2)}</td>
                            <td className="py-2 px-2 text-right">{emp.totalTips > 0 ? `$${emp.totalTips.toFixed(2)}` : '—'}</td>
                            <td className="py-2 px-2 text-right font-bold">${(emp.totalPay + emp.totalTips).toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Staff Details Dialog */}
      <Dialog open={showStaffDetails} onOpenChange={(open) => { setShowStaffDetails(open); if (!open) { setStaffEditMode(false); setSelectedStaff(null); } }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                {selectedStaff?.user?.profilePicture ? (
                  <img src={selectedStaff.user.profilePicture} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                ) : (
                  <UserIcon className="h-8 w-8 text-primary" />
                )}
              </div>
              <div>
                <DialogTitle>{selectedStaff?.user?.fullName || selectedStaff?.user?.username}</DialogTitle>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-muted-foreground">{selectedStaff?.position}</span>
                  <Badge variant={selectedStaff?.status === "ACTIVE" ? "default" : "secondary"}>
                    {selectedStaff?.status}
                  </Badge>
                </div>
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            {/* Contact Info */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{t('staff.contactInfo', 'Contact Information')}</h4>
              <div className="grid gap-2 text-sm">
                {selectedStaff?.user?.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    {selectedStaff.user.email}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  {t('staff.profile', 'Profile')}: #{selectedStaff?.user?.id}
                </div>
              </div>
            </div>

            <Separator />

            {/* Weekly Schedule */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{t('staff.weeklySchedule', 'Weekly Schedule')}</h4>
              <div className="grid grid-cols-7 gap-1">
                {DAYS_OF_WEEK.map((day, idx) => {
                  const schedule = selectedStaff ? getEmployeeSchedule(selectedStaff.id, idx) : null;
                  return (
                    <div key={idx} className="text-center p-2 border rounded text-xs">
                      <p className="font-medium">{day.slice(0, 3)}</p>
                      {schedule ? (
                        schedule.isOff ? (
                          <Badge variant="secondary" className="mt-1 text-xs">{t('staff.off', 'Off')}</Badge>
                        ) : (
                          <p className="text-muted-foreground mt-1">{schedule.startTime}<br/>{schedule.endTime}</p>
                        )
                      ) : (
                        <p className="text-muted-foreground mt-1">-</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <Separator />

            {/* Performance Metrics */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{t('staff.performanceMetrics', 'Performance Metrics')}</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.ordersProcessed || 0}</p>
                  <p className="text-xs text-muted-foreground">{t('staff.ordersProcessed', 'Orders Processed')}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.avgOrderTime || 0} min</p>
                  <p className="text-xs text-muted-foreground">{t('staff.avgOrderTime', 'Avg Order Time')}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                    <span className="text-2xl font-bold">{selectedStaff?.performance?.customerRating || 0}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{t('staff.customerRating', 'Customer Rating')}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.attendance || 0}%</p>
                  <p className="text-xs text-muted-foreground">{t('staff.attendance', 'Attendance')}</p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Permissions */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">{t('staff.systemPermissions', 'System Permissions')}</h4>
              <div className="flex flex-wrap gap-2">
                {(selectedStaff?.permissions || ['orders']).map((perm) => {
                  const permInfo = PERMISSIONS.find(p => p.id === perm);
                  return (
                    <Badge key={perm} variant="outline" className="gap-1">
                      {permInfo && <permInfo.icon className="h-3 w-3" />}
                      {permInfo?.label || perm}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            {isEditMode && (
              <Button variant="destructive" onClick={() => selectedStaff && deleteEmployeeMutation.mutate(selectedStaff.id)}>
                <Trash2 className="h-4 w-4 mr-2" />
                {t('staff.remove', 'Remove')}
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowStaffDetails(false)}>{t('staff.close', 'Close')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Employee Dialog */}
      <Dialog open={showAddEmployee} onOpenChange={(open) => { setShowAddEmployee(open); if (!open) { setSelectedEmployee(null); setNewEmployeeData({ userId: "", position: "", hourlyRate: "", notes: "", annualLeaveAllowance: "", annualLeaveAllowanceHours: "", leaveYearStart: "" }); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('staff.addNewEmployee', 'Add New Employee')}</DialogTitle>
            <DialogDescription>{t('staff.enterUserIdDesc', "Enter the employee's inBonaire user ID to add them to your staff")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('staff.findEmployee', 'Find Employee')} *</Label>
              <UserSearchInput
                selectedUser={selectedEmployee}
                onSelect={(user) => {
                  setSelectedEmployee(user);
                  setNewEmployeeData({ ...newEmployeeData, userId: String(user.id) });
                }}
                onClear={() => {
                  setSelectedEmployee(null);
                  setNewEmployeeData({ ...newEmployeeData, userId: "" });
                }}
                placeholder={t('staff.searchByNameOrId', 'Search by name, username, or account number')}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('staff.positionRequired', 'Position')} *</Label>
              <Select value={newEmployeeData.position} onValueChange={(v) => setNewEmployeeData({ ...newEmployeeData, position: v })}>
                <SelectTrigger><SelectValue placeholder={t('staff.selectPosition', 'Select position')} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Manager">{t('staff.manager', 'Manager')}</SelectItem>
                  <SelectItem value="Chef">{t('staff.chef', 'Chef')}</SelectItem>
                  <SelectItem value="Waitstaff">{t('staff.waitstaff', 'Waitstaff')}</SelectItem>
                  <SelectItem value="Bartender">{t('staff.bartender', 'Bartender')}</SelectItem>
                  <SelectItem value="Host">{t('staff.host', 'Host')}</SelectItem>
                  <SelectItem value="Delivery Driver">{t('staff.deliveryDriver', 'Delivery Driver')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('staff.hourlyRateOptional', 'Hourly Rate (optional)')}</Label>
              <Input type="number" step="0.01" placeholder={t('staff.hourlyRatePlaceholder', 'e.g., 15.00')} value={newEmployeeData.hourlyRate} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, hourlyRate: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t('staff.annualLeaveAllowance', 'Annual Leave (days)')}</Label>
                <Input type="number" min={0} placeholder="e.g. 20" value={newEmployeeData.annualLeaveAllowance} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, annualLeaveAllowance: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>{t('staff.annualLeaveAllowanceHours', 'Annual Leave (hours)')}</Label>
                <Input type="number" min={0} placeholder="e.g. 160" value={newEmployeeData.annualLeaveAllowanceHours} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, annualLeaveAllowanceHours: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>{t('staff.leaveYearStart', 'Leave Year Start')}</Label>
                <Input type="date" value={newEmployeeData.leaveYearStart} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, leaveYearStart: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddEmployee(false)}>{t('staff.cancel', 'Cancel')}</Button>
            <Button onClick={() => addEmployeeMutation.mutate(newEmployeeData)} disabled={!newEmployeeData.userId || !newEmployeeData.position || addEmployeeMutation.isPending}>
              {t('staff.addEmployee', 'Add Employee')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Passcode Dialog */}
      <Dialog open={showPasscodeDialog} onOpenChange={setShowPasscodeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('staff.enterAdminPasscode', 'Enter Admin Passcode')}</DialogTitle>
            <DialogDescription>{t('staff.enterPasscodeDesc', 'Enter your passcode to enable edit mode')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <PasswordInput
              placeholder={t('staff.enterPasscodePlaceholder', 'Enter passcode')}
              value={passcode}
              onChange={(e) => { setPasscode(e.target.value); setPasscodeError(""); }}
              onKeyDown={(e) => e.key === "Enter" && verifyPasswordMutation.mutate(passcode)}
            />
            {passcodeError && <p className="text-sm text-destructive">{passcodeError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasscodeDialog(false)}>{t('staff.cancel', 'Cancel')}</Button>
            <Button onClick={() => verifyPasswordMutation.mutate(passcode)} disabled={verifyPasswordMutation.isPending}>
              {t('staff.verify', 'Verify')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      
      {/* Add Shift Dialog */}
      <Dialog open={showShiftDialog} onOpenChange={setShowShiftDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('staff.addShift', 'Add Shift')}</DialogTitle>
            <DialogDescription>
              {selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('staff.employee', 'Employee')}</Label>
              <Select value={selectedShiftEmployee?.toString() || ""} onValueChange={(v) => setSelectedShiftEmployee(parseInt(v))}>
                <SelectTrigger><SelectValue placeholder={t('staff.selectEmployee', 'Select employee')} /></SelectTrigger>
                <SelectContent>
                  {activeEmployees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id.toString()}>
                      {emp.user?.fullName || emp.user?.username} - {emp.position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>{t('staff.shiftTemplate', 'Shift Template')}</Label>
              <Select value={selectedShiftTemplate} onValueChange={setSelectedShiftTemplate}>
                <SelectTrigger><SelectValue placeholder={t('staff.selectShift', 'Select shift')} /></SelectTrigger>
                <SelectContent>
                  {SHIFT_TEMPLATES.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded" style={{ backgroundColor: template.color }} />
                        {template.name} ({template.startTime} - {template.endTime})
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowShiftDialog(false)}>{t('staff.cancel', 'Cancel')}</Button>
            <Button onClick={() => {
              if (selectedShiftEmployee && selectedDate && selectedShiftTemplate) {
                const template = SHIFT_TEMPLATES.find(t => t.id === selectedShiftTemplate);
                if (template) {
                  updateScheduleMutation.mutate({
                    employeeId: selectedShiftEmployee,
                    dayOfWeek: selectedDate.getDay(),
                    startTime: template.startTime,
                    endTime: template.endTime,
                    isOff: false
                  });
                }
              }
            }} disabled={!selectedShiftEmployee || !selectedShiftTemplate}>
              {t('staff.addShiftBtn', 'Add Shift')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Adjust Clock Session Dialog */}
      <Dialog open={showAdjustDialog} onOpenChange={(open) => { if (!open) { setShowAdjustDialog(false); setAdjustingSession(null); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              {t('staff.adjustClockSession', 'Adjust Clock Session')}
            </DialogTitle>
            <DialogDescription>
              {adjustingSession && `${adjustingSession.employeeName} — ${adjustingSession.position}`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t('staff.clockInTime', 'Clock In Time')}</Label>
              <Input
                type="datetime-local"
                value={adjustClockIn}
                onChange={(e) => setAdjustClockIn(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('staff.clockOutTime', 'Clock Out Time')}</Label>
              <Input
                type="datetime-local"
                value={adjustClockOut}
                onChange={(e) => setAdjustClockOut(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">{t('staff.leaveEmptyIfStillActive', 'Leave empty if employee is still clocked in')}</p>
            </div>
            <div className="space-y-2">
              <Label>{t('staff.correctionReason', 'Reason for Correction')}</Label>
              <Input
                placeholder={t('staff.correctionReasonPlaceholder', 'e.g., Forgot to clock out')}
                value={adjustNotes}
                onChange={(e) => setAdjustNotes(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAdjustDialog(false); setAdjustingSession(null); }}>
              {t('staff.cancel', 'Cancel')}
            </Button>
            <Button
              onClick={() => {
                if (!adjustingSession) return;
                const data: any = {};
                if (adjustClockIn) data.clockInTime = new Date(adjustClockIn).toISOString();
                if (adjustClockOut) data.clockOutTime = new Date(adjustClockOut).toISOString();
                else if (!adjustClockOut && adjustingSession.clockOutTime) data.clockOutTime = null;
                if (adjustNotes) data.notes = adjustNotes;
                if (data.clockInTime && data.clockOutTime && new Date(data.clockOutTime) <= new Date(data.clockInTime)) {
                  toast({ title: "Invalid times", description: "Clock-out must be after clock-in", variant: "destructive" });
                  return;
                }
                adjustSessionMutation.mutate({ sessionId: adjustingSession.id, data });
              }}
              disabled={adjustSessionMutation.isPending}
            >
              {adjustSessionMutation.isPending ? t('staff.saving', 'Saving...') : t('staff.saveAdjustment', 'Save Adjustment')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
