import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { MapPin, ExternalLink, Maximize2, X } from 'lucide-react';
import { useLocation } from 'wouter';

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

interface BusinessLocationMarker {
  id: number;
  businessId: number;
  name: string;
  address: string | null;
  latitude: string | null;
  longitude: string | null;
  businessName: string;
}

interface RestaurantMapProps {
  restaurants: Restaurant[];
  userLocation?: { lat: number; lng: number };
  className?: string;
  additionalLocations?: BusinessLocationMarker[];
  onEventSelect?: (id: number) => void;
  label?: string;
}

const BONAIRE_CENTER: [number, number] = [12.1500, -68.2667];

// Custom pin icon
const restaurantIcon = L.divIcon({
  className: '',
  html: `<div style="width:32px;height:40px;">
    <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 0C7.164 0 0 7.164 0 16c0 12 16 24 16 24s16-12 16-24C32 7.164 24.836 0 16 0z" fill="#ef4444"/>
      <circle cx="16" cy="16" r="7" fill="white"/>
      <text x="16" y="20" text-anchor="middle" font-size="11" fill="#ef4444">🍽</text>
    </svg>
  </div>`,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -42],
});

const locationIcon = L.divIcon({
  className: '',
  html: `<div style="width:32px;height:40px;">
    <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 0C7.164 0 0 7.164 0 16c0 12 16 24 16 24s16-12 16-24C32 7.164 24.836 0 16 0z" fill="#8b5cf6"/>
      <circle cx="16" cy="16" r="7" fill="white"/>
      <text x="16" y="20" text-anchor="middle" font-size="11" fill="#8b5cf6">📍</text>
    </svg>
  </div>`,
  iconSize: [32, 40],
  iconAnchor: [16, 40],
  popupAnchor: [0, -42],
});

const userLocationIcon = L.divIcon({
  className: '',
  html: `<div style="width:20px;height:20px;border-radius:50%;background:#3b82f6;border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.3);"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

function BoundsFitter({ restaurants, userLocation, additionalLocations = [] }: { restaurants: Restaurant[]; userLocation?: { lat: number; lng: number }; additionalLocations?: BusinessLocationMarker[] }) {
  const map = useMap();
  useEffect(() => {
    const points: [number, number][] = [];
    restaurants.forEach(r => {
      const lat = parseFloat(r.latitude);
      const lng = parseFloat(r.longitude);
      if (!isNaN(lat) && !isNaN(lng)) points.push([lat, lng]);
    });
    additionalLocations.forEach(loc => {
      if (loc.latitude && loc.longitude) {
        const lat = parseFloat(loc.latitude);
        const lng = parseFloat(loc.longitude);
        if (!isNaN(lat) && !isNaN(lng)) points.push([lat, lng]);
      }
    });
    if (userLocation) points.push([userLocation.lat, userLocation.lng]);

    if (points.length > 0) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
    } else {
      map.setView(BONAIRE_CENTER, 12);
    }
  }, [restaurants, userLocation, additionalLocations, map]);
  return null;
}

export function RestaurantMap({ restaurants, userLocation, className, additionalLocations = [], onEventSelect, label }: RestaurantMapProps) {
  const [, navigate] = useLocation();
  const [isFullScreen, setIsFullScreen] = useState(false);

  const validRestaurants = restaurants.filter(r => {
    const lat = parseFloat(r.latitude);
    const lng = parseFloat(r.longitude);
    return !isNaN(lat) && !isNaN(lng);
  });
  const hiddenCount = restaurants.length - validRestaurants.length;

  const validLocations = additionalLocations.filter(loc => {
    if (!loc.latitude || !loc.longitude) return false;
    const lat = parseFloat(loc.latitude);
    const lng = parseFloat(loc.longitude);
    return !isNaN(lat) && !isNaN(lng);
  });

  const handleViewRestaurant = (id: number) => {
    if (onEventSelect) {
      onEventSelect(id);
      setIsFullScreen(false);
    } else {
      navigate(`/business/${id}`);
      setIsFullScreen(false);
    }
  };

  const MapContent = () => (
    <>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <BoundsFitter restaurants={restaurants} userLocation={userLocation} additionalLocations={additionalLocations} />

      {userLocation && (
        <Marker position={[userLocation.lat, userLocation.lng]} icon={userLocationIcon}>
          <Popup>Your location</Popup>
        </Marker>
      )}

      {validRestaurants.map(restaurant => (
        <Marker
          key={restaurant.id}
          position={[parseFloat(restaurant.latitude), parseFloat(restaurant.longitude)]}
          icon={restaurantIcon}
          eventHandlers={onEventSelect ? { click: () => { onEventSelect(restaurant.id); } } : undefined}
        >
          <Popup>
            <div style={{ minWidth: '180px', maxWidth: '220px', padding: '4px' }}>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                {restaurant.imageUrl && (
                  <img
                    src={restaurant.imageUrl}
                    alt={restaurant.name}
                    style={{ width: '52px', height: '52px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                  />
                )}
                <div>
                  <strong style={{ fontSize: '13px', display: 'block', marginBottom: '2px' }}>{restaurant.name}</strong>
                  {restaurant.description && (
                    <p style={{ fontSize: '11px', color: '#666', margin: 0, lineHeight: '1.3',
                      display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                      {restaurant.description}
                    </p>
                  )}
                </div>
              </div>
              {restaurant.address && (
                <p style={{ fontSize: '11px', color: '#888', marginBottom: '8px' }}>{restaurant.address}</p>
              )}
              <button
                onClick={() => handleViewRestaurant(restaurant.id)}
                style={{
                  width: '100%',
                  padding: '7px',
                  background: '#ef4444',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                {onEventSelect ? 'View Event' : 'View Restaurant'}
              </button>
            </div>
          </Popup>
        </Marker>
      ))}

      {validLocations.map(loc => (
        <Marker
          key={`loc-${loc.id}`}
          position={[parseFloat(loc.latitude!), parseFloat(loc.longitude!)]}
          icon={locationIcon}
        >
          <Popup>
            <div style={{ minWidth: '180px', maxWidth: '220px', padding: '4px' }}>
              <strong style={{ fontSize: '13px', display: 'block', marginBottom: '4px' }}>
                {loc.businessName} — {loc.name}
              </strong>
              {loc.address && (
                <p style={{ fontSize: '11px', color: '#888', marginBottom: '8px' }}>{loc.address}</p>
              )}
              <button
                onClick={() => handleViewRestaurant(loc.businessId)}
                style={{
                  width: '100%',
                  padding: '7px',
                  background: '#8b5cf6',
                  color: 'white',
                  border: 'none',
                  borderRadius: '6px',
                  fontSize: '12px',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                View Business
              </button>
            </div>
          </Popup>
        </Marker>
      ))}
    </>
  );

  return (
    <>
      <Card className={className}>
        <CardContent className="p-0 relative">
          <div className="absolute top-2 right-2 z-[1000]">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setIsFullScreen(true)}
              className="bg-white/90 hover:bg-white shadow-md"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>
          <div style={{ height: '300px', borderRadius: '8px', overflow: 'hidden' }}>
            <MapContainer
              center={BONAIRE_CENTER}
              zoom={12}
              style={{ width: '100%', height: '100%' }}
              zoomControl={true}
            >
              <MapContent />
            </MapContainer>
          </div>

          {hiddenCount > 0 && validRestaurants.length > 0 && (
            <div className="absolute bottom-2 left-2 z-[1000]">
              <Badge variant="secondary" className="bg-white/90 text-muted-foreground text-xs shadow-sm border">
                {hiddenCount} {hiddenCount === 1 ? 'business' : 'businesses'} not shown (no map location)
              </Badge>
            </div>
          )}

          {validRestaurants.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-muted/80 rounded-lg z-[500]">
              <div className="text-center">
                <MapPin className="mx-auto h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No restaurant locations available</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isFullScreen} onOpenChange={setIsFullScreen}>
        <DialogContent className="max-w-5xl h-[90vh] p-0 gap-0">
          <DialogHeader className="p-4 pb-2 border-b flex-shrink-0">
            <DialogTitle className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                {label || 'Locations'}
              </span>
              <Button variant="ghost" size="sm" onClick={() => setIsFullScreen(false)}>
                <X className="h-4 w-4" />
              </Button>
            </DialogTitle>
          </DialogHeader>
          <div style={{ flex: 1, height: 'calc(90vh - 64px)' }}>
            <MapContainer
              center={BONAIRE_CENTER}
              zoom={12}
              style={{ width: '100%', height: '100%' }}
              zoomControl={true}
            >
              <MapContent />
            </MapContainer>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
