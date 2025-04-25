import React from 'react';
import { LoadScript } from '@react-google-maps/api';

// Define the libraries we're using
const libraries = ['places']; // Just use a simple array

interface GoogleMapsProviderProps {
  children: React.ReactNode;
}

export function GoogleMapsProvider({ children }: GoogleMapsProviderProps) {
  // Use environment variable for API key
  const apiKey = process.env.GOOGLE_MAPS_API_KEY || import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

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