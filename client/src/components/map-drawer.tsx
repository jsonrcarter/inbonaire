import React, { useCallback, useState, useEffect } from 'react';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { Search, MapPin, Compass, Navigation, X, AlertTriangle } from 'lucide-react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '250px'
};

const defaultOptions = {
  disableDefaultUI: false,
  zoomControl: true,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
};

const defaultCenter = {
  lat: 12.1784, // Default Bonaire latitude
  lng: -68.2385 // Default Bonaire longitude
};

export interface Location {
  id: number;
  name: string;
  position: { lat: number; lng: number };
  imageUrl?: string;
  categories?: string[];
}

interface MapDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  locations: Location[];
  visibleLocations?: Location[];
  onMarkerClick?: (locationId: number) => void;
}

export function MapDrawer({ 
  isOpen, 
  onClose, 
  locations, 
  visibleLocations = locations,
  onMarkerClick 
}: MapDrawerProps) {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<Location | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);
  
  // For performance, limit markers to first 50 if more than that
  const markersToShow = visibleLocations?.slice(0, 50) || [];
  
  // Map load callback
  const onLoad = useCallback((map: google.maps.Map) => {
    setMap(map);
    setMapLoaded(true);
  }, []);
  
  // Map unload callback
  const onUnmount = useCallback(() => {
    setMap(null);
    setMapLoaded(false);
  }, []);
  
  // Search this area functionality
  const handleSearchThisArea = () => {
    if (!map) return;
    
    const bounds = map.getBounds();
    if (!bounds) return;
    
    // Here we could filter locations by the current map bounds
    // For now we'll just log the action
    console.log('Searching in current map area');
  };
  
  // Handle marker click
  const handleMarkerClick = (location: Location) => {
    setSelectedMarker(location);
    if (onMarkerClick) {
      onMarkerClick(location.id);
    }
  };
  
  // Close InfoWindow
  const handleInfoWindowClose = () => {
    setSelectedMarker(null);
  };
  
  // Handle open in Google Maps navigation
  const handleOpenInGoogleMaps = (location: Location) => {
    if (!location.position) return;
    
    const url = `https://www.google.com/maps/dir/?api=1&destination=${location.position.lat},${location.position.lng}&travelmode=driving`;
    window.open(url, '_blank');
  };
  
  // Find user's current location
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
          setErrorState('Error: The Geolocation service failed.');
        }
      );
    } else {
      setErrorState('Error: Your browser doesn\'t support geolocation.');
    }
  };
  
  // Fit map bounds to include all markers
  useEffect(() => {
    if (map && markersToShow.length > 0 && mapLoaded) {
      const bounds = new google.maps.LatLngBounds();
      
      markersToShow.forEach((location) => {
        bounds.extend(location.position);
      });
      
      map.fitBounds(bounds);
      
      // Don't zoom in too far
      const listener = google.maps.event.addListener(map, 'idle', () => {
        if ((map.getZoom() ?? 0) > 16) {
          map.setZoom(16);
        }
        google.maps.event.removeListener(listener);
      });
    }
  }, [map, markersToShow, mapLoaded]);
  
  // Check if the Google Maps API is available
  const isMapsAPIAvailable = typeof google !== 'undefined' && google.maps;

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className={isFullscreen ? "h-[calc(100vh-2rem)]" : "h-[50vh]"}>
        <DrawerHeader className="py-2 border-b">
          <div className="flex justify-between items-center">
            <DrawerTitle>Explore Bonaire</DrawerTitle>
            <div className="flex items-center space-x-2">
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setIsFullscreen(!isFullscreen)}
              >
                {isFullscreen ? (
                  <Compass className="h-4 w-4" />
                ) : (
                  <Compass className="h-4 w-4" />
                )}
              </Button>
              <DrawerClose asChild>
                <Button variant="ghost" size="icon">
                  <X className="h-4 w-4" />
                </Button>
              </DrawerClose>
            </div>
          </div>
        </DrawerHeader>
        
        <div className="relative h-full">
          {/* Error message */}
          {errorState && (
            <div className="absolute top-2 left-2 right-2 z-50 bg-destructive text-destructive-foreground p-2 rounded-md text-sm">
              {errorState}
              <Button 
                variant="ghost" 
                size="sm" 
                className="ml-2 h-6 w-6 p-0" 
                onClick={() => setErrorState(null)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
          
          {/* Map container */}
          <div className="h-full w-full">
            {!isMapsAPIAvailable ? (
              <div className="h-full flex flex-col items-center justify-center p-6">
                <Alert variant="destructive" className="mb-4">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  <AlertTitle>Map Unavailable</AlertTitle>
                  <AlertDescription>
                    Google Maps API key is required for interactive maps. 
                    Using location list view instead.
                  </AlertDescription>
                </Alert>
                
                <div className="w-full">
                  <h3 className="text-md font-medium mb-2">Locations</h3>
                  <ScrollArea className="h-[calc(100vh-15rem)]">
                    <div className="space-y-3 pr-4">
                      {markersToShow.map((location) => (
                        <div 
                          key={location.id} 
                          className="border rounded-lg p-3 cursor-pointer hover:bg-accent"
                          onClick={() => handleMarkerClick(location)}
                        >
                          <h4 className="font-medium">{location.name}</h4>
                          {location.categories && location.categories.length > 0 && (
                            <div className="flex flex-wrap gap-1 my-1">
                              {location.categories.map((category, i) => (
                                <span key={i} className="text-xs bg-muted rounded-full px-2 py-0.5">
                                  {category}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            ) : mapLoaded ? (
              <GoogleMap
                mapContainerStyle={mapContainerStyle}
                center={defaultCenter}
                zoom={12}
                onLoad={onLoad}
                onUnmount={onUnmount}
                options={defaultOptions}
              >
                {/* Render markers */}
                {markersToShow.map((location) => (
                  <Marker
                    key={location.id}
                    position={location.position}
                    onClick={() => handleMarkerClick(location)}
                    icon={{
                      url: '/map-pin.svg',
                      scaledSize: map ? new google.maps.Size(30, 30) : undefined
                    }}
                  />
                ))}
                
                {/* Info window for selected marker */}
                {selectedMarker && (
                  <InfoWindow
                    position={selectedMarker.position}
                    onCloseClick={handleInfoWindowClose}
                  >
                    <div className="p-1 max-w-[200px]">
                      <h4 className="font-medium text-sm">{selectedMarker.name}</h4>
                      {selectedMarker.categories && selectedMarker.categories.length > 0 && (
                        <div className="flex flex-wrap gap-1 my-1">
                          {selectedMarker.categories.slice(0, 2).map((category, i) => (
                            <span key={i} className="text-[10px] bg-gray-100 rounded-full px-1.5 py-0.5">
                              {category}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="flex justify-between items-center mt-2">
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-7 text-xs"
                          onClick={() => handleOpenInGoogleMaps(selectedMarker)}
                        >
                          <Navigation className="h-3 w-3 mr-1" /> Directions
                        </Button>
                      </div>
                    </div>
                  </InfoWindow>
                )}
              </GoogleMap>
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Skeleton className="h-full w-full" />
              </div>
            )}
          </div>
          
          {/* Map controls - Only show if Maps API is available */}
          {isMapsAPIAvailable && (
            <div className="absolute bottom-4 right-4 flex flex-col space-y-2">
              <Button 
                variant="default" 
                size="sm" 
                className="rounded-full shadow-lg"
                onClick={handleSearchThisArea}
              >
                <Search className="h-4 w-4 mr-1" /> Search This Area
              </Button>
              <Button 
                variant="default" 
                size="icon" 
                className="rounded-full shadow-lg"
                onClick={handleFindMyLocation}
              >
                <MapPin className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}