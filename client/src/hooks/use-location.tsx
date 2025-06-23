import React from 'react';

export type LocationCode = 'bq' | 'us' | 'nl' | 've' | 'co';

export interface LocationInfo {
  name: string;
  flag: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export interface UserLocation extends LocationInfo {
  code: LocationCode;
  detectedViaGPS: boolean;
  timestamp: number;
}

export interface LocationContextType {
  currentLocation: UserLocation | null;
  recentLocations: UserLocation[];
  isDetecting: boolean;
  isGPSEnabled: boolean;
  supportedLocations: Record<LocationCode, LocationInfo>;
  setLocation: (location: UserLocation) => void;
  detectLocation: () => Promise<void>;
  clearRecentLocations: () => void;
  toggleGPS: () => void;
}

export const SUPPORTED_LOCATIONS: Record<LocationCode, LocationInfo> = {
  bq: {
    name: 'Bonaire',
    flag: '🇧🇶',
    coordinates: { lat: 12.1784, lng: -68.2385 },
  },
  us: {
    name: 'United States',
    flag: '🇺🇸',
    coordinates: { lat: 39.8283, lng: -98.5795 },
  },
  nl: {
    name: 'Netherlands',
    flag: '🇳🇱',
    coordinates: { lat: 52.1326, lng: 5.2913 },
  },
  ve: {
    name: 'Venezuela',
    flag: '🇻🇪',
    coordinates: { lat: 6.4238, lng: -66.5897 },
  },
  co: {
    name: 'Colombia',
    flag: '🇨🇴',
    coordinates: { lat: 4.5709, lng: -74.2973 },
  },
};

const DEFAULT_LOCATION: UserLocation = {
  code: 'bq',
  name: SUPPORTED_LOCATIONS.bq.name,
  flag: SUPPORTED_LOCATIONS.bq.flag,
  coordinates: SUPPORTED_LOCATIONS.bq.coordinates,
  detectedViaGPS: false,
  timestamp: Date.now(),
};

const LocationContext = React.createContext<LocationContextType | null>(null);

export function LocationProvider({ children }: { children: React.ReactNode }) {
  const contextValue: LocationContextType = {
    currentLocation: DEFAULT_LOCATION,
    recentLocations: [],
    isDetecting: false,
    isGPSEnabled: false,
    supportedLocations: SUPPORTED_LOCATIONS,
    setLocation: () => {},
    detectLocation: () => Promise.resolve(),
    clearRecentLocations: () => {},
    toggleGPS: () => {}
  };

  return (
    <LocationContext.Provider value={contextValue}>
      {children}
    </LocationContext.Provider>
  );
}

export const useLocation = (): LocationContextType => {
  const context = React.useContext(LocationContext);
  if (!context) {
    return {
      currentLocation: DEFAULT_LOCATION,
      recentLocations: [],
      isDetecting: false,
      isGPSEnabled: false,
      supportedLocations: SUPPORTED_LOCATIONS,
      setLocation: () => {},
      detectLocation: () => Promise.resolve(),
      clearRecentLocations: () => {},
      toggleGPS: () => {}
    };
  }
  return context;
};