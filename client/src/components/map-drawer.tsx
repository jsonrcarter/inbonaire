import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin, Navigation, X, ExternalLink } from 'lucide-react';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerClose } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';

const BONAIRE_CENTER: [number, number] = [12.1784, -68.2385];
const BONAIRE_ZOOM = 12;

// Custom restaurant pin icon (no image file needed — pure CSS div icon)
const restaurantIcon = L.divIcon({
  className: '',
  html: `<div style="
    width:32px;height:40px;
    display:flex;align-items:center;justify-content:center;
    position:relative;
  ">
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

// Sub-component to auto-fit bounds when locations change
function BoundsFitter({ locations }: { locations: Location[] }) {
  const map = useMap();
  useEffect(() => {
    if (locations.length === 0) {
      map.setView(BONAIRE_CENTER, BONAIRE_ZOOM);
      return;
    }
    const bounds = L.latLngBounds(locations.map(l => [l.position.lat, l.position.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [locations, map]);
  return null;
}

export function MapDrawer({ isOpen, onClose, locations, onBusinessClick }: MapDrawerProps) {
  const handleBusinessClick = (location: Location) => {
    if (onBusinessClick) {
      onBusinessClick(location.id, location.slug ?? undefined);
    }
  };

  return (
    <Drawer open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="h-[75vh]">
        <DrawerHeader className="py-2 border-b flex-shrink-0">
          <div className="flex justify-between items-center">
            <DrawerTitle className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-primary" />
              Restaurants on Bonaire
              {locations.length > 0 && (
                <span className="text-sm font-normal text-muted-foreground">
                  ({locations.length} {locations.length === 1 ? 'location' : 'locations'})
                </span>
              )}
            </DrawerTitle>
            <DrawerClose asChild>
              <Button variant="ghost" size="icon">
                <X className="h-4 w-4" />
              </Button>
            </DrawerClose>
          </div>
        </DrawerHeader>

        <div className="flex-1 relative overflow-hidden" style={{ height: 'calc(75vh - 56px)' }}>
          {isOpen && (
            <MapContainer
              center={BONAIRE_CENTER}
              zoom={BONAIRE_ZOOM}
              style={{ width: '100%', height: '100%' }}
              zoomControl={true}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <BoundsFitter locations={locations} />

              {locations.map((location) => (
                <Marker
                  key={location.id}
                  position={[location.position.lat, location.position.lng]}
                  icon={restaurantIcon}
                >
                  <Popup>
                    <div style={{ minWidth: '180px', maxWidth: '220px', padding: '4px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                        {(location.logoUrl || location.imageUrl) && (
                          <img
                            src={location.logoUrl || location.imageUrl}
                            alt={location.name}
                            style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                          />
                        )}
                        <strong style={{ fontSize: '13px', lineHeight: '1.3' }}>{location.name}</strong>
                      </div>
                      {location.address && (
                        <p style={{ fontSize: '11px', color: '#666', marginBottom: '8px' }}>{location.address}</p>
                      )}
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          onClick={() => handleBusinessClick(location)}
                          style={{
                            flex: 1,
                            padding: '6px 8px',
                            background: 'hsl(var(--primary, 220 70% 50%))',
                            color: 'white',
                            border: 'none',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                          }}
                        >
                          View Profile
                        </button>
                        <button
                          onClick={() => window.open(`https://www.google.com/maps/dir/?api=1&destination=${location.position.lat},${location.position.lng}&travelmode=driving`, '_blank')}
                          style={{
                            flex: 1,
                            padding: '6px 8px',
                            background: 'transparent',
                            color: '#333',
                            border: '1px solid #ddd',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '600',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '4px',
                          }}
                        >
                          Directions
                        </button>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}

          {locations.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/90 z-[1000]">
              <div className="text-center p-6">
                <MapPin className="h-10 w-10 text-muted-foreground mx-auto mb-2" />
                <p className="font-medium">No restaurants on map yet</p>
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
