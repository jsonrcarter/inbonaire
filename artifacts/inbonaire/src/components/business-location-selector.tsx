import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { MapPin, Phone, Clock, Plus, Pencil, Trash2, Building2 } from 'lucide-react';

interface BusinessLocation {
  id: number;
  businessId: number;
  name: string;
  address: string | null;
  phone: string | null;
  latitude: string | null;
  longitude: string | null;
  operatingHours: any;
  isActive: boolean | null;
  isPrimary: boolean | null;
}

interface LocationSelectorProps {
  businessId: number;
  selectedLocationId: number | null;
  onSelectLocation: (location: BusinessLocation | null) => void;
  isOwner: boolean;
}

export function LocationSelector({ businessId, selectedLocationId, onSelectLocation, isOwner }: LocationSelectorProps) {
  const { toast } = useToast();
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<BusinessLocation | null>(null);

  const { data: locations = [] } = useQuery<BusinessLocation[]>({
    queryKey: ['/api/businesses', businessId, 'locations'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/locations`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: businessId > 0,
  });

  const activeLocations = locations.filter(l => l.isActive !== false);

  if (activeLocations.length === 0 && !isOwner) return null;

  const selectedLocation = activeLocations.find(l => l.id === selectedLocationId) || activeLocations[0] || null;

  return (
    <div className="space-y-3">
      {activeLocations.length > 1 && (
        <div className="flex items-center gap-2 mb-2">
          <Building2 className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm font-medium text-muted-foreground">Select Location</span>
        </div>
      )}

      {activeLocations.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {activeLocations.map(location => (
            <Button
              key={location.id}
              variant={selectedLocation?.id === location.id ? 'default' : 'outline'}
              size="sm"
              onClick={() => onSelectLocation(location)}
              className="gap-1.5"
            >
              <MapPin className="h-3.5 w-3.5" />
              {location.name}
              {location.isPrimary && <Badge variant="secondary" className="text-[10px] px-1 py-0 ml-1">Main</Badge>}
            </Button>
          ))}
        </div>
      )}

      {selectedLocation && (
        <Card className="border-primary/20">
          <CardContent className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="font-medium text-sm flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-primary" />
                {selectedLocation.name}
                {selectedLocation.isPrimary && <Badge variant="secondary" className="text-[10px] px-1 py-0">Main</Badge>}
              </h4>
              {isOwner && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => { setEditingLocation(selectedLocation); setIsEditorOpen(true); }}
                  className="h-7 px-2"
                >
                  <Pencil className="h-3 w-3" />
                </Button>
              )}
            </div>
            {selectedLocation.address && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <MapPin className="h-3 w-3 flex-shrink-0" />
                {selectedLocation.address}
              </p>
            )}
            {selectedLocation.phone && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Phone className="h-3 w-3 flex-shrink-0" />
                {selectedLocation.phone}
              </p>
            )}
            {selectedLocation.operatingHours && typeof selectedLocation.operatingHours === 'object' && (
              <div className="text-xs text-muted-foreground">
                <div className="flex items-center gap-1 mb-1">
                  <Clock className="h-3 w-3 flex-shrink-0" />
                  <span className="font-medium">Hours</span>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pl-4">
                  {Object.entries(selectedLocation.operatingHours).map(([day, hours]: [string, any]) => (
                    <div key={day} className="flex justify-between">
                      <span>{day}</span>
                      <span>{hours.closed ? 'Closed' : `${hours.open} - ${hours.close}`}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {isOwner && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => { setEditingLocation(null); setIsEditorOpen(true); }}
          className="gap-1.5"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Location
        </Button>
      )}

      {isOwner && (
        <LocationEditorDialog
          businessId={businessId}
          location={editingLocation}
          open={isEditorOpen}
          onOpenChange={setIsEditorOpen}
        />
      )}
    </div>
  );
}

interface LocationEditorDialogProps {
  businessId: number;
  location: BusinessLocation | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function LocationEditorDialog({ businessId, location, open, onOpenChange }: LocationEditorDialogProps) {
  const { toast } = useToast();
  const isEditing = !!location;

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    if (open) {
      if (location) {
        setName(location.name || '');
        setAddress(location.address || '');
        setPhone(location.phone || '');
        setLatitude(location.latitude || '');
        setLongitude(location.longitude || '');
        setIsPrimary(location.isPrimary || false);
        setIsActive(location.isActive !== false);
      } else {
        setName('');
        setAddress('');
        setPhone('');
        setLatitude('');
        setLongitude('');
        setIsPrimary(false);
        setIsActive(true);
      }
    }
  }, [open, location]);

  const createMutation = useMutation({
    mutationFn: (data: any) => apiRequest('POST', `/api/businesses/${businessId}/locations`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'locations'] });
      toast({ title: 'Location added' });
      onOpenChange(false);
    },
    onError: () => toast({ title: 'Failed to add location', variant: 'destructive' }),
  });

  const updateMutation = useMutation({
    mutationFn: (data: any) => apiRequest('PUT', `/api/businesses/${businessId}/locations/${location!.id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'locations'] });
      toast({ title: 'Location updated' });
      onOpenChange(false);
    },
    onError: () => toast({ title: 'Failed to update location', variant: 'destructive' }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => apiRequest('DELETE', `/api/businesses/${businessId}/locations/${location!.id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'locations'] });
      toast({ title: 'Location removed' });
      onOpenChange(false);
    },
    onError: () => toast({ title: 'Failed to remove location', variant: 'destructive' }),
  });

  const handleSave = () => {
    const data = {
      name: name.trim(),
      address: address.trim() || null,
      phone: phone.trim() || null,
      latitude: latitude.trim() || null,
      longitude: longitude.trim() || null,
      isPrimary,
      isActive,
    };
    if (!data.name) {
      toast({ title: 'Name is required', variant: 'destructive' });
      return;
    }
    if (isEditing) {
      updateMutation.mutate(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Edit Location' : 'Add Location'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="loc-name">Location Name *</Label>
            <Input id="loc-name" value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Main Branch, Beach Kiosk" />
          </div>
          <div>
            <Label htmlFor="loc-address">Address</Label>
            <Input id="loc-address" value={address} onChange={e => setAddress(e.target.value)} placeholder="Street address" />
          </div>
          <div>
            <Label htmlFor="loc-phone">Phone</Label>
            <Input id="loc-phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+599 717 xxxx" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="loc-lat">Latitude</Label>
              <Input id="loc-lat" value={latitude} onChange={e => setLatitude(e.target.value)} placeholder="12.1500" />
            </div>
            <div>
              <Label htmlFor="loc-lng">Longitude</Label>
              <Input id="loc-lng" value={longitude} onChange={e => setLongitude(e.target.value)} placeholder="-68.2667" />
            </div>
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="loc-primary">Primary location</Label>
            <Switch id="loc-primary" checked={isPrimary} onCheckedChange={setIsPrimary} />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="loc-active">Active</Label>
            <Switch id="loc-active" checked={isActive} onCheckedChange={setIsActive} />
          </div>
        </div>
        <DialogFooter className="gap-2">
          {isEditing && (
            <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>
              <Trash2 className="h-3.5 w-3.5 mr-1" />
              Remove
            </Button>
          )}
          <Button onClick={handleSave} disabled={isPending}>
            {isPending ? 'Saving...' : isEditing ? 'Update' : 'Add Location'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
