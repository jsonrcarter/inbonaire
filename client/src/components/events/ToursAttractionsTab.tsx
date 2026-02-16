import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Compass, MapPin, Mountain, Waves, Trees, Building2, Camera, Plus, Loader2, Settings, Trash2, Pencil, Eye, EyeOff, Pause, Play, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AddTourListingModal } from './AddTourListingModal';
import { TourListingDetailModal } from './TourListingDetailModal';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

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

const ATTRACTION_TYPES = ['BEACHES', 'PARKS', 'LOCAL_MONUMENTS', 'TOURISTIC_ATTRACTIONS'];
const TOUR_TYPES = ['TOURS', 'ISLAND_TOURS', 'DIVE_SITES', 'OTHER_EXPERIENCES'];

interface TourListing {
  id: number;
  businessId: number;
  userId: number;
  title: string;
  description: string;
  thumbnail: string | null;
  photos: string[] | null;
  listingType: string;
  location: string | null;
  locationLat: string | null;
  locationLng: string | null;
  linkedBusinessId: number | null;
  isActive: boolean;
  isPaused: boolean;
  costPerDay: string;
  totalCost: string;
  monthlyFee?: string;
  createdAt: string;
}

interface TourListingCardProps {
  listing: TourListing;
  onClick?: () => void;
}

const DEMO_ATTRACTIONS: TourListing[] = [
  {
    id: -1, businessId: 0, userId: 0,
    title: '1000 Steps Beach',
    description: 'Stunning limestone staircase leading to pristine beach, great for snorkeling.',
    thumbnail: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1506953823976-52e1fdc0149a?w=800&h=600&fit=crop',
    ],
    listingType: 'BEACHES', location: 'North Coast, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -2, businessId: 0, userId: 0,
    title: 'Washington Slagbaai National Park',
    description: "Bonaire's largest nature reserve with hiking trails, flamingos, and scenic views.",
    thumbnail: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1472396961693-142e6e269027?w=800&h=600&fit=crop',
    ],
    listingType: 'PARKS', location: 'Northwest Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -3, businessId: 0, userId: 0,
    title: 'Fort Oranje',
    description: 'Historic Dutch colonial fort overlooking Kralendijk harbor, built in 1639.',
    thumbnail: 'https://images.unsplash.com/photo-1564497800265-1cbbf9aad9cf?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1564497800265-1cbbf9aad9cf?w=800&h=600&fit=crop',
    ],
    listingType: 'LOCAL_MONUMENTS', location: 'Kralendijk, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -4, businessId: 0, userId: 0,
    title: 'Lac Bay',
    description: 'World-famous shallow bay perfect for windsurfing and kayaking with mangrove forests.',
    thumbnail: 'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1472745942893-4b9f730c7668?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1506953823976-52e1fdc0149a?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&h=600&fit=crop',
    ],
    listingType: 'BEACHES', location: 'Southeast Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -5, businessId: 0, userId: 0,
    title: 'Donkey Sanctuary',
    description: 'Rescue sanctuary home to over 700 donkeys, a beloved Bonaire landmark.',
    thumbnail: 'https://images.unsplash.com/photo-1598974357801-cbca100e65d3?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1598974357801-cbca100e65d3?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1472396961693-142e6e269027?w=800&h=600&fit=crop',
    ],
    listingType: 'TOURISTIC_ATTRACTIONS', location: 'South Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -6, businessId: 0, userId: 0,
    title: 'Goto Lake',
    description: 'Saltwater lagoon famous for its flamingo colony and breathtaking sunset views.',
    thumbnail: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=600&fit=crop',
    ],
    listingType: 'PARKS', location: 'Northwest Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -7, businessId: 0, userId: 0,
    title: 'Slave Huts',
    description: "Historic 19th-century stone huts near the salt flats, a poignant reminder of Bonaire's history.",
    thumbnail: 'https://images.unsplash.com/photo-1582407947092-50c0e3fc46a6?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1582407947092-50c0e3fc46a6?w=800&h=600&fit=crop',
    ],
    listingType: 'LOCAL_MONUMENTS', location: 'South Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -8, businessId: 0, userId: 0,
    title: 'Kralendijk Waterfront',
    description: 'Colorful downtown promenade with shops, restaurants, and ocean views.',
    thumbnail: 'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1564497800265-1cbbf9aad9cf?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
    ],
    listingType: 'TOURISTIC_ATTRACTIONS', location: 'Kralendijk, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
];

const DEMO_TOURS: TourListing[] = [
  {
    id: -9, businessId: 0, userId: 0,
    title: 'Island Discovery Bus Tour',
    description: "Full-day guided bus tour covering Bonaire's highlights including Rincon, salt flats, and scenic coastline.",
    thumbnail: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop',
    ],
    listingType: 'ISLAND_TOURS', location: 'Kralendijk, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -10, businessId: 0, userId: 0,
    title: 'Off-Road Adventure Safari',
    description: "4x4 off-road tour through Bonaire's rugged terrain, caves, and hidden beaches.",
    thumbnail: 'https://images.unsplash.com/photo-1533591380348-14193f1de18f?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1533591380348-14193f1de18f?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1472396961693-142e6e269027?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&h=600&fit=crop',
    ],
    listingType: 'TOURS', location: 'Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -11, businessId: 0, userId: 0,
    title: 'Guided Reef Dive Tour',
    description: "Professional guided scuba diving tour of Bonaire's famous coral reefs with equipment included.",
    thumbnail: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1682687220742-aba13b6e50ba?w=800&h=600&fit=crop',
    ],
    listingType: 'DIVE_SITES', location: 'West Coast, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -12, businessId: 0, userId: 0,
    title: 'Sunset Sailing Cruise',
    description: 'Evening catamaran cruise along the coast with drinks and snacks included.',
    thumbnail: 'https://images.unsplash.com/photo-1500514966906-fe245eea9344?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1500514966906-fe245eea9344?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1519046904884-53103b34b206?w=800&h=600&fit=crop',
    ],
    listingType: 'OTHER_EXPERIENCES', location: 'Kralendijk Harbor, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -13, businessId: 0, userId: 0,
    title: 'Mangrove Kayak Tour',
    description: "Guided kayak tour through Lac Bay's beautiful mangrove forests with nature guide.",
    thumbnail: 'https://images.unsplash.com/photo-1472745942893-4b9f730c7668?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1472745942893-4b9f730c7668?w=800&h=600&fit=crop',
    ],
    listingType: 'OTHER_EXPERIENCES', location: 'Lac Bay, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
  {
    id: -14, businessId: 0, userId: 0,
    title: 'Night Snorkeling Experience',
    description: 'Unique guided night snorkeling adventure to see bioluminescent marine life.',
    thumbnail: 'https://images.unsplash.com/photo-1682687220742-aba13b6e50ba?w=400&h=250&fit=crop',
    photos: [
      'https://images.unsplash.com/photo-1682687220742-aba13b6e50ba?w=800&h=600&fit=crop',
      'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&h=600&fit=crop',
    ],
    listingType: 'DIVE_SITES', location: 'West Coast, Bonaire',
    locationLat: null, locationLng: null, linkedBusinessId: null,
    isActive: true, isPaused: false, costPerDay: '0', totalCost: '0',
    createdAt: new Date().toISOString(),
  },
];

const ALL_DEMO_DATA: TourListing[] = [...DEMO_ATTRACTIONS, ...DEMO_TOURS];

type CategoryFilter = 'all' | 'attractions' | 'tours';

function TourListingCard({ listing, onClick }: TourListingCardProps) {
  const IconComponent = LISTING_TYPE_ICONS[listing.listingType] || Compass;
  const typeLabel = LISTING_TYPE_LABELS[listing.listingType] || listing.listingType;
  
  return (
    <Card className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer" onClick={onClick}>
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

function AdminListingRow({ listing, onEdit }: { listing: TourListing; onEdit: (listing: TourListing) => void }) {
  const { toast } = useToast();
  const IconComponent = LISTING_TYPE_ICONS[listing.listingType] || Compass;
  const typeLabel = LISTING_TYPE_LABELS[listing.listingType] || listing.listingType;
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const toggleActiveMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('PATCH', `/api/tour-listings/${listing.id}`, {
        isActive: !listing.isActive,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      toast({
        title: listing.isActive ? 'Listing deactivated' : 'Listing activated',
        description: `"${listing.title}" has been ${listing.isActive ? 'deactivated' : 'activated'}.`,
      });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update listing status.', variant: 'destructive' });
    },
  });

  const togglePauseMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('PATCH', `/api/tour-listings/${listing.id}`, {
        isPaused: !listing.isPaused,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      toast({
        title: listing.isPaused ? 'Listing resumed' : 'Listing paused',
        description: `"${listing.title}" has been ${listing.isPaused ? 'resumed' : 'paused'}.`,
      });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update listing.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/tour-listings/${listing.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      toast({ title: 'Listing deleted', description: `"${listing.title}" has been removed.` });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete listing.', variant: 'destructive' });
    },
  });

  const statusBadge = !listing.isActive
    ? <Badge variant="destructive" className="text-xs">Inactive</Badge>
    : listing.isPaused
    ? <Badge variant="secondary" className="text-xs bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Paused</Badge>
    : <Badge variant="secondary" className="text-xs bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Active</Badge>;

  return (
    <>
      <div className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
        <div className="h-12 w-12 rounded-md overflow-hidden flex-shrink-0 bg-muted">
          {listing.thumbnail ? (
            <img src={listing.thumbnail} alt={listing.title} className="h-full w-full object-cover" />
          ) : (
            <div className="h-full w-full flex items-center justify-center">
              <IconComponent className="h-6 w-6 text-muted-foreground" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-medium text-sm truncate">{listing.title}</h4>
            {statusBadge}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <Badge variant="outline" className="text-xs">
              <IconComponent className="h-3 w-3 mr-1" />
              {typeLabel}
            </Badge>
            {parseFloat(listing.costPerDay) > 0 && (
              <span className="text-xs text-muted-foreground">${listing.costPerDay}/day</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 flex-shrink-0">
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => togglePauseMutation.mutate()}
            disabled={togglePauseMutation.isPending || !listing.isActive}
            title={listing.isPaused ? 'Resume listing' : 'Pause listing'}
          >
            {listing.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => toggleActiveMutation.mutate()}
            disabled={toggleActiveMutation.isPending}
            title={listing.isActive ? 'Deactivate listing' : 'Activate listing'}
          >
            {listing.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={() => onEdit(listing)}
            title="Edit listing"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 text-destructive hover:text-destructive"
            onClick={() => setShowDeleteDialog(true)}
            title="Delete listing"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Listing</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{listing.title}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function AdminManagementPanel() {
  const [showAddModal, setShowAddModal] = useState(false);
  const [editListing, setEditListing] = useState<TourListing | null>(null);
  const [expanded, setExpanded] = useState(true);

  const { data: allListings, isLoading } = useQuery<TourListing[]>({
    queryKey: ['/api/admin/tour-listings'],
  });

  const activeCount = allListings?.filter(l => l.isActive && !l.isPaused).length || 0;
  const pausedCount = allListings?.filter(l => l.isActive && l.isPaused).length || 0;
  const inactiveCount = allListings?.filter(l => !l.isActive).length || 0;
  const totalCount = allListings?.length || 0;

  return (
    <div className="space-y-4">
      <Card className="border-primary/20 bg-primary/5">
        <CardContent className="p-4">
          <button
            className="flex items-center justify-between w-full text-left"
            onClick={() => setExpanded(!expanded)}
          >
            <div className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              <div>
                <h3 className="font-semibold text-foreground">Admin Management</h3>
                <p className="text-xs text-muted-foreground">
                  Manage all tour & attraction listings
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex gap-2 text-xs">
                <span className="text-green-600 font-medium">{activeCount} active</span>
                {pausedCount > 0 && <span className="text-yellow-600 font-medium">{pausedCount} paused</span>}
                {inactiveCount > 0 && <span className="text-red-600 font-medium">{inactiveCount} inactive</span>}
              </div>
              {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
            </div>
          </button>

          {expanded && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-muted-foreground">
                  {totalCount} total listing{totalCount !== 1 ? 's' : ''}
                </span>
                <Button size="sm" onClick={() => setShowAddModal(true)}>
                  <Plus className="h-4 w-4 mr-1" />
                  Add Listing
                </Button>
              </div>

              {isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : totalCount === 0 ? (
                <div className="text-center py-8 border border-dashed rounded-lg">
                  <Compass className="h-10 w-10 mx-auto text-muted-foreground/50 mb-2" />
                  <p className="text-sm text-muted-foreground">No listings yet. Add your first tour or attraction.</p>
                </div>
              ) : (
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {allListings?.map((listing) => (
                    <AdminListingRow
                      key={listing.id}
                      listing={listing}
                      onEdit={(l) => setEditListing(l)}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <AddTourListingModal
        open={showAddModal || !!editListing}
        onOpenChange={(open) => {
          if (!open) {
            setShowAddModal(false);
            setEditListing(null);
          }
        }}
        isAdmin={true}
        isFounder={false}
        editListing={editListing}
      />
    </div>
  );
}

export function ToursAttractionsTab() {
  const { user } = useAuth();
  const [showAddModal, setShowAddModal] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [selectedListing, setSelectedListing] = useState<TourListing | null>(null);
  
  const { data: listings, isLoading } = useQuery<TourListing[]>({
    queryKey: ['/api/tour-listings'],
  });

  const { data: userBusinesses } = useQuery({
    queryKey: ['/api/my-businesses'],
    enabled: !!user,
  });

  const isAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN' || user?.role === 'SUPPORT';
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

  const activeListings = listings?.filter(l => l.isActive && !l.isPaused) || [];
  const displayListings = activeListings.length > 0 ? activeListings : ALL_DEMO_DATA;

  const filteredListings = displayListings.filter((listing) => {
    if (categoryFilter === 'all') return true;
    if (categoryFilter === 'attractions') return ATTRACTION_TYPES.includes(listing.listingType);
    if (categoryFilter === 'tours') return TOUR_TYPES.includes(listing.listingType);
    return true;
  });

  return (
    <div className="space-y-6">
      {isAdmin && <AdminManagementPanel />}

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Tours & Attractions</h2>
          <p className="text-sm text-muted-foreground">
            Discover local tours, dive sites, beaches, and attractions
          </p>
        </div>
        {canAddListing && !isAdmin && (
          <Button onClick={() => setShowAddModal(true)} size="sm">
            <Plus className="h-4 w-4 mr-1" />
            Add Listing
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        {([
          { key: 'all', label: 'All' },
          { key: 'attractions', label: 'Attractions' },
          { key: 'tours', label: 'Tours' },
        ] as const).map((tab) => (
          <Button
            key={tab.key}
            variant={categoryFilter === tab.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCategoryFilter(tab.key)}
            className={cn(
              'rounded-full',
              categoryFilter === tab.key && 'shadow-sm'
            )}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {filteredListings.length === 0 ? (
        <div className="text-center py-12 border border-dashed rounded-lg">
          <Compass className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground">No tours or attractions found for this category</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredListings.map((listing) => (
            <TourListingCard 
              key={listing.id} 
              listing={listing} 
              onClick={() => setSelectedListing(listing)}
            />
          ))}
        </div>
      )}

      {!isAdmin && (
        <AddTourListingModal 
          open={showAddModal} 
          onOpenChange={setShowAddModal}
          isAdmin={isAdmin}
          isFounder={isFounder}
        />
      )}

      <TourListingDetailModal
        open={!!selectedListing}
        onOpenChange={(open) => !open && setSelectedListing(null)}
        listing={selectedListing}
      />
    </div>
  );
}
