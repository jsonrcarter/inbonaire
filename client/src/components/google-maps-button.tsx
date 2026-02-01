import { MapPin, Navigation, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface GoogleMapsButtonProps {
  address?: string;
  latitude?: number;
  longitude?: number;
  placeName?: string;
  className?: string;
  variant?: 'button' | 'link' | 'icon';
}

export function GoogleMapsButton({
  address,
  latitude,
  longitude,
  placeName,
  className,
  variant = 'button'
}: GoogleMapsButtonProps) {
  const getMapsUrl = () => {
    if (latitude && longitude) {
      const label = encodeURIComponent(placeName || address || 'Location');
      return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}&query_place_id=${label}`;
    }
    
    if (address) {
      const encodedAddress = encodeURIComponent(address);
      return `https://www.google.com/maps/search/?api=1&query=${encodedAddress}`;
    }
    
    return null;
  };
  
  const mapsUrl = getMapsUrl();
  
  if (!mapsUrl) {
    return null;
  }
  
  const handleClick = () => {
    window.open(mapsUrl, '_blank', 'noopener,noreferrer');
  };
  
  if (variant === 'icon') {
    return (
      <Button
        variant="ghost"
        size="icon"
        className={className}
        onClick={handleClick}
        title="View on Google Maps"
      >
        <MapPin className="h-4 w-4" />
      </Button>
    );
  }
  
  if (variant === 'link') {
    return (
      <button
        onClick={handleClick}
        className={cn(
          "inline-flex items-center gap-1 text-primary hover:underline text-sm",
          className
        )}
      >
        <MapPin className="h-3.5 w-3.5" />
        <span>View on Maps</span>
        <ExternalLink className="h-3 w-3" />
      </button>
    );
  }
  
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("gap-2", className)}
      onClick={handleClick}
    >
      <Navigation className="h-4 w-4" />
      Get Directions
    </Button>
  );
}
