import React from 'react';
import { LoadScript } from '@react-google-maps/api';

// Define the libraries we're using
const libraries = ['places']; // Just use a simple array

interface GoogleMapsProviderProps {
  children: React.ReactNode;
}

export function GoogleMapsProvider({ children }: GoogleMapsProviderProps) {
  // Use environment variable for API key or an empty string for development
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  
  // Check if we're in development mode without an API key
  const hasMapsKey = apiKey && apiKey.length > 0;

  if (!hasMapsKey) {
    // If no API key is available, just render children without the Maps integration
    console.warn('Google Maps API key not found. Map functionality will be limited.');
    return <>{children}</>;
  }

  return (
    <LoadScript
      googleMapsApiKey={apiKey}
      libraries={libraries as any} // Use type assertion
      loadingElement={<div className="h-full w-full bg-gray-100 animate-pulse" />}
    >
      {children}
    </LoadScript>
  );
}