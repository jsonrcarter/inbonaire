import React from 'react';
import { Phone, Navigation, MessageCircle, Calendar, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';

interface OneTapActionsProps {
  business: {
    id: number;
    name: string;
    phone?: string;
    email?: string;
    website?: string;
    latitude?: string;
    longitude?: string;
    address?: string;
  };
}

export function OneTapActions({ business }: OneTapActionsProps) {
  const { toast } = useToast();

  // Function to open phone dialer
  const handleCall = () => {
    if (!business.phone) {
      toast({
        title: "No phone number available",
        description: "This business hasn't provided a phone number.",
        variant: "destructive"
      });
      return;
    }
    
    // Format phone number for dialing
    const formattedPhone = business.phone.replace(/\s+/g, '');
    window.location.href = `tel:${formattedPhone}`;
  };

  // Function to open Google Maps with directions
  const handleDirections = () => {
    if (!business.latitude || !business.longitude) {
      toast({
        title: "No location available",
        description: "This business hasn't provided their location coordinates.",
        variant: "destructive"
      });
      return;
    }
    
    // Create Google Maps directions URL
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${business.latitude},${business.longitude}&destination_place_id=${business.name}`;
    window.open(mapsUrl, '_blank');
  };

  // Function to open SMS
  const handleSMS = () => {
    if (!business.phone) {
      toast({
        title: "No phone number available",
        description: "This business hasn't provided a phone number for SMS.",
        variant: "destructive"
      });
      return;
    }
    
    // Format phone number for SMS
    const formattedPhone = business.phone.replace(/\s+/g, '');
    window.location.href = `sms:${formattedPhone}?body=Hello ${business.name}, `;
  };

  // Function to open website
  const handleWebsite = () => {
    if (!business.website) {
      toast({
        title: "No website available",
        description: "This business hasn't provided a website.",
        variant: "destructive"
      });
      return;
    }
    
    window.open(business.website, '_blank');
  };

  // Calculate how many actions we have available
  const availableActions = [
    business.phone, 
    (business.latitude && business.longitude), 
    business.website
  ].filter(Boolean).length;

  // Only render if we have at least one action available
  if (availableActions === 0) return null;

  return (
    <Card className="fixed bottom-4 left-4 right-4 bg-white shadow-lg rounded-lg z-50 overflow-hidden">
      <div className="p-3 grid grid-cols-4 gap-2">
        {business.phone && (
          <div className="flex flex-col items-center" onClick={handleCall}>
            <Button size="icon" variant="ghost" className="h-12 w-12 rounded-full bg-primary/10 hover:bg-primary/20 mb-1">
              <Phone className="h-5 w-5 text-primary" />
            </Button>
            <span className="text-xs">Call</span>
          </div>
        )}
        
        {business.latitude && business.longitude && (
          <div className="flex flex-col items-center" onClick={handleDirections}>
            <Button size="icon" variant="ghost" className="h-12 w-12 rounded-full bg-green-500/10 hover:bg-green-500/20 mb-1">
              <Navigation className="h-5 w-5 text-green-500" />
            </Button>
            <span className="text-xs">Directions</span>
          </div>
        )}
        
        {business.phone && (
          <div className="flex flex-col items-center" onClick={handleSMS}>
            <Button size="icon" variant="ghost" className="h-12 w-12 rounded-full bg-blue-500/10 hover:bg-blue-500/20 mb-1">
              <MessageCircle className="h-5 w-5 text-blue-500" />
            </Button>
            <span className="text-xs">Message</span>
          </div>
        )}
        
        {business.website && (
          <div className="flex flex-col items-center" onClick={handleWebsite}>
            <Button size="icon" variant="ghost" className="h-12 w-12 rounded-full bg-amber-500/10 hover:bg-amber-500/20 mb-1">
              <Globe className="h-5 w-5 text-amber-500" />
            </Button>
            <span className="text-xs">Website</span>
          </div>
        )}
      </div>
    </Card>
  );
}