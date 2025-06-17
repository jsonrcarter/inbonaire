import React, { useState, useCallback, useEffect } from 'react';
import { GoogleMap, Marker, InfoWindow } from '@react-google-maps/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MapPin, ExternalLink, Navigation, Maximize2, X } from 'lucide-react';
import { useLocation } from 'wouter';
import { useTheme } from '@/hooks/use-theme';
import { useGoogleMaps } from '@/components/google-maps-provider';

interface Restaurant {
  id: number;
  name: string;
  description: string;
  address: string;
  phone: string;
  imageUrl: string;
  latitude: string;
  longitude: string;
  businessType: string;
  categories: string[];
  avgRating: number;
  reviewCount: number;
  priceRange: string;
}

interface RestaurantMapProps {
  restaurants: Restaurant[];
  userLocation?: { lat: number; lng: number };
  className?: string;
}

const mapContainerStyle = {
  width: '100%',
  height: '300px'
};

const fullScreenMapStyle = {
  width: '100%',
  height: '80vh'
};

// Custom map styles for dark/light themes
const lightMapStyle = [
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'poi.medical',
    stylers: [{ visibility: 'off' }]
  }
];

const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#242f3e' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#746855' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }]
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }]
  },
  {
    featureType: 'poi.business',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'poi.medical',
    stylers: [{ visibility: 'off' }]
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#263c3f' }]
  },
  {
    featureType: 'poi.park',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#6b9a76' }]
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#38414e' }]
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#212a37' }]
  },
  {
    featureType: 'road',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca5b3' }]
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#746855' }]
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#1f2835' }]
  },
  {
    featureType: 'road.highway',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#f3d19c' }]
  },
  {
    featureType: 'transit',
    elementType: 'geometry',
    stylers: [{ color: '#2f3948' }]
  },
  {
    featureType: 'transit.station',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#d59563' }]
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#17263c' }]
  },
  {
    featureType: 'water',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#515c6d' }]
  },
  {
    featureType: 'water',
    elementType: 'labels.text.stroke',
    stylers: [{ color: '#17263c' }]
  }
];

// Category icons mapping
const getCategoryIcon = (categories: string[]) => {
  if (categories.includes('SEAFOOD')) return '🐟';
  if (categories.includes('ITALIAN')) return '🍝';
  if (categories.includes('ASIAN')) return '🍜';
  if (categories.includes('MEXICAN')) return '🌮';
  if (categories.includes('VEGETARIAN')) return '🥗';
  if (categories.includes('FAST_FOOD')) return '🍔';
  if (categories.includes('COFFEE_SHOP')) return '☕';
  if (categories.includes('BAR_GRILL')) return '🍻';
  return '🍽️';
};

export function RestaurantMap({ restaurants, userLocation, className }: RestaurantMapProps) {
  const [, navigate] = useLocation();
  const { theme } = useTheme();
  const [selectedRestaurant, setSelectedRestaurant] = useState<Restaurant | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [mapCenter, setMapCenter] = useState({ lat: 12.1500, lng: -68.2667 }); // Bonaire center
  const [mapZoom, setMapZoom] = useState(12);

  // Check if Google Maps is available - provide fallback if not
  const [mapError, setMapError] = useState<Error | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);

  // Try to get Google Maps context, fallback if not available
  useEffect(() => {
    try {
      // Check if Google Maps API key is available
      if (!import.meta.env.VITE_GOOGLE_MAPS_API_KEY) {
        setMapError(new Error('Google Maps API key not configured'));
        return;
      }
      setMapLoaded(true);
    } catch (error) {
      setMapError(error as Error);
    }
  }, []);

  const isLoaded = mapLoaded;
  const loadError = mapError;

  // Update map center when user location changes
  useEffect(() => {
    if (userLocation) {
      setMapCenter(userLocation);
      setMapZoom(14);
    }
  }, [userLocation]);

  const onMapLoad = useCallback((map: google.maps.Map) => {
    // Fit bounds to show all restaurants
    if (restaurants.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      
      restaurants.forEach(restaurant => {
        if (restaurant.latitude && restaurant.longitude) {
          bounds.extend({
            lat: parseFloat(restaurant.latitude),
            lng: parseFloat(restaurant.longitude)
          });
        }
      });

      if (userLocation) {
        bounds.extend(userLocation);
      }

      map.fitBounds(bounds);
    }
  }, [restaurants, userLocation]);

  const handleMarkerClick = (restaurant: Restaurant) => {
    setSelectedRestaurant(restaurant);
  };

  const handleViewRestaurant = (restaurantId: number) => {
    navigate(`/business/${restaurantId}`);
    setSelectedRestaurant(null);
    if (isFullScreen) {
      setIsFullScreen(false);
    }
  };

  const handleFullScreenToggle = () => {
    setIsFullScreen(!isFullScreen);
  };

  // Always show restaurant list instead of Google Maps to avoid context errors
  if (true) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Restaurant Locations
              </h3>
              <Badge variant="outline" className="text-xs">
                {restaurants.length} restaurants
              </Badge>
            </div>
            
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {restaurants.map((restaurant) => (
                <div
                  key={restaurant.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => handleMarkerClick(restaurant)}
                >
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm">{restaurant.name}</h4>
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {restaurant.address || 'Address not available'}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (
                          <span
                            key={i}
                            className={`text-xs ${
                              i < Math.floor(restaurant.avgRating || 0)
                                ? 'text-yellow-400'
                                : 'text-muted-foreground'
                            }`}
                          >
                            ★
                          </span>
                        ))}
                        <span className="text-xs text-muted-foreground ml-1">
                          ({restaurant.reviewCount || 0})
                        </span>
                      </div>
                      <Badge variant="secondary" className="text-xs">
                        {restaurant.priceRange || '$'}
                      </Badge>
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
              
              {restaurants.length === 0 && (
                <div className="text-center py-8">
                  <MapPin className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">No restaurants to display</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (loadError) {
    return (
      <Card className={className}>
        <CardContent className="p-6 text-center">
          <MapPin className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="font-semibold mb-2">Map Unavailable</h3>
          <p className="text-sm text-muted-foreground mb-4">
            Unable to load the map. Please check your internet connection.
          </p>
          <Button
            variant="outline"
            onClick={() => window.location.reload()}
          >
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!isLoaded) {
    return (
      <Card className={className}>
        <CardContent className="p-6">
          <div className="animate-pulse space-y-4">
            <div className="h-4 bg-muted rounded w-1/4"></div>
            <div className="h-64 bg-muted rounded"></div>
          </div>
        </CardContent>
      </Card>
    );
  }

  const MapComponent = ({ isModal = false }) => (
    <div className={`relative ${isModal ? 'h-full' : ''}`}>
      {!isModal && (
        <div className="absolute top-2 right-2 z-10">
          <Button
            size="sm"
            variant="secondary"
            onClick={handleFullScreenToggle}
            className="bg-white/90 hover:bg-white shadow-md"
          >
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>
      )}
      
      <GoogleMap
        mapContainerStyle={isModal ? fullScreenMapStyle : mapContainerStyle}
        center={mapCenter}
        zoom={mapZoom}
        onLoad={onMapLoad}
        options={{
          styles: theme === 'dark' ? darkMapStyle : lightMapStyle,
          disableDefaultUI: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: true,
          gestureHandling: 'cooperative'
        }}
      >
        {/* User location marker */}
        {userLocation && (
          <Marker
            position={userLocation}
            icon={{
              url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="12" r="8" fill="#3B82F6" stroke="#FFFFFF" stroke-width="2"/>
                  <circle cx="12" cy="12" r="3" fill="#FFFFFF"/>
                </svg>
              `),
              scaledSize: new window.google.maps.Size(24, 24),
              anchor: new window.google.maps.Point(12, 12)
            }}
            title="Your Location"
          />
        )}

        {/* Restaurant markers */}
        {restaurants.map(restaurant => {
          if (!restaurant.latitude || !restaurant.longitude) return null;
          
          const position = {
            lat: parseFloat(restaurant.latitude),
            lng: parseFloat(restaurant.longitude)
          };

          return (
            <Marker
              key={restaurant.id}
              position={position}
              onClick={() => handleMarkerClick(restaurant)}
              icon={{
                url: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`
                  <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M16 0C7.164 0 0 7.164 0 16c0 12 16 24 16 24s16-12 16-24c0-8.836-7.164-16-16-16z" fill="#EF4444"/>
                    <circle cx="16" cy="16" r="8" fill="#FFFFFF"/>
                  </svg>
                `),
                scaledSize: new window.google.maps.Size(32, 40),
                anchor: new window.google.maps.Point(16, 40)
              }}
              title={restaurant.name}
            />
          );
        })}

        {/* Info window for selected restaurant */}
        {selectedRestaurant && selectedRestaurant.latitude && selectedRestaurant.longitude && (
          <InfoWindow
            position={{
              lat: parseFloat(selectedRestaurant.latitude),
              lng: parseFloat(selectedRestaurant.longitude)
            }}
            onCloseClick={() => setSelectedRestaurant(null)}
          >
            <div className="max-w-xs p-2">
              <div className="flex gap-3">
                <img
                  src={selectedRestaurant.imageUrl}
                  alt={selectedRestaurant.name}
                  className="w-16 h-16 rounded-lg object-cover"
                  loading="lazy"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-semibold text-sm truncate">
                    {selectedRestaurant.name}
                  </h3>
                  <p className="text-xs text-gray-600 line-clamp-2 mb-2">
                    {selectedRestaurant.description}
                  </p>
                  <div className="flex gap-1 mb-2">
                    {selectedRestaurant.categories.slice(0, 2).map(category => (
                      <Badge key={category} variant="secondary" className="text-xs">
                        {category.replace('_', ' ')}
                      </Badge>
                    ))}
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleViewRestaurant(selectedRestaurant.id)}
                    className="w-full"
                  >
                    <ExternalLink className="h-3 w-3 mr-1" />
                    View Page
                  </Button>
                </div>
              </div>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );

  return (
    <>
      <Card className={className}>
        <CardContent className="p-0">
          <MapComponent />
        </CardContent>
      </Card>

      {/* Full screen modal */}
      <Dialog open={isFullScreen} onOpenChange={setIsFullScreen}>
        <DialogContent className="max-w-6xl h-[90vh] p-0">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Restaurant Locations
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsFullScreen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 p-4 pt-0">
            <MapComponent isModal={true} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}