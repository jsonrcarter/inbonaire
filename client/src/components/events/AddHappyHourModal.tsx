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
import { Loader2, Plus, Pencil, Trash2, Beer, Clock, MapPin, Percent, Upload, X, ImageIcon } from 'lucide-react';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

interface HappyHourListing {
  id: number;
  businessId: number;
  createdBy: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  startTime: string;
  endTime: string;
  daysOfWeek: string[];
  drinkSpecials: string | null;
  foodSpecials: string | null;
  discountPercentage: number | null;
  location: string | null;
  status: string;
  validFrom: string | null;
  validUntil: string | null;
  createdAt: string;
}

interface AddHappyHourModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  editListing?: HappyHourListing | null;
}

export function AddHappyHourModal({ open, onOpenChange, isAdmin, editListing }: AddHappyHourModalProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('create');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const [drinkSpecials, setDrinkSpecials] = useState('');
  const [foodSpecials, setFoodSpecials] = useState('');
  const [discountPercentage, setDiscountPercentage] = useState('');
  const [location, setLocation] = useState('');
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const isEditing = !!editListing;

  const { data: restaurantBusinesses } = useQuery<{id: number; name: string; imageUrl: string | null}[]>({
    queryKey: ['/api/restaurant-businesses'],
    enabled: open && isAdmin,
  });

  const { data: myListings, isLoading: loadingListings } = useQuery<HappyHourListing[]>({
    queryKey: ['/api/happy-hour/my'],
    enabled: open && !isEditing,
  });

  useEffect(() => {
    if (editListing) {
      setTitle(editListing.title);
      setDescription(editListing.description || '');
      setImageUrl(editListing.imageUrl || '');
      setImagePreview(editListing.imageUrl || null);
      setImageFile(null);
      setStartTime(editListing.startTime);
      setEndTime(editListing.endTime);
      setSelectedDays(editListing.daysOfWeek || []);
      setDrinkSpecials(editListing.drinkSpecials || '');
      setFoodSpecials(editListing.foodSpecials || '');
      setDiscountPercentage(editListing.discountPercentage ? String(editListing.discountPercentage) : '');
      setLocation(editListing.location || '');
      setSelectedBusinessId(editListing.businessId ? String(editListing.businessId) : '');
      setActiveTab('create');
    } else {
      resetForm();
    }
  }, [editListing]);

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', '/api/happy-hour', data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Happy hour listing created' });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour'] });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour/my'] });
      resetForm();
      if (!isEditing) setActiveTab('manage');
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const response = await apiRequest('PATCH', `/api/happy-hour/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: 'Success', description: 'Listing updated' });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour'] });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour/my'] });
      if (isEditing) onOpenChange(false);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest('DELETE', `/api/happy-hour/${id}`);
    },
    onSuccess: () => {
      toast({ title: 'Deleted', description: 'Listing removed' });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour'] });
      queryClient.invalidateQueries({ queryKey: ['/api/happy-hour/my'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setImageUrl('');
    setImageFile(null);
    setImagePreview(null);
    setStartTime('');
    setEndTime('');
    setSelectedDays([]);
    setDrinkSpecials('');
    setFoodSpecials('');
    setDiscountPercentage('');
    setLocation('');
    setSelectedBusinessId('');
  };

  const toggleDay = (day: string) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const uploadImage = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append('file', file);
    if (selectedBusinessId) formData.append('businessId', selectedBusinessId);
    const res = await fetch('/api/upload/happy-hour', {
      method: 'POST',
      credentials: 'include',
      body: formData,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(errText || 'Upload failed');
    }
    const data = await res.json();
    return data.url;
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: 'Error', description: 'Image must be under 10 MB', variant: 'destructive' });
      return;
    }
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Error', description: 'Only image files are allowed', variant: 'destructive' });
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    if (e.target) e.target.value = '';
  };

  const removeImage = () => {
    if (imagePreview && imageFile) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setImageUrl('');
  };

  const handleSubmit = async () => {
    if (!title.trim() || !startTime || !endTime || selectedDays.length === 0) {
      toast({ title: 'Error', description: 'Please fill title, times, and select at least one day', variant: 'destructive' });
      return;
    }

    let finalImageUrl = imageUrl.trim() || null;

    if (imageFile) {
      try {
        setIsUploadingImage(true);
        finalImageUrl = await uploadImage(imageFile);
      } catch (err: any) {
        toast({ title: 'Upload failed', description: err.message, variant: 'destructive' });
        setIsUploadingImage(false);
        return;
      }
      setIsUploadingImage(false);
    }

    const payload: any = {
      title: title.trim(),
      description: description.trim() || null,
      imageUrl: finalImageUrl,
      startTime,
      endTime,
      daysOfWeek: selectedDays,
      drinkSpecials: drinkSpecials.trim() || null,
      foodSpecials: foodSpecials.trim() || null,
      discountPercentage: discountPercentage ? parseInt(discountPercentage) : null,
      location: location.trim() || null,
    };

    if (isAdmin && selectedBusinessId) {
      payload.businessId = parseInt(selectedBusinessId);
    }

    if (isEditing && editListing) {
      updateMutation.mutate({ id: editListing.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending || isUploadingImage;

  const renderFormFields = () => (
    <div className="space-y-4">
      {isAdmin && restaurantBusinesses && restaurantBusinesses.length > 0 && (
        <div className="space-y-2">
          <Label>Restaurant *</Label>
          <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a restaurant" />
            </SelectTrigger>
            <SelectContent>
              {restaurantBusinesses.map(biz => (
                <SelectItem key={biz.id} value={String(biz.id)}>
                  {biz.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="space-y-2">
        <Label>Title *</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Sunset Happy Hour" maxLength={100} />
      </div>

      <div className="space-y-2">
        <Label>Description</Label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe your happy hour..." rows={3} maxLength={500} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label><Clock className="h-3 w-3 inline mr-1" />Start Time *</Label>
          <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label><Clock className="h-3 w-3 inline mr-1" />End Time *</Label>
          <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Days of the Week *</Label>
        <div className="flex flex-wrap gap-2">
          {DAYS_OF_WEEK.map(day => (
            <Button key={day} type="button" variant={selectedDays.includes(day) ? 'default' : 'outline'} size="sm" onClick={() => toggleDay(day)} className="text-xs">
              {day.substring(0, 3)}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Drink Specials</Label>
        <Input value={drinkSpecials} onChange={(e) => setDrinkSpecials(e.target.value)} placeholder="e.g., 2-for-1 cocktails, $3 beers" />
      </div>

      <div className="space-y-2">
        <Label>Food Specials</Label>
        <Input value={foodSpecials} onChange={(e) => setFoodSpecials(e.target.value)} placeholder="e.g., Half-price appetizers" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label><Percent className="h-3 w-3 inline mr-1" />Discount %</Label>
          <Input type="number" min="0" max="100" value={discountPercentage} onChange={(e) => setDiscountPercentage(e.target.value)} placeholder="e.g., 50" />
        </div>
        <div className="space-y-2">
          <Label><MapPin className="h-3 w-3 inline mr-1" />Location</Label>
          <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g., Kralendijk" />
        </div>
      </div>

      <div className="space-y-2">
        <Label>Photo</Label>
        {imagePreview ? (
          <div className="relative w-full aspect-video rounded-lg overflow-hidden border">
            <img src={imagePreview} alt="Happy hour" className="w-full h-full object-cover" />
            <Button type="button" variant="destructive" size="icon" className="absolute top-2 right-2 h-7 w-7" onClick={removeImage}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
            <Upload className="h-8 w-8 text-muted-foreground mb-2" />
            <span className="text-sm text-muted-foreground">Click to upload photo</span>
            <span className="text-xs text-muted-foreground/70 mt-1">Max 10 MB</span>
            <input type="file" accept="image/*" className="hidden" onChange={handleImageSelect} />
          </label>
        )}
      </div>
    </div>
  );

  if (isEditing) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Happy Hour Listing</DialogTitle>
          </DialogHeader>
          {renderFormFields()}
          <div className="flex gap-2 mt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">Cancel</Button>
            <Button onClick={handleSubmit} disabled={isPending} className="flex-1">
              {isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Pencil className="h-4 w-4 mr-2" />}
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Beer className="h-5 w-5 text-amber-500" />
            Happy Hour Listings
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="create"><Plus className="h-4 w-4 mr-1" />Create</TabsTrigger>
            <TabsTrigger value="manage"><Pencil className="h-4 w-4 mr-1" />Manage</TabsTrigger>
          </TabsList>

          <TabsContent value="create" className="space-y-4 mt-4">
            {renderFormFields()}
            <Button onClick={handleSubmit} disabled={isPending} className="w-full">
              {isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Listing
            </Button>
          </TabsContent>

          <TabsContent value="manage" className="space-y-4 mt-4">
            {loadingListings ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : myListings && myListings.length > 0 ? (
              <div className="space-y-3">
                {myListings.map(listing => (
                  <Card key={listing.id}>
                    <CardContent className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-medium text-sm truncate">{listing.title}</h4>
                            <Badge variant={listing.status === 'active' ? 'default' : 'secondary'} className="text-xs">
                              {listing.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {listing.startTime} - {listing.endTime} | {listing.daysOfWeek?.join(', ')}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                            setTitle(listing.title);
                            setDescription(listing.description || '');
                            setImageUrl(listing.imageUrl || '');
                            setImagePreview(listing.imageUrl || null);
                            setImageFile(null);
                            setStartTime(listing.startTime);
                            setEndTime(listing.endTime);
                            setSelectedDays(listing.daysOfWeek || []);
                            setDrinkSpecials(listing.drinkSpecials || '');
                            setFoodSpecials(listing.foodSpecials || '');
                            setDiscountPercentage(listing.discountPercentage ? String(listing.discountPercentage) : '');
                            setLocation(listing.location || '');
                            setSelectedBusinessId(listing.businessId ? String(listing.businessId) : '');
                            setActiveTab('create');
                          }}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => {
                            if (confirm('Delete this listing?')) deleteMutation.mutate(listing.id);
                          }}>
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
                <Beer className="h-12 w-12 mx-auto mb-3 opacity-40" />
                <p>No happy hour listings yet</p>
                <Button variant="link" onClick={() => setActiveTab('create')} className="mt-2">Create your first listing</Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
