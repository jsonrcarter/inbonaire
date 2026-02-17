import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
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
  Award
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { demoEmployeePortalData, demoShifts } from "@/lib/demo-data";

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
}

const DAYS_OF_WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const demoClockStatus = {
  isClockedIn: demoEmployeePortalData.clockedIn,
  session: demoEmployeePortalData.clockedIn ? {
    id: 1,
    clockInTime: demoEmployeePortalData.clockInTime,
    clockOutTime: null,
    isActive: true,
    totalMinutes: Math.floor(demoEmployeePortalData.todayHours * 60)
  } : undefined
};

const demoRecentSessions: ClockSession[] = [
  { id: 1, clockInTime: new Date(Date.now() - 5.5 * 3600000).toISOString(), clockOutTime: null, isActive: true, totalMinutes: null },
  { id: 2, clockInTime: new Date(Date.now() - 24 * 3600000).toISOString(), clockOutTime: new Date(Date.now() - 16 * 3600000).toISOString(), isActive: false, totalMinutes: 480 },
  { id: 3, clockInTime: new Date(Date.now() - 48 * 3600000).toISOString(), clockOutTime: new Date(Date.now() - 40 * 3600000).toISOString(), isActive: false, totalMinutes: 420 },
];

export function EmployeeClockWidget() {
  const { data: apiClockStatus } = useQuery<{ isClockedIn: boolean; session?: ClockSession }>({
    queryKey: ["/api/teams/clock-status"],
    refetchInterval: 30000,
  });

  const { data: apiRecentSessions = [] } = useQuery<ClockSession[]>({
    queryKey: ["/api/teams/clock-sessions"],
  });

  const clockStatus = apiClockStatus || demoClockStatus;
  const recentSessions = apiRecentSessions.length > 0 ? apiRecentSessions : demoRecentSessions;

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
  );
}

const demoSchedule: EmployeeSchedule[] = demoEmployeePortalData.upcomingShifts.map((shift, idx) => {
  const shiftDate = new Date(shift.date);
  return {
    dayOfWeek: shiftDate.getDay(),
    startTime: shift.start,
    endTime: shift.end,
    isOff: false
  };
}).concat([
  { dayOfWeek: 0, startTime: "", endTime: "", isOff: true },
  { dayOfWeek: 6, startTime: "", endTime: "", isOff: true }
]);

export function EmployeeScheduleWidget() {
  const { data: apiSchedule = [] } = useQuery<EmployeeSchedule[]>({
    queryKey: ["/api/teams/my-schedule"],
  });

  const schedule = apiSchedule.length > 0 ? apiSchedule : demoSchedule;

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

const demoPerformance: PerformanceMetrics = {
  ordersProcessed: demoEmployeePortalData.performance.ordersServed,
  avgOrderTime: 8.5,
  customerRating: demoEmployeePortalData.performance.avgRating,
  attendance: demoEmployeePortalData.performance.punctualityScore,
  weeklyTarget: 150,
  weeklyActual: 127
};

export function EmployeePerformanceWidget() {
  const { data: apiPerformance } = useQuery<PerformanceMetrics>({
    queryKey: ["/api/teams/my-performance"],
  });

  const metrics = apiPerformance || demoPerformance;
  const targetProgress = Math.min((metrics.weeklyActual / metrics.weeklyTarget) * 100, 100);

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
        {/* Weekly Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1">
              <Target className="h-4 w-4" />
              Weekly Target
            </span>
            <span className="font-medium">{metrics.weeklyActual} / {metrics.weeklyTarget}</span>
          </div>
          <Progress value={targetProgress} className="h-2" />
        </div>

        <Separator />

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 bg-muted/50 rounded-lg text-center">
            <p className="text-2xl font-bold">{metrics.ordersProcessed}</p>
            <p className="text-xs text-muted-foreground">Orders</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg text-center">
            <p className="text-2xl font-bold">{metrics.avgOrderTime}m</p>
            <p className="text-xs text-muted-foreground">Avg Time</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg text-center">
            <div className="flex items-center justify-center gap-1">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <span className="text-2xl font-bold">{metrics.customerRating.toFixed(1)}</span>
            </div>
            <p className="text-xs text-muted-foreground">Rating</p>
          </div>
          <div className="p-3 bg-muted/50 rounded-lg text-center">
            <p className="text-2xl font-bold">{metrics.attendance}%</p>
            <p className="text-xs text-muted-foreground">Attendance</p>
          </div>
        </div>

        {/* Achievement Badge */}
        {metrics.customerRating >= 4.5 && (
          <div className="flex items-center gap-2 p-2 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg border border-yellow-200">
            <Award className="h-5 w-5 text-yellow-600" />
            <div>
              <p className="text-sm font-medium">Top Performer!</p>
              <p className="text-xs text-muted-foreground">Keep up the great work</p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function EmployeeQuickActions({ permissions = [] }: { permissions?: string[] }) {
  const { toast } = useToast();
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Quick Actions</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-2">
          {permissions.includes('orders') && (
            <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/my-business?tab=orders'; }}>
              <TrendingUp className="h-5 w-5" />
              <span className="text-xs">View Orders</span>
            </Button>
          )}
          <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { toast({ title: "Time-off request", description: "Your time-off request form has been opened. Please contact your manager for approval." }); }}>
            <Calendar className="h-5 w-5" />
            <span className="text-xs">Request Off</span>
          </Button>
          <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/teams?tab=schedule'; }}>
            <Clock className="h-5 w-5" />
            <span className="text-xs">Time Sheets</span>
          </Button>
          {permissions.includes('inventory') && (
            <Button variant="outline" className="h-auto py-3 flex-col gap-1" onClick={() => { window.location.href = '/my-business?tab=inventory'; }}>
              <BarChart3 className="h-5 w-5" />
              <span className="text-xs">Inventory</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function EmployeeDashboardSection() {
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

      <EmployeeQuickActions permissions={['orders']} />
    </div>
  );
}
