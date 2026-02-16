import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Loader2, Plus, Pencil, Trash2, Pause, Play, DollarSign, ImageIcon, MapPin, Link2 } from 'lucide-react';

const LISTING_TYPES = [
  { value: 'TOURS', label: 'Tours' },
  { value: 'ISLAND_TOURS', label: 'Island Tours' },
  { value: 'DIVE_SITES', label: 'Dive Sites' },
  { value: 'LOCAL_MONUMENTS', label: 'Local Monuments' },
  { value: 'BEACHES', label: 'Beaches' },
  { value: 'PARKS', label: 'Parks' },
  { value: 'TOURISTIC_ATTRACTIONS', label: 'Touristic Attractions' },
  { value: 'OTHER_EXPERIENCES', label: 'Other Experiences' },
];

const TOUR_TYPE_VALUES = ['TOURS', 'ISLAND_TOURS', 'DIVE_SITES', 'OTHER_EXPERIENCES'];

interface ServiceBusiness {
  id: number;
  name: string;
  logo: string | null;
}

interface TourListing {
  id: number;
  businessId: number;
  userId: number;
  title: string;
  description: string;
  thumbnail: string | null;
  listingType: string;
  location: string | null;
  locationLat: string | null;
  locationLng: string | null;
  linkedBusinessId: number | null;
  isActive: boolean;
  isPaused: boolean;
  costPerDay: string;
  totalCost: string;
  createdAt: string;
}

interface AddTourListingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  isFounder: boolean;
  editListing?: TourListing | null;
}

export function AddTourListingModal({ open, onOpenChange, isAdmin, isFounder, editListing }: AddTourListingModalProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('create');
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [listingType, setListingType] = useState('');
  const [location, setLocation] = useState('');
  const [linkedBusinessId, setLinkedBusinessId] = useState<string>('');

  const isFree = isAdmin || isFounder;
  const costPerDay = isFree ? 0 : 0.20;
  const isEditing = !!editListing;
  const isTourType = TOUR_TYPE_VALUES.includes(listingType);

  const { data: serviceBusinesses } = useQuery<ServiceBusiness[]>({
    queryKey: ['/api/service-businesses'],
    enabled: open && (isAdmin || isFounder),
  });

  useEffect(() => {
    if (editListing) {
      setTitle(editListing.title);
      setDescription(editListing.description);
      setThumbnail(editListing.thumbnail || '');
      setListingType(editListing.listingType);
      setLocation(editListing.location || '');
      setLinkedBusinessId(editListing.linkedBusinessId ? String(editListing.linkedBusinessId) : '');
      setActiveTab('create');
    } else {
      resetForm();
    }
  }, [editListing]);

  const { data: myListings, isLoading: loadingListings } = useQuery<TourListing[]>({
    queryKey: ['/api/my-tour-listings'],
    enabled: open && !isEditing,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/tour-listings', data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Tour listing created successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/my-tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      resetForm();
      if (!isEditing) setActiveTab('manage');
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await apiRequest('PATCH', `/api/tour-listings/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Listing updated successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/my-tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      if (isEditing) {
        onOpenChange(false);
      }
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/tour-listings/${id}`);
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Listing deleted successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/my-tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setThumbnail('');
    setListingType('');
    setLocation('');
    setLinkedBusinessId('');
  };

  const handleSubmit = () => {
    if (!title.trim() || !description.trim() || !listingType) {
      toast({ title: 'Error', description: 'Please fill all required fields', variant: 'destructive' });
      return;
    }

    const payload: any = {
      title: title.trim(),
      description: description.trim(),
      thumbnail: thumbnail.trim() || null,
      listingType,
      location: location.trim() || null,
      linkedBusinessId: linkedBusinessId && linkedBusinessId !== 'none' ? parseInt(linkedBusinessId) : null,
    };

    if (isEditing && editListing) {
      updateMutation.mutate({
        id: editListing.id,
        data: payload,
      });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleTogglePause = (listing: TourListing) => {
    updateMutation.mutate({
      id: listing.id,
      data: { isPaused: !listing.isPaused },
    });
  };

  const handleDelete = (id: number) => {
    if (confirm('Are you sure you want to delete this listing?')) {
      deleteMutation.mutate(id);
    }
  };

  const activeListings = myListings?.filter(l => l.isActive) || [];
  const totalDailyCost = activeListings
    .filter(l => !l.isPaused)
    .reduce((sum, l) => sum + parseFloat(l.costPerDay), 0);

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isEditing) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Listing</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-title">Title *</Label>
              <Input
                id="edit-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Island Adventure Tour"
                maxLength={100}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-description">Description *</Label>
              <Textarea
                id="edit-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your tour or attraction..."
                rows={4}
                maxLength={500}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-listingType">Category *</Label>
              <Select value={listingType} onValueChange={setListingType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {LISTING_TYPES.map(type => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-location">
                <MapPin className="h-3 w-3 inline mr-1" />
                Location (optional)
              </Label>
              <Input
                id="edit-location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Kralendijk, Bonaire"
              />
            </div>

            {(isAdmin || isFounder) && isTourType && serviceBusinesses && serviceBusinesses.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="edit-linkedBusiness">
                  <Link2 className="h-3 w-3 inline mr-1" />
                  Link to Service Business (optional)
                </Label>
                <Select value={linkedBusinessId} onValueChange={setLinkedBusinessId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a business to link" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No linked business</SelectItem>
                    {serviceBusinesses.map(biz => (
                      <SelectItem key={biz.id} value={String(biz.id)}>
                        {biz.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="edit-thumbnail">Thumbnail URL (optional)</Label>
              <Input
                id="edit-thumbnail"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="https://..."
              />
              {thumbnail && (
                <div className="relative h-32 rounded-lg overflow-hidden bg-muted">
                  <img 
                    src={thumbnail} 
                    alt="Preview" 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleSubmit} disabled={isPending} className="flex-1">
                {isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Pencil className="h-4 w-4 mr-2" />}
                Save Changes
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Tours & Attractions Listings</DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="create">
              <Plus className="h-4 w-4 mr-1" />
              Create
            </TabsTrigger>
            <TabsTrigger value="manage">
              <Pencil className="h-4 w-4 mr-1" />
              Manage
            </TabsTrigger>
            <TabsTrigger value="billing">
              <DollarSign className="h-4 w-4 mr-1" />
              Billing
            </TabsTrigger>
          </TabsList>

          <TabsContent value="create" className="space-y-4 mt-4">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Island Adventure Tour"
                  maxLength={100}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">Description *</Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe your tour or attraction..."
                  rows={4}
                  maxLength={500}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="listingType">Category *</Label>
                <Select value={listingType} onValueChange={setListingType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {LISTING_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="location">
                  <MapPin className="h-3 w-3 inline mr-1" />
                  Location (optional)
                </Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Kralendijk, Bonaire"
                />
              </div>

              {(isAdmin || isFounder) && isTourType && serviceBusinesses && serviceBusinesses.length > 0 && (
                <div className="space-y-2">
                  <Label htmlFor="linkedBusiness">
                    <Link2 className="h-3 w-3 inline mr-1" />
                    Link to Service Business (optional)
                  </Label>
                  <Select value={linkedBusinessId} onValueChange={setLinkedBusinessId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a business to link" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No linked business</SelectItem>
                      {serviceBusinesses.map(biz => (
                        <SelectItem key={biz.id} value={String(biz.id)}>
                          {biz.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="thumbnail">Photo (optional)</Label>
                <Input
                  id="thumbnail"
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onloadend = () => {
                        setThumbnail(reader.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="cursor-pointer"
                />
                {thumbnail && (
                  <div className="relative h-32 rounded-lg overflow-hidden bg-muted">
                    <img 
                      src={thumbnail} 
                      alt="Preview" 
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>

              <div className="p-4 bg-muted rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Cost per day:</span>
                  {isFree ? (
                    <Badge variant="secondary" className="bg-green-100 text-green-800">FREE</Badge>
                  ) : (
                    <span className="font-medium">${costPerDay.toFixed(2)}/day</span>
                  )}
                </div>
              </div>

              <Button 
                onClick={handleSubmit} 
                disabled={isPending}
                className="w-full"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4 mr-2" />
                )}
                Create Listing
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="manage" className="space-y-4 mt-4">
            {loadingListings ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : myListings && myListings.length > 0 ? (
              <div className="space-y-3">
                {myListings.map(listing => (
                  <Card key={listing.id} className={listing.isPaused ? 'opacity-60' : ''}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-16 h-16 rounded-lg bg-muted flex-shrink-0 overflow-hidden">
                          {listing.thumbnail ? (
                            <img 
                              src={listing.thumbnail} 
                              alt={listing.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <ImageIcon className="h-6 w-6 text-muted-foreground" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-foreground truncate">{listing.title}</h4>
                            {listing.isPaused && (
                              <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                                Paused
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground line-clamp-1">
                            {listing.description}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            ${parseFloat(listing.costPerDay).toFixed(2)}/day
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleTogglePause(listing)}
                            disabled={updateMutation.isPending}
                          >
                            {listing.isPaused ? (
                              <Play className="h-4 w-4" />
                            ) : (
                              <Pause className="h-4 w-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(listing.id)}
                            disabled={deleteMutation.isPending}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <p>You haven't created any listings yet</p>
                <Button 
                  variant="link" 
                  onClick={() => setActiveTab('create')}
                  className="mt-2"
                >
                  Create your first listing
                </Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="billing" className="space-y-4 mt-4">
            <Card>
              <CardContent className="p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Account Type:</span>
                  <Badge variant={isFree ? 'secondary' : 'default'}>
                    {isFree ? 'Free (Admin/Founder)' : 'Service Business'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Active Listings:</span>
                  <span className="font-medium">{activeListings.filter(l => !l.isPaused).length}</span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Paused Listings:</span>
                  <span className="font-medium">{activeListings.filter(l => l.isPaused).length}</span>
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-foreground font-medium">Daily Cost:</span>
                    {isFree ? (
                      <Badge variant="secondary" className="bg-green-100 text-green-800">FREE</Badge>
                    ) : (
                      <span className="font-bold text-lg">${totalDailyCost.toFixed(2)}/day</span>
                    )}
                  </div>
                </div>

                {!isFree && (
                  <div className="bg-muted p-4 rounded-lg text-sm text-muted-foreground">
                    <p>Billing is continuous while listings are active. Pause listings to stop charges.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
