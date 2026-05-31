import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useLocation } from 'wouter';
import { 
  MapPin, Star, Navigation, ExternalLink,
  Compass, Waves, Trees, Building2, Camera, Mountain,
  Loader2, Send, ChevronLeft, ChevronRight, X, Image as ImageIcon, Video, Trash2, Plus, Lock
} from 'lucide-react';
import { cn } from '@/lib/utils';

const MAX_VIDEO_REVIEW_SECONDS = 10;
const MAX_REVIEW_MEDIA = 3;

interface UploadFileEntry {
  file: File;
  preview: string;
  status: 'pending' | 'uploading' | 'done' | 'error';
  error?: string;
  isVideo?: boolean;
  videoDuration?: number;
  trimStart?: number;
  trimmedBlob?: Blob;
}

const ATTRACTION_TYPES = ['BEACHES', 'PARKS', 'LOCAL_MONUMENTS', 'TOURISTIC_ATTRACTIONS'];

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
  createdAt: string;
}

interface TourListingReview {
  id: number;
  tourListingId: number;
  userId: number;
  rating: number;
  comment: string | null;
  mediaUrls: string[] | null;
  createdAt: string;
  user?: { firstName: string; lastName: string; profileImageUrl: string | null };
}

interface TourListingDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  listing: TourListing | null;
}

function isVideoUrl(url: string): boolean {
  const lower = url.toLowerCase().split('?')[0];
  return lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.ogg') || lower.endsWith('.mov') || lower.includes('/video/');
}

function PhotoGalleryViewer({ photos, initialIndex, open, onClose }: {
  photos: string[];
  initialIndex: number;
  open: boolean;
  onClose: () => void;
}) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (open) {
      setCurrentIndex(initialIndex);
    }
  }, [initialIndex, open]);

  const goNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev + 1) % photos.length);
  };

  const goPrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    setCurrentIndex((prev) => (prev - 1 + photos.length) % photos.length);
  };

  if (!open || photos.length === 0) return null;

  const currentIsVideo = isVideoUrl(photos[currentIndex]);

  const viewer = (
    <div 
      className="fixed inset-0 bg-black/95 flex items-center justify-center"
      style={{ zIndex: 9999 }}
      onClick={onClose}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 rounded-full p-2 transition-colors"
        style={{ zIndex: 10000 }}
      >
        <X className="h-6 w-6 text-white" />
      </button>

      <div className="absolute top-4 left-1/2 -translate-x-1/2" style={{ zIndex: 10000 }}>
        <span className="text-white/70 text-sm font-medium">
          {currentIndex + 1} / {photos.length}
        </span>
      </div>

      <div className="relative w-full h-full flex items-center justify-center px-16" onClick={(e) => e.stopPropagation()}>
        {photos.length > 1 && (
          <button
            onClick={goPrev}
            className="absolute left-2 sm:left-4 bg-white/10 hover:bg-white/20 rounded-full p-2 sm:p-3 transition-colors"
            style={{ zIndex: 10000 }}
          >
            <ChevronLeft className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
          </button>
        )}

        {currentIsVideo ? (
          <video
            key={photos[currentIndex]}
            src={photos[currentIndex]}
            controls
            autoPlay
            playsInline
            className="max-w-full max-h-[85vh] rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <img
            src={photos[currentIndex]}
            alt={`Photo ${currentIndex + 1}`}
            className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        )}

        {photos.length > 1 && (
          <button
            onClick={goNext}
            className="absolute right-2 sm:right-4 bg-white/10 hover:bg-white/20 rounded-full p-2 sm:p-3 transition-colors"
            style={{ zIndex: 10000 }}
          >
            <ChevronRight className="h-6 w-6 sm:h-8 sm:w-8 text-white" />
          </button>
        )}
      </div>

      {photos.length > 1 && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2" style={{ zIndex: 10000 }}>
          {photos.map((item, idx) => (
            <button
              key={idx}
              onClick={(e) => { e.stopPropagation(); setCurrentIndex(idx); }}
              className={cn(
                "w-14 h-10 rounded-md overflow-hidden border-2 transition-all flex items-center justify-center bg-black/40",
                idx === currentIndex 
                  ? "border-white scale-110 shadow-lg" 
                  : "border-white/30 opacity-60 hover:opacity-100"
              )}
            >
              {isVideoUrl(item) ? (
                <Video className="h-5 w-5 text-white" />
              ) : (
                <img src={item} alt="" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return createPortal(viewer, document.body);
}

function StarRating({ rating, size = 'md', interactive = false, onRate }: { 
  rating: number; 
  size?: 'sm' | 'md' | 'lg'; 
  interactive?: boolean;
  onRate?: (rating: number) => void;
}) {
  const sizeClass = size === 'sm' ? 'h-3.5 w-3.5' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';
  
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={cn(
            sizeClass,
            interactive && "cursor-pointer transition-transform hover:scale-110",
            star <= rating 
              ? "fill-yellow-400 text-yellow-400" 
              : "fill-transparent text-gray-300"
          )}
          onClick={() => interactive && onRate?.(star)}
        />
      ))}
    </div>
  );
}

function ReviewCard({ review, currentUserId, onDelete, onMediaClick }: { 
  review: TourListingReview; 
  currentUserId?: number; 
  onDelete?: (id: number) => void;
  onMediaClick?: (urls: string[], index: number) => void;
}) {
  const displayName = review.user 
    ? `${review.user.firstName || ''} ${review.user.lastName || ''}`.trim() || 'User'
    : 'User';
  const initial = displayName.charAt(0).toUpperCase();
  const timeAgo = getTimeAgo(review.createdAt);
  const canDelete = currentUserId != null && currentUserId === review.userId;
  const media = review.mediaUrls ?? [];
  
  return (
    <div className="w-full p-3 rounded-xl bg-muted/50 border border-border space-y-2">
      <div className="flex items-center gap-2">
        {review.user?.profileImageUrl ? (
          <img 
            src={review.user.profileImageUrl} 
            alt={displayName}
            className="w-8 h-8 rounded-full object-cover border border-border flex-shrink-0"
          />
        ) : (
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary border border-border flex-shrink-0">
            {initial}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{displayName}</p>
          <p className="text-[10px] text-muted-foreground">{timeAgo}</p>
        </div>
        {canDelete && onDelete && (
          <button
            onClick={() => onDelete(review.id)}
            className="flex-shrink-0 p-1 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
            title="Delete review"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <StarRating rating={review.rating} size="sm" />
      {review.comment && (
        <p className="text-xs text-muted-foreground">{review.comment}</p>
      )}
      {media.length > 0 && (
        <div className={cn("grid gap-1", media.length === 1 ? "grid-cols-1" : media.length === 2 ? "grid-cols-2" : "grid-cols-3")}>
          {media.map((url, idx) => (
            isVideoUrl(url) ? (
              <video
                key={idx}
                src={url}
                controls
                playsInline
                className="w-full rounded-md object-cover max-h-36 bg-black"
                onClick={(e) => e.stopPropagation()}
              />
            ) : (
              <button
                key={idx}
                onClick={() => onMediaClick?.(media, idx)}
                className="w-full aspect-square rounded-md overflow-hidden bg-muted hover:opacity-90 transition-opacity"
              >
                <img src={url} alt="" className="w-full h-full object-cover" />
              </button>
            )
          ))}
        </div>
      )}
    </div>
  );
}

function VideoTrimThumbnail({ entry, idx, onTrimChange, onRemove }: {
  entry: UploadFileEntry;
  idx: number;
  onTrimChange: (idx: number, val: number) => void;
  onRemove: (idx: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const needsTrim = (entry.videoDuration ?? 0) > MAX_VIDEO_REVIEW_SECONDS;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !needsTrim) return;
    const seek = () => { video.currentTime = entry.trimStart ?? 0; };
    if (video.readyState >= 1) seek();
    else video.addEventListener('loadedmetadata', seek, { once: true });
  }, [entry.trimStart, needsTrim]);

  const durationLabel = entry.videoDuration !== undefined
    ? `${Math.round(entry.videoDuration)}s`
    : null;

  return (
    <div className={cn(
      "relative rounded-lg overflow-hidden border border-border bg-muted flex-shrink-0",
      needsTrim ? "w-32 h-28" : "w-20 h-20"
    )}>
      <video
        ref={videoRef}
        src={entry.preview}
        className="w-full h-full object-cover"
        muted
        playsInline
      />
      {/* Duration badge — always shown for videos */}
      {durationLabel && !needsTrim && (
        <span className="absolute bottom-1 left-1 text-[9px] bg-black/60 text-white rounded px-1 py-0.5 leading-none">
          {durationLabel}
        </span>
      )}
      {/* Trim controls for long videos */}
      {needsTrim && (
        <div className="absolute bottom-0 left-0 right-0 bg-black/75 px-1.5 py-1 space-y-0.5">
          <p className="text-[9px] text-yellow-300 leading-tight">
            {durationLabel} — trim to {MAX_VIDEO_REVIEW_SECONDS}s
          </p>
          <input
            type="range"
            min={0}
            max={Math.max(0, (entry.videoDuration ?? MAX_VIDEO_REVIEW_SECONDS) - MAX_VIDEO_REVIEW_SECONDS)}
            step={0.1}
            value={entry.trimStart ?? 0}
            onChange={(e) => onTrimChange(idx, parseFloat(e.target.value))}
            className="w-full h-1.5 accent-yellow-400"
          />
          <p className="text-[9px] text-white/70 leading-tight">
            start: {(entry.trimStart ?? 0).toFixed(1)}s
          </p>
        </div>
      )}
      <button
        onClick={() => onRemove(idx)}
        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 flex items-center justify-center hover:bg-destructive transition-colors"
      >
        <X className="h-2.5 w-2.5 text-white" />
      </button>
    </div>
  );
}

function getTimeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

export function TourListingDetailModal({ open, onOpenChange, listing }: TourListingDetailModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [newRating, setNewRating] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [showGallery, setShowGallery] = useState(false);
  const [galleryStartIndex, setGalleryStartIndex] = useState(0);
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);

  // Review media upload state
  const [uploadFiles, setUploadFiles] = useState<UploadFileEntry[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const revokeAllPreviews = useCallback((files: UploadFileEntry[]) => {
    files.forEach(f => URL.revokeObjectURL(f.preview));
  }, []);

  useEffect(() => {
    if (!open) {
      setShowGallery(false);
      setGalleryStartIndex(0);
      setGalleryPhotos([]);
      revokeAllPreviews(uploadFiles);
      setUploadFiles([]);
      setNewRating(0);
      setNewComment('');
    }
  }, [open, listing?.id]);

  const isAttraction = listing ? ATTRACTION_TYPES.includes(listing.listingType) : false;
  const isTour = !isAttraction;
  const isConsumer = user?.role === 'CUSTOMER' || (user?.role as string) === 'CONSUMER';
  const IconComponent = listing ? (LISTING_TYPE_ICONS[listing.listingType] || Compass) : Compass;
  const typeLabel = listing ? (LISTING_TYPE_LABELS[listing.listingType] || listing.listingType) : '';

  const allPhotos = listing ? getListingPhotos(listing) : [];

  const { data: reviews = [], isLoading: loadingReviews } = useQuery<TourListingReview[]>({
    queryKey: ['/api/tour-listings', listing?.id, 'reviews'],
    queryFn: async () => {
      if (!listing || listing.id < 0) return [];
      const res = await fetch(`/api/tour-listings/${listing.id}/reviews`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open && !!listing && listing.id > 0,
  });

  const trimVideoClip = (entry: UploadFileEntry): Promise<Blob> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(entry.file);
      video.muted = true;
      video.preload = 'auto';
      const trimStart = entry.trimStart ?? 0;
      const duration = Math.min(MAX_VIDEO_REVIEW_SECONDS, (entry.videoDuration ?? MAX_VIDEO_REVIEW_SECONDS) - trimStart);
      video.oncanplaythrough = () => {
        const videoWithCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream };
        const stream = videoWithCapture.captureStream ? videoWithCapture.captureStream() : null;
        if (!stream) { URL.revokeObjectURL(video.src); resolve(entry.file); return; }
        let recorder: MediaRecorder;
        try {
          const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8') ? 'video/webm;codecs=vp8'
            : MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '';
          recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
        } catch { URL.revokeObjectURL(video.src); resolve(entry.file); return; }
        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = () => { URL.revokeObjectURL(video.src); resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' })); };
        recorder.onerror = () => { URL.revokeObjectURL(video.src); resolve(entry.file); };
        video.currentTime = trimStart;
        video.onseeked = () => {
          video.play().catch(() => {});
          try { recorder.start(); } catch { URL.revokeObjectURL(video.src); resolve(entry.file); return; }
          setTimeout(() => { try { recorder.stop(); } catch {} video.pause(); }, duration * 1000);
        };
      };
      video.onerror = () => { URL.revokeObjectURL(video.src); resolve(entry.file); };
      video.load();
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const remaining = MAX_REVIEW_MEDIA - uploadFiles.length;
    if (remaining <= 0) {
      toast({ title: 'Max 3 media files', description: 'Remove a file before adding more.', variant: 'destructive' });
      if (e.target) e.target.value = '';
      return;
    }
    const errors: string[] = [];
    const pendingEntries: Array<Promise<UploadFileEntry | null>> = [];
    let added = 0;
    let limitSkipped = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isImage && !isVideo) { errors.push(`${file.name} is not supported`); continue; }
      if (isImage && file.size > 10 * 1024 * 1024) { errors.push(`${file.name} exceeds 10 MB`); continue; }
      if (isVideo && file.size > 50 * 1024 * 1024) { errors.push(`${file.name} exceeds 50 MB`); continue; }
      if (added >= remaining) { limitSkipped++; continue; }
      added++;
      const preview = URL.createObjectURL(file);
      if (isVideo) {
        const p = new Promise<UploadFileEntry | null>((resolve) => {
          const vid = document.createElement('video');
          vid.preload = 'metadata';
          const probe = URL.createObjectURL(file);
          vid.onloadedmetadata = () => { URL.revokeObjectURL(probe); resolve({ file, preview, status: 'pending', isVideo: true, videoDuration: vid.duration, trimStart: 0 }); };
          vid.onerror = () => { URL.revokeObjectURL(probe); URL.revokeObjectURL(preview); errors.push(`${file.name} could not be read`); resolve(null); };
          vid.src = probe;
        });
        pendingEntries.push(p);
      } else {
        pendingEntries.push(Promise.resolve({ file, preview, status: 'pending' as const }));
      }
    }
    Promise.all(pendingEntries).then((entries) => {
      const valid = entries.filter((e): e is UploadFileEntry => e !== null);
      const allErrors = [...errors];
      if (limitSkipped > 0) allErrors.push(`${limitSkipped} file${limitSkipped !== 1 ? 's' : ''} not added — max ${MAX_REVIEW_MEDIA} media per review`);
      if (allErrors.length > 0) toast({ title: 'Some files skipped', description: allErrors.join('. '), variant: 'destructive' });
      if (valid.length > 0) setUploadFiles(prev => [...prev, ...valid]);
    });
    if (e.target) e.target.value = '';
  };

  const removeUploadFile = (index: number) => {
    setUploadFiles(prev => { const updated = [...prev]; URL.revokeObjectURL(updated[index].preview); updated.splice(index, 1); return updated; });
  };

  const submitReviewMutation = useMutation({
    mutationFn: async (data: { rating: number; comment: string }) => {
      if (uploadFiles.length > 0) {
        const formData = new FormData();
        formData.append('rating', String(data.rating));
        formData.append('comment', data.comment);
        for (const entry of uploadFiles) {
          let blob: Blob = entry.file;
          if (entry.isVideo && entry.videoDuration && entry.videoDuration > MAX_VIDEO_REVIEW_SECONDS) {
            blob = await trimVideoClip(entry);
          }
          const ext = entry.isVideo ? 'webm' : entry.file.name.split('.').pop() || 'jpg';
          formData.append('media', blob, `review-media-${Date.now()}.${ext}`);
        }
        const res = await fetch(`/api/tour-listings/${listing!.id}/reviews`, { method: 'POST', body: formData, credentials: 'include' });
        if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || 'Failed to submit review'); }
        return res.json();
      }
      const res = await apiRequest('POST', `/api/tour-listings/${listing!.id}/reviews`, data);
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err.message || 'Failed to submit review'); }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Review submitted', description: 'Thank you for your review!' });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings', listing?.id, 'reviews'] });
      setNewRating(0);
      setNewComment('');
      revokeAllPreviews(uploadFiles);
      setUploadFiles([]);
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: number) => {
      const res = await apiRequest('DELETE', `/api/tour-listings/${listing!.id}/reviews/${reviewId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to delete review');
      }
    },
    onSuccess: () => {
      toast({ title: 'Review deleted' });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings', listing?.id, 'reviews'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    },
  });

  if (!listing) return null;

  const avgRating = reviews.length > 0 
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length 
    : 0;

  const handleOpenGoogleMaps = () => {
    if (listing.locationLat && listing.locationLng) {
      window.open(`https://www.google.com/maps?q=${listing.locationLat},${listing.locationLng}`, '_blank');
    } else if (listing.location) {
      window.open(`https://www.google.com/maps/search/${encodeURIComponent(listing.location + ', Bonaire')}`, '_blank');
    }
  };

  const handleVisitPage = () => {
    if (listing.linkedBusinessId) {
      onOpenChange(false);
      setLocation(`/business/${listing.linkedBusinessId}`);
    }
  };

  const handleSubmitReview = () => {
    if (newRating === 0) {
      toast({ title: 'Rating required', description: 'Please select a star rating', variant: 'destructive' });
      return;
    }
    submitReviewMutation.mutate({ rating: newRating, comment: newComment.trim() });
  };

  const handlePhotoClick = (index: number = 0) => {
    if (allPhotos.length > 0) {
      setGalleryPhotos(allPhotos);
      setGalleryStartIndex(index);
      setShowGallery(true);
    }
  };

  const handleReviewMediaClick = (urls: string[], index: number) => {
    setGalleryPhotos(urls);
    setGalleryStartIndex(index);
    setShowGallery(true);
  };

  const alreadyReviewed = reviews.some(r => r.userId === user?.id);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg p-0 overflow-hidden max-h-[90vh] overflow-y-auto border-[3.5px] rounded-xl"
          style={{
            borderImage: 'linear-gradient(135deg, #f59e0b, #ef4444, #8b5cf6, #3b82f6, #10b981) 1',
            borderStyle: 'solid',
          }}
        >
          <DialogTitle className="sr-only">{listing.title}</DialogTitle>
          <div
            className={cn("relative group", allPhotos.length > 0 && !isVideoUrl(allPhotos[0]) && "cursor-pointer")}
            onClick={() => {
              if (allPhotos.length > 0 && !isVideoUrl(allPhotos[0])) handlePhotoClick(0);
            }}
          >
            {allPhotos.length > 0 ? (
              isVideoUrl(allPhotos[0]) ? (
                <div className="w-full h-56 bg-black">
                  <video
                    src={allPhotos[0]}
                    controls
                    playsInline
                    className="w-full h-full object-contain"
                    onClick={(e) => e.stopPropagation()}
                  />
                </div>
              ) : (
                <img 
                  src={allPhotos[0]} 
                  alt={listing.title}
                  className="w-full h-56 object-cover"
                />
              )
            ) : listing.thumbnail ? (
              <img 
                src={listing.thumbnail} 
                alt={listing.title}
                className="w-full h-56 object-cover"
              />
            ) : (
              <div className="w-full h-56 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                <IconComponent className="h-16 w-16 text-primary/30" />
              </div>
            )}
            
            {allPhotos.length > 0 && !isVideoUrl(allPhotos[0]) && (
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 rounded-full px-3 py-1.5 flex items-center gap-1.5">
                  <ImageIcon className="h-4 w-4 text-white" />
                  <span className="text-white text-sm font-medium">
                    {allPhotos.length > 1 ? `View ${allPhotos.length} items` : 'View media'}
                  </span>
                </div>
              </div>
            )}

            <Badge 
              variant="secondary" 
              className="absolute top-3 left-3 bg-background/90 backdrop-blur-sm shadow-md"
            >
              <IconComponent className="h-3.5 w-3.5 mr-1" />
              {typeLabel}
            </Badge>

            {allPhotos.length > 1 && (
              <div className="absolute bottom-3 right-3 flex gap-1">
                {allPhotos.slice(0, 7).map((_, idx) => (
                  <div
                    key={idx}
                    className="w-2 h-2 rounded-full bg-white/80 shadow-sm"
                  />
                ))}
              </div>
            )}
          </div>

          {allPhotos.length > 1 && (
            <div className="flex gap-2 px-5 -mt-1 overflow-x-auto pb-1">
              {allPhotos.slice(1, 7).map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => handlePhotoClick(idx + 1)}
                  className="w-16 h-12 rounded-md overflow-hidden border border-border hover:border-primary transition-colors flex-shrink-0 bg-muted flex items-center justify-center"
                >
                  {isVideoUrl(item) ? (
                    <Video className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <img src={item} alt="" className="w-full h-full object-cover" />
                  )}
                </button>
              ))}
            </div>
          )}

          <div className="p-5 space-y-4">
            <div>
              <h2 className="text-xl font-bold text-foreground">{listing.title}</h2>
              {listing.location && (
                <div className="flex items-center gap-1.5 mt-1 text-muted-foreground">
                  <MapPin className="h-4 w-4 flex-shrink-0" />
                  <span className="text-sm">{listing.location}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <StarRating rating={Math.round(avgRating)} />
              <span className="text-sm text-muted-foreground">
                {avgRating > 0 ? `${avgRating.toFixed(1)}` : 'No ratings yet'}
                {reviews.length > 0 && ` (${reviews.length} review${reviews.length !== 1 ? 's' : ''})`}
              </span>
            </div>

            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {listing.description}
            </p>

            <div className="flex gap-2">
              {isAttraction && (listing.location || listing.locationLat) && (
                <Button 
                  onClick={handleOpenGoogleMaps}
                  className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-white"
                >
                  <Navigation className="h-4 w-4 mr-2" />
                  Location
                </Button>
              )}
              {isTour && listing.linkedBusinessId && (
                <Button 
                  onClick={handleVisitPage}
                  className="flex-1 bg-gradient-to-r from-purple-500 to-purple-600 hover:from-purple-600 hover:to-purple-700 text-white"
                >
                  <ExternalLink className="h-4 w-4 mr-2" />
                  Visit Page
                </Button>
              )}
            </div>

            <div className="border-t pt-4 space-y-3">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Star className="h-4 w-4 text-yellow-400 fill-yellow-400" />
                Reviews
              </h3>

              {listing.id > 0 && user && isConsumer && !alreadyReviewed && (
                <div className="p-3 rounded-xl bg-muted/50 border border-border space-y-3">
                  <p className="text-sm font-medium">Write a Review</p>
                  <StarRating rating={newRating} interactive onRate={setNewRating} />
                  <Textarea
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    placeholder="Share your experience..."
                    rows={2}
                    maxLength={500}
                    className="text-sm"
                  />

                  {/* Media upload strip */}
                  {uploadFiles.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {uploadFiles.map((entry, idx) => (
                        entry.isVideo ? (
                          <VideoTrimThumbnail
                            key={idx}
                            entry={entry}
                            idx={idx}
                            onTrimChange={(i, val) => setUploadFiles(prev => prev.map((f, fi) => fi === i ? { ...f, trimStart: val } : f))}
                            onRemove={removeUploadFile}
                          />
                        ) : (
                          <div key={idx} className="relative w-20 h-20 rounded-lg overflow-hidden border border-border bg-muted flex-shrink-0">
                            <img src={entry.preview} alt="" className="w-full h-full object-cover" />
                            <button
                              onClick={() => removeUploadFile(idx)}
                              className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/70 flex items-center justify-center hover:bg-destructive transition-colors"
                            >
                              <X className="h-2.5 w-2.5 text-white" />
                            </button>
                          </div>
                        )
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    {uploadFiles.length < MAX_REVIEW_MEDIA ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5 mr-1" />
                        Add Photos / Videos
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled
                        title="Maximum 3 media files per review"
                        className="flex-shrink-0 opacity-50 cursor-not-allowed"
                      >
                        <Lock className="h-3.5 w-3.5 mr-1" />
                        Max 3 media
                      </Button>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,video/*"
                      multiple
                      className="hidden"
                      onChange={handleFileSelect}
                    />
                    <Button 
                      size="sm" 
                      onClick={handleSubmitReview}
                      disabled={submitReviewMutation.isPending || newRating === 0}
                      className="flex-1"
                    >
                      {submitReviewMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Submit Review
                    </Button>
                  </div>
                </div>
              )}

              {listing.id > 0 && user && isConsumer && alreadyReviewed && (
                <p className="text-xs text-muted-foreground italic">You've already reviewed this listing.</p>
              )}

              {!user && listing.id > 0 && (
                <p className="text-xs text-muted-foreground italic">Log in to write a review.</p>
              )}

              {loadingReviews ? (
                <div className="flex justify-center py-4">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : reviews.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-3">No reviews yet. Be the first!</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {reviews.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      currentUserId={user?.id}
                      onDelete={(id) => deleteReviewMutation.mutate(id)}
                      onMediaClick={handleReviewMediaClick}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PhotoGalleryViewer
        photos={galleryPhotos}
        initialIndex={galleryStartIndex}
        open={showGallery}
        onClose={() => setShowGallery(false)}
      />
    </>
  );
}

function getListingPhotos(listing: TourListing): string[] {
  const photos: string[] = [];
  if (listing.photos && Array.isArray(listing.photos)) {
    photos.push(...listing.photos.filter(p => p && p.trim()));
  }
  if (photos.length === 0 && listing.thumbnail) {
    photos.push(listing.thumbnail);
  }
  if (listing.videoUrl && listing.videoUrl.trim()) {
    photos.push(listing.videoUrl.trim());
  }
  return photos.slice(0, 8);
}