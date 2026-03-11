import React, { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Search, MapPin, X, Navigation } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Location } from './map-drawer';

const BONAIRE_CENTER: [number, number] = [12.1784, -68.2385];

const pinIcon = L.divIcon({
  className: '',
  html: `<div style="width:28px;height:36px;">
    <svg width="28" height="36" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M16 0C7.164 0 0 7.164 0 16c0 12 16 24 16 24s16-12 16-24C32 7.164 24.836 0 16 0z" fill="#ef4444"/>
      <circle cx="16" cy="16" r="7" fill="white"/>
    </svg>
  </div>`,
  iconSize: [28, 36],
  iconAnchor: [14, 36],
  popupAnchor: [0, -38],
});

interface FullScreenMapProps {
  isOpen: boolean;
  onClose: () => void;
  locations: Location[];
  onMarkerClick?: (locationId: number) => void;
}

function BoundsFitter({ locations }: { locations: Location[] }) {
  const map = useMap();
  useEffect(() => {
    if (locations.length === 0) {
      map.setView(BONAIRE_CENTER, 12);
      return;
    }
    const bounds = L.latLngBounds(locations.map(l => [l.position.lat, l.position.lng]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }, [locations, map]);
  return null;
}

export function FullScreenMap({ isOpen, onClose, locations, onMarkerClick }: FullScreenMapProps) {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl h-[90vh] p-0 gap-0">
        <div className="flex items-center justify-between p-3 border-b">
          <span className="flex items-center gap-2 font-semibold">
            <MapPin className="h-4 w-4 text-primary" />
            Explore Bonaire
          </span>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div style={{ flex: 1, height: 'calc(90vh - 56px)' }}>
          {isOpen && (
            <MapContainer
              center={BONAIRE_CENTER}
              zoom={12}
              style={{ width: '100%', height: '100%' }}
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
                  icon={pinIcon}
                  eventHandlers={{ click: () => onMarkerClick?.(location.id) }}
                >
                  <Popup>
                    <div style={{ minWidth: '150px' }}>
                      <strong style={{ fontSize: '13px' }}>{location.name}</strong>
                      {location.address && (
                        <p style={{ fontSize: '11px', color: '#666', margin: '4px 0 0' }}>{location.address}</p>
                      )}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
