import React, { useEffect, useRef } from 'react';
import { MapPin } from 'lucide-react';

interface Restaurant {
  id: number;
  name: string;
  latitude?: number;
  longitude?: number;
  address: string;
  categories: string[];
}

interface RestaurantMapProps {
  restaurants: Restaurant[];
  onRestaurantClick?: (restaurantId: number) => void;
  className?: string;
}

export function RestaurantMap({ restaurants, onRestaurantClick, className = "" }: RestaurantMapProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);

  // Default Bonaire coordinates
  const defaultCenter = { lat: 12.1696, lng: -68.2900 };

  useEffect(() => {
    if (!mapRef.current) return;

    // Check if Google Maps is available
    if (typeof window !== 'undefined' && window.google) {
      initializeMap();
    } else {
      // Show static map placeholder if Google Maps isn't loaded
      renderStaticMap();
    }

    return () => {
      // Cleanup markers
      markersRef.current.forEach(marker => marker.setMap(null));
      markersRef.current = [];
    };
  }, [restaurants]);

  const initializeMap = () => {
    if (!mapRef.current || !window.google) return;

    // Initialize the map
    const map = new google.maps.Map(mapRef.current, {
      center: defaultCenter,
      zoom: 12,
      styles: [
        {
          featureType: "water",
          elementType: "geometry",
          stylers: [{ color: "#e9e9e9" }, { lightness: 17 }]
        },
        {
          featureType: "landscape",
          elementType: "geometry",
          stylers: [{ color: "#f5f5f5" }, { lightness: 20 }]
        }
      ]
    });

    mapInstanceRef.current = map;

    // Clear existing markers
    markersRef.current.forEach(marker => marker.setMap(null));
    markersRef.current = [];

    // Add markers for restaurants
    restaurants.forEach((restaurant, index) => {
      const position = {
        lat: restaurant.latitude || (defaultCenter.lat + (Math.random() * 0.02 - 0.01)),
        lng: restaurant.longitude || (defaultCenter.lng + (Math.random() * 0.02 - 0.01))
      };

      const marker = new google.maps.Marker({
        position,
        map,
        title: restaurant.name,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
            <svg width="24" height="32" viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20c0-6.6-5.4-12-12-12z" fill="#FF6B35"/>
              <circle cx="12" cy="12" r="6" fill="white"/>
              <path d="M12 8l2 2-2 2-2-2z" fill="#FF6B35"/>
            </svg>
          `),
          scaledSize: new google.maps.Size(24, 32),
          anchor: new google.maps.Point(12, 32)
        }
      });

      // Create info window
      const infoWindow = new google.maps.InfoWindow({
        content: `
          <div class="p-2">
            <h3 class="font-semibold text-sm">${restaurant.name}</h3>
            <p class="text-xs text-gray-600">${restaurant.address}</p>
            <p class="text-xs text-blue-600 mt-1">${restaurant.categories.join(', ')}</p>
          </div>
        `
      });

      marker.addListener('click', () => {
        // Close other info windows
        markersRef.current.forEach((_, i) => {
          if (i !== index) {
            // Close other info windows if we track them
          }
        });
        
        infoWindow.open(map, marker);
        
        if (onRestaurantClick) {
          onRestaurantClick(restaurant.id);
        }
      });

      markersRef.current.push(marker);
    });

    // Fit map to show all markers
    if (markersRef.current.length > 0) {
      const bounds = new google.maps.LatLngBounds();
      markersRef.current.forEach(marker => {
        bounds.extend(marker.getPosition()!);
      });
      map.fitBounds(bounds);
      
      // Don't zoom too close if there's only one marker
      if (markersRef.current.length === 1) {
        map.setZoom(14);
      }
    }
  };

  const renderStaticMap = () => {
    if (!mapRef.current) return;
    
    mapRef.current.innerHTML = `
      <div class="w-full h-full bg-gradient-to-br from-blue-50 to-blue-100 flex flex-col items-center justify-center text-center p-6">
        <div class="mb-4">
          <div class="w-16 h-16 bg-blue-200 rounded-full flex items-center justify-center mb-3">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" stroke="#3B82F6" stroke-width="2" fill="#60A5FA"/>
              <circle cx="12" cy="9" r="2.5" stroke="#FFFFFF" stroke-width="2" fill="#FFFFFF"/>
            </svg>
          </div>
          <h3 class="text-lg font-semibold text-gray-800 mb-2">Restaurant Locations</h3>
          <p class="text-sm text-gray-600 mb-3">
            ${restaurants.length} restaurants across Bonaire
          </p>
        </div>
        <div class="grid grid-cols-2 gap-2 text-xs">
          ${restaurants.slice(0, 4).map(restaurant => `
            <div class="bg-white/80 rounded px-2 py-1 text-gray-700">
              <div class="flex items-center">
                <div class="w-2 h-2 bg-orange-500 rounded-full mr-1"></div>
                ${restaurant.name}
              </div>
            </div>
          `).join('')}
          ${restaurants.length > 4 ? `
            <div class="bg-white/80 rounded px-2 py-1 text-gray-500 col-span-2">
              +${restaurants.length - 4} more locations
            </div>
          ` : ''}
        </div>
      </div>
    `;
  };

  return (
    <div className={`rounded-lg overflow-hidden ${className}`}>
      <div 
        ref={mapRef}
        className="w-full h-64 bg-gray-100"
        style={{ minHeight: '256px' }}
      />
    </div>
  );
}