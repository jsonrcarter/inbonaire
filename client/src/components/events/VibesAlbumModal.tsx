import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  X, 
  Heart, 
  Flag, 
  Eye, 
  Calendar, 
  MapPin, 
  Star,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Trash2,
  ImageIcon,
  Users,
  Camera,
  Upload
} from "lucide-react";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

import demoBeachFestival from "@assets/images/demo-beach-festival.jpg";
import demoCarnival from "@assets/images/demo-carnival.jpg";
import demoSunsetYoga from "@assets/images/demo-sunset-yoga.jpg";
import demoBeachPhoto1 from "@assets/images/demo-beach-photo_1.jpg";
import demoBeachPhoto2 from "@assets/images/demo-beach-photo_2.jpg";
import demoBeachPhoto3 from "@assets/images/demo-beach-photo_3.jpg";
import demoCarnivalPhoto1 from "@assets/images/demo-carnival-photo_1.jpg";
import demoCarnivalPhoto2 from "@assets/images/demo-carnival-photo_2.jpg";
import demoCarnivalPhoto3 from "@assets/images/demo-carnival-photo_3.jpg";
import demoYogaPhoto1 from "@assets/images/demo-yoga-photo_1.jpg";
import demoYogaPhoto2 from "@assets/images/demo-yoga-photo_2.jpg";
import demoYogaPhoto3 from "@assets/images/demo-yoga-photo_3.jpg";


interface VibesAlbumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  albumId: number;
  eventTitle: string;
  isDemo?: boolean;
}

interface Photo {
  id: number;
  albumId: number;
  eventId: number;
  userId: number;
  storageKey: string;
  thumbnailKey: string;
  caption: string | null;
  isHidden: boolean;
  likeCount: number;
  viewCount: number;
  flagCount: number;
  createdAt: string;
  demoImageUrl?: string;
  uploader?: {
    id: number;
    username: string;
    fullName: string | null;
    profilePhotoUrl: string | null;
  };
}

interface AlbumDetails {
  id: number;
  eventId: number;
  coverPhotoUrl: string | null;
  photoCount: number;
  status: string;
  averageRating?: number;
  ratingCount?: number;
  bannerGradient?: string;
  organizerImageUrl?: string;
  event: {
    id: number;
    title: string;
    startDate: string;
    location: string;
    category: string;
    organizer: string;
    businessId?: number;
  };
  photos: Photo[];
}

const DEMO_ALBUM_DATA: Record<number, AlbumDetails> = {
  [-1]: {
    id: -1,
    eventId: -1,
    coverPhotoUrl: demoBeachFestival,
    photoCount: 5,
    status: "ACTIVE",
    averageRating: 4.7,
    ratingCount: 32,
    bannerGradient: "from-orange-400 via-rose-400 to-pink-500",
    organizerImageUrl: "",
    event: {
      id: -1,
      title: "Bonaire Beach Festival",
      startDate: "2025-12-15T18:00:00Z",
      location: "Te Amo Beach, Kralendijk",
      category: "FESTIVAL",
      organizer: "Island Events Bonaire",
    },
    photos: [
      { id: -101, albumId: -1, eventId: -1, userId: 0, storageKey: "", thumbnailKey: "", caption: "Beach stage at sunset", isHidden: false, likeCount: 24, viewCount: 130, flagCount: 0, createdAt: "2025-12-15T19:00:00Z", demoImageUrl: demoBeachPhoto1 },
      { id: -102, albumId: -1, eventId: -1, userId: 0, storageKey: "", thumbnailKey: "", caption: "Live band performing", isHidden: false, likeCount: 18, viewCount: 95, flagCount: 0, createdAt: "2025-12-15T20:00:00Z", demoImageUrl: demoBeachPhoto2 },
      { id: -103, albumId: -1, eventId: -1, userId: 0, storageKey: "", thumbnailKey: "", caption: "Crowd dancing on the sand", isHidden: false, likeCount: 31, viewCount: 150, flagCount: 0, createdAt: "2025-12-15T21:00:00Z", demoImageUrl: demoBeachPhoto3 },
      { id: -104, albumId: -1, eventId: -1, userId: 0, storageKey: "", thumbnailKey: "", caption: "Food vendors by the shore", isHidden: false, likeCount: 12, viewCount: 78, flagCount: 0, createdAt: "2025-12-15T19:30:00Z" },
      { id: -105, albumId: -1, eventId: -1, userId: 0, storageKey: "", thumbnailKey: "", caption: "Fireworks over the water", isHidden: false, likeCount: 42, viewCount: 210, flagCount: 0, createdAt: "2025-12-15T23:00:00Z" },
    ],
  },
  [-2]: {
    id: -2,
    eventId: -2,
    coverPhotoUrl: demoCarnival,
    photoCount: 5,
    status: "ACTIVE",
    averageRating: 4.9,
    ratingCount: 56,
    bannerGradient: "from-violet-500 via-purple-500 to-indigo-600",
    organizerImageUrl: "",
    event: {
      id: -2,
      title: "Carnival Parade Bonaire",
      startDate: "2026-01-20T10:00:00Z",
      location: "Kaya Grandi, Kralendijk",
      category: "CULTURAL",
      organizer: "Bonaire Carnival Foundation",
    },
    photos: [
      { id: -201, albumId: -2, eventId: -2, userId: 0, storageKey: "", thumbnailKey: "", caption: "Colorful parade floats", isHidden: false, likeCount: 55, viewCount: 280, flagCount: 0, createdAt: "2026-01-20T11:00:00Z", demoImageUrl: demoCarnivalPhoto1 },
      { id: -202, albumId: -2, eventId: -2, userId: 0, storageKey: "", thumbnailKey: "", caption: "Traditional costumes", isHidden: false, likeCount: 48, viewCount: 245, flagCount: 0, createdAt: "2026-01-20T12:00:00Z", demoImageUrl: demoCarnivalPhoto2 },
      { id: -203, albumId: -2, eventId: -2, userId: 0, storageKey: "", thumbnailKey: "", caption: "Steel drum musicians", isHidden: false, likeCount: 33, viewCount: 190, flagCount: 0, createdAt: "2026-01-20T13:00:00Z", demoImageUrl: demoCarnivalPhoto3 },
      { id: -204, albumId: -2, eventId: -2, userId: 0, storageKey: "", thumbnailKey: "", caption: "Kids dance group", isHidden: false, likeCount: 61, viewCount: 320, flagCount: 0, createdAt: "2026-01-20T14:00:00Z" },
      { id: -205, albumId: -2, eventId: -2, userId: 0, storageKey: "", thumbnailKey: "", caption: "Street celebration at dusk", isHidden: false, likeCount: 39, viewCount: 200, flagCount: 0, createdAt: "2026-01-20T18:00:00Z" },
    ],
  },
  [-3]: {
    id: -3,
    eventId: -3,
    coverPhotoUrl: demoSunsetYoga,
    photoCount: 5,
    status: "ACTIVE",
    averageRating: 4.5,
    ratingCount: 18,
    bannerGradient: "from-emerald-400 via-teal-400 to-cyan-500",
    organizerImageUrl: "",
    event: {
      id: -3,
      title: "Sunset Yoga Gathering",
      startDate: "2026-02-08T17:00:00Z",
      location: "Donkey Beach, Bonaire",
      category: "WELLNESS",
      organizer: "Bonaire Wellness Co.",
    },
    photos: [
      { id: -301, albumId: -3, eventId: -3, userId: 0, storageKey: "", thumbnailKey: "", caption: "Group yoga at golden hour", isHidden: false, likeCount: 15, viewCount: 82, flagCount: 0, createdAt: "2026-02-08T17:30:00Z", demoImageUrl: demoYogaPhoto1 },
      { id: -302, albumId: -3, eventId: -3, userId: 0, storageKey: "", thumbnailKey: "", caption: "Meditation by the waves", isHidden: false, likeCount: 20, viewCount: 105, flagCount: 0, createdAt: "2026-02-08T18:00:00Z", demoImageUrl: demoYogaPhoto2 },
      { id: -303, albumId: -3, eventId: -3, userId: 0, storageKey: "", thumbnailKey: "", caption: "Sunset stretch session", isHidden: false, likeCount: 11, viewCount: 68, flagCount: 0, createdAt: "2026-02-08T18:15:00Z", demoImageUrl: demoYogaPhoto3 },
      { id: -304, albumId: -3, eventId: -3, userId: 0, storageKey: "", thumbnailKey: "", caption: "Healthy smoothie bar", isHidden: false, likeCount: 8, viewCount: 52, flagCount: 0, createdAt: "2026-02-08T18:30:00Z" },
      { id: -305, albumId: -3, eventId: -3, userId: 0, storageKey: "", thumbnailKey: "", caption: "Bonaire sunset from the beach", isHidden: false, likeCount: 27, viewCount: 140, flagCount: 0, createdAt: "2026-02-08T18:45:00Z" },
    ],
  },
};

const DEMO_GRADIENTS = [
  "from-orange-300 to-rose-300 dark:from-orange-800 dark:to-rose-800",
  "from-blue-300 to-purple-300 dark:from-blue-800 dark:to-purple-800",
  "from-emerald-300 to-teal-300 dark:from-emerald-800 dark:to-teal-800",
  "from-amber-300 to-yellow-200 dark:from-amber-800 dark:to-yellow-700",
  "from-pink-300 to-fuchsia-300 dark:from-pink-800 dark:to-fuchsia-800",
];

export function VibesAlbumModal({ open, onOpenChange, albumId, eventTitle, isDemo }: VibesAlbumModalProps) {
  const [, navigate] = useLocation();
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadFileState, setUploadFileState] = useState<File | null>(null);
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: apiAlbum, isLoading } = useQuery<AlbumDetails>({
    queryKey: ['/api/vibes', albumId],
    enabled: open && !isDemo
  });

  const { data: photoCountData } = useQuery<{ count: number; max: number }>({
    queryKey: ['/api/vibes', albumId, 'my-photo-count'],
    enabled: open && !isDemo
  });

  const album = isDemo ? DEMO_ALBUM_DATA[albumId] || null : apiAlbum;

  const uploadMutation = useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption: string }) => {
      const formData = new FormData();
      formData.append('photo', file);
      formData.append('caption', caption);
      const res = await fetch(`/api/vibes/${albumId}/photos`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Upload failed');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Photo uploaded!", description: "Your photo has been added to the album" });
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId, 'my-photo-count'] });
      setShowUploadForm(false);
      setUploadFileState(null);
      setUploadCaption('');
      setUploadPreview(null);
    },
    onError: (error: Error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadFileState(file);
      const reader = new FileReader();
      reader.onload = (ev) => setUploadPreview(ev.target?.result as string);
      reader.readAsDataURL(file);
    }
  };

  const handleUploadSubmit = () => {
    if (uploadFileState) {
      uploadMutation.mutate({ file: uploadFileState, caption: uploadCaption });
    }
  };

  const remainingUploads = photoCountData ? photoCountData.max - photoCountData.count : 3;
  const canUpload = !isDemo && remainingUploads > 0;

  const likeMutation = useMutation({
    mutationFn: async (photoId: number) => {
      return await apiRequest('POST', `/api/vibes/photos/${photoId}/like`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
    }
  });

  const flagMutation = useMutation({
    mutationFn: async ({ photoId, reason }: { photoId: number; reason: string }) => {
      return await apiRequest('POST', `/api/vibes/photos/${photoId}/flag`, { 
        reason, 
        reasonText: 'User flagged content' 
      });
    },
    onSuccess: () => {
      toast({ title: "Photo flagged", description: "Thank you for helping keep our community safe" });
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (photoId: number) => {
      return await apiRequest('DELETE', `/api/vibes/photos/${photoId}`);
    },
    onSuccess: () => {
      toast({ title: "Photo deleted" });
      setSelectedPhotoIndex(null);
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
    }
  });

  const handlePhotoClick = (index: number) => {
    setSelectedPhotoIndex(index);
  };

  const handleClosePhotoViewer = () => {
    setSelectedPhotoIndex(null);
  };

  const handlePreviousPhoto = () => {
    if (selectedPhotoIndex !== null && album?.photos) {
      setSelectedPhotoIndex((selectedPhotoIndex - 1 + album.photos.length) % album.photos.length);
    }
  };

  const handleNextPhoto = () => {
    if (selectedPhotoIndex !== null && album?.photos) {
      setSelectedPhotoIndex((selectedPhotoIndex + 1) % album.photos.length);
    }
  };

  const selectedPhoto = selectedPhotoIndex !== null && album?.photos ? album.photos[selectedPhotoIndex] : null;

  const totalLikes = album?.photos.reduce((sum, p) => sum + p.likeCount, 0) || 0;
  const totalViews = album?.photos.reduce((sum, p) => sum + p.viewCount, 0) || 0;

  const getPhotoSrc = (photo: Photo) => {
    if (photo.demoImageUrl) return photo.demoImageUrl;
    if (photo.thumbnailKey) {
      return photo.thumbnailKey.startsWith('http') ? photo.thumbnailKey : `/uploads/${photo.thumbnailKey}`;
    }
    return null;
  };

  const getFullPhotoSrc = (photo: Photo) => {
    if (photo.demoImageUrl) return photo.demoImageUrl;
    if (photo.storageKey) {
      return photo.storageKey.startsWith('http') ? photo.storageKey : `/uploads/${photo.storageKey}`;
    }
    return null;
  };

  return (
    <>
      <Dialog open={open && selectedPhotoIndex === null} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto p-0" data-testid="dialog-vibes-album">
          <DialogTitle className="sr-only">{eventTitle}</DialogTitle>
          {!isDemo && isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading album...</p>
              </div>
            </div>
          ) : album && album.event ? (
            <div>
              {/* EVENT BANNER - clean image/gradient only, no overlays */}
              <div className={`relative w-full aspect-[21/9] md:aspect-[3/1] bg-gradient-to-br ${album.bannerGradient || 'from-orange-400 via-rose-400 to-pink-500'} overflow-hidden`}>
                {album.coverPhotoUrl ? (
                  <>
                    <img
                      src={album.coverPhotoUrl}
                      alt={album.event.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                    <div className="absolute bottom-3 left-4 sm:bottom-4 sm:left-6">
                      <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white drop-shadow-lg">
                        {album.event.title}
                      </h1>
                    </div>
                    <Badge className="absolute top-3 right-3 bg-black/60 text-white border-none text-xs">
                      {album.event.category}
                    </Badge>
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center text-white">
                      <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold drop-shadow-lg px-4">
                        {album.event.title}
                      </h1>
                    </div>
                    <Badge className="absolute top-3 right-3 bg-black/60 text-white border-none text-xs">
                      {album.event.category}
                    </Badge>
                  </div>
                )}
              </div>

              {/* ORGANIZER + EVENT DETAILS - responsive 2-column on md+ */}
              <div className="p-4 md:p-6">
                <div className="flex flex-col md:flex-row gap-6">
                  {/* LEFT: Event Info */}
                  <div className="flex-1 md:order-1 order-2">
                    <h2 className="text-xl sm:text-2xl font-bold mb-3">{album.event.title}</h2>
                    <div className="space-y-2 text-sm text-muted-foreground mb-4">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-orange-500" />
                        <span>{format(new Date(album.event.startDate), 'EEEE, MMMM d, yyyy')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-orange-500" />
                        <span>{album.event.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-orange-500" />
                        <span>{album.ratingCount || 0} attendees rated this event</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 mb-4">
                      <div className="flex items-center">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-4 w-4 ${
                              star <= (album.averageRating || 0)
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'fill-muted text-muted-foreground'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {album.averageRating ? album.averageRating.toFixed(1) : '—'} ({album.ratingCount || 0} ratings)
                      </span>
                    </div>

                    {/* Stats moved here from banner */}
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <div className="flex items-center gap-1.5">
                        <ImageIcon className="h-4 w-4 text-blue-500" />
                        <span className="font-medium">{album.photoCount}</span> photos
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Heart className="h-4 w-4 text-red-500" />
                        <span className="font-medium">{totalLikes}</span> likes
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Eye className="h-4 w-4 text-green-500" />
                        <span className="font-medium">{totalViews}</span> views
                      </div>
                    </div>
                  </div>

                  {/* RIGHT: Organizer Card */}
                  <div className="md:w-72 md:order-2 order-1">
                    <Card className="p-4 bg-gradient-to-r from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900">
                      <div className="flex items-center gap-4">
                        <Avatar className="h-20 w-20 shrink-0 border-2 border-orange-300">
                          {album.organizerImageUrl ? (
                            <AvatarImage src={album.organizerImageUrl} alt={album.event.organizer} />
                          ) : null}
                          <AvatarFallback className="bg-orange-200 text-orange-800 text-2xl font-bold">
                            {album.event.organizer.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-base truncate">{album.event.organizer}</h3>
                          <p className="text-xs text-muted-foreground mb-2">Event Organizer</p>
                          {album.event.businessId ? (
                            <Button
                              variant="outline"
                              size="sm"
                              className="w-full text-xs"
                              onClick={() => navigate(`/business/${album.event.businessId}`)}
                              data-testid="button-view-organizer-profile"
                            >
                              <ExternalLink className="h-3 w-3 mr-1" />
                              View Profile
                            </Button>
                          ) : (
                            <Badge variant="secondary" className="text-xs">
                              Host
                            </Badge>
                          )}
                        </div>
                      </div>
                    </Card>
                  </div>
                </div>

                {/* PHOTO GALLERY */}
                <div className="mt-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-semibold">
                      Photos ({album.photos.length})
                    </h3>
                    {canUpload && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowUploadForm(!showUploadForm)}
                        className="gap-1.5"
                      >
                        <Camera className="h-4 w-4" />
                        Add Photo
                      </Button>
                    )}
                  </div>

                  {showUploadForm && (
                    <Card className="p-4 mb-4 space-y-3 border-dashed border-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Upload a Photo</p>
                        <Badge variant="secondary" className="text-xs">
                          {remainingUploads} of {photoCountData?.max || 3} uploads remaining
                        </Badge>
                      </div>
                      
                      {uploadPreview ? (
                        <div className="relative">
                          <img src={uploadPreview} alt="Preview" className="w-full max-h-48 object-contain rounded-lg bg-muted" />
                          <Button
                            variant="ghost"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6 bg-black/50 hover:bg-black/70 text-white"
                            onClick={() => { setUploadFileState(null); setUploadPreview(null); }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                          <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                          <span className="text-sm text-muted-foreground">Click to select an image</span>
                          <span className="text-xs text-muted-foreground mt-1">Max 10MB</span>
                          <input type="file" className="hidden" accept="image/*" onChange={handleFileSelect} />
                        </label>
                      )}

                      <Input
                        placeholder="Add a caption (optional, max 50 chars)"
                        value={uploadCaption}
                        onChange={(e) => setUploadCaption(e.target.value.slice(0, 50))}
                        maxLength={50}
                      />
                      <p className="text-xs text-muted-foreground text-right">{uploadCaption.length}/50</p>

                      <div className="flex gap-2 justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setShowUploadForm(false); setUploadFileState(null); setUploadCaption(''); setUploadPreview(null); }}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          disabled={!uploadFileState || uploadMutation.isPending}
                          onClick={handleUploadSubmit}
                        >
                          {uploadMutation.isPending ? 'Uploading...' : 'Upload Photo'}
                        </Button>
                      </div>
                    </Card>
                  )}

                  {album.photos.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <p>No photos uploaded yet</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {album.photos.map((photo, index) => {
                        const photoSrc = getPhotoSrc(photo);
                        const gradient = DEMO_GRADIENTS[index % DEMO_GRADIENTS.length];
                        return (
                          <div
                            key={photo.id}
                            className="relative aspect-square cursor-pointer group overflow-hidden rounded-lg"
                            onClick={() => handlePhotoClick(index)}
                            data-testid={`photo-thumbnail-${photo.id}`}
                          >
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={photo.caption || 'Event photo'}
                                className="w-full h-full object-cover transition-transform group-hover:scale-110"
                              />
                            ) : (
                              <div className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                                <span className="text-white/80 text-xs text-center px-2 font-medium drop-shadow">
                                  {photo.caption || "Demo photo"}
                                </span>
                              </div>
                            )}
                            
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex flex-col justify-end p-2">
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity space-y-1">
                                {photo.uploader && (
                                  <p className="text-white text-[10px] truncate font-medium">
                                    {photo.uploader.fullName || photo.uploader.username}
                                  </p>
                                )}
                                <div className="flex gap-3 text-white text-xs">
                                  <div className="flex items-center gap-1">
                                    <Heart className="h-3 w-3" />
                                    {photo.likeCount}
                                  </div>
                                  <div className="flex items-center gap-1">
                                    <Eye className="h-3 w-3" />
                                    {photo.viewCount}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <p>Album not found</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* FULL SCREEN PHOTO VIEWER - caption and info below the photo */}
      {selectedPhoto && (
        <Dialog open={true} onOpenChange={handleClosePhotoViewer}>
          <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95 overflow-y-auto" data-testid="dialog-photo-viewer">
            <DialogTitle className="sr-only">Photo Viewer</DialogTitle>
            <div className="relative flex flex-col min-h-[60vh]">
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-4 right-4 z-50 text-white hover:bg-white/20"
                onClick={handleClosePhotoViewer}
                data-testid="button-close-photo-viewer"
              >
                <X className="h-6 w-6" />
              </Button>

              {/* Photo Display Area */}
              <div className="relative flex items-center justify-center p-4 pt-12 min-h-[50vh] md:min-h-[60vh]">
                {(() => {
                  const fullSrc = getFullPhotoSrc(selectedPhoto);
                  if (fullSrc) {
                    return (
                      <img
                        src={fullSrc}
                        alt={selectedPhoto.caption || 'Event photo'}
                        className="max-w-full max-h-[65vh] object-contain rounded-lg"
                      />
                    );
                  }
                  const gradient = DEMO_GRADIENTS[(selectedPhotoIndex ?? 0) % DEMO_GRADIENTS.length];
                  return (
                    <div className={`w-full max-w-2xl aspect-[4/3] rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                      <span className="text-white text-xl font-medium drop-shadow-lg text-center px-6">
                        {selectedPhoto.caption || "Demo photo"}
                      </span>
                    </div>
                  );
                })()}

                {/* Navigation Arrows */}
                {album && album.photos.length > 1 && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-10 w-10 sm:h-12 sm:w-12"
                      onClick={handlePreviousPhoto}
                      data-testid="button-previous-photo"
                    >
                      <ChevronLeft className="h-6 w-6 sm:h-8 sm:w-8" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-10 w-10 sm:h-12 sm:w-12"
                      onClick={handleNextPhoto}
                      data-testid="button-next-photo"
                    >
                      <ChevronRight className="h-6 w-6 sm:h-8 sm:w-8" />
                    </Button>
                  </>
                )}
              </div>

              {/* Caption and Info - BELOW the photo on a visible panel */}
              <div className="px-4 sm:px-6 pb-6 pt-3 max-w-2xl mx-auto w-full">
                <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 space-y-3 border border-white/20">
                  {selectedPhoto.caption && (
                    <p className="text-white text-base sm:text-lg font-semibold text-center drop-shadow-sm">
                      {selectedPhoto.caption}
                    </p>
                  )}

                  <div className="flex items-center justify-center gap-6 text-white text-sm font-medium">
                    <div className="flex items-center gap-1.5">
                      <Heart className="h-4 w-4 text-pink-400" />
                      <span>{selectedPhoto.likeCount} likes</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Eye className="h-4 w-4 text-blue-400" />
                      <span>{selectedPhoto.viewCount} views</span>
                    </div>
                    <div className="text-white/70 text-xs">
                      {selectedPhotoIndex !== null && album?.photos && 
                        `${selectedPhotoIndex + 1} of ${album.photos.length}`
                      }
                    </div>
                  </div>

                  {selectedPhoto.id >= 0 && (
                    <div className="flex items-center justify-center gap-3 pt-1">
                      <Button
                        size="sm"
                        onClick={() => likeMutation.mutate(selectedPhoto.id)}
                        disabled={likeMutation.isPending}
                        className="bg-pink-500 hover:bg-pink-600 text-white border-0 shadow-md"
                        data-testid={`button-like-photo-${selectedPhoto.id}`}
                      >
                        <Heart className="h-4 w-4 mr-1.5" />
                        Like
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => flagMutation.mutate({ photoId: selectedPhoto.id, reason: 'INAPPROPRIATE' })}
                        disabled={flagMutation.isPending}
                        className="bg-amber-500 hover:bg-amber-600 text-white border-0 shadow-md"
                        data-testid={`button-flag-photo-${selectedPhoto.id}`}
                      >
                        <Flag className="h-4 w-4 mr-1.5" />
                        Report
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => deleteMutation.mutate(selectedPhoto.id)}
                        disabled={deleteMutation.isPending}
                        className="bg-red-600 hover:bg-red-700 text-white border-0 shadow-md"
                        data-testid={`button-delete-photo-${selectedPhoto.id}`}
                      >
                        <Trash2 className="h-4 w-4 mr-1.5" />
                        Delete
                      </Button>
                    </div>
                  )}

                  {selectedPhoto.uploader ? (
                    <div className="flex items-center justify-center gap-2 pt-1">
                      <Avatar className="h-6 w-6 border-2 border-white/50">
                        {selectedPhoto.uploader.profilePhotoUrl && (
                          <AvatarImage src={selectedPhoto.uploader.profilePhotoUrl} alt={selectedPhoto.uploader.username} />
                        )}
                        <AvatarFallback className="text-[10px] bg-white/30 text-white font-bold">
                          {(selectedPhoto.uploader.fullName || selectedPhoto.uploader.username).charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm text-white font-medium">
                        {selectedPhoto.uploader.fullName || selectedPhoto.uploader.username}
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-white/60 text-center font-medium">
                      {!getFullPhotoSrc(selectedPhoto) ? "Demo content" : "Event Attendee"}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
