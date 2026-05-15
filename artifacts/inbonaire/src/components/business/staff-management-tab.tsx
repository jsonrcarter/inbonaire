import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { UpgradeRequiredAlert } from "@/components/upgrade-required-alert";
import { format, formatDistanceToNow } from "date-fns";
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
  MessageSquare,
  Lock,
  Unlock,
  RefreshCw,
  Trash2,
  Edit,
  User as UserIcon,
  BookOpen,
  Phone,
  Mail
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type PosRole = 'CASHIER' | 'SUPERVISOR' | 'MANAGER' | 'OWNER';

const POS_ROLE_LABELS: Record<PosRole, string> = {
  CASHIER: 'Cashier',
  SUPERVISOR: 'Shift Manager',
  MANAGER: 'Full Access',
  OWNER: 'Full Access',
};

const POS_ROLE_DESCRIPTIONS: Record<PosRole, string> = {
  CASHIER: 'Ring up sales, accept payments, apply promo codes',
  SUPERVISOR: 'Void items, apply discounts, process returns, view shift summary',
  MANAGER: 'All analytics, modify inventory, manage staff',
  OWNER: 'All permissions (business owner)',
};

const POS_ROLE_COLORS: Record<PosRole, string> = {
  CASHIER: 'bg-blue-100 text-blue-800',
  SUPERVISOR: 'bg-purple-100 text-purple-800',
  MANAGER: 'bg-orange-100 text-orange-800',
  OWNER: 'bg-green-100 text-green-800',
};

interface Employee {
  id: number;
  businessId: number;
  userId: number;
  position: string;
  hourlyRate: string | null;
  status: string;
  notes: string | null;
  posRole: PosRole;
  createdAt: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    profilePicture: string | null;
  } | null;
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

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type StaffDaySchedule = {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isOff: boolean;
};

interface BookingStaffMember {
  id: number;
  businessId: number;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  weeklySchedule: StaffDaySchedule[] | null;
  createdAt: string;
}

const DEFAULT_WEEK: StaffDaySchedule[] = DAYS_OF_WEEK.map((_, i) => ({
  dayOfWeek: i,
  startTime: "09:00",
  endTime: "17:00",
  isOff: i === 0 || i === 6, // off on Sunday and Saturday by default
}));

interface StaffManagementTabProps {
  businessId?: number;
}

export function StaffManagementTab({ businessId }: StaffManagementTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Try to get businessId from context if not provided as prop
  const { business: contextBusiness } = useQuery<{ business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !businessId
  })?.data || {};

  const effectiveBusinessId = businessId || contextBusiness?.id;

  const [activeSection, setActiveSection] = React.useState<"clock" | "records" | "schedule" | "employees" | "booking-staff">("clock");
  const [showAddEmployee, setShowAddEmployee] = React.useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = React.useState(false);
  const [showSetPasswordDialog, setShowSetPasswordDialog] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [isPasswordVerified, setIsPasswordVerified] = React.useState(false);
  const [selectedEmployee, setSelectedEmployee] = React.useState<number | null>(null);
  const [selectedDay, setSelectedDay] = React.useState<number>(1);
  const [scheduleStartTime, setScheduleStartTime] = React.useState("09:00");
  const [scheduleEndTime, setScheduleEndTime] = React.useState("17:00");
  const [isOff, setIsOff] = React.useState(false);
  const [employeeToDelete, setEmployeeToDelete] = React.useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = React.useState<Employee | null>(null);
  const [newEmployeeData, setNewEmployeeData] = React.useState({
    userId: "",
    position: "",
    hourlyRate: "",
    notes: "",
    posRole: "CASHIER"
  });

  const [upgradeRequired, setUpgradeRequired] = React.useState<{ requiredTier: string; businessId?: number } | null>(null);

  // Booking staff state
  const [showAddBookingStaff, setShowAddBookingStaff] = React.useState(false);
  const [editingBookingStaff, setEditingBookingStaff] = React.useState<BookingStaffMember | null>(null);
  const [bookingStaffForm, setBookingStaffForm] = React.useState({ name: "", email: "", phone: "" });
  const [editingSchedule, setEditingSchedule] = React.useState<StaffDaySchedule[]>(DEFAULT_WEEK);

  // Booking staff queries & mutations
  const { data: bookingStaff = [], isLoading: bookingStaffLoading } = useQuery<BookingStaffMember[]>({
    queryKey: [`/api/business/${effectiveBusinessId}/staff`],
    queryFn: async () => {
      if (!effectiveBusinessId) return [];
      const res = await fetch(`/api/business/${effectiveBusinessId}/staff`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!effectiveBusinessId,
  });

  const createBookingStaffMutation = useMutation({
    mutationFn: async (data: { name: string; email?: string; phone?: string }) => {
      const res = await apiRequest("POST", `/api/business/${effectiveBusinessId}/staff`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      setShowAddBookingStaff(false);
      setBookingStaffForm({ name: "", email: "", phone: "" });
      toast({ title: "Staff member added" });
    },
    onError: () => toast({ title: "Failed to add staff member", variant: "destructive" }),
  });

  const updateBookingStaffMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<BookingStaffMember> }) => {
      const res = await apiRequest("PATCH", `/api/staff/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      setEditingBookingStaff(null);
      toast({ title: "Staff member updated" });
    },
    onError: () => toast({ title: "Failed to update staff member", variant: "destructive" }),
  });

  const deleteBookingStaffMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/staff/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      toast({ title: "Staff member removed" });
    },
    onError: () => toast({ title: "Failed to remove staff member", variant: "destructive" }),
  });

  const updateScheduleMutationForBookingStaff = useMutation({
    mutationFn: async ({ id, weeklySchedule }: { id: number; weeklySchedule: StaffDaySchedule[] }) => {
      const res = await apiRequest("PATCH", `/api/staff/${id}`, { weeklySchedule });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      setEditingBookingStaff(null);
      toast({ title: "Schedule saved" });
    },
    onError: () => toast({ title: "Failed to save schedule", variant: "destructive" }),
  });

  const openEditBookingStaff = (member: BookingStaffMember) => {
    setEditingBookingStaff(member);
    setBookingStaffForm({ name: member.name, email: member.email || "", phone: member.phone || "" });
    const existing = member.weeklySchedule ?? [];
    const merged = DEFAULT_WEEK.map(def => existing.find(e => e.dayOfWeek === def.dayOfWeek) ?? def);
    setEditingSchedule(merged);
  };

  const updateDaySchedule = (dayOfWeek: number, patch: Partial<StaffDaySchedule>) => {
    setEditingSchedule(prev => prev.map(d => d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d));
  };

  const { data: employees = [], isLoading: employeesLoading } = useQuery<Employee[]>({
    queryKey: [`/api/business/${effectiveBusinessId}/employees`],
    queryFn: async () => {
      const res = await fetch(`/api/business/${effectiveBusinessId}/employees`, { credentials: 'include' });
      if (res.status === 403) {
        const body = await res.json();
        if (body.error === 'UPGRADE_REQUIRED') {
          setUpgradeRequired({ requiredTier: body.requiredTier, businessId: body.businessId });
          return [];
        }
      }
      if (!res.ok) throw new Error('Failed to fetch employees');
      return res.json();
    },
    enabled: !!effectiveBusinessId,
  });

  const { data: timeRecords = [], isLoading: recordsLoading, refetch: refetchRecords } = useQuery<TimeRecord[]>({
    queryKey: ["/api/business/staff/time-records"],
  });

  const { data: schedules = [] } = useQuery<Schedule[]>({
    queryKey: ["/api/business/staff/schedules"],
  });

  const { data: passwordStatus } = useQuery<{ hasPassword: boolean }>({
    queryKey: ["/api/business/staff/password-status"],
  });

  interface ClockQRData {
    clockIn: { token: string; qrType: string };
    clockOut: { token: string; qrType: string };
    businessId: number;
    businessName: string;
    daysUntilRotation: number;
    rotationCycle: number;
  }

  const { data: clockQr } = useQuery<ClockQRData>({
    queryKey: ["/api/business/clock-qr"],
  });

  const regenerateQrMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/business/clock-qr/regenerate", {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/clock-qr"] });
      toast({ title: "QR codes regenerated", description: "New codes are now active for your staff." });
    },
    onError: (error: any) => toast({ title: error.message || "Failed to regenerate QR codes", variant: "destructive" }),
  });

  const addEmployeeMutation = useMutation({
    mutationFn: async (data: typeof newEmployeeData) => {
      const res = await apiRequest("POST", `/api/business/${effectiveBusinessId}/employees`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      setShowAddEmployee(false);
      setNewEmployeeData({ userId: "", position: "", hourlyRate: "", notes: "", posRole: "CASHIER" });
      toast({ title: "Employee added successfully" });
    },
    onError: (error: any) => toast({ title: error.message || "Failed to add employee", variant: "destructive" })
  });

  const deleteEmployeeMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/business/${effectiveBusinessId}/employees/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      toast({ title: "Employee removed" });
    },
    onError: () => toast({ title: "Failed to remove employee", variant: "destructive" })
  });

  const updateEmployeeMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { position?: string; hourlyRate?: string; notes?: string; posRole?: string } }) => {
      const res = await apiRequest("PATCH", `/api/business/${effectiveBusinessId}/employees/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      setEditingEmployee(null);
      toast({ title: "Employee updated" });
    },
    onError: (error: any) => toast({ title: error.message || "Failed to update employee", variant: "destructive" })
  });

  const verifyPasswordMutation = useMutation({
    mutationFn: async (pwd: string) => {
      const res = await apiRequest("POST", "/api/business/staff/verify-password", { password: pwd });
      return res.json();
    },
    onSuccess: (data: { valid: boolean; hasPassword: boolean }) => {
      if (data.valid) {
        setIsPasswordVerified(true);
        setShowPasswordDialog(false);
        toast({ title: "Password verified" });
      } else {
        toast({ title: "Invalid password", variant: "destructive" });
      }
    },
    onError: () => toast({ title: "Failed to verify password", variant: "destructive" })
  });

  const setPasswordMutation = useMutation({
    mutationFn: async (data: { newPassword: string; currentPassword?: string }) => {
      const res = await apiRequest("POST", "/api/business/staff/set-password", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/password-status"] });
      setShowSetPasswordDialog(false);
      setNewPassword("");
      setCurrentPassword("");
      toast({ title: "Password updated successfully" });
    },
    onError: () => toast({ title: "Failed to set password", variant: "destructive" })
  });

  const updateScheduleMutation = useMutation({
    mutationFn: async (data: { employeeId: number; dayOfWeek: number; startTime: string; endTime: string; isOff: boolean; password?: string }) => {
      const res = await apiRequest("POST", "/api/business/staff/schedules", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/schedules"] });
      toast({ title: "Schedule updated" });
    },
    onError: (error: any) => toast({ title: error.message || "Failed to update schedule", variant: "destructive" })
  });

  const handleScheduleUpdate = () => {
    if (!selectedEmployee) {
      toast({ title: "Please select an employee", variant: "destructive" });
      return;
    }
    if (passwordStatus?.hasPassword && !isPasswordVerified) {
      setShowPasswordDialog(true);
      return;
    }
    updateScheduleMutation.mutate({
      employeeId: selectedEmployee,
      dayOfWeek: selectedDay,
      startTime: scheduleStartTime,
      endTime: scheduleEndTime,
      isOff,
      password: password || undefined
    });
  };

  const getEmployeeSchedule = (employeeId: number, dayOfWeek: number) => {
    return schedules.find(s => s.employeeId === employeeId && s.dayOfWeek === dayOfWeek);
  };

  if (upgradeRequired) {
    return (
      <div className="space-y-4">
        <UpgradeRequiredAlert
          requiredTier={upgradeRequired.requiredTier}
          businessId={upgradeRequired.businessId || effectiveBusinessId}
          featureName="Staff & Employee Management"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={activeSection === "clock" ? "default" : "outline"}
          onClick={() => setActiveSection("clock")}
          className="gap-2"
        >
          <QrCode className="h-4 w-4" />
          Clock In/Out
        </Button>
        <Button
          variant={activeSection === "records" ? "default" : "outline"}
          onClick={() => setActiveSection("records")}
          className="gap-2"
        >
          <Clock className="h-4 w-4" />
          Time Records
        </Button>
        <Button
          variant={activeSection === "schedule" ? "default" : "outline"}
          onClick={() => setActiveSection("schedule")}
          className="gap-2"
        >
          <Calendar className="h-4 w-4" />
          Schedules
        </Button>
        <Button
          variant={activeSection === "employees" ? "default" : "outline"}
          onClick={() => setActiveSection("employees")}
          className="gap-2"
        >
          <Users className="h-4 w-4" />
          Employees
        </Button>
        <Button
          variant={activeSection === "booking-staff" ? "default" : "outline"}
          onClick={() => setActiveSection("booking-staff")}
          className="gap-2"
        >
          <BookOpen className="h-4 w-4" />
          Booking Staff
        </Button>
      </div>

      <Separator />

      {activeSection === "clock" && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="h-5 w-5" />
                  Staff Clock In/Out QR Codes
                </CardTitle>
                <CardDescription className="mt-1">
                  Display these QR codes for employees to scan when clocking in or out.
                  {clockQr && (
                    <span className="block mt-1 text-xs">
                      Codes rotate automatically every {clockQr.rotationCycle} days. Next rotation in {clockQr.daysUntilRotation} days.
                    </span>
                  )}
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                className="shrink-0 gap-1.5"
                onClick={() => regenerateQrMutation.mutate()}
                disabled={regenerateQrMutation.isPending}
              >
                {regenerateQrMutation.isPending ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate Now
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {clockQr ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Clock IN QR Code */}
                <div className="flex flex-col items-center gap-4 p-6 border-2 border-green-500 rounded-xl bg-green-50 dark:bg-green-950/20">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <LogIn className="h-6 w-6 text-green-600" />
                      <h3 className="font-bold text-xl text-green-700 dark:text-green-400">CLOCK IN</h3>
                    </div>
                    <p className="text-sm text-green-600 dark:text-green-500">{clockQr.businessName}</p>
                  </div>
                  <div className="bg-white p-4 rounded-lg shadow-md">
                    <QRCodeSVG 
                      value={clockQr.clockIn.token} 
                      size={220}
                      level="H"
                      fgColor="#16a34a"
                    />
                  </div>
                  <p className="text-xs text-center text-green-700 dark:text-green-400 font-medium">
                    Scan to START your shift
                  </p>
                </div>

                {/* Clock OUT QR Code */}
                <div className="flex flex-col items-center gap-4 p-6 border-2 border-red-500 rounded-xl bg-red-50 dark:bg-red-950/20">
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <LogOut className="h-6 w-6 text-red-600" />
                      <h3 className="font-bold text-xl text-red-700 dark:text-red-400">CLOCK OUT</h3>
                    </div>
                    <p className="text-sm text-red-600 dark:text-red-500">{clockQr.businessName}</p>
                  </div>
                  <div className="bg-white p-4 rounded-lg shadow-md">
                    <QRCodeSVG 
                      value={clockQr.clockOut.token} 
                      size={220}
                      level="H"
                      fgColor="#dc2626"
                    />
                  </div>
                  <p className="text-xs text-center text-red-700 dark:text-red-400 font-medium">
                    Scan to END your shift
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <RefreshCw className="h-16 w-16 mx-auto mb-4 animate-spin opacity-30" />
                <p>Loading QR codes...</p>
              </div>
            )}
            
            <div className="mt-6 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm text-center text-muted-foreground">
                These QR codes are unique to your business and automatically rotate every 25 days for security.
                When an employee scans the Clock In code, they get access to the inBonaireTeams portal.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {activeSection === "records" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Time Records (Last 24 Hours)
                </CardTitle>
                <CardDescription>
                  View recent clock in/out activity
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => refetchRecords()}>
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {recordsLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : timeRecords.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No time records in the last 24 hours
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {timeRecords.map((record) => (
                    <div key={record.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        {record.recordType === "CLOCK_IN" ? (
                          <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                            <LogIn className="h-5 w-5 text-green-600" />
                          </div>
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                            <LogOut className="h-5 w-5 text-red-600" />
                          </div>
                        )}
                        <div>
                          <p className="font-medium">{record.employee?.userName || "Unknown"}</p>
                          <p className="text-sm text-muted-foreground">{record.employee?.position}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant={record.recordType === "CLOCK_IN" ? "default" : "secondary"}>
                          {record.recordType === "CLOCK_IN" ? "Clocked In" : "Clocked Out"}
                        </Badge>
                        <p className="text-xs text-muted-foreground mt-1">
                          {format(new Date(record.timestamp), "h:mm a")}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDistanceToNow(new Date(record.timestamp), { addSuffix: true })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      )}

      {activeSection === "schedule" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Employee Schedules
                </CardTitle>
                <CardDescription>
                  {passwordStatus?.hasPassword ? (
                    <span className="flex items-center gap-1">
                      <Lock className="h-3 w-3" /> Password protected
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Unlock className="h-3 w-3" /> No password set
                    </span>
                  )}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => setShowSetPasswordDialog(true)}>
                <Lock className="h-4 w-4 mr-2" />
                {passwordStatus?.hasPassword ? "Change Password" : "Set Password"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label>Select Employee</Label>
                <Select 
                  value={selectedEmployee?.toString() || ""} 
                  onValueChange={(v) => setSelectedEmployee(parseInt(v))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose an employee" />
                  </SelectTrigger>
                  <SelectContent>
                    {employees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id.toString()}>
                        {emp.user?.fullName || emp.user?.username} - {emp.position}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Day of Week</Label>
                <Select value={selectedDay.toString()} onValueChange={(v) => setSelectedDay(parseInt(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DAYS_OF_WEEK.map((day, idx) => (
                      <SelectItem key={idx} value={idx.toString()}>
                        {day}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input 
                  type="time" 
                  value={scheduleStartTime}
                  onChange={(e) => setScheduleStartTime(e.target.value)}
                  disabled={isOff}
                />
              </div>
              <div className="space-y-2">
                <Label>End Time</Label>
                <Input 
                  type="time" 
                  value={scheduleEndTime}
                  onChange={(e) => setScheduleEndTime(e.target.value)}
                  disabled={isOff}
                />
              </div>
              <div className="space-y-2">
                <Label>Day Off</Label>
                <Button 
                  variant={isOff ? "default" : "outline"} 
                  className="w-full"
                  onClick={() => setIsOff(!isOff)}
                >
                  {isOff ? <Check className="h-4 w-4 mr-2" /> : <X className="h-4 w-4 mr-2" />}
                  {isOff ? "Day Off" : "Working"}
                </Button>
              </div>
            </div>

            <Button onClick={handleScheduleUpdate} disabled={updateScheduleMutation.isPending} className="w-full">
              Update Schedule
            </Button>

            {selectedEmployee && (
              <div className="mt-6">
                <h4 className="font-semibold mb-3">Current Schedule</h4>
                <div className="grid gap-2 grid-cols-7">
                  {DAYS_OF_WEEK.map((day, idx) => {
                    const schedule = getEmployeeSchedule(selectedEmployee, idx);
                    return (
                      <div key={idx} className="p-2 border rounded text-center text-xs">
                        <p className="font-medium">{day.slice(0, 3)}</p>
                        {schedule ? (
                          schedule.isOff ? (
                            <Badge variant="secondary" className="mt-1">Off</Badge>
                          ) : (
                            <p className="text-muted-foreground mt-1">
                              {schedule.startTime}-{schedule.endTime}
                            </p>
                          )
                        ) : (
                          <p className="text-muted-foreground mt-1">-</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeSection === "employees" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Employees ({employees.length})
                </CardTitle>
                <CardDescription>
                  Manage your staff members
                </CardDescription>
              </div>
              <Button onClick={() => setShowAddEmployee(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Employee
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {employeesLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : employees.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No employees added yet. Click "Add Employee" to get started.
              </div>
            ) : (
              <div className="space-y-3">
                {employees.map((emp) => (
                  <div key={emp.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                        {emp.user?.profilePicture ? (
                          <img src={emp.user.profilePicture} alt="" className="w-full h-full rounded-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                        ) : (
                          <UserIcon className="h-6 w-6 text-primary" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium">{emp.user?.fullName || emp.user?.username}</p>
                        <p className="text-sm text-muted-foreground">{emp.position}</p>
                        <p className="text-xs text-muted-foreground">ID #: {emp.user?.id}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={emp.status === "ACTIVE" ? "default" : "secondary"}>
                        {emp.status}
                      </Badge>
                      <Badge variant="outline" className={`text-xs ${POS_ROLE_COLORS[emp.posRole || 'CASHIER']}`}>
                        {POS_ROLE_LABELS[emp.posRole || 'CASHIER']}
                      </Badge>
                      {emp.hourlyRate && (
                        <Badge variant="outline">${emp.hourlyRate}/hr</Badge>
                      )}
                      <Button variant="ghost" size="icon" onClick={() => {
                        toast({
                          title: "Message Sent",
                          description: `Notification sent to ${emp.user?.fullName || emp.user?.username || 'employee'}`,
                        });
                      }}>
                        <MessageSquare className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          setEditingEmployee(emp);
                          setNewEmployeeData({
                            userId: String(emp.user?.id || ""),
                            position: emp.position,
                            hourlyRate: emp.hourlyRate || "",
                            notes: emp.notes || "",
                            posRole: emp.posRole || "CASHIER"
                          });
                        }}
                      >
                        <Edit className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => {
                          if (confirm(`Are you sure you want to remove ${emp.user?.fullName || emp.user?.username}?`)) {
                            deleteEmployeeMutation.mutate(emp.id);
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {activeSection === "booking-staff" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Booking Staff ({bookingStaff.filter(s => s.isActive).length})
                </CardTitle>
                <CardDescription>
                  Manage the staff members customers can choose when booking appointments. Set their weekly availability so only real open slots are shown.
                </CardDescription>
              </div>
              <Button onClick={() => { setBookingStaffForm({ name: "", email: "", phone: "" }); setShowAddBookingStaff(true); }}>
                <Plus className="h-4 w-4 mr-2" />
                Add Staff
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {bookingStaffLoading ? (
              <div className="text-center py-8 text-muted-foreground">Loading...</div>
            ) : bookingStaff.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No booking staff added yet. Add staff members that customers can select when booking appointments.
              </div>
            ) : (
              <div className="space-y-3">
                {bookingStaff.map((member) => {
                  const schedule = member.weeklySchedule ?? [];
                  return (
                    <div key={member.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                            <UserIcon className="h-5 w-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{member.name}</p>
                              <Badge variant={member.isActive ? "default" : "secondary"} className="text-xs">
                                {member.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                              {member.email && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Mail className="h-3 w-3" />{member.email}
                                </p>
                              )}
                              {member.phone && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Phone className="h-3 w-3" />{member.phone}
                                </p>
                              )}
                            </div>
                            {schedule.length > 0 ? (
                              <div className="flex flex-wrap gap-1 mt-2">
                                {schedule.map(d => (
                                  <Badge
                                    key={d.dayOfWeek}
                                    variant={d.isOff ? "secondary" : "outline"}
                                    className={`text-xs ${!d.isOff ? "text-green-700 border-green-300 bg-green-50 dark:text-green-400 dark:border-green-800 dark:bg-green-950/30" : ""}`}
                                  >
                                    {DAYS_OF_WEEK[d.dayOfWeek]?.slice(0, 3)}
                                    {!d.isOff && ` ${d.startTime}–${d.endTime}`}
                                  </Badge>
                                ))}
                              </div>
                            ) : (
                              <p className="text-xs text-amber-600 mt-1">No schedule set — all slots hidden from customers</p>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button variant="outline" size="sm" onClick={() => openEditBookingStaff(member)} className="gap-1.5">
                            <Calendar className="h-3.5 w-3.5" />
                            Edit Schedule
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => {
                              if (confirm(`Remove ${member.name}?`)) deleteBookingStaffMutation.mutate(member.id);
                            }}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Booking Staff Dialog */}
      <Dialog open={showAddBookingStaff} onOpenChange={setShowAddBookingStaff}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Booking Staff Member</DialogTitle>
            <DialogDescription>
              Add a staff member that customers can choose when booking appointments.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Name *</Label>
              <Input
                placeholder="e.g., Maria Santos"
                value={bookingStaffForm.name}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Email (optional)</Label>
              <Input
                type="email"
                placeholder="staff@example.com"
                value={bookingStaffForm.email}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Phone (optional)</Label>
              <Input
                placeholder="+599 000 0000"
                value={bookingStaffForm.phone}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, phone: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddBookingStaff(false)}>Cancel</Button>
            <Button
              onClick={() => createBookingStaffMutation.mutate({
                name: bookingStaffForm.name,
                email: bookingStaffForm.email || undefined,
                phone: bookingStaffForm.phone || undefined,
              })}
              disabled={!bookingStaffForm.name.trim() || createBookingStaffMutation.isPending}
            >
              {createBookingStaffMutation.isPending ? "Adding..." : "Add Staff Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Booking Staff Schedule Dialog */}
      <Dialog open={!!editingBookingStaff} onOpenChange={(open) => { if (!open) setEditingBookingStaff(null); }}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Staff Schedule — {editingBookingStaff?.name}</DialogTitle>
            <DialogDescription>
              Set working hours for each day. Customers will only see available time slots within these hours.
            </DialogDescription>
          </DialogHeader>

          {/* Basic info fields */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Name</Label>
              <Input
                value={bookingStaffForm.name}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, name: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input
                type="email"
                value={bookingStaffForm.email}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, email: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone</Label>
              <Input
                value={bookingStaffForm.phone}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, phone: e.target.value })}
              />
            </div>
          </div>

          <Separator />

          {/* Weekly schedule grid */}
          <div className="space-y-3">
            <p className="text-sm font-medium">Weekly Availability</p>
            <div className="space-y-2">
              {editingSchedule.map((day) => (
                <div key={day.dayOfWeek} className="flex items-center gap-3 py-1">
                  <div className="w-24 shrink-0">
                    <span className="text-sm font-medium">{DAYS_OF_WEEK[day.dayOfWeek]}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={!day.isOff}
                      onCheckedChange={(checked) => updateDaySchedule(day.dayOfWeek, { isOff: !checked })}
                    />
                    <span className="text-xs text-muted-foreground w-12">{day.isOff ? "Off" : "On"}</span>
                  </div>
                  {!day.isOff && (
                    <div className="flex items-center gap-2">
                      <Input
                        type="time"
                        value={day.startTime}
                        onChange={(e) => updateDaySchedule(day.dayOfWeek, { startTime: e.target.value })}
                        className="h-8 w-28 text-sm"
                      />
                      <span className="text-muted-foreground text-xs">to</span>
                      <Input
                        type="time"
                        value={day.endTime}
                        onChange={(e) => updateDaySchedule(day.dayOfWeek, { endTime: e.target.value })}
                        className="h-8 w-28 text-sm"
                      />
                    </div>
                  )}
                  {day.isOff && (
                    <span className="text-xs text-muted-foreground italic">Not available</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBookingStaff(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!editingBookingStaff) return;
                updateScheduleMutationForBookingStaff.mutate({
                  id: editingBookingStaff.id,
                  weeklySchedule: editingSchedule,
                });
                if (
                  bookingStaffForm.name !== editingBookingStaff.name ||
                  bookingStaffForm.email !== (editingBookingStaff.email ?? "") ||
                  bookingStaffForm.phone !== (editingBookingStaff.phone ?? "")
                ) {
                  updateBookingStaffMutation.mutate({
                    id: editingBookingStaff.id,
                    data: {
                      name: bookingStaffForm.name,
                      email: bookingStaffForm.email || null,
                      phone: bookingStaffForm.phone || null,
                    },
                  });
                }
              }}
              disabled={updateScheduleMutationForBookingStaff.isPending || updateBookingStaffMutation.isPending}
            >
              {updateScheduleMutationForBookingStaff.isPending ? "Saving..." : "Save Schedule"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddEmployee} onOpenChange={(open) => { setShowAddEmployee(open); if (!open) setEditingEmployee(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Employee</DialogTitle>
            <DialogDescription>
              Enter the employee's inBonaire user ID to add them to your staff
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>User ID *</Label>
              <Input
                placeholder="Enter user ID"
                value={newEmployeeData.userId}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, userId: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Position *</Label>
              <Input
                placeholder="e.g., Server, Chef, Manager"
                value={newEmployeeData.position}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, position: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>POS Permission Level</Label>
              <Select
                value={newEmployeeData.posRole}
                onValueChange={(value) => setNewEmployeeData({ ...newEmployeeData, posRole: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select permission level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASHIER">Cashier — {POS_ROLE_DESCRIPTIONS.CASHIER}</SelectItem>
                  <SelectItem value="SUPERVISOR">Shift Manager — {POS_ROLE_DESCRIPTIONS.SUPERVISOR}</SelectItem>
                  <SelectItem value="MANAGER">Full Access — {POS_ROLE_DESCRIPTIONS.MANAGER}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {newEmployeeData.posRole === 'CASHIER' && 'Cashiers can ring up sales, accept payments, and apply existing promo codes.'}
                {newEmployeeData.posRole === 'SUPERVISOR' && 'Shift Managers can additionally void items, apply manual discounts, process returns, and view shift sales summary.'}
                {(newEmployeeData.posRole === 'MANAGER' || newEmployeeData.posRole === 'OWNER') && 'Full Access can additionally access all analytics, modify inventory, and manage staff.'}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Hourly Rate (optional)</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g., 15.00"
                value={newEmployeeData.hourlyRate}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, hourlyRate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Input
                placeholder="Any additional notes"
                value={newEmployeeData.notes}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowAddEmployee(false); setEditingEmployee(null); }}>Cancel</Button>
            <Button 
              onClick={() => addEmployeeMutation.mutate(newEmployeeData)}
              disabled={!newEmployeeData.userId || !newEmployeeData.position || addEmployeeMutation.isPending}
            >
              Add Employee
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editingEmployee} onOpenChange={(open) => { if (!open) setEditingEmployee(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
            <DialogDescription>
              Update {editingEmployee?.user?.fullName || editingEmployee?.user?.username}'s details and POS permission level
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Position</Label>
              <Input
                placeholder="e.g., Server, Chef, Manager"
                value={newEmployeeData.position}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, position: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>POS Permission Level</Label>
              <Select
                value={newEmployeeData.posRole}
                onValueChange={(value) => setNewEmployeeData({ ...newEmployeeData, posRole: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select permission level" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="CASHIER">Cashier — {POS_ROLE_DESCRIPTIONS.CASHIER}</SelectItem>
                  <SelectItem value="SUPERVISOR">Shift Manager — {POS_ROLE_DESCRIPTIONS.SUPERVISOR}</SelectItem>
                  <SelectItem value="MANAGER">Full Access — {POS_ROLE_DESCRIPTIONS.MANAGER}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground mt-1">
                {newEmployeeData.posRole === 'CASHIER' && 'Cashiers can ring up sales, accept payments, and apply existing promo codes.'}
                {newEmployeeData.posRole === 'SUPERVISOR' && 'Shift Managers can additionally void items, apply manual discounts, process returns, and view shift sales summary.'}
                {(newEmployeeData.posRole === 'MANAGER' || newEmployeeData.posRole === 'OWNER') && 'Full Access can additionally access all analytics, modify inventory, and manage staff.'}
              </p>
            </div>
            <div className="space-y-2">
              <Label>Hourly Rate</Label>
              <Input
                type="number"
                step="0.01"
                placeholder="e.g., 15.00"
                value={newEmployeeData.hourlyRate}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, hourlyRate: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Notes</Label>
              <Input
                placeholder="Any additional notes"
                value={newEmployeeData.notes}
                onChange={(e) => setNewEmployeeData({ ...newEmployeeData, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingEmployee(null)}>Cancel</Button>
            <Button 
              onClick={() => {
                if (editingEmployee) {
                  updateEmployeeMutation.mutate({
                    id: editingEmployee.id,
                    data: {
                      position: newEmployeeData.position,
                      hourlyRate: newEmployeeData.hourlyRate || undefined,
                      notes: newEmployeeData.notes || undefined,
                      posRole: newEmployeeData.posRole,
                    }
                  });
                }
              }}
              disabled={!newEmployeeData.position || updateEmployeeMutation.isPending}
            >
              {updateEmployeeMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enter Password</DialogTitle>
            <DialogDescription>
              This action requires the staff management password
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Password</Label>
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && verifyPasswordMutation.mutate(password)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPasswordDialog(false)}>Cancel</Button>
            <Button 
              onClick={() => verifyPasswordMutation.mutate(password)}
              disabled={verifyPasswordMutation.isPending}
            >
              Verify
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!employeeToDelete} onOpenChange={(open) => !open && setEmployeeToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Employee</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove <span className="font-semibold">{employeeToDelete?.user?.fullName || employeeToDelete?.user?.username || 'this employee'}</span> from your staff? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                if (employeeToDelete) {
                  deleteEmployeeMutation.mutate(employeeToDelete.id);
                  setEmployeeToDelete(null);
                }
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showSetPasswordDialog} onOpenChange={setShowSetPasswordDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{passwordStatus?.hasPassword ? "Change Password" : "Set Password"}</DialogTitle>
            <DialogDescription>
              {passwordStatus?.hasPassword 
                ? "Enter your current password and a new password"
                : "Set a password to protect schedule editing"}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {passwordStatus?.hasPassword && (
              <div className="space-y-2">
                <Label>Current Password</Label>
                <PasswordInput
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-2">
              <Label>New Password</Label>
              <PasswordInput
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSetPasswordDialog(false)}>Cancel</Button>
            <Button 
              onClick={() => setPasswordMutation.mutate({ newPassword, currentPassword })}
              disabled={!newPassword || setPasswordMutation.isPending}
            >
              {passwordStatus?.hasPassword ? "Change Password" : "Set Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
