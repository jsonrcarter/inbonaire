import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CalendarIcon,
  Clock,
  Star,
  User,
  CheckCircle2,
  ChevronRight,
  AlertCircle,
  CreditCard,
  Wallet,
  Loader2,
} from "lucide-react";
import { format, addDays, isBefore, startOfToday } from "date-fns";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface Service {
  id: number;
  name: string;
  description?: string;
  duration: number;
  price: number;
  category?: string;
  image?: string;
}

interface StaffMember {
  id: number;
  name: string;
  avatar?: string;
  rating?: number;
  reviewCount?: number;
  specialties?: string[];
  availability?: Record<string, string[]>;
}

interface TimeSlot {
  time: string;
  available: boolean;
  staffId?: number;
}

export interface ScheduleResult {
  serviceId: number;
  serviceName: string;
  staffId?: number;
  staffName?: string;
  date: string;
  time: string;
  duration: number;
  price: number;
}

interface ServiceAppointmentProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (appointment: AppointmentDetails) => void;
  onScheduleComplete?: (result: ScheduleResult) => void;
  mode?: 'book' | 'schedule';
  allowPayment?: boolean;
  depositRequired?: boolean;
  depositAmount?: number;
  preselectedServiceId?: number;
}

interface AppointmentDetails {
  serviceId: number;
  serviceName: string;
  staffId?: number;
  staffName?: string;
  date: Date;
  time: string;
  duration: number;
  price: number;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  depositPaid?: boolean;
}

import { useQuery } from "@tanstack/react-query";

const SA_DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

function getSaDayHours(operatingHours: Record<string, any>, dayName: string) {
  if (!operatingHours) return undefined;
  const capitalized = dayName.charAt(0).toUpperCase() + dayName.slice(1);
  return operatingHours[dayName] || operatingHours[capitalized] || operatingHours[dayName.toLowerCase()];
}

function saDateHasNoHours(operatingHours: Record<string, any>, date: Date): boolean {
  if (!operatingHours || Object.keys(operatingHours).length === 0) return true;
  const dayName = SA_DAY_NAMES[date.getDay()];
  const dayHours = getSaDayHours(operatingHours, dayName);
  if (!dayHours) return true;
  if (dayHours.closed) return true;
  return !dayHours.open || !dayHours.close;
}

export function ServiceAppointment({
  businessId,
  businessName,
  isOpen,
  onClose,
  onSuccess,
  onScheduleComplete,
  mode = 'book',
  allowPayment = true,
  depositRequired = false,
  depositAmount = 20,
  preselectedServiceId,
}: ServiceAppointmentProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [step, setStep] = useState(1);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [selectedStaff, setSelectedStaff] = useState<StaffMember | null>(null);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [appointmentComplete, setAppointmentComplete] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<"now" | "later">("later");
  
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    notes: "",
  });

  const selectedDateStr = selectedDate?.toISOString().split('T')[0];

  const { data: timeSlots = [], isLoading: isLoadingSlots } = useQuery<TimeSlot[]>({
    queryKey: [`/api/businesses/${businessId}/available-slots`, selectedDateStr, selectedStaff?.id],
    queryFn: async () => {
      if (!selectedDateStr) return [];
      const params = new URLSearchParams({ date: selectedDateStr });
      if (selectedStaff?.id) params.set('staffId', String(selectedStaff.id));
      const res = await fetch(`/api/businesses/${businessId}/available-slots?${params}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!selectedDateStr && isOpen,
    staleTime: 0,
  });

  const { data: businessData, isLoading: isLoadingBusiness, isError: isBusinessError } = useQuery<any>({
    queryKey: [`/api/businesses/${businessId}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}`, { credentials: "include" });
      if (!res.ok) return null;
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const saOperatingHours: Record<string, any> = businessData?.operatingHours || {};
  const saHoursKnown = !isLoadingBusiness && !isBusinessError && businessData !== null;

  const { data: fetchedServicesRaw = [], isLoading: isLoadingServices } = useQuery<any[]>({
    queryKey: [`/api/business/${businessId}/services`],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/services`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const { data: fetchedStaffRaw = [], isLoading: isLoadingStaff } = useQuery<any[]>({
    queryKey: [`/api/business/${businessId}/staff`],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/staff`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!businessId,
    staleTime: 0,
  });

  const services: Service[] = fetchedServicesRaw
    .filter((s: any) => s.isActive !== false)
    .map((s: any) => ({
      id: s.id,
      name: s.name,
      description: s.description,
      duration: typeof s.duration === 'number' ? s.duration : parseInt(s.duration) || 30,
      price: typeof s.price === 'number' ? s.price : parseFloat(s.price) || 0,
      category: s.category,
      image: s.imageUrl || s.image,
    }));

  const staff: StaffMember[] = fetchedStaffRaw
    .filter((m: any) => m.isActive !== false)
    .map((m: any) => ({
      id: m.id,
      name: m.name,
      avatar: m.avatar || m.imageUrl,
      rating: m.rating,
      reviewCount: m.reviewCount,
      specialties: m.specialties,
    }));

  useEffect(() => {
    if (isOpen && user) {
      setFormData(prev => ({
        ...prev,
        name: user.fullName || user.username || "",
        phone: user.phoneNumber || "",
        email: user.email || "",
      }));
    }
  }, [isOpen, user]);

  useEffect(() => {
    if (isOpen && preselectedServiceId && services.length > 0) {
      const svc = services.find(s => s.id === preselectedServiceId);
      if (svc) {
        setSelectedService(svc);
        setStep(2);
      }
    }
  }, [isOpen, preselectedServiceId, services]);

  const categories = Array.from(new Set(services.map(s => s.category).filter((c): c is string => Boolean(c))));

  const handleSubmit = async () => {
    if (!selectedService || !selectedDate || !selectedTime || !formData.name || !formData.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Sign in Required",
        description: "Please sign in to book an appointment.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    
    try {
      const [hours, minutes] = selectedTime.split(":").map(Number);
      const startDateTime = new Date(selectedDate);
      startDateTime.setHours(hours, minutes, 0, 0);
      
      const endDateTime = new Date(startDateTime);
      endDateTime.setMinutes(endDateTime.getMinutes() + selectedService.duration);

      const bookingPayload = {
        businessId: businessId,
        serviceId: selectedService.id,
        staffId: selectedStaff?.id || null,
        fullName: formData.name,
        phone: formData.phone,
        email: formData.email || null,
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        notes: formData.notes || null,
        totalAmount: String(selectedService.price),
        status: 'PENDING',
        paymentStatus: paymentMethod === "now" ? 'PAID' : 'PENDING',
      };

      const res = await apiRequest("POST", "/api/bookings", bookingPayload);
      const savedBooking = await res.json();
      
      queryClient.invalidateQueries({ queryKey: ['/api/bookings'] });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/available-slots`] });
      
      const appointment: AppointmentDetails = {
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        staffId: selectedStaff?.id,
        staffName: selectedStaff?.name,
        date: selectedDate,
        time: selectedTime,
        duration: selectedService.duration,
        price: selectedService.price,
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        notes: formData.notes,
        depositPaid: paymentMethod === "now",
      };
      
      setAppointmentComplete(true);
      onSuccess?.(appointment);
      
      toast({
        title: "Appointment Booked!",
        description: `${selectedService.name} on ${format(selectedDate, "MMM d")} at ${selectedTime}`,
      });
    } catch (error: any) {
      let title = "Booking Failed";
      let description = "Please try again or call the business directly.";
      try {
        const parsed = JSON.parse(error?.message || "");
        if (parsed?.message) {
          description = parsed.message;
          if (/slot.*filled|filled.*up/i.test(description)) {
            title = "Slot Unavailable";
          }
        }
      } catch {
        if (error?.message) description = error.message;
      }
      toast({
        title,
        description,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setSelectedService(null);
    setSelectedStaff(null);
    setSelectedDate(undefined);
    setSelectedTime("");
    setAppointmentComplete(false);
    setPaymentMethod("later");
    onClose();
  };

  if (appointmentComplete) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Appointment Confirmed!</h3>
            
            <Card className="text-left mb-4">
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{selectedService?.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {selectedService?.duration} minutes
                    </p>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                  <div>
                    <p className="text-muted-foreground text-xs">Date</p>
                    <p className="font-medium">{selectedDate && format(selectedDate, "MMM d, yyyy")}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground text-xs">Time</p>
                    <p className="font-medium">{selectedTime}</p>
                  </div>
                </div>
                
                {selectedStaff && (
                  <div className="flex items-center gap-2 pt-2 border-t">
                    <Avatar className="w-8 h-8">
                      <AvatarImage src={selectedStaff.avatar} />
                      <AvatarFallback>{selectedStaff.name.substring(0, 2)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium text-sm">{selectedStaff.name}</p>
                      {selectedStaff.rating && (
                        <div className="flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          <span className="text-xs">{selectedStaff.rating}</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                
                <div className="flex justify-between pt-2 border-t">
                  <span className="text-muted-foreground">Total</span>
                  <span className="font-bold text-green-600">${selectedService?.price}</span>
                </div>
              </CardContent>
            </Card>
            
            <Button onClick={handleClose} className="w-full">
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{mode === 'schedule' ? 'Schedule Service' : 'Book an Appointment'}</DialogTitle>
          <DialogDescription>{businessName}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between mb-4">
          {(mode === 'schedule' ? ["Service", "Staff", "Time"] : ["Service", "Staff", "Time", "Details"]).map((label, i) => {
            const stepLabels = mode === 'schedule' ? ["Service", "Staff", "Time"] : ["Service", "Staff", "Time", "Details"];
            return (
            <div key={label} className="flex items-center">
              <div
                className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium",
                  step > i + 1
                    ? "bg-green-500 text-white"
                    : step === i + 1
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {step > i + 1 ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
              </div>
              {i < stepLabels.length - 1 && (
                <div className={cn("w-8 h-0.5 mx-1", step > i + 1 ? "bg-green-500" : "bg-muted")} />
              )}
            </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            {isLoadingServices ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : services.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No services available for booking at this time.</p>
              </div>
            ) : (
            <Tabs defaultValue={categories[0] || "all"}>
              {categories.length > 1 && (
                <TabsList className="w-full">
                  {categories.map((cat) => (
                    <TabsTrigger key={cat} value={cat} className="flex-1">
                      {cat}
                    </TabsTrigger>
                  ))}
                </TabsList>
              )}
              
              <div className="space-y-2 mt-4">
                {services.map((service) => (
                  <div
                    key={service.id}
                    className={cn(
                      "p-3 border rounded-lg cursor-pointer transition-colors",
                      selectedService?.id === service.id
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/50"
                    )}
                    onClick={() => setSelectedService(service)}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {service.image && (
                          <img
                            src={service.image}
                            alt={service.name}
                            className="w-12 h-12 rounded-lg object-cover"
                          />
                        )}
                        <div>
                          <h4 className="font-medium">{service.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {service.duration} min
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-bold text-green-600">${service.price}</span>
                      </div>
                    </div>
                    {service.description && (
                      <p className="text-xs text-muted-foreground mt-2">
                        {service.description}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Tabs>
            )}

            {!isLoadingServices && services.length > 0 && (
              <Button
                className="w-full"
                onClick={() => setStep(2)}
                disabled={!selectedService}
              >
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Badge>{selectedService?.name}</Badge>
              <Badge variant="outline">{selectedService?.duration} min</Badge>
              <Badge variant="outline" className="text-green-600">${selectedService?.price}</Badge>
            </div>

            <div className="space-y-2">
              <Label>Select a Staff Member (Optional)</Label>
              
              {isLoadingStaff ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : (
              <>
              {staff.length === 0 ? (
                <p className="text-xs text-muted-foreground bg-muted/40 px-3 py-2 rounded-md">
                  No staff members configured — your appointment will be assigned to the first available team member.
                </p>
              ) : (
              <div
                className={cn(
                  "p-3 border rounded-lg cursor-pointer transition-colors",
                  !selectedStaff ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                )}
                onClick={() => setSelectedStaff(null)}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <User className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h4 className="font-medium">No Preference</h4>
                    <p className="text-sm text-muted-foreground">First available</p>
                  </div>
                </div>
              </div>
              )}
              
              {staff.map((member) => (
                <div
                  key={member.id}
                  className={cn(
                    "p-3 border rounded-lg cursor-pointer transition-colors",
                    selectedStaff?.id === member.id
                      ? "border-primary bg-primary/5"
                      : "hover:bg-muted/50"
                  )}
                  onClick={() => setSelectedStaff(member)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarImage src={member.avatar} />
                        <AvatarFallback>{member.name.substring(0, 2)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <h4 className="font-medium">{member.name}</h4>
                        {member.specialties && (
                          <p className="text-xs text-muted-foreground">
                            {member.specialties.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>
                    {member.rating && (
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span className="font-medium">{member.rating}</span>
                        <span className="text-xs text-muted-foreground">({member.reviewCount})</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              </>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                Back
              </Button>
              <Button onClick={() => setStep(3)} className="flex-1">
                Continue <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge>{selectedService?.name}</Badge>
              {selectedStaff && <Badge variant="outline">{selectedStaff.name}</Badge>}
            </div>

            <div className="space-y-2">
              <Label>Select Date</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "w-full justify-start text-left font-normal",
                      !selectedDate && "text-muted-foreground"
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {selectedDate ? format(selectedDate, "PPP") : "Pick a date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={setSelectedDate}
                    disabled={(date) =>
                      isBefore(date, startOfToday()) ||
                      date > addDays(new Date(), 60) ||
                      (saHoursKnown && saDateHasNoHours(saOperatingHours, date))
                    }
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {selectedDate && (
              <div className="space-y-2">
                <Label>Available Times</Label>
                {isLoadingSlots ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : timeSlots.length === 0 ? (
                  <p className="text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 px-3 py-2 rounded-md flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {saHoursKnown && selectedDate && saDateHasNoHours(saOperatingHours, selectedDate)
                      ? "This business hasn't set up hours for this day — please pick another date."
                      : "No available times for this date — all slots are fully booked. Please try another date."}
                  </p>
                ) : (
                  <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
                    {timeSlots.map((slot) => (
                      <Button
                        key={slot.time}
                        variant={selectedTime === slot.time ? "default" : "outline"}
                        size="sm"
                        className={cn("text-xs", !slot.available && "opacity-50")}
                        disabled={!slot.available}
                        onClick={() => setSelectedTime(slot.time)}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                Back
              </Button>
              <Button
                onClick={() => {
                  if (mode === 'schedule' && selectedService && selectedDate && selectedTime) {
                    const result: ScheduleResult = {
                      serviceId: selectedService.id,
                      serviceName: selectedService.name,
                      staffId: selectedStaff?.id,
                      staffName: selectedStaff?.name,
                      date: format(selectedDate, "yyyy-MM-dd"),
                      time: selectedTime,
                      duration: selectedService.duration,
                      price: selectedService.price,
                    };
                    onScheduleComplete?.(result);
                    handleClose();
                    toast({
                      title: "Added to Cart",
                      description: `${selectedService.name} on ${format(selectedDate, "MMM d")} at ${selectedTime}`,
                    });
                  } else {
                    setStep(4);
                  }
                }}
                disabled={!selectedDate || !selectedTime}
                className="flex-1"
              >
                {mode === 'schedule' ? 'Add to Cart' : 'Continue'} <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <Card className="bg-muted/30">
              <CardContent className="pt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Service</span>
                  <span className="font-medium">{selectedService?.name}</span>
                </div>
                {selectedStaff && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Staff</span>
                    <span className="font-medium">{selectedStaff.name}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date & Time</span>
                  <span className="font-medium">
                    {selectedDate && format(selectedDate, "MMM d")} at {selectedTime}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t">
                  <span className="font-medium">Total</span>
                  <span className="font-bold text-green-600">${selectedService?.price}</span>
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone *</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="notes">Notes</Label>
              <Textarea
                id="notes"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
              />
            </div>

            {allowPayment && (
              <div className="space-y-2">
                <Label>Payment</Label>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant={paymentMethod === "later" ? "default" : "outline"}
                    className="h-auto py-3 flex-col"
                    onClick={() => setPaymentMethod("later")}
                  >
                    <Wallet className="w-5 h-5 mb-1" />
                    <span className="text-xs">Pay at Visit</span>
                  </Button>
                  <Button
                    variant={paymentMethod === "now" ? "default" : "outline"}
                    className="h-auto py-3 flex-col"
                    onClick={() => setPaymentMethod("now")}
                  >
                    <CreditCard className="w-5 h-5 mb-1" />
                    <span className="text-xs">
                      {depositRequired ? `Pay $${depositAmount} Deposit` : "Pay Now"}
                    </span>
                  </Button>
                </div>
              </div>
            )}

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep(3)} className="flex-1">
                Back
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !formData.name || !formData.phone}
                className="flex-1"
              >
                {isSubmitting ? "Booking..." : "Book Appointment"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
