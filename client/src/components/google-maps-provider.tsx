import React, { ReactNode } from 'react';

interface GoogleMapsProviderProps {
  children: ReactNode;
}

export function GoogleMapsProvider({ children }: GoogleMapsProviderProps) {
  return <>{children}</>;
}

export function useGoogleMaps() {
  return { isLoaded: true, loadError: undefined as Error | undefined };
}
