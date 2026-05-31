import { useState, useEffect } from "react";
import { Calendar, Clock, User, Phone, CreditCard, CheckCircle, Loader2, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CustomerProfileLookup } from "@/components/customer-profile-lookup";

interface BookingCalendarProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
}

interface ServiceItem {
  id: number;
  name: string;
  description?: string;
  duration: number;
  price?: string;
  isActive?: boolean;
}

interface StaffMember {
  id: number;
  name: string;
  profilePhoto?: string | null;
  email?: string | null;
  phone?: string | null;
  services?: number[];
  isActive?: boolean;
}

interface TimeOffRange {
  startDate: string;
  endDate: string;
}

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function getDayHours(operatingHours: Record<string, any>, dayName: string) {
  if (!operatingHours) return undefined;
  const capitalized = dayName.charAt(0).toUpperCase() + dayName.slice(1);
  return operatingHours[dayName] || operatingHours[capitalized] || operatingHours[dayName.toLowerCase()];
}

function generateSlots(openTime: string, closeTime: string, intervalMinutes = 30): string[] {
  const slots: string[] = [];
  const [openH, openM] = openTime.split(":").map(Number);
  const [closeH, closeM] = closeTime.split(":").map(Number);
  let minutes = openH * 60 + openM;
  const endMinutes = closeH * 60 + closeM;
  while (minutes < endMinutes) {
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    minutes += intervalMinutes;
  }
  return slots;
}

function isDateInTimeOffRange(date: string, ranges: TimeOffRange[]): boolean {
  if (!ranges.length) return false;
  for (const range of ranges) {
    if (date >= range.startDate && date <= range.endDate) return true;
  }
  return false;
}

type DayAvailability =
  | { kind: "no-hours" }
  | { kind: "closed" }
  | { kind: "time-off" }
  | { kind: "available"; slots: string[] }
  | { kind: "fully-booked" };

export function BookingCalendar({ businessId, businessName, isOpen, onClose }: BookingCalendarProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [selectedService, setSelectedService] = useState<string>("");
  const [selectedStaffId, setSelectedStaffId] = useState<number | null | "none">(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [formData, setFormData] = useState({
    fullName: user?.fullName || user?.username || "",
    phone: user?.phoneNumber || "",
    notes: "",
  });

  useEffect(() => {
    if (isOpen && user) {
      setFormData(prev => ({
        ...prev,
        fullName: prev.fullName || user.fullName || user.username || "",
        phone: prev.phone || user.phoneNumber || ""
      }));
    }
  }, [isOpen, user]);

  const [bookingComplete, setBookingComplete] = useState(false);

  const { data: services = [], isLoading: servicesLoading } = useQuery<ServiceItem[]>({
    queryKey: ["/api/business", businessId, "services"],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/services`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const activeServices = services.filter((s: ServiceItem) => s.isActive !== false);

  const { data: businessData } = useQuery<any>({
    queryKey: [`/api/businesses/${businessId}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}`, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const operatingHours: Record<string, any> = businessData?.operatingHours || {};

  const { data: existingBookings = [] } = useQuery<any[]>({
    queryKey: ["/api/bookings/business", businessId],
    queryFn: async () => {
      const res = await fetch(`/api/bookings/business/${businessId}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const { data: staffList = [] } = useQuery<StaffMember[]>({
    queryKey: ["/api/business", businessId, "staff"],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/staff`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const activeStaff = staffList.filter((s) => s.isActive !== false);

  const { data: approvedTimeOff = [] } = useQuery<TimeOffRange[]>({
    queryKey: ["/api/business", businessId, "staff", selectedStaffId, "time-off-approved"],
    queryFn: async () => {
      if (!selectedStaffId || selectedStaffId === "none") return [];
      const res = await fetch(
        `/api/business/${businessId}/staff/${selectedStaffId}/time-off-approved`,
        { credentials: "include" }
      );
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId && !!selectedStaffId && selectedStaffId !== "none",
    staleTime: 60000,
  });

  const createBookingMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/bookings", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bookings"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bookings/business", businessId] });
      setBookingComplete(true);
      toast({
        title: "Booking Confirmed",
        description: `Your appointment has been scheduled for ${selectedDate} at ${selectedTime}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Booking Failed",
        description: error.message || "Could not create booking. Please try again.",
        variant: "destructive",
      });
    },
  });

  const today = new Date();
  const dates = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    return date.toISOString().split('T')[0];
  });

  function getDayAvailability(date: string): DayAvailability {
    if (isDateInTimeOffRange(date, approvedTimeOff)) return { kind: "time-off" };

    const dayOfWeek = new Date(date + "T12:00:00").getDay();
    const dayName = DAY_NAMES[dayOfWeek];
    const dayHours = getDayHours(operatingHours, dayName);

    if (!dayHours) {
      if (Object.keys(operatingHours).length === 0) return { kind: "no-hours" };
      return { kind: "no-hours" };
    }
    if (dayHours.closed) return { kind: "closed" };
    if (!dayHours.open || !dayHours.close) return { kind: "no-hours" };

    const baseSlots = generateSlots(dayHours.open, dayHours.close);
    if (baseSlots.length === 0) return { kind: "no-hours" };

    const bookedTimes = new Set(
      existingBookings
        .filter((b: any) => {
          const bookingDate = b.date || (b.startTime && new Date(b.startTime).toISOString().split('T')[0]);
          const statusOk = b.status !== 'CANCELLED';
          const staffMatch =
            !selectedStaffId ||
            selectedStaffId === "none" ||
            !b.staffId ||
            b.staffId === selectedStaffId;
          return bookingDate === date && statusOk && staffMatch;
        })
        .map((b: any) => {
          if (b.startTime) {
            const d = new Date(b.startTime);
            return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
          }
          return b.time;
        })
        .filter(Boolean)
    );

    const freeSlots = baseSlots.filter(time => !bookedTimes.has(time));
    if (freeSlots.length === 0) return { kind: "fully-booked" };
    return { kind: "available", slots: freeSlots };
  }

  function getDateStatus(date: string): "unavailable" | "limited" | "available" | "no-hours" {
    const avail = getDayAvailability(date);
    // no-hours is a distinct state so the calendar can display it differently from "fully booked" (1d)
    if (avail.kind === "no-hours") return "no-hours";
    if (avail.kind === "closed" || avail.kind === "time-off" || avail.kind === "fully-booked") return "unavailable";
    if (avail.kind === "available") {
      return avail.slots.length <= 3 ? "limited" : "available";
    }
    return "unavailable";
  }

  const isUsingDefaultHours = Object.keys(operatingHours).length === 0;

  const selectedDateAvailability = selectedDate ? getDayAvailability(selectedDate) : null;
  const availableSlotsForDate =
    selectedDateAvailability?.kind === "available" ? selectedDateAvailability.slots : [];

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    setSelectedTime("");
  };

  const handleBooking = async () => {
    if (!selectedDate || !selectedTime || !formData.fullName || !formData.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    const selectedSvc = activeServices.find(s => s.id.toString() === selectedService);
    const duration = selectedSvc?.duration || 60;
    const startDateTime = new Date(`${selectedDate}T${selectedTime}:00`);
    const endDateTime = new Date(startDateTime.getTime() + duration * 60000);

    createBookingMutation.mutate({
      businessId,
      serviceId: selectedService ? parseInt(selectedService) : (activeServices[0]?.id || 1),
      staffId: (selectedStaffId && selectedStaffId !== "none") ? selectedStaffId : undefined,
      fullName: formData.fullName,
      phone: formData.phone,
      startTime: startDateTime.toISOString(),
      endTime: endDateTime.toISOString(),
      notes: formData.notes || undefined,
      status: "PENDING",
      totalAmount: selectedSvc?.price || undefined,
      customerId: selectedCustomer?.id || null,
    });
  };

  const handlePayNow = () => {
    toast({
      title: "Pay at Appointment",
      description: "Payment will be collected at your appointment. Booking has been confirmed.",
    });
    handleBooking();
  };

  const resetForm = () => {
    setSelectedDate("");
    setSelectedTime("");
    setSelectedService("");
    setSelectedStaffId(null);
    setFormData({
      fullName: user?.fullName || user?.username || "",
      phone: user?.phoneNumber || "",
      notes: "",
    });
    setBookingComplete(false);
  };

  const staffSelectionDone = activeStaff.length === 0 || selectedStaffId !== null;

  if (bookingComplete) {
    return (
      <Dialog open={isOpen} onOpenChange={() => { resetForm(); onClose(); }}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Booking Confirmed!</h3>
            <p className="text-muted-foreground mb-4">
              Your appointment at {businessName} has been scheduled for {selectedDate} at {selectedTime}.
            </p>
            <Button onClick={() => { resetForm(); onClose(); }} className="w-full">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={() => { resetForm(); onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] sm:w-auto max-w-4xl max-h-modal-safe overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Book Appointment - {businessName}
          </DialogTitle>
        </DialogHeader>

        {/* Staff selection step (1a) */}
        {!staffSelectionDone && activeStaff.length > 0 && (
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Choose a Staff Member</h3>
            <p className="text-sm text-muted-foreground">Select who you'd like to book with.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeStaff.map((member) => {
                const memberServiceNames = (member.services || [])
                  .map(id => activeServices.find(s => s.id === id)?.name)
                  .filter((n): n is string => !!n);
                return (
                  <button
                    key={member.id}
                    onClick={() => setSelectedStaffId(member.id)}
                    className="flex items-center gap-3 p-3 border rounded-lg hover:bg-accent/50 transition-colors text-left"
                  >
                    <Avatar className="h-12 w-12 shrink-0">
                      <AvatarImage src={member.profilePhoto || undefined} alt={member.name} />
                      <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                        {member.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{member.name}</p>
                      {(member as any).bio && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{(member as any).bio}</p>
                      )}
                      {memberServiceNames.length > 0 && (
                        <p className="text-xs text-muted-foreground truncate">
                          Specialises in: {memberServiceNames.join(', ')}
                        </p>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </button>
                );
              })}
              <button
                onClick={() => setSelectedStaffId("none")}
                className="flex items-center gap-3 p-3 border rounded-lg hover:bg-accent/50 transition-colors text-left border-dashed"
              >
                <Avatar className="h-12 w-12 shrink-0">
                  <AvatarFallback className="bg-muted text-muted-foreground">
                    <User className="h-5 w-5" />
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="font-medium">No Preference</p>
                  <p className="text-xs text-muted-foreground">Any available staff member</p>
                </div>
                <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
              </button>
            </div>
          </div>
        )}

        {/* Main booking form (shown after staff selection) */}
        {staffSelectionDone && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold">Select Date & Time</h3>
                {selectedStaffId && selectedStaffId !== "none" && (
                  <div className="flex items-center gap-2">
                    <Avatar className="h-7 w-7">
                      <AvatarImage
                        src={activeStaff.find(s => s.id === selectedStaffId)?.profilePhoto || undefined}
                        alt={activeStaff.find(s => s.id === selectedStaffId)?.name}
                      />
                      <AvatarFallback className="text-xs">
                        {activeStaff.find(s => s.id === selectedStaffId)?.name?.charAt(0)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="text-sm text-muted-foreground">
                      {activeStaff.find(s => s.id === selectedStaffId)?.name}
                    </span>
                    {activeStaff.length > 0 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-xs"
                        onClick={() => { setSelectedStaffId(null); setSelectedDate(""); setSelectedTime(""); }}
                      >
                        Change
                      </Button>
                    )}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-7 gap-1 text-sm">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => (
                  <div key={day} className="p-2 text-center font-medium text-muted-foreground">
                    {day}
                  </div>
                ))}
                {dates.slice(0, 21).map(date => {
                  const dateObj = new Date(date);
                  const status = getDateStatus(date);
                  const isSelected = selectedDate === date;

                  return (
                    <button
                      key={date}
                      onClick={() => handleDateSelect(date)}
                      className={cn(
                        "p-2 text-sm rounded-md transition-colors",
                        {
                          "bg-red-100 text-red-800 hover:bg-red-200": status === "unavailable",
                          "bg-orange-100 text-orange-800 hover:bg-orange-200": status === "limited",
                          "bg-green-100 text-green-800 hover:bg-green-200": status === "available",
                          "bg-primary text-primary-foreground": isSelected,
                          "bg-muted text-muted-foreground cursor-not-allowed opacity-50": status === "no-hours",
                        }
                      )}
                      disabled={status === "no-hours"}
                    >
                      {dateObj.getDate()}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-3 text-xs">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-red-100 rounded"></div>
                  <span>Fully booked</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-orange-100 rounded"></div>
                  <span>Limited</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-green-100 rounded"></div>
                  <span>Available</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-muted rounded"></div>
                  <span>No hours set</span>
                </div>
              </div>

              {isUsingDefaultHours && (
                <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-1.5 rounded-md">
                  This business has not configured their hours yet — online booking is unavailable.
                </p>
              )}

              {selectedDate && (
                <div className="space-y-2">
                  <h4 className="font-medium">Available Times</h4>
                  {selectedDateAvailability?.kind === "no-hours" && (
                    <p className="text-sm text-muted-foreground bg-muted/50 px-3 py-2 rounded-md">
                      No hours set for this day — the business hasn't configured their schedule yet.
                    </p>
                  )}
                  {selectedDateAvailability?.kind === "closed" && (
                    <p className="text-sm text-muted-foreground bg-muted/50 px-3 py-2 rounded-md">
                      Closed on this day — please choose another date.
                    </p>
                  )}
                  {selectedDateAvailability?.kind === "time-off" && (
                    <p className="text-sm text-amber-700 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 rounded-md">
                      {selectedStaffId && selectedStaffId !== "none"
                        ? `${activeStaff.find(s => s.id === selectedStaffId)?.name || "This staff member"} is on approved leave this day.`
                        : "Staff member is unavailable this day."}
                    </p>
                  )}
                  {selectedDateAvailability?.kind === "fully-booked" && (
                    <p className="text-sm text-red-600 bg-red-50 dark:bg-red-950/30 px-3 py-2 rounded-md">
                      Fully booked — try another day.
                    </p>
                  )}
                  {selectedDateAvailability?.kind === "available" && (
                    <div className="grid grid-cols-3 gap-2">
                      {availableSlotsForDate.length === 0 ? (
                        <p className="col-span-3 text-sm text-muted-foreground">No available slots for this date</p>
                      ) : (
                        availableSlotsForDate.map(time => (
                          <Button
                            key={time}
                            variant={selectedTime === time ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedTime(time)}
                            className="text-xs"
                          >
                            {time}
                          </Button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold">Booking Details</h3>

              <div className="space-y-2">
                <Label>Service</Label>
                {servicesLoading ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground p-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Loading services...
                  </div>
                ) : activeServices.length === 0 ? (
                  <div className="text-sm text-muted-foreground p-2">
                    <p>General appointment booking</p>
                  </div>
                ) : (
                  <Select value={selectedService} onValueChange={setSelectedService}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a service" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeServices.map((service: ServiceItem) => (
                        <SelectItem key={service.id} value={service.id.toString()}>
                          <div className="flex justify-between items-center w-full">
                            <span>{service.name}</span>
                            <span className="text-sm text-muted-foreground ml-2">
                              {service.duration}min{service.price ? ` - $${service.price}` : ''}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="grid grid-cols-1 gap-4">
                <CustomerProfileLookup
                  onCustomerSelect={(customer) => {
                    setSelectedCustomer(customer);
                    if (customer.fullName) setFormData(prev => ({ ...prev, fullName: customer.fullName }));
                    if (customer.phone) setFormData(prev => ({ ...prev, phone: customer.phone || prev.phone }));
                  }}
                  selectedCustomer={selectedCustomer}
                  onClear={() => setSelectedCustomer(null)}
                  compact
                  placeholder="Enter customer's Inbonaire ID# for faster booking"
                />
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input
                    id="fullName"
                    value={formData.fullName}
                    onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
                    placeholder="Enter your full name"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="+1 (555) 123-4567"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notes">Special Notes (Optional)</Label>
                  <Textarea
                    id="notes"
                    value={formData.notes}
                    onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
                    placeholder="Any special requests or notes..."
                    rows={3}
                    maxLength={500}
                  />
                  <div className="text-xs text-muted-foreground text-right">
                    {formData.notes.length}/500
                  </div>
                </div>
              </div>

              {selectedDate && selectedTime && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-sm">Booking Summary</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Date:</span>
                      <span>{new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Time:</span>
                      <span>{selectedTime}</span>
                    </div>
                    {selectedStaffId && selectedStaffId !== "none" && (
                      <div className="flex justify-between">
                        <span>Staff:</span>
                        <span>{activeStaff.find(s => s.id === selectedStaffId)?.name || "—"}</span>
                      </div>
                    )}
                    {selectedService && activeServices.length > 0 && (
                      <>
                        <div className="flex justify-between">
                          <span>Service:</span>
                          <span>{activeServices.find(s => s.id.toString() === selectedService)?.name}</span>
                        </div>
                        {activeServices.find(s => s.id.toString() === selectedService)?.price && (
                          <div className="flex justify-between font-medium">
                            <span>Total:</span>
                            <span>${activeServices.find(s => s.id.toString() === selectedService)?.price}</span>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              )}

              <div className="flex gap-2">
                <Button
                  onClick={handlePayNow}
                  disabled={!selectedDate || !selectedTime || !formData.fullName || !formData.phone || createBookingMutation.isPending || isUsingDefaultHours}
                  className="flex-1"
                  variant="outline"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Pay Now
                </Button>
                <Button
                  onClick={handleBooking}
                  disabled={!selectedDate || !selectedTime || !formData.fullName || !formData.phone || createBookingMutation.isPending || isUsingDefaultHours}
                  className="flex-1"
                >
                  {createBookingMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Booking...
                    </>
                  ) : (
                    "Book Now"
                  )}
                </Button>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
