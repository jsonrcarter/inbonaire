import * as React from 'react';
import { useLocation } from '@/hooks/use-location';

export interface LocationAwareBusiness {
  id: number;
  name: string;
  location: string;
  coordinates?: { lat: number; lng: number };
  serviceRadius?: number; // km
  country?: string;
  region?: string;
}

export interface LocationFilterOptions {
  radius?: number; // km, default 50km
  includeNearby?: boolean;
  strictLocationMatch?: boolean;
}

/**
 * Hook to filter businesses based on user's current location
 */
export function useLocationFiltering<T extends LocationAwareBusiness>(
  businesses: T[],
  options: LocationFilterOptions = {}
) {
  const { currentLocation } = useLocation();
  const {
    radius = 50,
    includeNearby = true,
    strictLocationMatch = false,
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

  // Filter businesses based on location
  const filteredBusinesses = React.useMemo(() => {
    if (!currentLocation || !businesses.length) {
      return businesses;
    }

    return businesses.filter((business) => {
      // Strict location matching (same region/country)
      if (strictLocationMatch) {
        return business.location.toLowerCase().includes(currentLocation.name.toLowerCase()) ||
               business.country?.toLowerCase() === currentLocation.name.toLowerCase() ||
               business.region?.toLowerCase() === currentLocation.name.toLowerCase();
      }

      // Coordinate-based filtering
      if (business.coordinates && currentLocation.coordinates) {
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
      }

      // Fallback to location name matching
      if (includeNearby) {
        return business.location.toLowerCase().includes(currentLocation.name.toLowerCase()) ||
               business.country?.toLowerCase() === currentLocation.name.toLowerCase();
      }

      return false;
    });
  }, [businesses, currentLocation, radius, includeNearby, strictLocationMatch, calculateDistance]);

  // Sort by proximity if coordinates are available
  const sortedBusinesses = React.useMemo(() => {
    if (!currentLocation?.coordinates) {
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
  }, [filteredBusinesses, currentLocation, calculateDistance]);

  // Get distance for a specific business
  const getBusinessDistance = React.useCallback(
    (business: T): number | null => {
      if (!currentLocation?.coordinates || !business.coordinates) {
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
    isLocationFiltered: !!currentLocation && filteredBusinesses.length < businesses.length,
  };
}