import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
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
  CalendarIcon,
  Clock,
  Users,
  Utensils,
  Baby,
  Accessibility,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Loader2,
  Armchair,
  Sun,
  TreePine,
} from "lucide-react";
import { format, addDays, isBefore, startOfToday, parse } from "date-fns";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";

import React from "react";
import { useQuery } from "@tanstack/react-query";

interface TimeSlot {
  time: string;
  available: boolean;
  tablesAvailable: number;
  label: string;
}

interface DiningArea {
  id: string;
  name: string;
  icon: any;
  description: string;
  available: boolean;
}

interface TableReservationProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (reservation: ReservationDetails) => void;
  onJoinWaitlist?: () => void;
  maxPartySize?: number;
  openingTime?: string;
  closingTime?: string;
  slotDuration?: number;
}

interface ReservationDetails {
  date: Date;
  time: string;
  partySize: number;
  name: string;
  phone: string;
  email: string;
  specialRequests?: string;
  occasion?: string;
  highChair?: boolean;
  wheelchairAccessible?: boolean;
  diningArea?: string;
}

const OCCASIONS = [
  { value: "none", label: "No special occasion", emoji: "" },
  { value: "birthday", label: "Birthday", emoji: "🎂" },
  { value: "anniversary", label: "Anniversary", emoji: "💍" },
  { value: "date", label: "Date Night", emoji: "❤️" },
  { value: "business", label: "Business Meal", emoji: "💼" },
  { value: "celebration", label: "Celebration", emoji: "🎉" },
  { value: "family", label: "Family Gathering", emoji: "👨‍👩‍👧‍👦" },
  { value: "other", label: "Other", emoji: "✨" },
];

const QUICK_PARTY_SIZES = [1, 2, 3, 4, 5, 6, 8, 10];

export function TableReservation({
  businessId,
  businessName,
  isOpen,
  onClose,
  onSuccess,
  onJoinWaitlist,
  maxPartySize = 20,
  openingTime = "11:00",
  closingTime = "22:00",
  slotDuration = 30,
}: TableReservationProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [step, setStep] = useState(1);
  const totalSteps = 4;
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [selectedArea, setSelectedArea] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reservationComplete, setReservationComplete] = useState(false);
  const [confirmationCode, setConfirmationCode] = useState("");
  
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    specialRequests: "",
    occasion: "none",
    highChair: false,
    wheelchairAccessible: false,
  });

  const { data: timeSlots = [], isLoading: isLoadingSlots } = useQuery<TimeSlot[]>({
    queryKey: [`/api/businesses/${businessId}/available-slots`, selectedDate?.toISOString().split('T')[0]],
    enabled: !!selectedDate && isOpen,
  });

  const { data: businessServices = [] } = useQuery<any[]>({
    queryKey: [`/api/business/${businessId}/services`],
    enabled: isOpen,
    staleTime: 10 * 60 * 1000,
  });

  const tableServiceId = React.useMemo((): number | null => {
    const svc = (businessServices as any[]).find((s: any) =>
      (s.serviceType && s.serviceType.toString().toUpperCase().includes('TABLE')) ||
      (s.name && s.name.toLowerCase().includes('table'))
    );
    return svc?.id ?? null;
  }, [businessServices]);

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

  const diningAreas: DiningArea[] = [
    { id: "indoor", name: "Indoor", icon: Armchair, description: "Air-conditioned dining room", available: true },
    { id: "outdoor", name: "Patio / Terrace", icon: Sun, description: "Open-air seating", available: true },
    { id: "garden", name: "Garden", icon: TreePine, description: "Lush garden seating", available: partySize <= 8 },
    { id: "bar", name: "Bar Area", icon: Utensils, description: "Casual bar seating", available: partySize <= 4 },
  ];

  const mealPeriods = [
    { label: "Lunch", startHour: 11, endHour: 14 },
    { label: "Afternoon", startHour: 14, endHour: 17 },
    { label: "Dinner", startHour: 17, endHour: 23 },
  ];

  const getTimeSlotsForPeriod = (startHour: number, endHour: number) => {
    return timeSlots.filter(slot => {
      const hour = parseInt(slot.time.split(":")[0]);
      return hour >= startHour && hour < endHour;
    });
  };

  const handleSubmit = async () => {
    if (!selectedDate || !selectedTime || !formData.name || !formData.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    if (tableServiceId === null) {
      toast({
        title: "Reservations Unavailable",
        description: "This business has not set up table reservations yet.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    
    try {
      // Create startTime and endTime by combining date and time
      const [hours, minutes] = selectedTime.split(":").map(Number);
      const startTime = new Date(selectedDate);
      startTime.setHours(hours, minutes, 0, 0);
      
      const endTime = new Date(startTime);
      endTime.setMinutes(endTime.getMinutes() + (slotDuration || 60));

      const payload = {
        businessId,
        serviceId: tableServiceId,
        fullName: formData.name,
        phone: formData.phone,
        email: formData.email,
        startTime: startTime.toISOString(),
        endTime: endTime.toISOString(),
        notes: [
          `Table Reservation for ${partySize} guests`,
          formData.occasion !== "none" ? `Occasion: ${formData.occasion}` : null,
          selectedArea ? `Preferred Area: ${selectedArea}` : null,
          formData.highChair ? "Needs high chair" : null,
          formData.wheelchairAccessible ? "Needs wheelchair access" : null,
          formData.specialRequests ? `Notes: ${formData.specialRequests}` : null
        ].filter(Boolean).join(". "),
        status: "PENDING"
      };

      const response = await apiRequest("POST", "/api/bookings", payload);
      const result = await response.json();
      
      setConfirmationCode(result.id.toString());
      
      const reservation: ReservationDetails = {
        date: selectedDate,
        time: selectedTime,
        partySize,
        name: formData.name,
        phone: formData.phone,
        email: formData.email,
        specialRequests: formData.specialRequests,
        occasion: formData.occasion !== "none" ? formData.occasion : undefined,
        highChair: formData.highChair,
        wheelchairAccessible: formData.wheelchairAccessible,
        diningArea: selectedArea || undefined,
      };
      
      setReservationComplete(true);
      onSuccess?.(reservation);
      
      // Invalidate bookings queries
      queryClient.invalidateQueries({ queryKey: ["/api/bookings"] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/bookings`] });

      toast({
        title: "Reservation Confirmed!",
        description: `Table for ${partySize} on ${format(selectedDate, "MMM d")} at ${selectedTime}`,
      });
    } catch (error) {
      let description = "Please try again or call the restaurant directly.";
      try {
        const parsed = JSON.parse(error instanceof Error ? error.message : "");
        if (parsed?.message) description = parsed.message;
      } catch {
        if (error instanceof Error) description = error.message;
      }
      toast({
        title: "Reservation Failed",
        description,
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep(1);
    setSelectedDate(undefined);
    setSelectedTime("");
    setPartySize(2);
    setSelectedArea("");
    setReservationComplete(false);
    setConfirmationCode("");
    onClose();
  };

  const stepLabels = ["Party & Date", "Time Slot", "Preferences", "Confirm"];

  if (reservationComplete) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-12 h-12 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-1">Reservation Confirmed!</h3>
            <p className="text-muted-foreground mb-4">
              Your table at <span className="font-medium">{businessName}</span> is reserved.
            </p>
            
            <Card className="text-left mb-4 border-green-200 dark:border-green-800">
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <CalendarIcon className="h-3.5 w-3.5" /> Date
                  </span>
                  <span className="font-medium">{selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Time
                  </span>
                  <span className="font-medium">{selectedTime}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Party Size
                  </span>
                  <span className="font-medium">{partySize} {partySize === 1 ? "guest" : "guests"}</span>
                </div>
                {selectedArea && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Seating
                    </span>
                    <span className="font-medium">{diningAreas.find(a => a.id === selectedArea)?.name}</span>
                  </div>
                )}
                {formData.occasion !== "none" && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Occasion</span>
                    <span className="font-medium">
                      {OCCASIONS.find(o => o.value === formData.occasion)?.emoji}{" "}
                      {OCCASIONS.find(o => o.value === formData.occasion)?.label}
                    </span>
                  </div>
                )}
                <div className="border-t pt-2 mt-2">
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Confirmation #</span>
                    <span className="font-bold text-primary text-base">#{confirmationCode}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <p className="text-xs text-muted-foreground mb-4">
              A confirmation has been sent to {formData.email || formData.phone}
            </p>
            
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
      <DialogContent className="max-w-lg max-h-modal-safe overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Utensils className="w-5 h-5 text-primary" />
            Reserve a Table
          </DialogTitle>
          <DialogDescription>
            {businessName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between mb-4 px-2">
          {stepLabels.map((label, index) => {
            const s = index + 1;
            return (
              <div key={s} className="flex items-center gap-1">
                <div
                  className={cn(
                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors",
                    step > s
                      ? "bg-green-500 text-white"
                      : step === s
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                  )}
                >
                  {step > s ? <CheckCircle2 className="w-4 h-4" /> : s}
                </div>
                <span className={cn(
                  "text-xs hidden sm:inline",
                  step === s ? "text-foreground font-medium" : "text-muted-foreground"
                )}>
                  {label}
                </span>
                {s < totalSteps && (
                  <div className={cn(
                    "w-4 sm:w-8 h-0.5 mx-1",
                    step > s ? "bg-green-500" : "bg-muted"
                  )} />
                )}
              </div>
            );
          })}
        </div>

        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-3">
              <Label className="text-base font-semibold flex items-center gap-2">
                <Users className="h-4 w-4" />
                How many guests?
              </Label>
              <div className="flex flex-wrap gap-2">
                {QUICK_PARTY_SIZES.map((size) => (
                  <Button
                    key={size}
                    variant={partySize === size ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPartySize(size)}
                    className="min-w-[48px]"
                  >
                    {size}
                  </Button>
                ))}
              </div>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-sm text-muted-foreground">Custom:</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setPartySize(Math.max(1, partySize - 1))}
                  disabled={partySize <= 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-lg font-bold w-8 text-center">{partySize}</span>
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setPartySize(Math.min(maxPartySize, partySize + 1))}
                  disabled={partySize >= maxPartySize}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              {partySize >= 8 && (
                <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 p-2 rounded">
                  Large parties may have limited availability. We recommend calling ahead.
                </p>
              )}
            </div>

            <div className="space-y-3">
              <Label className="text-base font-semibold flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                Select a date
              </Label>
              <div className="flex gap-2 mb-2 overflow-x-auto pb-1">
                {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                  const date = addDays(new Date(), offset);
                  const isSelected = selectedDate && format(selectedDate, "yyyy-MM-dd") === format(date, "yyyy-MM-dd");
                  return (
                    <Button
                      key={offset}
                      variant={isSelected ? "default" : "outline"}
                      size="sm"
                      className="flex flex-col items-center py-2 px-3 min-w-[60px] h-auto"
                      onClick={() => setSelectedDate(date)}
                    >
                      <span className="text-[10px] uppercase">{format(date, "EEE")}</span>
                      <span className="text-sm font-bold">{format(date, "d")}</span>
                      <span className="text-[10px]">{format(date, "MMM")}</span>
                    </Button>
                  );
                })}
              </div>
              <Calendar
                mode="single"
                selected={selectedDate}
                onSelect={setSelectedDate}
                disabled={(date) =>
                  isBefore(date, startOfToday()) ||
                  isBefore(addDays(new Date(), 60), date)
                }
                className="rounded-md border w-full"
              />
            </div>

            <Button
              className="w-full"
              onClick={() => setStep(2)}
              disabled={!selectedDate}
              size="lg"
            >
              Choose Time Slot
              <ChevronRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge variant="secondary" className="gap-1">
                <Users className="w-3 h-3" />
                {partySize} {partySize === 1 ? "guest" : "guests"}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <CalendarIcon className="w-3 h-3" />
                {selectedDate && format(selectedDate, "EEE, MMM d")}
              </Badge>
            </div>

            <div className="space-y-4">
              <Label className="text-base font-semibold flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Available Time Slots
              </Label>

              {isLoadingSlots ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : (timeSlots.length === 0 || !timeSlots.some(s => s.available)) ? (
                <div className="text-center py-6 space-y-3">
                  <div className="w-16 h-16 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center mx-auto">
                    <Clock className="h-8 w-8 text-amber-600" />
                  </div>
                  <p className="font-medium">No tables available for this date</p>
                  <p className="text-sm text-muted-foreground">All time slots are fully booked. Join the waitlist to be notified when a spot opens up.</p>
                  {onJoinWaitlist && (
                    <Button onClick={() => { onClose(); onJoinWaitlist(); }} className="bg-amber-600 hover:bg-amber-700">
                      <Users className="h-4 w-4 mr-2" />
                      Join Waitlist
                    </Button>
                  )}
                </div>
              ) : mealPeriods.map(period => {
                const slots = getTimeSlotsForPeriod(period.startHour, period.endHour);
                if (slots.length === 0) return null;
                
                return (
                  <div key={period.label}>
                    <p className="text-sm font-medium text-muted-foreground mb-2">{period.label}</p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {slots.map((slot) => (
                        <Button
                          key={slot.time}
                          variant={selectedTime === slot.time ? "default" : "outline"}
                          size="sm"
                          className={cn(
                            "flex flex-col items-center py-2 h-auto relative",
                            !slot.available && "opacity-50 cursor-not-allowed",
                            slot.available && slot.tablesAvailable === 1 && selectedTime !== slot.time && "border-red-400 text-red-700 dark:text-red-400",
                            slot.available && slot.tablesAvailable > 1 && slot.tablesAvailable <= 3 && selectedTime !== slot.time && "border-amber-400 text-amber-700 dark:text-amber-400"
                          )}
                          disabled={!slot.available}
                          onClick={() => setSelectedTime(slot.time)}
                        >
                          <span className={cn("text-sm font-medium", !slot.available && "line-through")}>{slot.time}</span>
                          {!slot.available ? (
                            <span className="text-[10px] font-semibold text-muted-foreground">Full</span>
                          ) : slot.tablesAvailable === 1 ? (
                            <span className={cn(
                              "text-[10px] font-semibold",
                              selectedTime === slot.time ? "text-red-200" : "text-red-600 dark:text-red-400"
                            )}>
                              Last table
                            </span>
                          ) : slot.tablesAvailable != null ? (
                            <span className={cn(
                              "text-[10px]",
                              selectedTime === slot.time
                                ? "text-primary-foreground/80"
                                : slot.tablesAvailable <= 3
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-muted-foreground"
                            )}>
                              {slot.tablesAvailable} tables left
                            </span>
                          ) : null}
                        </Button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => { setStep(1); setSelectedTime(""); }}
                className="flex-1"
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={() => setStep(3)}
                disabled={!selectedTime}
                className="flex-1"
              >
                Continue
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge variant="secondary" className="gap-1">
                <Users className="w-3 h-3" />
                {partySize} {partySize === 1 ? "guest" : "guests"}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <CalendarIcon className="w-3 h-3" />
                {selectedDate && format(selectedDate, "EEE, MMM d")}
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Clock className="w-3 h-3" />
                {selectedTime}
              </Badge>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Preferred Seating Area</Label>
              <div className="grid grid-cols-2 gap-2">
                {diningAreas.filter(a => a.available).map((area) => {
                  const Icon = area.icon;
                  return (
                    <Button
                      key={area.id}
                      variant={selectedArea === area.id ? "default" : "outline"}
                      className="flex flex-col items-center gap-1 h-auto py-3"
                      onClick={() => setSelectedArea(selectedArea === area.id ? "" : area.id)}
                    >
                      <Icon className="h-5 w-5" />
                      <span className="text-xs font-medium">{area.name}</span>
                      <span className="text-[10px] text-muted-foreground">{area.description}</span>
                    </Button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground">Optional — seating is subject to availability</p>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Special Occasion</Label>
              <div className="flex flex-wrap gap-2">
                {OCCASIONS.map((occ) => (
                  <Button
                    key={occ.value}
                    variant={formData.occasion === occ.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setFormData({ ...formData, occasion: occ.value })}
                    className="text-xs"
                  >
                    {occ.emoji && <span className="mr-1">{occ.emoji}</span>}
                    {occ.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.highChair}
                  onChange={(e) => setFormData({ ...formData, highChair: e.target.checked })}
                  className="rounded"
                />
                <Baby className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">High chair needed</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.wheelchairAccessible}
                  onChange={(e) => setFormData({ ...formData, wheelchairAccessible: e.target.checked })}
                  className="rounded"
                />
                <Accessibility className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">Wheelchair access</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="requests" className="text-sm">Special Requests</Label>
              <Textarea
                id="requests"
                value={formData.specialRequests}
                onChange={(e) => setFormData({ ...formData, specialRequests: e.target.value })}
                placeholder="Dietary restrictions, seating preferences, allergies..."
                rows={2}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(2)}
                className="flex-1"
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={() => setStep(4)}
                className="flex-1"
              >
                Review & Confirm
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <Card className="border-primary/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Reservation Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Utensils className="h-3.5 w-3.5" /> Restaurant
                  </span>
                  <span className="font-medium">{businessName}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <CalendarIcon className="h-3.5 w-3.5" /> Date
                  </span>
                  <span className="font-medium">{selectedDate && format(selectedDate, "EEE, MMM d, yyyy")}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Time
                  </span>
                  <span className="font-medium">{selectedTime}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Party Size
                  </span>
                  <span className="font-medium">{partySize} {partySize === 1 ? "guest" : "guests"}</span>
                </div>
                {selectedArea && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> Seating
                    </span>
                    <span className="font-medium">{diningAreas.find(a => a.id === selectedArea)?.name}</span>
                  </div>
                )}
                {formData.occasion !== "none" && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Occasion</span>
                    <span className="font-medium">
                      {OCCASIONS.find(o => o.value === formData.occasion)?.emoji}{" "}
                      {OCCASIONS.find(o => o.value === formData.occasion)?.label}
                    </span>
                  </div>
                )}
                {formData.highChair && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Baby className="h-3 w-3" /> High chair
                  </Badge>
                )}
                {formData.wheelchairAccessible && (
                  <Badge variant="outline" className="gap-1 text-xs">
                    <Accessibility className="h-3 w-3" /> Wheelchair access
                  </Badge>
                )}
                {formData.specialRequests && (
                  <div className="pt-1 border-t">
                    <span className="text-muted-foreground text-xs">Special requests:</span>
                    <p className="text-xs mt-0.5">{formData.specialRequests}</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="space-y-3">
              <Label className="text-sm font-semibold">Your Contact Details</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="name" className="text-xs">Name *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Your name"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className="text-xs">Phone *</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="Phone number"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-xs">Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="email@example.com"
                />
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(3)}
                className="flex-1"
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Back
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !formData.name || !formData.phone || tableServiceId === null}
                className="flex-1"
                size="lg"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Reserving...
                  </>
                ) : (
                  "Confirm Reservation"
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
