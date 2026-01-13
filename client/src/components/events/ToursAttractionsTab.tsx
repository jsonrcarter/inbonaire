import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Compass, MapPin, Mountain, Waves, Trees, Building2, Camera, Plus, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddTourListingModal } from './AddTourListingModal';

const LISTING_TYPE_ICONS: Record<string, React.ElementType> = {
  TOURS: Compass,
  ISLAND_TOURS: MapPin,
  DIVE_SITES: Waves,
  LOCAL_MONUMENTS: Building2,
  BEACHES: Waves,
  PARKS: Trees,
  TOURISTIC_ATTRACTIONS: Camera,
  OTHER_EXPERIENCES: Mountain,
};

const LISTING_TYPE_LABELS: Record<string, string> = {
  TOURS: 'Tours',
  ISLAND_TOURS: 'Island Tours',
  DIVE_SITES: 'Dive Sites',
  LOCAL_MONUMENTS: 'Local Monuments',
  BEACHES: 'Beaches',
  PARKS: 'Parks',
  TOURISTIC_ATTRACTIONS: 'Attractions',
  OTHER_EXPERIENCES: 'Experiences',
};

interface TourListing {
  id: number;
  businessId: number;
  userId: number;
  title: string;
  description: string;
  thumbnail: string | null;
  listingType: string;
  isActive: boolean;
  isPaused: boolean;
  costPerDay: string;
  totalCost: string;
  createdAt: string;
}

interface TourListingCardProps {
  listing: TourListing;
}

function TourListingCard({ listing }: TourListingCardProps) {
  const IconComponent = LISTING_TYPE_ICONS[listing.listingType] || Compass;
  const typeLabel = LISTING_TYPE_LABELS[listing.listingType] || listing.listingType;
  
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer">
      <div className="relative h-40 bg-muted">
        {listing.thumbnail ? (
          <img 
            src={listing.thumbnail} 
            alt={listing.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
            <IconComponent className="h-12 w-12 text-primary/40" />
          </div>
        )}
        <Badge 
          variant="secondary" 
          className="absolute top-2 left-2 bg-background/90 backdrop-blur-sm"
        >
          <IconComponent className="h-3 w-3 mr-1" />
          {typeLabel}
        </Badge>
      </div>
      <CardContent className="p-4">
        <h3 className="font-bold text-foreground line-clamp-1 mb-1">
          {listing.title}
        </h3>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {listing.description}
        </p>
      </CardContent>
    </Card>
  );
}

export function ToursAttractionsTab() {
  const { user } = useAuth();
  const [showAddModal, setShowAddModal] = useState(false);
  
  const { data: listings, isLoading, error } = useQuery<TourListing[]>({
    queryKey: ['/api/tour-listings'],
  });

  const { data: userBusinesses } = useQuery({
    queryKey: ['/api/my-businesses'],
    enabled: !!user,
  });

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';
  const isFounder = user?.id === 1;
  const hasServiceBusiness = Array.isArray(userBusinesses) && 
    userBusinesses.some((b: any) => b.businessType === 'SERVICE');
  
  const canAddListing = isAdmin || isFounder || hasServiceBusiness;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <p>Failed to load tours and attractions</p>
      </div>
    );
  }

  const activeListings = listings?.filter(l => l.isActive && !l.isPaused) || [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Tours & Attractions</h2>
          <p className="text-sm text-muted-foreground">
            Discover local tours, dive sites, beaches, and attractions
          </p>
        </div>
        {canAddListing && (
          <Button onClick={() => setShowAddModal(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            Add Listing
          </Button>
        )}
      </div>

      {activeListings.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-lg">
          <Compass className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground">No tours or attractions listed yet</p>
          {canAddListing && (
            <Button 
              variant="link" 
              className="mt-2"
              onClick={() => setShowAddModal(true)}
            >
              Be the first to add one
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {activeListings.map((listing) => (
            <TourListingCard key={listing.id} listing={listing} />
          ))}
        </div>
      )}

      <AddTourListingModal 
        open={showAddModal} 
        onOpenChange={setShowAddModal}
        isAdmin={isAdmin}
        isFounder={isFounder}
      />
    </div>
  );
}
