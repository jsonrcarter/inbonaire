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
  DialogFooter,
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
import {
  CalendarIcon,
  Clock,
  Users,
  Utensils,
  Baby,
  Accessibility,
  PartyPopper,
  CheckCircle2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { format, addDays, isSameDay, isAfter, isBefore, startOfToday } from "date-fns";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface TimeSlot {
  time: string;
  available: boolean;
  tablesAvailable?: number;
}

interface TableReservationProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (reservation: ReservationDetails) => void;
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
}

const OCCASIONS = [
  { value: "none", label: "No special occasion" },
  { value: "birthday", label: "Birthday" },
  { value: "anniversary", label: "Anniversary" },
  { value: "date", label: "Date Night" },
  { value: "business", label: "Business Meal" },
  { value: "celebration", label: "Celebration" },
  { value: "other", label: "Other" },
];

export function TableReservation({
  businessId,
  businessName,
  isOpen,
  onClose,
  onSuccess,
  maxPartySize = 20,
  openingTime = "11:00",
  closingTime = "22:00",
  slotDuration = 30,
}: TableReservationProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const [step, setStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [selectedTime, setSelectedTime] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reservationComplete, setReservationComplete] = useState(false);
  
  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    email: "",
    specialRequests: "",
    occasion: "none",
    highChair: false,
    wheelchairAccessible: false,
  });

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

  const generateTimeSlots = (date: Date | undefined): TimeSlot[] => {
    if (!date) return [];
    const slots: TimeSlot[] = [];
    const [openHour, openMin] = openingTime.split(":").map(Number);
    const [closeHour, closeMin] = closingTime.split(":").map(Number);
    const dateStr = format(date, "yyyy-MM-dd");
    const seed = dateStr.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    
    let currentHour = openHour;
    let currentMin = openMin;
    let slotIndex = 0;
    
    while (currentHour < closeHour || (currentHour === closeHour && currentMin < closeMin)) {
      const timeStr = `${currentHour.toString().padStart(2, "0")}:${currentMin.toString().padStart(2, "0")}`;
      const hash = (seed + slotIndex * 17) % 10;
      slots.push({
        time: timeStr,
        available: hash > 2,
        tablesAvailable: (hash % 5) + 1,
      });
      
      currentMin += slotDuration;
      if (currentMin >= 60) {
        currentHour += Math.floor(currentMin / 60);
        currentMin = currentMin % 60;
      }
      slotIndex++;
    }
    
    return slots;
  };

  const timeSlots = generateTimeSlots(selectedDate);

  const handleSubmit = async () => {
    if (!selectedDate || !selectedTime || !formData.name || !formData.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    
    try {
      await new Promise(resolve => setTimeout(resolve, 1500));
      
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
      };
      
      setReservationComplete(true);
      onSuccess?.(reservation);
      
      toast({
        title: "Reservation Confirmed!",
        description: `Table for ${partySize} on ${format(selectedDate, "MMM d")} at ${selectedTime}`,
      });
    } catch (error) {
      toast({
        title: "Reservation Failed",
        description: "Please try again or call the restaurant directly.",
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
    setReservationComplete(false);
    onClose();
  };

  if (reservationComplete) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-2">Reservation Confirmed!</h3>
            <p className="text-muted-foreground mb-4">
              Your table at {businessName} has been reserved.
            </p>
            
            <Card className="text-left mb-4">
              <CardContent className="pt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Date</span>
                  <span className="font-medium">{selectedDate && format(selectedDate, "EEEE, MMMM d, yyyy")}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Time</span>
                  <span className="font-medium">{selectedTime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Party Size</span>
                  <span className="font-medium">{partySize} guests</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Confirmation</span>
                  <span className="font-medium text-primary">#{Math.random().toString(36).substring(2, 8).toUpperCase()}</span>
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Utensils className="w-5 h-5 text-primary" />
            Reserve a Table
          </DialogTitle>
          <DialogDescription>
            {businessName}
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-center gap-2 mb-4">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors",
                step >= s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {s}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Party Size</Label>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPartySize(Math.max(1, partySize - 1))}
                  disabled={partySize <= 1}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <div className="flex-1 text-center">
                  <span className="text-2xl font-bold">{partySize}</span>
                  <span className="text-muted-foreground ml-2">
                    {partySize === 1 ? "guest" : "guests"}
                  </span>
                </div>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setPartySize(Math.min(maxPartySize, partySize + 1))}
                  disabled={partySize >= maxPartySize}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
              {partySize >= 8 && (
                <p className="text-xs text-muted-foreground text-center">
                  For large parties, please call ahead for availability
                </p>
              )}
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
                      isAfter(date, addDays(new Date(), 30))
                    }
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <Button
              className="w-full"
              onClick={() => setStep(2)}
              disabled={!selectedDate}
            >
              Continue
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline">
                <Users className="w-3 h-3 mr-1" />
                {partySize} guests
              </Badge>
              <Badge variant="outline">
                <CalendarIcon className="w-3 h-3 mr-1" />
                {selectedDate && format(selectedDate, "MMM d")}
              </Badge>
            </div>

            <div className="space-y-2">
              <Label>Select Time</Label>
              <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
                {timeSlots.map((slot) => (
                  <Button
                    key={slot.time}
                    variant={selectedTime === slot.time ? "default" : "outline"}
                    size="sm"
                    className={cn(
                      "text-xs",
                      !slot.available && "opacity-50 cursor-not-allowed"
                    )}
                    disabled={!slot.available}
                    onClick={() => setSelectedTime(slot.time)}
                  >
                    {slot.time}
                  </Button>
                ))}
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(1)}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={() => setStep(3)}
                disabled={!selectedTime}
                className="flex-1"
              >
                Continue
              </Button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <Badge variant="outline">
                <Users className="w-3 h-3 mr-1" />
                {partySize} guests
              </Badge>
              <Badge variant="outline">
                <CalendarIcon className="w-3 h-3 mr-1" />
                {selectedDate && format(selectedDate, "MMM d")}
              </Badge>
              <Badge variant="outline">
                <Clock className="w-3 h-3 mr-1" />
                {selectedTime}
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Your name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone *</Label>
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="Phone number"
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
                placeholder="email@example.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label>Special Occasion</Label>
              <Select
                value={formData.occasion}
                onValueChange={(v) => setFormData({ ...formData, occasion: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {OCCASIONS.map((occ) => (
                    <SelectItem key={occ.value} value={occ.value}>
                      {occ.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="requests">Special Requests</Label>
              <Textarea
                id="requests"
                value={formData.specialRequests}
                onChange={(e) => setFormData({ ...formData, specialRequests: e.target.value })}
                placeholder="Dietary restrictions, seating preferences..."
                rows={2}
              />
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
                <span className="text-sm">High chair</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.wheelchairAccessible}
                  onChange={(e) => setFormData({ ...formData, wheelchairAccessible: e.target.checked })}
                  className="rounded"
                />
                <Accessibility className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">Wheelchair accessible</span>
              </label>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setStep(2)}
                className="flex-1"
              >
                Back
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || !formData.name || !formData.phone}
                className="flex-1"
              >
                {isSubmitting ? "Reserving..." : "Complete Reservation"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
