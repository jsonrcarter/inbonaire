import React, { useCallback, useState, useEffect } from 'react';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { MapPin, Navigation, X, AlertTriangle, ExternalLink } from 'lucide-react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '300px'
};

const defaultOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
};

const defaultCenter = {
  lat: 12.1784,
  lng: -68.2385
};

export interface Location {
  id: number;
  name: string;
  position: { lat: number; lng: number };
  imageUrl?: string;
  logoUrl?: string;
  categories?: string[];
  slug?: string;
  address?: string;
  description?: string;
}

interface MapDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  locations: Location[];
  onBusinessClick?: (businessId: number, slug?: string) => void;
}

export function MapDrawer({
  isOpen,
  onClose,
  locations,
  onBusinessClick,
}: MapDrawerProps) {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<Location | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);

  const markersToShow = locations.slice(0, 50);

  const onLoad = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
    setMapLoaded(true);
  }, []);

  const onUnmount = useCallback(() => {
    setMap(null);
    setMapLoaded(false);
  }, []);

  const handleMarkerClick = (location: Location) => {
    setSelectedMarker(location);
  };

  const handleInfoWindowClose = () => {
    setSelectedMarker(null);
  };

  const handleBusinessClick = (location: Location) => {
    if (onBusinessClick) {
      onBusinessClick(location.id, location.slug ?? undefined);
    }
  };

  const handleOpenDirections = (location: Location) => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${location.position.lat},${location.position.lng}&travelmode=driving`;
    window.open(url, '_blank');
  };

  const handleFindMyLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const pos = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          };
          if (map) {
            map.setCenter(pos);
            map.setZoom(15);
          }
        },
        () => {
          setErrorState('Could not get your location. Please check your browser permissions.');
        }
      );
    } else {
      setErrorState("Your browser doesn't support geolocation.");
    }
  };

  useEffect(() => {
    if (map && markersToShow.length > 0 && mapLoaded) {
      const bounds = new google.maps.LatLngBounds();
      markersToShow.forEach((location) => {
        bounds.extend(location.position);
      });
      map.fitBounds(bounds);

      const listener = google.maps.event.addListener(map, 'idle', () => {
        if ((map.getZoom() ?? 0) > 16) {
          map.setZoom(16);
        }
        google.maps.event.removeListener(listener);
      });
    }
  }, [map, markersToShow, mapLoaded]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedMarker(null);
      setErrorState(null);
    }
  }, [isOpen]);

  const isMapsAPIAvailable = typeof google !== 'undefined' && google.maps;

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="h-[75vh]">
        <DrawerHeader className="py-2 border-b">
          <div className="flex justify-between items-center">
            <DrawerTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              Restaurants on Bonaire
              {markersToShow.length > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  ({markersToShow.length} {markersToShow.length === 1 ? 'location' : 'locations'})
                </span>
              )}
            </DrawerTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleFindMyLocation}
                title="Find my location"
              >
                <Navigation className="h-4 w-4" />
              </Button>
              <DrawerClose asChild>
                <Button variant="ghost" size="icon">
                  <X className="h-4 w-4" />
                </Button>
              </DrawerClose>
            </div>
          </div>
        </DrawerHeader>

        <div className="relative flex-1 h-full overflow-hidden">
          {errorState && (
            <div className="absolute top-2 left-2 right-2 z-50 bg-destructive text-destructive-foreground p-2 rounded-md text-sm flex items-center justify-between">
              <span>{errorState}</span>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 w-6 p-0 ml-2"
                onClick={() => setErrorState(null)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}

          <div className="h-full w-full">
            {!isMapsAPIAvailable ? (
              <div className="h-full flex flex-col items-center justify-center p-6">
                <Alert variant="destructive" className="mb-4">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  <AlertTitle>Map Unavailable</AlertTitle>
                  <AlertDescription>
                    Could not load the interactive map. Showing location list instead.
                  </AlertDescription>
                </Alert>

                <div className="w-full">
                  <ScrollArea className="h-[calc(75vh-10rem)]">
                    <div className="space-y-3 pr-4">
                      {markersToShow.length === 0 ? (
                        <p className="text-center text-muted-foreground py-8">No restaurant locations available</p>
                      ) : (
                        markersToShow.map((location) => (
                          <div
                            key={location.id}
                            className="border rounded-lg p-3 cursor-pointer hover:bg-accent transition-colors"
                            onClick={() => handleBusinessClick(location)}
                          >
                            <div className="flex items-center gap-3">
                              {(location.logoUrl || location.imageUrl) && (
                                <img
                                  src={location.logoUrl || location.imageUrl}
                                  alt={location.name}
                                  className="h-10 w-10 rounded-full object-cover flex-shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <h4 className="font-medium truncate">{location.name}</h4>
                                {location.address && (
                                  <p className="text-xs text-muted-foreground truncate">{location.address}</p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            ) : (
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={defaultCenter}
                zoom={12}
                onLoad={onLoad}
                onUnmount={onUnmount}
                options={defaultOptions}
              >
                {markersToShow.map((location) => (
                  <Marker
                    key={location.id}
                    position={location.position}
                    onClick={() => handleMarkerClick(location)}
                  />
                ))}

                {selectedMarker && (
                  <InfoWindow
                    position={selectedMarker.position}
                    onCloseClick={handleInfoWindowClose}
                  >
                    <div className="p-1 max-w-[220px]">
                      <div className="flex items-center gap-2 mb-2">
                        {(selectedMarker.logoUrl || selectedMarker.imageUrl) && (
                          <img
                            src={selectedMarker.logoUrl || selectedMarker.imageUrl}
                            alt={selectedMarker.name}
                            className="h-8 w-8 rounded-full object-cover flex-shrink-0"
                          />
                        )}
                        <h4 className="font-semibold text-sm leading-tight">{selectedMarker.name}</h4>
                      </div>
                      {selectedMarker.address && (
                        <p className="text-xs text-gray-500 mb-2">{selectedMarker.address}</p>
                      )}
                      <div className="flex gap-1 mt-2">
                        <button
                          className="flex-1 text-xs bg-primary text-primary-foreground rounded px-2 py-1.5 font-medium flex items-center justify-center gap-1 hover:bg-primary/90 transition-colors"
                          onClick={() => handleBusinessClick(selectedMarker)}
                        >
                          <ExternalLink className="h-3 w-3" />
                          View Profile
                        </button>
                        <button
                          className="flex-1 text-xs border border-gray-300 rounded px-2 py-1.5 font-medium flex items-center justify-center gap-1 hover:bg-gray-50 transition-colors"
                          onClick={() => handleOpenDirections(selectedMarker)}
                        >
                          <Navigation className="h-3 w-3" />
                          Directions
                        </button>
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            )}
          </div>

          {isMapsAPIAvailable && markersToShow.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/80">
              <div className="text-center p-6">
                <MapPin className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium">No restaurants on map</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Restaurants need to add their address to appear here
                </p>
              </div>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
