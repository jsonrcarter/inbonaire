import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MapPin, Clock, DollarSign, Calendar, Gift, Award, Shield, Phone, Mail } from "lucide-react";
import { PremiumBadge } from "@/components/ui/premium-badge";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";

interface ViewServicesPopupProps {
  isOpen: boolean;
  onClose: () => void;
  business: {
    id: number;
    name: string;
    description?: string;
    address?: string;
    phone?: string;
    email?: string;
    imageUrl?: string;
    isPremium?: boolean;
    isVerified?: boolean;
    hasSafetyCert?: boolean;
    priceRangeMin?: number;
    priceRangeMax?: number;
    priceRange?: string;
    isOpen?: boolean;
    giftsEnabled?: boolean;
    mobileServiceAvailable?: boolean;
    hasBookingCalendar?: boolean;
    categories?: string[];
  } | null;
  onVisitProfile: () => void;
}

export function ViewServicesPopup({ 
  isOpen, 
  onClose, 
  business,
  onVisitProfile
}: ViewServicesPopupProps) {
  const [, navigate] = useLocation();
  const { data: services = [] } = useQuery({
    queryKey: ['/api/business', business?.id, 'services'],
    queryFn: async () => {
      if (!business?.id) return [];
      const res = await fetch(`/api/business/${business.id}/services`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: isOpen && !!business?.id
  });

  if (!business) return null;

  const formatCategory = (category: string) => {
    return category.split('_').map(w => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
  };

  const getPriceDisplay = () => {
    if (business.priceRangeMin !== undefined && business.priceRangeMax !== undefined) {
      return business.priceRangeMin === business.priceRangeMax 
        ? `$${business.priceRangeMin}` 
        : `$${business.priceRangeMin} - $${business.priceRangeMax}`;
    }
    if (business.priceRange === 'LOW') return '$5 - $15';
    if (business.priceRange === 'MEDIUM') return '$15 - $35';
    if (business.priceRange === 'HIGH') return '$35 - $75';
    return null;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[80dvh] overflow-hidden flex flex-col mb-safe">
        <DialogHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            {business.imageUrl && (
              <img 
                src={business.imageUrl} 
                alt={business.name}
                className="w-16 h-16 rounded-lg object-cover"
              />
            )}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-xl font-bold truncate">
                  {business.name}
                </DialogTitle>
                {business.isPremium && <PremiumBadge size="sm" />}
              </div>
              {business.categories && business.categories.length > 0 && (
                <p className="text-sm text-muted-foreground truncate">
                  {business.categories.slice(0, 2).map(c => formatCategory(c)).join(', ')}
                </p>
              )}
            </div>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 py-4">
          <div className="space-y-4 px-1">
            {business.description && (
              <p className="text-sm text-muted-foreground">{business.description}</p>
            )}

            <div className="flex flex-wrap gap-2">
              {business.isOpen !== undefined && (
                <Badge className={cn(
                  "text-xs",
                  business.isOpen ? "bg-green-500 text-white" : "bg-orange-500 text-white"
                )}>
                  {business.isOpen ? "Open Now" : "Closed"}
                </Badge>
              )}
              {business.isVerified && (
                <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                  <Award className="h-3 w-3 mr-1" />
                  Verified
                </Badge>
              )}
              {business.hasSafetyCert && (
                <Badge variant="secondary" className="bg-blue-100 text-blue-800 border-blue-200">
                  <Shield className="h-3 w-3 mr-1" />
                  Safety Certified
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              {getPriceDisplay() && (
                <div className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4 text-green-600" />
                  <span className="font-medium text-green-600">{getPriceDisplay()}</span>
                </div>
              )}
              {business.address && (
                <div className="flex items-center gap-2 col-span-2">
                  <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                  <span className="text-muted-foreground truncate">{business.address}</span>
                </div>
              )}
              {business.phone && (
                <div className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">{business.phone}</span>
                </div>
              )}
              {business.email && (
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground truncate">{business.email}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {business.giftsEnabled && (
                <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted/60 border border-border/50">
                  <Gift className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Gift Cards</span>
                </div>
              )}
              {business.hasBookingCalendar && (
                <div className="flex items-center gap-1 px-2 py-1 rounded bg-muted/60 border border-border/50">
                  <Calendar className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">Online Booking</span>
                </div>
              )}
            </div>

            {services.length > 0 && (
              <div>
                <h3 className="font-semibold text-sm mb-2">Services Offered</h3>
                <div className="space-y-2">
                  {services.slice(0, 5).map((service: any) => (
                    <div 
                      key={service.id}
                      className="flex justify-between items-center p-2 bg-muted/30 rounded-lg"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{service.name}</p>
                        {service.description && (
                          <p className="text-xs text-muted-foreground line-clamp-1">{service.description}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 ml-2">
                        {service.price && (
                          <span className="font-semibold text-green-600 text-sm">
                            ${parseFloat(service.price).toFixed(2)}
                          </span>
                        )}
                        <Button
                          size="sm"
                          variant="default"
                          className="text-xs h-7 px-2"
                          onClick={() => {
                            onClose();
                            navigate(`/business/${business.id}`);
                          }}
                        >
                          Book Now
                        </Button>
                      </div>
                    </div>
                  ))}
                  {services.length > 5 && (
                    <p className="text-xs text-muted-foreground text-center">
                      +{services.length - 5} more services
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        <div className="pt-4 border-t mt-auto">
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              Close
            </Button>
            <Button 
              className="flex-1 bg-[#FFA600] hover:bg-[#E69500] text-white"
              onClick={onVisitProfile}
            >
              Visit Profile
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
