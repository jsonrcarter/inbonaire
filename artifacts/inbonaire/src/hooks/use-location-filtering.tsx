
import * as React from 'react';
import { useLocation } from '@/hooks/use-location';

export interface LocationAwareBusiness {
  id: number;
  name: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  serviceRadius?: number; // km
}

export interface LocationFilterOptions {
  radius?: number; // km, default 25km (suitable for Bonaire)
  sortByDistance?: boolean;
}

/**
 * Hook to filter and sort businesses based on user's GPS location within Bonaire
 */
export function useLocationFiltering<T extends LocationAwareBusiness>(
  businesses: T[],
  options: LocationFilterOptions = {}
) {
  const { currentLocation } = useLocation();
  const {
    radius = 25, // Smaller default radius since we're only covering Bonaire
    sortByDistance = true,
  } = options;

  // Calculate distance between two coordinates
  const calculateDistance = React.useCallback(
    (lat1: number, lng1: number, lat2: number, lng2: number): number => {
      const R = 6371; // Earth's radius in km
      const dLat = (lat2 - lat1) * Math.PI / 180;
      const dLng = (lng2 - lng1) * Math.PI / 180;
      const a = 
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return R * c;
    },
    []
  );

  // Filter businesses based on GPS location if available
  const filteredBusinesses = React.useMemo(() => {
    if (!currentLocation || !businesses.length) {
      return businesses;
    }

    // If GPS location is available, use coordinate-based filtering
    if (currentLocation.detectedViaGPS && currentLocation.coordinates && businesses.some(b => b.coordinates)) {
      return businesses.filter((business) => {
        if (!business.coordinates) return true; // Include businesses without coordinates

        const distance = calculateDistance(
          currentLocation.coordinates.lat,
          currentLocation.coordinates.lng,
          business.coordinates.lat,
          business.coordinates.lng
        );

        // Check if business is within radius
        if (distance <= radius) {
          return true;
        }

        // Check if business service area covers user location
        if (business.serviceRadius && distance <= business.serviceRadius) {
          return true;
        }

        return false;
      });
    }

    // If no GPS, return all businesses (since we're only in Bonaire anyway)
    return businesses;
  }, [businesses, currentLocation, radius, calculateDistance]);

  // Sort by proximity if GPS coordinates are available
  const sortedBusinesses = React.useMemo(() => {
    if (!sortByDistance || !currentLocation?.detectedViaGPS || !currentLocation?.coordinates) {
      return filteredBusinesses;
    }

    return [...filteredBusinesses].sort((a, b) => {
      if (!a.coordinates || !b.coordinates) return 0;

      const distanceA = calculateDistance(
        currentLocation.coordinates.lat,
        currentLocation.coordinates.lng,
        a.coordinates.lat,
        a.coordinates.lng
      );

      const distanceB = calculateDistance(
        currentLocation.coordinates.lat,
        currentLocation.coordinates.lng,
        b.coordinates.lat,
        b.coordinates.lng
      );

      return distanceA - distanceB;
    });
  }, [filteredBusinesses, currentLocation, calculateDistance, sortByDistance]);

  // Get distance for a specific business
  const getBusinessDistance = React.useCallback(
    (business: T): number | null => {
      if (!currentLocation?.detectedViaGPS || !currentLocation?.coordinates || !business.coordinates) {
        return null;
      }

      return calculateDistance(
        currentLocation.coordinates.lat,
        currentLocation.coordinates.lng,
        business.coordinates.lat,
        business.coordinates.lng
      );
    },
    [currentLocation, calculateDistance]
  );

  // Format distance for display
  const formatDistance = React.useCallback((distance: number): string => {
    if (distance < 1) {
      return `${Math.round(distance * 1000)}m`;
    }
    return `${distance.toFixed(1)}km`;
  }, []);

  return {
    filteredBusinesses: sortedBusinesses,
    totalCount: businesses.length,
    filteredCount: sortedBusinesses.length,
    currentLocation,
    getBusinessDistance,
    formatDistance,
    isLocationFiltered: !!currentLocation?.detectedViaGPS && currentLocation.coordinates && filteredBusinesses.length < businesses.length,
    isGPSActive: !!currentLocation?.detectedViaGPS,
  };
}
