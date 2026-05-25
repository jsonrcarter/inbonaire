import * as React from 'react';
import { useToast } from '@/hooks/use-toast';

// Single location for Bonaire only
export const BONAIRE_LOCATION = {
  name: 'Bonaire',
  flag: '🇧🇶',
  country: 'Caribbean Netherlands',
  coordinates: { lat: 12.1696, lng: -68.2904 },
  timezone: 'America/Kralendijk'
};

export interface UserLocation {
  name: string;
  flag: string;
  coordinates: { lat: number; lng: number };
  detectedViaGPS: boolean;
  timestamp: number;
}

export interface LocationContextType {
  currentLocation: UserLocation | null;
  isDetecting: boolean;
  isGPSEnabled: boolean;
  detectLocation: () => Promise<void>;
  toggleGPS: () => void;
}

const LocationContext = React.createContext<LocationContextType | null>(null);

const STORAGE_KEYS = {
  CURRENT_LOCATION: 'inbonaire_current_location',
  GPS_ENABLED: 'inbonaire_gps_enabled',
};

// Default to Bonaire
const DEFAULT_LOCATION: UserLocation = {
  name: BONAIRE_LOCATION.name,
  flag: BONAIRE_LOCATION.flag,
  coordinates: BONAIRE_LOCATION.coordinates,
  detectedViaGPS: false,
  timestamp: Date.now(),
};

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();

  const [currentLocation, setCurrentLocation] = React.useState<UserLocation | null>(null);
  const [isDetecting, setIsDetecting] = React.useState(false);
  const [isGPSEnabled, setIsGPSEnabled] = React.useState(true);

  // Load saved location data on mount
  React.useEffect(() => {
    const savedLocation = localStorage.getItem(STORAGE_KEYS.CURRENT_LOCATION);
    const savedGPSEnabled = localStorage.getItem(STORAGE_KEYS.GPS_ENABLED);

    if (savedLocation) {
      try {
        setCurrentLocation(JSON.parse(savedLocation));
      } catch {
        setCurrentLocation(DEFAULT_LOCATION);
      }
    } else {
      setCurrentLocation(DEFAULT_LOCATION);
    }

    setIsGPSEnabled(savedGPSEnabled !== 'false');
  }, []);

  // Save location data when it changes
  React.useEffect(() => {
    if (currentLocation) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_LOCATION, JSON.stringify(currentLocation));
    }
  }, [currentLocation]);

  React.useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GPS_ENABLED, isGPSEnabled.toString());
  }, [isGPSEnabled]);

  // Function to check if coordinates are within Bonaire area (rough bounds)
  const isInBonaire = (lat: number, lng: number): boolean => {
    // Bonaire rough boundaries (extended to be inclusive)
    const bounds = {
      north: 12.35,
      south: 12.0,
      east: -68.15,
      west: -68.45
    };

    return lat >= bounds.south && lat <= bounds.north && 
           lng >= bounds.west && lng <= bounds.east;
  };

  // GPS detection function
  const detectLocation = React.useCallback(async () => {
    if (!isGPSEnabled) {
      toast({
        title: "GPS Disabled",
        description: "Please enable GPS in your location settings to auto-detect your location.",
        variant: "destructive",
      });
      return;
    }

    if (!navigator.geolocation) {
      toast({
        title: "GPS Not Available",
        description: "Your device doesn't support location detection.",
        variant: "destructive",
      });
      return;
    }

    setIsDetecting(true);

    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          resolve,
          reject,
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0, // always request a fresh position
          }
        );
      });

      const { latitude, longitude } = position.coords;

      const newLocation: UserLocation = {
        name: BONAIRE_LOCATION.name,
        flag: BONAIRE_LOCATION.flag,
        coordinates: { lat: latitude, lng: longitude },
        detectedViaGPS: true,
        timestamp: Date.now(),
      };

      setCurrentLocation(newLocation);

      if (isInBonaire(latitude, longitude)) {
        toast({
          title: "📍 Location Detected",
          description: "Your location in Bonaire has been detected!",
        });
      } else {
        toast({
          title: "📍 Location Detected",
          description: "Location detected. Note: You appear to be outside Bonaire, some features may be limited.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error('GPS detection failed:', error);
      toast({
        title: "Location Detection Failed",
        description: "Unable to detect your location. Using default Bonaire location.",
        variant: "destructive",
      });
    } finally {
      setIsDetecting(false);
    }
  }, [isGPSEnabled, toast]);

  // Toggle GPS function
  const toggleGPS = React.useCallback(() => {
    setIsGPSEnabled(prev => !prev);
    toast({
      title: isGPSEnabled ? "GPS Disabled" : "GPS Enabled",
      description: isGPSEnabled 
        ? "Location detection has been turned off" 
        : "Location detection is now available",
    });
  }, [isGPSEnabled, toast]);

  const value = React.useMemo(() => ({
    currentLocation,
    isDetecting,
    isGPSEnabled,
    detectLocation,
    toggleGPS,
  }), [
    currentLocation,
    isDetecting,
    isGPSEnabled,
    detectLocation,
    toggleGPS,
  ]);

  return (
    <LocationContext.Provider value={value}>
      {children}
    </LocationContext.Provider>
  );
}

export function useLocation() {
  const context = React.useContext(LocationContext);
  if (!context) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
}