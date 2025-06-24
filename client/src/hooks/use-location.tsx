import * as React from 'react';
import { useToast } from '@/hooks/use-toast';

// Supported locations with flag emojis and details
export const SUPPORTED_LOCATIONS = {
  'aw': { name: 'Aruba', flag: '🇦🇼', country: 'Aruba', coordinates: { lat: 12.5211, lng: -70.0362 }, timezone: 'America/Aruba' },
  'bq': { name: 'Bonaire', flag: '🇧🇶', country: 'Caribbean Netherlands', coordinates: { lat: 12.1696, lng: -68.2904 }, timezone: 'America/Kralendijk' },
  'cw': { name: 'Curaçao', flag: '🇨🇼', country: 'Curaçao', coordinates: { lat: 12.1696, lng: -68.9900 }, timezone: 'America/Curacao' },
  'sx': { name: 'Sint Maarten', flag: '🇸🇽', country: 'Sint Maarten', coordinates: { lat: 18.0425, lng: -63.0548 }, timezone: 'America/Lower_Princes' },
  'nl': { name: 'Netherlands', flag: '🇳🇱', country: 'Netherlands', coordinates: { lat: 52.1326, lng: 5.2913 }, timezone: 'Europe/Amsterdam' },
  'us': { name: 'United States', flag: '🇺🇸', country: 'United States', coordinates: { lat: 39.8283, lng: -98.5795 }, timezone: 'America/New_York' },
} as const;

export type LocationCode = keyof typeof SUPPORTED_LOCATIONS;

export interface UserLocation {
  code: LocationCode;
  name: string;
  flag: string;
  coordinates: { lat: number; lng: number };
  detectedViaGPS: boolean;
  timestamp: number;
}

export interface LocationContextType {
  currentLocation: UserLocation | null;
  recentLocations: UserLocation[];
  isDetecting: boolean;
  isGPSEnabled: boolean;
  setLocation: (locationCode: LocationCode, detectedViaGPS?: boolean) => void;
  detectLocation: () => Promise<void>;
  toggleGPS: () => void;
  clearRecentLocations: () => void;
}

const LocationContext = React.createContext<LocationContextType | null>(null);

const STORAGE_KEYS = {
  CURRENT_LOCATION: 'inbonaire_current_location',
  RECENT_LOCATIONS: 'inbonaire_recent_locations',
  GPS_ENABLED: 'inbonaire_gps_enabled',
};

// Default to Bonaire as the original location
const DEFAULT_LOCATION: UserLocation = {
  code: 'bq',
  name: SUPPORTED_LOCATIONS.bq.name,
  flag: SUPPORTED_LOCATIONS.bq.flag,
  coordinates: SUPPORTED_LOCATIONS.bq.coordinates,
  detectedViaGPS: false,
  timestamp: Date.now(),
};

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  
  const [currentLocation, setCurrentLocation] = React.useState<UserLocation | null>(null);
  const [recentLocations, setRecentLocations] = React.useState<UserLocation[]>([]);
  const [isDetecting, setIsDetecting] = React.useState(false);
  const [isGPSEnabled, setIsGPSEnabled] = React.useState(false);

  // Load saved location data on mount
  React.useEffect(() => {
    const savedLocation = localStorage.getItem(STORAGE_KEYS.CURRENT_LOCATION);
    const savedRecent = localStorage.getItem(STORAGE_KEYS.RECENT_LOCATIONS);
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

    if (savedRecent) {
      try {
        setRecentLocations(JSON.parse(savedRecent));
      } catch {
        setRecentLocations([]);
      }
    }

    setIsGPSEnabled(savedGPSEnabled === 'true');
  }, []);

  // Save location data when it changes
  React.useEffect(() => {
    if (currentLocation) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_LOCATION, JSON.stringify(currentLocation));
    }
  }, [currentLocation]);

  React.useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.RECENT_LOCATIONS, JSON.stringify(recentLocations));
  }, [recentLocations]);

  React.useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GPS_ENABLED, isGPSEnabled.toString());
  }, [isGPSEnabled]);

  // Function to determine location from GPS coordinates
  const getLocationFromCoordinates = (lat: number, lng: number): LocationCode => {
    const locations = Object.entries(SUPPORTED_LOCATIONS);
    let closestLocation: LocationCode = 'bq'; // Default to Bonaire
    let minDistance = Infinity;

    locations.forEach(([code, location]) => {
      const distance = Math.sqrt(
        Math.pow(lat - location.coordinates.lat, 2) + 
        Math.pow(lng - location.coordinates.lng, 2)
      );
      if (distance < minDistance) {
        minDistance = distance;
        closestLocation = code as LocationCode;
      }
    });

    return closestLocation;
  };

  // Set location function
  const setLocation = React.useCallback((locationCode: LocationCode, detectedViaGPS = false) => {
    const locationData = SUPPORTED_LOCATIONS[locationCode];
    const newLocation: UserLocation = {
      code: locationCode,
      name: locationData.name,
      flag: locationData.flag,
      coordinates: locationData.coordinates,
      detectedViaGPS,
      timestamp: Date.now(),
    };

    setCurrentLocation(newLocation);

    // Add to recent locations (avoid duplicates and limit to 5)
    setRecentLocations(prev => {
      const filtered = prev.filter(loc => loc.code !== locationCode);
      return [newLocation, ...filtered].slice(0, 5);
    });

    if (!detectedViaGPS) {
      toast({
        title: `${locationData.flag} Location Set`,
        description: `Now showing businesses and services in ${locationData.name}`,
      });
    }
  }, [toast]);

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
            maximumAge: 300000, // 5 minutes
          }
        );
      });

      const { latitude, longitude } = position.coords;
      const detectedLocationCode = getLocationFromCoordinates(latitude, longitude);
      
      setLocation(detectedLocationCode, true);
      
      toast({
        title: "📍 Location Detected",
        description: `You're in ${SUPPORTED_LOCATIONS[detectedLocationCode].name}!`,
      });
    } catch (error) {
      console.error('GPS detection failed:', error);
      toast({
        title: "Location Detection Failed",
        description: "Unable to detect your location. Please select manually.",
        variant: "destructive",
      });
    } finally {
      setIsDetecting(false);
    }
  }, [isGPSEnabled, setLocation, toast]);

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

  // Clear recent locations
  const clearRecentLocations = React.useCallback(() => {
    setRecentLocations([]);
    toast({
      title: "Recent Locations Cleared",
      description: "Your location history has been cleared.",
    });
  }, [toast]);

  const value = React.useMemo(() => ({
    currentLocation,
    recentLocations,
    isDetecting,
    isGPSEnabled,
    setLocation,
    detectLocation,
    toggleGPS,
    clearRecentLocations,
  }), [
    currentLocation,
    recentLocations,
    isDetecting,
    isGPSEnabled,
    setLocation,
    detectLocation,
    toggleGPS,
    clearRecentLocations,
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