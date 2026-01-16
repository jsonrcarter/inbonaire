import { useState, useEffect } from "react";
import { Calendar, Clock, User, Phone, CreditCard, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface BookingCalendarProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
}

// Mock data for development - in production this would come from API
const mockServices = [
  { id: 1, name: "Massage Therapy", duration: 60, price: 75 },
  { id: 2, name: "Facial Treatment", duration: 45, price: 65 },
  { id: 3, name: "Hair Cut & Style", duration: 90, price: 85 },
  { id: 4, name: "Manicure", duration: 30, price: 35 },
];

const mockAvailability = {
  "2024-12-30": ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"],
  "2024-12-31": ["09:00", "10:00", "13:00", "14:00", "15:00"],
  "2025-01-01": [], // Closed
  "2025-01-02": ["10:00", "11:00", "14:00", "15:00", "16:00", "17:00"],
  "2025-01-03": ["09:00", "10:00", "11:00", "13:00", "14:00", "15:00"],
};

export function BookingCalendar({ businessId, businessName, isOpen, onClose }: BookingCalendarProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedTime, setSelectedTime] = useState<string>("");
  const [selectedService, setSelectedService] = useState<string>("");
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
  const [currentView, setCurrentView] = useState<"month" | "week" | "day">("month");
  const [isBooking, setIsBooking] = useState(false);
  const [bookingComplete, setBookingComplete] = useState(false);

  // Get current date and next 30 days
  const today = new Date();
  const dates = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() + i);
    return date.toISOString().split('T')[0];
  });

  const getAvailableSlots = (date: string) => {
    return mockAvailability[date] || [];
  };

  const getDateStatus = (date: string) => {
    const slots = getAvailableSlots(date);
    if (slots.length === 0) return "unavailable";
    if (slots.length <= 2) return "limited";
    return "available";
  };

  const handleDateSelect = (date: string) => {
    setSelectedDate(date);
    setSelectedTime("");
  };

  const handleBooking = async () => {
    if (!selectedDate || !selectedTime || !selectedService || !formData.fullName || !formData.phone) {
      toast({
        title: "Missing Information",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    setIsBooking(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setIsBooking(false);
    setBookingComplete(true);
    
    toast({
      title: "Booking Confirmed",
      description: `Your appointment has been scheduled for ${selectedDate} at ${selectedTime}.`,
    });
  };

  const handlePayNow = () => {
    toast({
      title: "Payment Integration",
      description: "Payment gateway would open here.",
    });
  };

  if (bookingComplete) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">Booking Confirmed!</h3>
            <p className="text-muted-foreground mb-4">
              Your appointment at {businessName} has been scheduled for {selectedDate} at {selectedTime}.
            </p>
            <Button onClick={onClose} className="w-full">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Book Appointment - {businessName}
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Calendar Section */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold">Select Date & Time</h3>
              <div className="flex gap-1">
                <Button
                  variant={currentView === "month" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentView("month")}
                >
                  Month
                </Button>
                <Button
                  variant={currentView === "week" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentView("week")}
                >
                  Week
                </Button>
                <Button
                  variant={currentView === "day" ? "default" : "outline"}
                  size="sm"
                  onClick={() => setCurrentView("day")}
                >
                  Day
                </Button>
              </div>
            </div>

            {/* Calendar Grid */}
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
                        "bg-red-100 text-red-800 cursor-not-allowed": status === "unavailable",
                        "bg-orange-100 text-orange-800 hover:bg-orange-200": status === "limited",
                        "bg-green-100 text-green-800 hover:bg-green-200": status === "available",
                        "bg-primary text-primary-foreground": isSelected,
                      }
                    )}
                    disabled={status === "unavailable"}
                  >
                    {dateObj.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex gap-4 text-xs">
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-red-100 rounded"></div>
                <span>Unavailable</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-orange-100 rounded"></div>
                <span>Limited</span>
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 bg-green-100 rounded"></div>
                <span>Available</span>
              </div>
            </div>

            {/* Time Slots */}
            {selectedDate && (
              <div className="space-y-2">
                <h4 className="font-medium">Available Times</h4>
                <div className="grid grid-cols-3 gap-2">
                  {getAvailableSlots(selectedDate).map(time => (
                    <Button
                      key={time}
                      variant={selectedTime === time ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedTime(time)}
                      className="text-xs"
                    >
                      {time}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Booking Form */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Booking Details</h3>
            
            {/* Service Selection */}
            <div className="space-y-2">
              <Label>Service</Label>
              <Select value={selectedService} onValueChange={setSelectedService}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a service" />
                </SelectTrigger>
                <SelectContent>
                  {mockServices.map(service => (
                    <SelectItem key={service.id} value={service.id.toString()}>
                      <div className="flex justify-between items-center w-full">
                        <span>{service.name}</span>
                        <span className="text-sm text-muted-foreground ml-2">
                          {service.duration}min - ${service.price}
                        </span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Contact Information */}
            <div className="grid grid-cols-1 gap-4">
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

            {/* Booking Summary */}
            {selectedDate && selectedTime && selectedService && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Booking Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{selectedDate}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Time:</span>
                    <span>{selectedTime}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Service:</span>
                    <span>{mockServices.find(s => s.id.toString() === selectedService)?.name}</span>
                  </div>
                  <div className="flex justify-between font-medium">
                    <span>Total:</span>
                    <span>${mockServices.find(s => s.id.toString() === selectedService)?.price}</span>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button
                onClick={handlePayNow}
                disabled={!selectedDate || !selectedTime || !selectedService || !formData.fullName || !formData.phone}
                className="flex-1"
                variant="outline"
              >
                <CreditCard className="w-4 h-4 mr-2" />
                Pay Now
              </Button>
              <Button
                onClick={handleBooking}
                disabled={!selectedDate || !selectedTime || !selectedService || !formData.fullName || !formData.phone || isBooking}
                className="flex-1"
              >
                {isBooking ? "Booking..." : "Book Now"}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}