import { useState, useEffect, useRef } from 'react';
import { useDraftState } from '@/hooks/use-draft-state';
import { useAuth } from '@/hooks/use-auth';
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
import { useUpload } from '@/hooks/use-upload';
import { Loader2, Plus, Pencil, Trash2, Pause, Play, DollarSign, ImageIcon, MapPin, Link2, X, CreditCard, Upload, Video, RotateCcw } from 'lucide-react';
import { CardPaymentForm, type CardPaymentExtra } from "@/components/ui/card-payment-form";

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
  photos: string[] | null;
  videoUrl?: string | null;
  listingType: string;
  location: string | null;
  locationLat: string | null;
  locationLng: string | null;
  linkedBusinessId: number | null;
  isActive: boolean;
  isPaused: boolean;
  costPerDay: string;
  totalCost: string;
  oneTimeFee: string;
  createdAt: string;
}

interface AddTourListingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isAdmin: boolean;
  isFounder: boolean;
  editListing?: TourListing | null;
}

function PhotoUploader({ photos, onPhotosChange, maxPhotos = 7 }: {
  photos: string[];
  onPhotosChange: (photos: string[]) => void;
  maxPhotos?: number;
}) {
  const { uploadFile, isUploading } = useUpload();
  const { toast } = useToast();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const remainingSlots = maxPhotos - photos.length;
    const filesToProcess = Array.from(files).slice(0, remainingSlots);
    const newPhotos: string[] = [];
    const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // 10 MB

    for (const file of filesToProcess) {
      if (file.size > MAX_PHOTO_SIZE) {
        toast({
          title: "Image too large",
          description: `${file.name} exceeds the 10 MB limit. Please choose a smaller file.`,
          variant: "destructive"
        });
        continue;
      }
      try {
        const result = await uploadFile(file, 'general');
        if (result?.uploadURL) {
          newPhotos.push(result.uploadURL);
        }
      } catch (error: any) {
        toast({
          title: "Upload failed",
          description: error.message || "Could not upload image. Please try again.",
          variant: "destructive"
        });
      }
    }

    if (newPhotos.length > 0) {
      onPhotosChange([...photos, ...newPhotos].slice(0, maxPhotos));
    }
    e.target.value = '';
  };

  const removePhoto = (index: number) => {
    const newPhotos = photos.filter((_, i) => i !== index);
    onPhotosChange(newPhotos);
  };

  return (
    <div className="space-y-2">
      <Label>
        <ImageIcon className="h-3 w-3 inline mr-1" />
        Photos (up to {maxPhotos})
      </Label>
      
      <div className="grid grid-cols-3 gap-2">
        {photos.map((photo, index) => (
          <div key={index} className="relative h-20 rounded-lg overflow-hidden bg-muted group">
            <img 
              src={photo} 
              alt={`Photo ${index + 1}`}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
            <button
              type="button"
              onClick={() => removePhoto(index)}
              className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            {index === 0 && (
              <Badge className="absolute bottom-1 left-1 text-[10px] h-5 bg-primary/80">Main</Badge>
            )}
          </div>
        ))}
        
        {photos.length < maxPhotos && (
          <label className="h-20 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors relative">
            {isUploading ? (
              <Loader2 className="h-5 w-5 text-primary animate-spin" />
            ) : (
              <>
                <Upload className="h-5 w-5 text-muted-foreground mb-1" />
                <span className="text-xs text-muted-foreground">Add Photo</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              disabled={isUploading}
            />
          </label>
        )}
      </div>
    </div>
  );
}

function VideoUploader({ videoUrl, onVideoChange }: {
  videoUrl: string | null;
  onVideoChange: (url: string | null) => void;
}) {
  const { uploadFile, isUploading } = useUpload();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const video = document.createElement('video');
    video.preload = 'metadata';
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    const duration = await new Promise<number>((resolve) => {
      video.onloadedmetadata = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(video.duration);
      };
      video.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(0);
      };
    });

    if (duration > 90) {
      toast({
        title: "Video too long",
        description: "Video must be 90 seconds or less.",
        variant: "destructive"
      });
      e.target.value = '';
      return;
    }

    const MAX_VIDEO_SIZE = 100 * 1024 * 1024; // 100 MB
    if (file.size > MAX_VIDEO_SIZE) {
      toast({
        title: "Video too large",
        description: "Video must be 100 MB or less.",
        variant: "destructive"
      });
      e.target.value = '';
      return;
    }

    try {
      const result = await uploadFile(file, 'video');
      if (result?.uploadURL) {
        onVideoChange(result.uploadURL);
      }
    } catch (error: any) {
      toast({
        title: "Upload failed",
        description: error.message,
        variant: "destructive"
      });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-2">
      <Label>
        <Video className="h-3 w-3 inline mr-1" />
        Video (optional, max 90 seconds)
      </Label>

      {videoUrl ? (
        <div className="relative rounded-lg overflow-hidden bg-muted border border-border">
          <video
            src={videoUrl}
            controls
            className="w-full max-h-40 object-contain"
          />
          <button
            type="button"
            onClick={() => onVideoChange(null)}
            className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <label className="h-20 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-muted/50 transition-colors relative">
          {isUploading ? (
            <>
              <Loader2 className="h-5 w-5 text-primary animate-spin" />
              <span className="text-xs text-muted-foreground mt-1">Uploading...</span>
            </>
          ) : (
            <>
              <Video className="h-5 w-5 text-muted-foreground mb-1" />
              <span className="text-xs text-muted-foreground">Add Video (≤90s)</span>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="video/*"
            onChange={handleFileUpload}
            className="hidden"
            disabled={isUploading}
          />
        </label>
      )}
    </div>
  );
}

export function AddTourListingModal({ open, onOpenChange, isAdmin, isFounder, editListing }: AddTourListingModalProps) {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('create');
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [listingType, setListingType] = useState('');
  const [location, setLocation] = useState('');
  const [linkedBusinessId, setLinkedBusinessId] = useState<string>('');
  
  const [showPaymentStep, setShowPaymentStep] = useState(false);
  const [paymentClientSecret, setPaymentClientSecret] = useState<string | null>(null);
  const [pendingPaymentIntentId, setPendingPaymentIntentId] = useState<string | null>(null);

  const { data: config } = useQuery<{ fee: number; costPerDay: number }>({
    queryKey: ['/api/config/tour-listing-fee'],
    enabled: open,
  });

  const tourListingFee = config?.fee || 80;

  const isFree = isAdmin || isFounder;
  const isEditing = !!editListing;
  const isTourType = TOUR_TYPE_VALUES.includes(listingType);

  const { user } = useAuth();
  const { hasDraft, saveDraft, clearDraft } = useDraftState({
    userId: user?.id,
    formType: 'tour_listing',
    isOpen: open && !isEditing,
    onRestore: (draft: any) => {
      if (isEditing) return;
      if (draft.title != null) setTitle(draft.title);
      if (draft.description != null) setDescription(draft.description);
      if (draft.listingType != null) setListingType(draft.listingType);
      if (draft.location != null) setLocation(draft.location);
      if (draft.linkedBusinessId != null) setLinkedBusinessId(draft.linkedBusinessId);
    },
  });

  useEffect(() => {
    if (isEditing || !open) return;
    saveDraft({ title, description, listingType, location, linkedBusinessId } as Record<string, unknown>);
  }, [title, description, listingType, location, linkedBusinessId, open, isEditing]);
  const hasLinkedBusiness = linkedBusinessId && linkedBusinessId !== 'none';

  const { data: serviceBusinesses } = useQuery<ServiceBusiness[]>({
    queryKey: ['/api/service-businesses'],
    enabled: open,
  });

  useEffect(() => {
    if (editListing) {
      setTitle(editListing.title);
      setDescription(editListing.description);
      setPhotos(editListing.photos || (editListing.thumbnail ? [editListing.thumbnail] : []));
      setVideoUrl(editListing.videoUrl || null);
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

  const createPaymentMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/tour-listings/create-charge', {
        checkOnly: true
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.skipPayment) {
        submitListing(null);
      } else {
        setShowPaymentStep(true);
      }
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const handleToken = async (token: string, saveCard: boolean, extra?: CardPaymentExtra) => {
    const payload: any = {
      title: title.trim(),
      description: description.trim(),
      thumbnail: photos.length > 0 ? photos[0] : null,
      photos: photos.length > 0 ? photos : null,
      videoUrl: videoUrl || null,
      listingType,
      location: location.trim() || null,
      linkedBusinessId: hasLinkedBusiness ? parseInt(linkedBusinessId) : null,
      paymentToken: token,
      saveCard,
      oneTimeFee: isFree ? '0.00' : tourListingFee.toFixed(2),
      billingAddress: extra?.billingAddress,
      payerAuth: extra?.payerAuth,
      binCountry: extra?.binCountry,
    };

    try {
      const res = await apiRequest('POST', '/api/tour-listings/create-charge', payload);
      const data = await res.json();
      
      if (data.success) {
        toast({ title: 'Success', description: 'Tour listing created successfully' });
        queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
        queryClient.invalidateQueries({ queryKey: ['/api/my-tour-listings'] });
        queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
        clearDraft();
        resetForm();
        if (!isEditing) setActiveTab('manage');
        setShowPaymentStep(false);
      } else {
        throw new Error(data.message || 'Failed to create listing');
      }
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    }
  };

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
      clearDraft();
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
    setPhotos([]);
    setVideoUrl(null);
    setListingType('');
    setLocation('');
    setLinkedBusinessId('');
    setShowPaymentStep(false);
    setPaymentClientSecret(null);
    setPendingPaymentIntentId(null);
  };

  const submitListing = (paymentIntentId: string | null) => {
    const payload: any = {
      title: title.trim(),
      description: description.trim(),
      thumbnail: photos.length > 0 ? photos[0] : null,
      photos: photos.length > 0 ? photos : null,
      videoUrl: videoUrl || null,
      listingType,
      location: location.trim() || null,
      linkedBusinessId: hasLinkedBusiness ? parseInt(linkedBusinessId) : null,
      paymentIntentId,
      oneTimeFee: isFree ? '0.00' : tourListingFee.toFixed(2),
    };

    if (isEditing && editListing) {
      updateMutation.mutate({ id: editListing.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
    setShowPaymentStep(false);
  };

  const handleSubmit = () => {
    if (!title.trim() || !description.trim() || !listingType) {
      toast({ title: 'Error', description: 'Please fill all required fields', variant: 'destructive' });
      return;
    }

    if (!isFree && !isEditing) {
      createPaymentMutation.mutate();
    } else {
      submitListing(null);
    }
  };

  const handlePaymentSuccess = (paymentIntentId: string) => {
    setPendingPaymentIntentId(paymentIntentId);
    submitListing(paymentIntentId);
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

  const isPending = createMutation.isPending || updateMutation.isPending || createPaymentMutation.isPending;

  const renderFormFields = () => (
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

      {serviceBusinesses && serviceBusinesses.length > 0 && (
        <div className="space-y-2">
          <Label htmlFor="linkedBusiness">
            <Link2 className="h-3 w-3 inline mr-1" />
            Link to Service Business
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
          {!isFree && (
            <div className="p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-blue-700 dark:text-blue-300">
                <DollarSign className="h-3 w-3 inline mr-1" />
                One-time listing fee: <strong>${tourListingFee}</strong>. Your listing stays active permanently.
              </p>
            </div>
          )}
          {isFree && (
            <div className="p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
              <p className="text-xs text-green-700 dark:text-green-300">
                Admin/Founder - Business linking is free.
              </p>
            </div>
          )}
        </div>
      )}

      <PhotoUploader
        photos={photos}
        onPhotosChange={setPhotos}
        maxPhotos={7}
      />

      <VideoUploader
        videoUrl={videoUrl}
        onVideoChange={setVideoUrl}
      />
    </div>
  );

  if (isEditing) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Listing</DialogTitle>
          </DialogHeader>
          {renderFormFields()}
          <div className="flex gap-2 mt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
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
    <Dialog open={open} onOpenChange={(open) => {
      if (!open) {
        setShowPaymentStep(false);
        setPaymentClientSecret(null);
      }
      onOpenChange(open);
    }}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            Tours & Attractions Listings
            {hasDraft && !isEditing && activeTab === 'create' && (
              <Badge variant="secondary" className="ml-1 text-xs font-normal">
                Resuming draft
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        {showPaymentStep ? (
          <div className="space-y-4">
            <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="h-5 w-5 text-blue-600" />
                <h4 className="font-semibold text-blue-800 dark:text-blue-200">Tour Listing Fee</h4>
              </div>
              <p className="text-sm text-blue-700 dark:text-blue-300">
                A one-time fee of <strong>${tourListingFee}</strong> is required to create this tour listing. Your listing stays active permanently.
              </p>
            </div>

            <CardPaymentForm 
              onToken={handleToken}
              amount={isFree ? undefined : tourListingFee}
              buttonLabel={`Pay $${tourListingFee} & Create Listing`}
              isPending={createMutation.isPending}
            />

            <Button 
              variant="outline" 
              onClick={() => setShowPaymentStep(false)} 
              className="w-full mt-2"
              disabled={createMutation.isPending}
            >
              Back
            </Button>
          </div>
        ) : (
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
              {renderFormFields()}

              <div className="p-4 bg-muted rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Listing fee:</span>
                  {isFree ? (
                    <Badge variant="secondary" className="bg-green-100 text-green-800">FREE</Badge>
                  ) : (
                    <span className="font-medium text-blue-600">${tourListingFee} one-time</span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {isFree ? 'Admin/Founder — no charges apply' : 'One-time fee. Listing stays active permanently.'}
                </p>
              </div>

              <div className="flex gap-2">
                {hasDraft && !isEditing && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground text-xs shrink-0"
                    onClick={() => { clearDraft(); resetForm(); }}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    Clear draft
                  </Button>
                )}
                <Button 
                  onClick={handleSubmit} 
                  disabled={isPending}
                  className="flex-1"
                >
                  {isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : !isFree ? (
                    <CreditCard className="h-4 w-4 mr-2" />
                  ) : (
                    <Plus className="h-4 w-4 mr-2" />
                  )}
                  {!isFree ? `Pay $${tourListingFee} & Create Listing` : 'Create Listing'}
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
                              {listing.linkedBusinessId && (
                                <Badge variant="outline" className="text-blue-600 border-blue-300 text-xs">
                                  <Link2 className="h-3 w-3 mr-0.5" />
                                  Linked
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground line-clamp-1">
                              {listing.description}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <p className="text-xs text-muted-foreground">
                                {parseFloat(listing.oneTimeFee || '0') > 0 ? `$${listing.oneTimeFee} one-time fee paid` : 'No fee'}
                              </p>
                            </div>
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
                      <span className="text-foreground font-medium">Listing Fee:</span>
                      {isFree ? (
                        <Badge variant="secondary" className="bg-green-100 text-green-800">FREE</Badge>
                      ) : (
                        <span className="font-bold text-primary">${tourListingFee} one-time</span>
                      )}
                    </div>
                  </div>

                  {!isFree && (
                    <div className="bg-muted p-4 rounded-lg text-sm text-muted-foreground">
                      <p>Tour listings require a one-time ${tourListingFee} payment. No recurring daily or monthly charges. Admin and Founder accounts are free.</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}