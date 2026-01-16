import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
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
  Undo2
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { demoEmployees, demoShifts, demoTimeRecords } from "@/lib/demo-data";

interface Employee {
  id: number;
  businessId: number;
  userId: number;
  position: string;
  hourlyRate: string | null;
  status: string;
  notes: string | null;
  hireDate: string;
  createdAt: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    accountNumber: string;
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

export function EnhancedStaffManagement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Tab state
  const [activeTab, setActiveTab] = useState<"staff" | "scheduling" | "clock">("staff");
  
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
  
  // Clock mode state
  const [clockMode, setClockMode] = useState(false);
  const [showClockPasscode, setShowClockPasscode] = useState(false);
  const [showClockConfirm, setShowClockConfirm] = useState(false);
  const [selectedClockEmployee, setSelectedClockEmployee] = useState<Employee | null>(null);
  const [selectedClockAction, setSelectedClockAction] = useState<string>("");
  const [lastClockAction, setLastClockAction] = useState<{ employee: Employee; action: string; timestamp: Date } | null>(null);
  const [undoTimeout, setUndoTimeout] = useState<NodeJS.Timeout | null>(null);
  
  // Employee clock statuses (mock for now)
  const [employeeStatuses, setEmployeeStatuses] = useState<Map<number, ClockStatus>>(new Map());
  
  // New employee form
  const [newEmployeeData, setNewEmployeeData] = useState({
    accountNumber: "",
    position: "",
    hourlyRate: "",
    notes: ""
  });

  // Transform demo data to match Employee interface
  const mockEmployees: Employee[] = demoEmployees.map(e => ({
    id: e.id,
    businessId: 1,
    userId: e.id,
    position: e.position,
    hourlyRate: e.hourlyRate.toString(),
    status: e.status === 'active' ? 'active' : e.status === 'on_break' ? 'break' : 'inactive',
    notes: null,
    hireDate: e.hireDate,
    createdAt: e.hireDate,
    user: {
      id: e.id,
      username: e.name.toLowerCase().replace(' ', '.'),
      fullName: e.name,
      accountNumber: `ACC${1000 + e.id}`,
      profilePicture: null,
      email: e.email,
      phone: e.phone
    },
    performance: {
      ordersProcessed: e.performance.ordersCompleted,
      avgOrderTime: e.performance.avgServiceTime,
      customerRating: e.performance.customerRating,
      attendance: e.performance.punctualityScore
    },
    permissions: e.permissions
  }));

  const mockTimeRecords: TimeRecord[] = demoTimeRecords.map(r => ({
    id: r.id,
    employeeId: r.employeeId,
    businessId: 1,
    recordType: r.status === 'clocked_in' ? 'CLOCK_IN' : r.status === 'on_break' ? 'BREAK_START' : 'CLOCK_OUT',
    timestamp: r.clockIn,
    notes: null,
    employee: {
      id: r.employeeId,
      position: demoEmployees.find(e => e.id === r.employeeId)?.position || 'Staff',
      userName: r.employeeName
    }
  }));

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

  // Use API data if available and no errors, otherwise use demo data
  const employees = (!employeesError && apiEmployees.length > 0) ? apiEmployees : mockEmployees;
  const timeRecords = (!recordsError && apiTimeRecords.length > 0) ? apiTimeRecords : mockTimeRecords;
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
              title: "Edit Mode Expired",
              description: "Your edit session has timed out due to inactivity",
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
      const res = await apiRequest("POST", "/api/business/staff", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      setShowAddEmployee(false);
      setNewEmployeeData({ accountNumber: "", position: "", hourlyRate: "", notes: "" });
      toast({ title: "Employee added successfully" });
    },
    onError: (error: any) => toast({ title: error.message || "Failed to add employee", variant: "destructive" })
  });

  const deleteEmployeeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/business/staff/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      toast({ title: "Employee removed" });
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
          title: "Edit Mode Enabled",
          description: "You can now make changes to staff settings",
        });
      } else {
        setPasscodeAttempts((prev) => prev + 1);
        if (passcodeAttempts >= 2) {
          setIsPasscodeLocked(true);
          setTimeout(() => setIsPasscodeLocked(false), 15 * 60 * 1000);
          toast({
            title: "Too Many Attempts",
            description: "Please try again in 15 minutes",
            variant: "destructive"
          });
        } else {
          setPasscodeError("Invalid passcode");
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
      toast({ title: "Schedule updated" });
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
    if (!schedule) return "No shift";
    if (schedule.isOff) return "Day Off";
    return `${schedule.startTime} - ${schedule.endTime}`;
  };

  const getEmployeeStatus = (employeeId: number): ClockStatus => {
    return employeeStatuses.get(employeeId) || { employeeId, status: 'inactive' };
  };

  const handleEditModeToggle = () => {
    if (isEditMode) {
      setIsEditMode(false);
      setEditTimeLeft(EDIT_MODE_DURATION);
      toast({
        title: "View Mode",
        description: "Switched back to view-only mode",
      });
    } else {
      if (passwordStatus?.hasPassword) {
        setShowPasscodeDialog(true);
      } else {
        setIsEditMode(true);
        setEditTimeLeft(EDIT_MODE_DURATION);
        toast({
          title: "Edit Mode Enabled",
          description: "You can now make changes to staff settings",
        });
      }
    }
  };

  const handleClockAction = (employee: Employee, action: string) => {
    const newStatus: ClockStatus = {
      employeeId: employee.id,
      status: action === 'clockIn' ? 'active' : 
              action === 'clockOut' ? 'inactive' :
              action === 'lunchBreak' ? 'lunch' : 'break',
      clockInTime: action === 'clockIn' ? new Date().toISOString() : undefined,
      lastAction: action
    };
    
    setEmployeeStatuses(new Map(employeeStatuses.set(employee.id, newStatus)));
    setLastClockAction({ employee, action, timestamp: new Date() });
    setShowClockConfirm(false);
    
    const actionLabels: Record<string, string> = {
      clockIn: "clocked in",
      clockOut: "clocked out",
      lunchBreak: "gone on lunch break",
      regularBreak: "gone on break"
    };
    
    toast({
      title: `${action === 'clockIn' ? 'Clock In' : action === 'clockOut' ? 'Clock Out' : 'Break'} Successful`,
      description: `${employee.user?.fullName || employee.user?.username} has been ${actionLabels[action]}`,
    });
    
    // Set undo timer
    if (undoTimeout) clearTimeout(undoTimeout);
    const timeout = setTimeout(() => setLastClockAction(null), 60000);
    setUndoTimeout(timeout);
  };

  const handleUndoClockAction = () => {
    if (!lastClockAction) return;
    
    const prevStatus: ClockStatus = {
      employeeId: lastClockAction.employee.id,
      status: lastClockAction.action === 'clockIn' ? 'inactive' : 'active',
    };
    setEmployeeStatuses(new Map(employeeStatuses.set(lastClockAction.employee.id, prevStatus)));
    
    toast({
      title: "Action Undone",
      description: `The last clock action for ${lastClockAction.employee.user?.fullName} has been undone`,
    });
    
    if (undoTimeout) clearTimeout(undoTimeout);
    setLastClockAction(null);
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
            Staff Management
          </h2>
          <p className="text-muted-foreground text-sm">Manage employees, schedules, and time tracking</p>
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
                Exit Edit Mode
              </>
            ) : (
              <>
                <Lock className="h-4 w-4 mr-2" />
                Enter Edit Mode
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="staff" className="gap-2">
            <Users className="h-4 w-4" />
            Staff
          </TabsTrigger>
          <TabsTrigger value="scheduling" className="gap-2">
            <Calendar className="h-4 w-4" />
            Scheduling
          </TabsTrigger>
          <TabsTrigger value="clock" className="gap-2">
            <Clock className="h-4 w-4" />
            Clock-In/Out
          </TabsTrigger>
        </TabsList>

        {/* Staff Tab */}
        <TabsContent value="staff" className="space-y-6 mt-6">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">Staff Directory</h3>
            {isEditMode && (
              <Button onClick={() => setShowAddEmployee(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Staff
              </Button>
            )}
          </div>

          {employeesLoading ? (
            <div className="text-center py-8 text-muted-foreground">
              <RefreshCw className="h-8 w-8 mx-auto mb-2 animate-spin" />
              Loading staff...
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
                              <img src={employee.user.profilePicture} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <UserIcon className="h-6 w-6 text-primary" />
                            )}
                          </div>
                          <div>
                            <CardTitle className="text-base">{employee.user?.fullName || employee.user?.username}</CardTitle>
                            <p className="text-sm text-muted-foreground">{employee.position}</p>
                          </div>
                        </div>
                        <Badge variant="default" className="bg-green-500">Active</Badge>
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
                        Today: {getTodayShift(employee)}
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2 flex justify-between">
                      <Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); setSelectedStaff(employee); setShowStaffDetails(true); }}>
                        <Eye className="h-4 w-4 mr-1" />
                        View Details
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
                  <h4 className="text-sm font-medium text-muted-foreground">Inactive Staff</h4>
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
                            <Badge variant="outline">Inactive</Badge>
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
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Staff Schedule</CardTitle>
                  <CardDescription>{format(currentDate, "MMMM yyyy")}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex border rounded-lg">
                    <Button variant={calendarView === "day" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("day")}>Day</Button>
                    <Button variant={calendarView === "week" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("week")}>Week</Button>
                    <Button variant={calendarView === "month" ? "secondary" : "ghost"} size="sm" onClick={() => setCalendarView("month")}>Month</Button>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="outline" size="icon" onClick={() => navigateCalendar(-1)}>
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>Today</Button>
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
                    <span>{template.name}</span>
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
                          <div className="text-xs text-muted-foreground">+{daySchedules.length - 2} more</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Clock Tab */}
        <TabsContent value="clock" className="space-y-6 mt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold">Clock-In/Out Management</h3>
              <p className="text-sm text-muted-foreground">
                {clockMode ? "Tap an employee to clock them in or out" : "View employee clock status"}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {lastClockAction && (
                <Button variant="outline" onClick={handleUndoClockAction}>
                  <Undo2 className="h-4 w-4 mr-2" />
                  Undo Last Action
                </Button>
              )}
              <Button
                variant={clockMode ? "default" : "outline"}
                onClick={() => {
                  if (clockMode) {
                    setClockMode(false);
                    toast({ title: "Clock Mode Disabled", description: "Returned to normal view mode" });
                  } else {
                    setShowClockPasscode(true);
                  }
                }}
              >
                {clockMode ? (
                  <>
                    <X className="h-4 w-4 mr-2" />
                    Exit Clock Mode
                  </>
                ) : (
                  <>
                    <Clock className="h-4 w-4 mr-2" />
                    Enter Clock Mode
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* QR Codes Section */}
          {!clockMode && clockQr && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="h-5 w-5" />
                  Clock QR Codes
                </CardTitle>
                <CardDescription>
                  Display these for employees to scan. Codes rotate every {clockQr.rotationCycle} days.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="flex flex-col items-center gap-3 p-4 border-2 border-green-500 rounded-xl bg-green-50 dark:bg-green-950/20">
                    <div className="flex items-center gap-2">
                      <LogIn className="h-5 w-5 text-green-600" />
                      <span className="font-bold text-green-700 dark:text-green-400">CLOCK IN</span>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <QRCodeSVG value={clockQr.clockIn?.token || ""} size={180} fgColor="#16a34a" />
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-3 p-4 border-2 border-red-500 rounded-xl bg-red-50 dark:bg-red-950/20">
                    <div className="flex items-center gap-2">
                      <LogOut className="h-5 w-5 text-red-600" />
                      <span className="font-bold text-red-700 dark:text-red-400">CLOCK OUT</span>
                    </div>
                    <div className="bg-white p-3 rounded-lg">
                      <QRCodeSVG value={clockQr.clockOut?.token || ""} size={180} fgColor="#dc2626" />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Employee Status Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeEmployees.map((employee) => {
              const status = getEmployeeStatus(employee.id);
              const statusColors = {
                active: { border: "border-green-500", bg: "bg-green-50 dark:bg-green-950/20", text: "Clocked In" },
                inactive: { border: "border-gray-300", bg: "bg-gray-50 dark:bg-gray-900/20", text: "Clocked Out" },
                break: { border: "border-yellow-500", bg: "bg-yellow-50 dark:bg-yellow-950/20", text: "On Break" },
                lunch: { border: "border-orange-500", bg: "bg-orange-50 dark:bg-orange-950/20", text: "On Lunch" }
              };
              const colors = statusColors[status.status];

              return (
                <Card
                  key={employee.id}
                  className={`${colors.border} border-2 ${colors.bg} ${clockMode ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''}`}
                  onClick={() => {
                    if (clockMode) {
                      setSelectedClockEmployee(employee);
                      setShowClockConfirm(true);
                    }
                  }}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-full bg-white flex items-center justify-center overflow-hidden border-2" style={{ borderColor: colors.border.replace('border-', '') }}>
                        {employee.user?.profilePicture ? (
                          <img src={employee.user.profilePicture} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <UserIcon className="h-6 w-6" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-medium">{employee.user?.fullName || employee.user?.username}</p>
                        <p className="text-sm text-muted-foreground">{employee.position}</p>
                      </div>
                      <Badge variant={status.status === 'active' ? 'default' : 'secondary'}>
                        {colors.text}
                      </Badge>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Recent Clock History */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[200px]">
                <div className="space-y-2">
                  {timeRecords.slice(0, 10).map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex items-center gap-2">
                        {record.recordType === "CLOCK_IN" ? (
                          <LogIn className="h-4 w-4 text-green-600" />
                        ) : (
                          <LogOut className="h-4 w-4 text-red-600" />
                        )}
                        <span className="font-medium text-sm">{record.employee?.userName || "Unknown"}</span>
                        <Badge variant="outline" className="text-xs">{record.recordType === "CLOCK_IN" ? "In" : "Out"}</Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(record.timestamp), { addSuffix: true })}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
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
                  <img src={selectedStaff.user.profilePicture} alt="" className="w-full h-full object-cover" />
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
              <h4 className="text-sm font-semibold">Contact Information</h4>
              <div className="grid gap-2 text-sm">
                {selectedStaff?.user?.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-4 w-4 text-muted-foreground" />
                    {selectedStaff.user.email}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  Account: {selectedStaff?.user?.accountNumber}
                </div>
              </div>
            </div>

            <Separator />

            {/* Weekly Schedule */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Weekly Schedule</h4>
              <div className="grid grid-cols-7 gap-1">
                {DAYS_OF_WEEK.map((day, idx) => {
                  const schedule = selectedStaff ? getEmployeeSchedule(selectedStaff.id, idx) : null;
                  return (
                    <div key={idx} className="text-center p-2 border rounded text-xs">
                      <p className="font-medium">{day.slice(0, 3)}</p>
                      {schedule ? (
                        schedule.isOff ? (
                          <Badge variant="secondary" className="mt-1 text-xs">Off</Badge>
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
              <h4 className="text-sm font-semibold">Performance Metrics</h4>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.ordersProcessed || 0}</p>
                  <p className="text-xs text-muted-foreground">Orders Processed</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.avgOrderTime || 0} min</p>
                  <p className="text-xs text-muted-foreground">Avg Order Time</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                    <span className="text-2xl font-bold">{selectedStaff?.performance?.customerRating || 0}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">Customer Rating</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg">
                  <p className="text-2xl font-bold">{selectedStaff?.performance?.attendance || 0}%</p>
                  <p className="text-xs text-muted-foreground">Attendance</p>
                </div>
              </div>
            </div>

            <Separator />

            {/* Permissions */}
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">System Permissions</h4>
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
                Remove
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowStaffDetails(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Employee Dialog */}
      <Dialog open={showAddEmployee} onOpenChange={setShowAddEmployee}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Employee</DialogTitle>
            <DialogDescription>Enter the employee's inBonaire account number to add them to your staff</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Account Number *</Label>
              <Input placeholder="Enter account number" value={newEmployeeData.accountNumber} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, accountNumber: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Position *</Label>
              <Select value={newEmployeeData.position} onValueChange={(v) => setNewEmployeeData({ ...newEmployeeData, position: v })}>
                <SelectTrigger><SelectValue placeholder="Select position" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Manager">Manager</SelectItem>
                  <SelectItem value="Chef">Chef</SelectItem>
                  <SelectItem value="Waitstaff">Waitstaff</SelectItem>
                  <SelectItem value="Bartender">Bartender</SelectItem>
                  <SelectItem value="Host">Host</SelectItem>
                  <SelectItem value="Delivery Driver">Delivery Driver</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Hourly Rate (optional)</Label>
              <Input type="number" step="0.01" placeholder="e.g., 15.00" value={newEmployeeData.hourlyRate} onChange={(e) => setNewEmployeeData({ ...newEmployeeData, hourlyRate: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddEmployee(false)}>Cancel</Button>
            <Button onClick={() => addEmployeeMutation.mutate(newEmployeeData)} disabled={!newEmployeeData.accountNumber || !newEmployeeData.position || addEmployeeMutation.isPending}>
              Add Employee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Passcode Dialog */}
      <Dialog open={showPasscodeDialog} onOpenChange={setShowPasscodeDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Admin Passcode</DialogTitle>
            <DialogDescription>Enter your passcode to enable edit mode</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              type="password"
              placeholder="Enter passcode"
              value={passcode}
              onChange={(e) => { setPasscode(e.target.value); setPasscodeError(""); }}
              onKeyDown={(e) => e.key === "Enter" && verifyPasswordMutation.mutate(passcode)}
            />
            {passcodeError && <p className="text-sm text-destructive">{passcodeError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasscodeDialog(false)}>Cancel</Button>
            <Button onClick={() => verifyPasswordMutation.mutate(passcode)} disabled={verifyPasswordMutation.isPending}>
              Verify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clock Mode Passcode Dialog */}
      <Dialog open={showClockPasscode} onOpenChange={setShowClockPasscode}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Clock Mode Passcode</DialogTitle>
            <DialogDescription>Enter passcode to enable clock-in/out mode</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Input type="password" placeholder="Enter passcode" onKeyDown={(e) => {
              if (e.key === "Enter") {
                setClockMode(true);
                setShowClockPasscode(false);
                toast({ title: "Clock Mode Enabled", description: "Tap employees to clock them in or out" });
              }
            }} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClockPasscode(false)}>Cancel</Button>
            <Button onClick={() => { setClockMode(true); setShowClockPasscode(false); toast({ title: "Clock Mode Enabled" }); }}>
              Enable
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clock Action Confirm Dialog */}
      <Dialog open={showClockConfirm} onOpenChange={setShowClockConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Clock Action</DialogTitle>
            <DialogDescription>
              {selectedClockEmployee?.user?.fullName || selectedClockEmployee?.user?.username}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3">
            {getEmployeeStatus(selectedClockEmployee?.id || 0).status === 'inactive' ? (
              <Button className="h-16 text-lg bg-green-600 hover:bg-green-700" onClick={() => selectedClockEmployee && handleClockAction(selectedClockEmployee, 'clockIn')}>
                <LogIn className="h-6 w-6 mr-2" />
                Clock In
              </Button>
            ) : (
              <>
                <Button className="h-14 bg-red-600 hover:bg-red-700" onClick={() => selectedClockEmployee && handleClockAction(selectedClockEmployee, 'clockOut')}>
                  <LogOut className="h-5 w-5 mr-2" />
                  Clock Out
                </Button>
                {getEmployeeStatus(selectedClockEmployee?.id || 0).status === 'active' && (
                  <>
                    <Button variant="outline" className="h-14 border-orange-500 text-orange-600" onClick={() => selectedClockEmployee && handleClockAction(selectedClockEmployee, 'lunchBreak')}>
                      <Coffee className="h-5 w-5 mr-2" />
                      Lunch Break
                    </Button>
                    <Button variant="outline" className="h-14 border-yellow-500 text-yellow-600" onClick={() => selectedClockEmployee && handleClockAction(selectedClockEmployee, 'regularBreak')}>
                      <Clock className="h-5 w-5 mr-2" />
                      Short Break
                    </Button>
                  </>
                )}
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowClockConfirm(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Shift Dialog */}
      <Dialog open={showShiftDialog} onOpenChange={setShowShiftDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Shift</DialogTitle>
            <DialogDescription>
              {selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Employee</Label>
              <Select value={selectedShiftEmployee?.toString() || ""} onValueChange={(v) => setSelectedShiftEmployee(parseInt(v))}>
                <SelectTrigger><SelectValue placeholder="Select employee" /></SelectTrigger>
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
              <Label>Shift Template</Label>
              <Select value={selectedShiftTemplate} onValueChange={setSelectedShiftTemplate}>
                <SelectTrigger><SelectValue placeholder="Select shift" /></SelectTrigger>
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
            <Button variant="outline" onClick={() => setShowShiftDialog(false)}>Cancel</Button>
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
              Add Shift
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
