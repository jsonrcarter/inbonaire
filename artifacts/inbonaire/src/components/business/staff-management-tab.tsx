import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { UserSearchInput, SearchUser } from "@/components/business/user-search-input";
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
import { isBusinessPro } from "@/lib/subscription";
import { useWebSocket } from "@/hooks/use-websocket";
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
  linkedEmployeeId: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  profilePhoto: string | null;
  services: number[] | null;
  isActive: boolean;
  weeklySchedule: StaffDaySchedule[] | null;
  createdAt: string;
}

interface BusinessServiceItem {
  id: number;
  name: string;
  duration: number;
  price: string | null;
}

const DEFAULT_WEEK: StaffDaySchedule[] = DAYS_OF_WEEK.map((_, i) => ({
  dayOfWeek: i,
  startTime: "09:00",
  endTime: "17:00",
  isOff: i === 0 || i === 6, // off on Sunday and Saturday by default
}));

interface StaffManagementTabProps {
  businessId?: number;
  subscriptionType?: string | null;
}

export function StaffManagementTab({ businessId, subscriptionType }: StaffManagementTabProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { subscribe } = useWebSocket();

  // Try to get businessId and subscriptionType from context if not provided as prop
  const contextQueryData = useQuery<{ business: any; businessAccount: any }>({
    queryKey: ["/api/user/business"],
    enabled: !businessId,
  })?.data;
  const contextBusiness = contextQueryData?.business;
  const contextBusinessAccount = contextQueryData?.businessAccount;

  const effectiveBusinessId = businessId || contextBusiness?.id;
  const effectiveSubscriptionType = subscriptionType ?? contextBusinessAccount?.subscriptionType ?? null;

  // Listen for real-time staff sync events from other sessions / managers
  React.useEffect(() => {
    return subscribe("teams:staff-update", () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
    });
  }, [subscribe, queryClient, effectiveBusinessId]);

  const [activeSection, setActiveSection] = React.useState<"clock" | "records" | "schedule" | "employees" | "booking-staff">("clock");
  const [showAddEmployee, setShowAddEmployee] = React.useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = React.useState(false);
  const [showSetPasswordDialog, setShowSetPasswordDialog] = React.useState(false);
  const [password, setPassword] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [currentPassword, setCurrentPassword] = React.useState("");
  const [isPasswordVerified, setIsPasswordVerified] = React.useState(false);
  const [selectedEmployee, setSelectedEmployee] = React.useState<number | null>(null);
  const [selectedDays, setSelectedDays] = React.useState<Set<number>>(new Set([1]));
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
  const [selectedSearchUser, setSelectedSearchUser] = React.useState<SearchUser | null>(null);

  const [upgradeRequired, setUpgradeRequired] = React.useState<{ requiredTier: string; businessId?: number } | null>(null);

  // Booking staff state
  const [showAddBookingStaff, setShowAddBookingStaff] = React.useState(false);
  const [editingBookingStaff, setEditingBookingStaff] = React.useState<BookingStaffMember | null>(null);
  const [bookingStaffForm, setBookingStaffForm] = React.useState({ name: "", phone: "" });
  const [editingSchedule, setEditingSchedule] = React.useState<StaffDaySchedule[]>(DEFAULT_WEEK);
  const [addSchedule, setAddSchedule] = React.useState<StaffDaySchedule[]>(DEFAULT_WEEK);
  const [addLinkedEmployee, setAddLinkedEmployee] = React.useState<{ id: number; name: string; photo: string | null } | null>(null);
  const [addServices, setAddServices] = React.useState<number[]>([]);
  const [editLinkedEmployee, setEditLinkedEmployee] = React.useState<{ id: number; name: string; photo: string | null } | null>(null);
  const [editServices, setEditServices] = React.useState<number[]>([]);
  const [showAddEmployeePicker, setShowAddEmployeePicker] = React.useState(false);
  const [showEditEmployeePicker, setShowEditEmployeePicker] = React.useState(false);
  const [employeeSearch, setEmployeeSearch] = React.useState("");

  // Business services for multi-select in booking staff form
  const { data: businessServicesList = [] } = useQuery<BusinessServiceItem[]>({
    queryKey: [`/api/business/${effectiveBusinessId}/services`],
    queryFn: async () => {
      if (!effectiveBusinessId) return [];
      const res = await fetch(`/api/business/${effectiveBusinessId}/services`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!effectiveBusinessId,
  });

  const toggleService = (id: number, current: number[], setter: (v: number[]) => void) => {
    setter(current.includes(id) ? current.filter(s => s !== id) : [...current, id]);
  };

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
    mutationFn: async (data: { name: string; phone?: string; linkedEmployeeId?: number; profilePhoto?: string; services?: number[]; weeklySchedule?: StaffDaySchedule[] }) => {
      const res = await apiRequest("POST", `/api/business/${effectiveBusinessId}/staff`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      setShowAddBookingStaff(false);
      setBookingStaffForm({ name: "", phone: "" });
      setAddLinkedEmployee(null);
      setAddServices([]);
      setAddSchedule(DEFAULT_WEEK);
      setShowAddEmployeePicker(false);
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
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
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
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/employees`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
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
    setBookingStaffForm({ name: member.name, phone: member.phone || "" });
    const existing = member.weeklySchedule ?? [];
    const merged = DEFAULT_WEEK.map(def => existing.find(e => e.dayOfWeek === def.dayOfWeek) ?? def);
    setEditingSchedule(merged);
    setEditServices(member.services ?? []);
    if (member.linkedEmployeeId) {
      const emp = employees.find(e => e.id === member.linkedEmployeeId);
      setEditLinkedEmployee(emp ? { id: emp.id, name: emp.user?.fullName || emp.user?.username || "", photo: emp.user?.profilePicture || null } : null);
    } else {
      setEditLinkedEmployee(null);
    }
    setShowEditEmployeePicker(false);
  };

  const updateAddDaySchedule = (dayOfWeek: number, patch: Partial<StaffDaySchedule>) => {
    setAddSchedule(prev => prev.map(d => d.dayOfWeek === dayOfWeek ? { ...d, ...patch } : d));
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
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
      setShowAddEmployee(false);
      setNewEmployeeData({ userId: "", position: "", hourlyRate: "", notes: "", posRole: "CASHIER" });
      setSelectedSearchUser(null);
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
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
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
      queryClient.invalidateQueries({ queryKey: [`/api/business/${effectiveBusinessId}/staff`] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff"] });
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

  const handleScheduleUpdate = async () => {
    if (!selectedEmployee) {
      toast({ title: "Please select an employee", variant: "destructive" });
      return;
    }
    if (selectedDays.size === 0) {
      toast({ title: "Select at least one day", variant: "destructive" });
      return;
    }
    if (passwordStatus?.hasPassword && !isPasswordVerified) {
      setShowPasswordDialog(true);
      return;
    }
    const days = Array.from(selectedDays);
    try {
      await Promise.all(
        days.map((dayOfWeek) =>
          apiRequest("POST", "/api/business/staff/schedules", {
            employeeId: selectedEmployee,
            dayOfWeek,
            startTime: scheduleStartTime,
            endTime: scheduleEndTime,
            isOff,
            password: password || undefined,
          }).then((r) => r.json())
        )
      );
      queryClient.invalidateQueries({ queryKey: ["/api/business/staff/schedules"] });
      toast({ title: `Schedule updated for ${days.length} ${days.length === 1 ? "day" : "days"}` });
    } catch (err: any) {
      toast({ title: err?.message || "Failed to update schedule", variant: "destructive" });
    }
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
        !isBusinessPro(effectiveSubscriptionType) ? (
          <UpgradeRequiredAlert
            requiredTier="INBONAIRE_TEAMS"
            featureName="Employee Clock-In/Out"
            businessId={effectiveBusinessId}
          />
        ) : (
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
        )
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
        !isBusinessPro(effectiveSubscriptionType) ? (
          <UpgradeRequiredAlert
            requiredTier="INBONAIRE_TEAMS"
            featureName="Employee Schedules & Clock-in"
            businessId={effectiveBusinessId}
          />
        ) : (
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
              <div className="flex items-center justify-between">
                <Label>Days of Week</Label>
                <div className="flex gap-3 text-xs">
                  <button
                    type="button"
                    className="text-primary hover:underline"
                    onClick={() => setSelectedDays(new Set([1, 2, 3, 4, 5]))}
                  >
                    All weekdays
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground hover:underline"
                    onClick={() => setSelectedDays(new Set())}
                  >
                    Clear
                  </button>
                </div>
              </div>
              <div className="flex gap-1.5 flex-wrap">
                {DAYS_OF_WEEK.map((day, idx) => {
                  const isSelected = selectedDays.has(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setSelectedDays((prev) => {
                          const next = new Set(prev);
                          if (next.has(idx)) next.delete(idx);
                          else next.add(idx);
                          return next;
                        });
                      }}
                      className={`px-3 py-1.5 rounded-md text-sm font-medium border transition-colors ${
                        isSelected
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-input hover:bg-accent hover:text-accent-foreground"
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  );
                })}
              </div>
              {selectedDays.size === 0 && (
                <p className="text-xs text-muted-foreground">Select at least one day to enable saving.</p>
              )}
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

            <div className="space-y-1">
              <Button
                onClick={handleScheduleUpdate}
                disabled={selectedDays.size === 0}
                className="w-full"
                title={selectedDays.size === 0 ? "Select at least one day" : undefined}
              >
                Update Schedule{selectedDays.size > 1 ? ` (${selectedDays.size} days)` : ""}
              </Button>
              {selectedDays.size === 0 && (
                <p className="text-xs text-center text-muted-foreground">Select at least one day</p>
              )}
            </div>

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
        )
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
              <Button onClick={() => { setBookingStaffForm({ name: "", phone: "" }); setAddLinkedEmployee(null); setAddServices([]); setAddSchedule(DEFAULT_WEEK); setShowAddBookingStaff(true); }}>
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
                  const memberServiceNames = (member.services ?? [])
                    .map(sId => businessServicesList.find(s => s.id === sId)?.name)
                    .filter(Boolean) as string[];
                  return (
                    <div key={member.id} className="border rounded-lg p-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                            {member.profilePhoto ? (
                              <img src={member.profilePhoto} alt={member.name} className="w-full h-full object-cover" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }} />
                            ) : (
                              <UserIcon className="h-5 w-5 text-primary" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <p className="font-medium">{member.name}</p>
                              <Badge variant={member.isActive ? "default" : "secondary"} className="text-xs">
                                {member.isActive ? "Active" : "Inactive"}
                              </Badge>
                            </div>
                            {member.phone && (
                              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                <Phone className="h-3 w-3" />{member.phone}
                              </p>
                            )}
                            {memberServiceNames.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1">
                                {memberServiceNames.map(name => (
                                  <Badge key={name} variant="outline" className="text-xs bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/30 dark:text-blue-400 dark:border-blue-800">
                                    {name}
                                  </Badge>
                                ))}
                              </div>
                            )}
                            {schedule.length > 0 ? (
                              <div className="flex flex-wrap gap-1 mt-1.5">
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
                            <Edit className="h-3.5 w-3.5" />
                            Edit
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
      <Dialog open={showAddBookingStaff} onOpenChange={(open) => {
        setShowAddBookingStaff(open);
        if (!open) { setShowAddEmployeePicker(false); setEmployeeSearch(""); }
      }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Booking Staff Member</DialogTitle>
            <DialogDescription>
              Link a team member so customers can choose them when booking. Set their services and weekly availability.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            {/* Employee picker */}
            <div className="space-y-2">
              <Label>Team Member *</Label>
              {addLinkedEmployee ? (
                <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                    {addLinkedEmployee.photo ? (
                      <img src={addLinkedEmployee.photo} alt={addLinkedEmployee.name} className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{addLinkedEmployee.name}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => { setAddLinkedEmployee(null); setBookingStaffForm({ ...bookingStaffForm, name: "" }); }}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2"
                  onClick={() => { setShowAddEmployeePicker(!showAddEmployeePicker); setEmployeeSearch(""); }}
                >
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  Choose Team Member
                </Button>
              )}
              {showAddEmployeePicker && (
                <div className="border rounded-lg p-2 bg-background shadow-sm">
                  <Input
                    placeholder="Search employees..."
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    className="mb-2 h-8"
                    autoFocus
                  />
                  <ScrollArea className="h-40">
                    <div className="space-y-1">
                      {employees
                        .filter(emp => (emp.user?.fullName || emp.user?.username || "").toLowerCase().includes(employeeSearch.toLowerCase()))
                        .map(emp => (
                          <button
                            key={emp.id}
                            type="button"
                            className="w-full flex items-center gap-3 p-2 rounded hover:bg-muted text-left transition-colors"
                            onClick={() => {
                              const name = emp.user?.fullName || emp.user?.username || "";
                              const photo = emp.user?.profilePicture || null;
                              setAddLinkedEmployee({ id: emp.id, name, photo });
                              setBookingStaffForm({ ...bookingStaffForm, name });
                              setShowAddEmployeePicker(false);
                            }}
                          >
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                              {emp.user?.profilePicture ? (
                                <img src={emp.user.profilePicture} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <UserIcon className="h-4 w-4 text-primary" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{emp.user?.fullName || emp.user?.username}</p>
                              <p className="text-xs text-muted-foreground">{emp.position}</p>
                            </div>
                          </button>
                        ))}
                      {employees.filter(emp => (emp.user?.fullName || emp.user?.username || "").toLowerCase().includes(employeeSearch.toLowerCase())).length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No employees found</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>

            {/* Display name (auto-filled, editable) */}
            <div className="space-y-2">
              <Label>Display Name *</Label>
              <Input
                placeholder="Name shown to customers"
                value={bookingStaffForm.name}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, name: e.target.value })}
              />
            </div>

            {/* Phone */}
            <div className="space-y-2">
              <Label>Phone (optional)</Label>
              <Input
                placeholder="+599 000 0000"
                value={bookingStaffForm.phone}
                onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, phone: e.target.value })}
              />
            </div>

            {/* Services multi-select */}
            {businessServicesList.length > 0 && (
              <div className="space-y-2">
                <Label>Services Offered</Label>
                <div className="flex flex-wrap gap-2">
                  {businessServicesList.map(svc => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id, addServices, setAddServices)}
                      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                        addServices.includes(svc.id)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border hover:bg-muted"
                      }`}
                    >
                      {svc.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            {/* Weekly schedule grid */}
            <div className="space-y-3">
              <p className="text-sm font-medium">Weekly Availability</p>
              <div className="space-y-2">
                {addSchedule.map((day) => (
                  <div key={day.dayOfWeek} className="flex items-center gap-3 py-1">
                    <div className="w-24 shrink-0">
                      <span className="text-sm font-medium">{DAYS_OF_WEEK[day.dayOfWeek]}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch
                        checked={!day.isOff}
                        onCheckedChange={(checked) => updateAddDaySchedule(day.dayOfWeek, { isOff: !checked })}
                      />
                      <span className="text-xs text-muted-foreground w-12">{day.isOff ? "Off" : "On"}</span>
                    </div>
                    {!day.isOff && (
                      <div className="flex items-center gap-2">
                        <Input
                          type="time"
                          value={day.startTime}
                          onChange={(e) => updateAddDaySchedule(day.dayOfWeek, { startTime: e.target.value })}
                          className="h-8 w-28 text-sm"
                        />
                        <span className="text-muted-foreground text-xs">to</span>
                        <Input
                          type="time"
                          value={day.endTime}
                          onChange={(e) => updateAddDaySchedule(day.dayOfWeek, { endTime: e.target.value })}
                          className="h-8 w-28 text-sm"
                        />
                      </div>
                    )}
                    {day.isOff && <span className="text-xs text-muted-foreground italic">Not available</span>}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddBookingStaff(false)}>Cancel</Button>
            <Button
              onClick={() => createBookingStaffMutation.mutate({
                name: bookingStaffForm.name,
                phone: bookingStaffForm.phone || undefined,
                linkedEmployeeId: addLinkedEmployee?.id,
                profilePhoto: addLinkedEmployee?.photo || undefined,
                services: addServices.length > 0 ? addServices : undefined,
                weeklySchedule: addSchedule,
              })}
              disabled={!bookingStaffForm.name.trim() || createBookingStaffMutation.isPending}
            >
              {createBookingStaffMutation.isPending ? "Adding..." : "Add Staff Member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Booking Staff Dialog */}
      <Dialog open={!!editingBookingStaff} onOpenChange={(open) => { if (!open) { setEditingBookingStaff(null); setShowEditEmployeePicker(false); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Booking Staff — {editingBookingStaff?.name}</DialogTitle>
            <DialogDescription>
              Update team member, services, and working hours. Customers will only see slots within these hours.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            {/* Employee picker */}
            <div className="space-y-2">
              <Label>Team Member</Label>
              {editLinkedEmployee ? (
                <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/30">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                    {editLinkedEmployee.photo ? (
                      <img src={editLinkedEmployee.photo} alt={editLinkedEmployee.name} className="w-full h-full object-cover" />
                    ) : (
                      <UserIcon className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{editLinkedEmployee.name}</p>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => setShowEditEmployeePicker(!showEditEmployeePicker)}>
                    Change
                  </Button>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full justify-start gap-2"
                  onClick={() => { setShowEditEmployeePicker(!showEditEmployeePicker); setEmployeeSearch(""); }}
                >
                  <UserIcon className="h-4 w-4 text-muted-foreground" />
                  Choose Team Member
                </Button>
              )}
              {showEditEmployeePicker && (
                <div className="border rounded-lg p-2 bg-background shadow-sm">
                  <Input
                    placeholder="Search employees..."
                    value={employeeSearch}
                    onChange={(e) => setEmployeeSearch(e.target.value)}
                    className="mb-2 h-8"
                    autoFocus
                  />
                  <ScrollArea className="h-40">
                    <div className="space-y-1">
                      {employees
                        .filter(emp => (emp.user?.fullName || emp.user?.username || "").toLowerCase().includes(employeeSearch.toLowerCase()))
                        .map(emp => (
                          <button
                            key={emp.id}
                            type="button"
                            className="w-full flex items-center gap-3 p-2 rounded hover:bg-muted text-left transition-colors"
                            onClick={() => {
                              const name = emp.user?.fullName || emp.user?.username || "";
                              const photo = emp.user?.profilePicture || null;
                              setEditLinkedEmployee({ id: emp.id, name, photo });
                              setBookingStaffForm({ ...bookingStaffForm, name });
                              setShowEditEmployeePicker(false);
                            }}
                          >
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 overflow-hidden">
                              {emp.user?.profilePicture ? (
                                <img src={emp.user.profilePicture} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <UserIcon className="h-4 w-4 text-primary" />
                              )}
                            </div>
                            <div>
                              <p className="text-sm font-medium">{emp.user?.fullName || emp.user?.username}</p>
                              <p className="text-xs text-muted-foreground">{emp.position}</p>
                            </div>
                          </button>
                        ))}
                      {employees.filter(emp => (emp.user?.fullName || emp.user?.username || "").toLowerCase().includes(employeeSearch.toLowerCase())).length === 0 && (
                        <p className="text-sm text-muted-foreground text-center py-4">No employees found</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              )}
            </div>

            {/* Basic info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Display Name</Label>
                <Input
                  value={bookingStaffForm.name}
                  onChange={(e) => setBookingStaffForm({ ...bookingStaffForm, name: e.target.value })}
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

            {/* Services multi-select */}
            {businessServicesList.length > 0 && (
              <div className="space-y-2">
                <Label>Services Offered</Label>
                <div className="flex flex-wrap gap-2">
                  {businessServicesList.map(svc => (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => toggleService(svc.id, editServices, setEditServices)}
                      className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${
                        editServices.includes(svc.id)
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-background text-foreground border-border hover:bg-muted"
                      }`}
                    >
                      {svc.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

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
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBookingStaff(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!editingBookingStaff) return;
                updateBookingStaffMutation.mutate({
                  id: editingBookingStaff.id,
                  data: {
                    name: bookingStaffForm.name,
                    phone: bookingStaffForm.phone || null,
                    linkedEmployeeId: editLinkedEmployee?.id ?? null,
                    profilePhoto: editLinkedEmployee?.photo ?? null,
                    services: editServices,
                    weeklySchedule: editingSchedule,
                  } as any,
                });
              }}
              disabled={updateBookingStaffMutation.isPending || updateScheduleMutationForBookingStaff.isPending}
            >
              {updateBookingStaffMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddEmployee} onOpenChange={(open) => { setShowAddEmployee(open); if (!open) { setEditingEmployee(null); setSelectedSearchUser(null); setNewEmployeeData({ userId: "", position: "", hourlyRate: "", notes: "", posRole: "CASHIER" }); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Employee</DialogTitle>
            <DialogDescription>
              Enter the employee's inBonaire user ID to add them to your staff
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Find Employee *</Label>
              <UserSearchInput
                selectedUser={selectedSearchUser}
                onSelect={(user) => {
                  setSelectedSearchUser(user);
                  setNewEmployeeData({ ...newEmployeeData, userId: String(user.id) });
                }}
                onClear={() => {
                  setSelectedSearchUser(null);
                  setNewEmployeeData({ ...newEmployeeData, userId: "" });
                }}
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
