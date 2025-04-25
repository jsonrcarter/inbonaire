import React, { useState, useCallback, useEffect } from 'react';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { 
  Search, MapPin, Compass, X, Navigation, ArrowLeft, Filter, AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Location } from './map-drawer';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '90vh'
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

interface FullScreenMapProps {
  isOpen: boolean;
  onClose: () => void;
  locations: Location[];
  onMarkerClick?: (locationId: number) => void;
}

export function FullScreenMap({ 
  isOpen, 
  onClose, 
  locations,
  onMarkerClick 
}: FullScreenMapProps) {
  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [selectedMarker, setSelectedMarker] = useState<Location | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [errorState, setErrorState] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  
  // Filter locations based on the active filter
  const filteredLocations = locations.filter(location => {
    if (activeFilter === 'all') return true;
    
    // Convert to lowercase for case-insensitive comparison
    const categories = location.categories?.map(cat => cat.toLowerCase()) || [];
    
    switch (activeFilter) {
      case 'local':
        return categories.some(cat => 
          cat.includes('local') || cat.includes('traditional') || cat.includes('cuisine')
        );
      case 'tourist':
        return categories.some(cat => 
          cat.includes('international') || cat.includes('dining')
        );
      default:
        return true;
    }
  });
  
  // Limited set of markers for performance
  const markersToShow = filteredLocations.slice(0, 50);
  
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
  
  // Check if the Google Maps API is available
  const isMapsAPIAvailable = typeof google !== 'undefined' && google.maps;

  // Fit map bounds to include all markers
  useEffect(() => {
    if (isMapsAPIAvailable && map && markersToShow.length > 0 && mapLoaded) {
      const bounds = new google.maps.LatLngBounds();
      
      markersToShow.forEach((location) => {
        bounds.extend(location.position);
      });
      
      map.fitBounds(bounds);
      
      // Don't zoom in too far
      const listener = google.maps.event.addListener(map, 'idle', () => {
        if (map.getZoom() && map.getZoom() > 16) {
          map.setZoom(16);
        }
        google.maps.event.removeListener(listener);
      });
    }
  }, [map, markersToShow, mapLoaded, activeFilter, isMapsAPIAvailable]); // Added isMapsAPIAvailable dependency
  
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[90vw] w-[90vw] h-[90vh] p-0">
        <div className="h-full relative">
          {/* Header */}
          <div className="absolute top-0 left-0 right-0 z-50 bg-background/80 backdrop-blur-sm p-3 flex justify-between items-center">
            <Button variant="ghost" size="icon" onClick={onClose}>
              <ArrowLeft className="h-6 w-6" />
            </Button>
            <h2 className="text-lg font-semibold">Discover the Island</h2>
            <div className="flex items-center space-x-1">
              <Tabs value={activeFilter} onValueChange={setActiveFilter}>
                <TabsList className="h-8">
                  <TabsTrigger 
                    value="all" 
                    className="text-xs h-7 px-2"
                    aria-label="Show all locations"
                  >
                    All
                  </TabsTrigger>
                  <TabsTrigger 
                    value="local" 
                    className="text-xs h-7 px-2"
                    aria-label="Show local specialties"
                  >
                    Local Specialties
                  </TabsTrigger>
                  <TabsTrigger 
                    value="tourist" 
                    className="text-xs h-7 px-2"
                    aria-label="Show tourist favorites"
                  >
                    Tourist Favorites
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
          
          {/* Error message */}
          {errorState && (
            <div className="absolute top-16 left-2 right-2 z-50 bg-destructive text-destructive-foreground p-2 rounded-md text-sm">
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
              <div className="h-full flex flex-col items-center justify-center p-6 pt-16">
                <Alert variant="destructive" className="mb-4">
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  <AlertTitle>Map Unavailable</AlertTitle>
                  <AlertDescription>
                    Google Maps API key is required for interactive maps. 
                    Using location list view instead.
                  </AlertDescription>
                </Alert>
                
                <div className="w-full mt-4">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-medium">Locations</h3>
                    <div className="text-xs text-muted-foreground">
                      {markersToShow.length} locations shown
                    </div>
                  </div>
                  
                  <ScrollArea className="h-[calc(100vh-20rem)] pr-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {markersToShow.map((location) => (
                        <div 
                          key={location.id} 
                          className="border rounded-lg p-4 cursor-pointer hover:bg-accent transition-colors"
                          onClick={() => handleMarkerClick(location)}
                        >
                          <h4 className="font-medium text-base mb-1">{location.name}</h4>
                          {location.categories && location.categories.length > 0 && (
                            <div className="flex flex-wrap gap-1 my-2">
                              {location.categories.map((category, i) => (
                                <span key={i} className="text-xs bg-muted rounded-full px-2 py-0.5">
                                  {category}
                                </span>
                              ))}
                            </div>
                          )}
                          <div className="mt-3">
                            <Button 
                              variant="outline" 
                              size="sm" 
                              className="w-full"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenInGoogleMaps(location);
                              }}
                            >
                              <Navigation className="h-3 w-3 mr-1" /> Directions on Google Maps
                            </Button>
                          </div>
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
          {isMapsAPIAvailable && mapLoaded && (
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
      </DialogContent>
    </Dialog>
  );
}