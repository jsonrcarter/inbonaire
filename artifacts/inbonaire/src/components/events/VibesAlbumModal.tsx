import { useState, useEffect, useCallback, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { getEventCategoryLabel } from "@shared/constants";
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
  Upload,
  AlertCircle,
  Play,
  Film,
  Pencil,
  Edit2,
  Check,
  Lock,
} from "lucide-react";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { parseContentViolationError } from "@/lib/content-moderation";
import { ReportCommentDialog } from "@/components/reviews/ReportCommentDialog";
import { EditHistoryDialog } from "@/components/reviews/EditHistoryDialog";

interface VibesAlbumModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  albumId: number;
  eventTitle: string;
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
  flaggedCount: number;
  liked?: boolean;
  isEdited?: boolean;
  lastEditedAt?: string;
  createdAt: string;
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
    endDate?: string | null;
    location: string;
    category: string;
    organizer: string;
    businessId?: number;
  };
  photos: Photo[];
}

const PHOTO_GRADIENTS = [
  "from-orange-300 to-rose-300 dark:from-orange-800 dark:to-rose-800",
  "from-blue-300 to-purple-300 dark:from-blue-800 dark:to-purple-800",
  "from-emerald-300 to-teal-300 dark:from-emerald-800 dark:to-teal-800",
  "from-amber-300 to-yellow-200 dark:from-amber-800 dark:to-yellow-700",
  "from-pink-300 to-fuchsia-300 dark:from-pink-800 dark:to-fuchsia-800",
];


const MAX_VIDEO_CLIP_SECONDS = 15;
const MAX_VIDEO_SIZE_BYTES = 50 * 1024 * 1024;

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

export function VibesAlbumModal({ open, onOpenChange, albumId, eventTitle }: VibesAlbumModalProps) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [uploadFiles, setUploadFiles] = useState<UploadFileEntry[]>([]);
  const [uploadCaption, setUploadCaption] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();

  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportPhotoId, setReportPhotoId] = useState<number | null>(null);
  const [editingCaptionId, setEditingCaptionId] = useState<number | null>(null);
  const [editCaptionText, setEditCaptionText] = useState('');
  const [historyPhotoId, setHistoryPhotoId] = useState<number | null>(null);
  const [hoverRating, setHoverRating] = useState(0);

  const touchStartXRef = useRef<number | null>(null);

  // Reset state when modal closes
  useEffect(() => {
    if (!open) {
      setSelectedPhotoIndex(null);
      setShowUploadForm(false);
      setReportDialogOpen(false);
      setEditingCaptionId(null);
      setHistoryPhotoId(null);
    }
  }, [open]);

  // Block browser screen-share API while the modal is open.
  // OS-level screenshots (PrtScn, Cmd+Shift+3) cannot be blocked on the web,
  // but this prevents browser-based screen-capture tools from capturing the modal.
  useEffect(() => {
    if (!open) return;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices) return;
    const orig = navigator.mediaDevices.getDisplayMedia?.bind(navigator.mediaDevices);
    if (!orig) return;
    navigator.mediaDevices.getDisplayMedia = () =>
      Promise.reject(new DOMException('Screen capture is disabled in Vibes.', 'NotAllowedError'));
    return () => {
      navigator.mediaDevices.getDisplayMedia = orig;
    };
  }, [open]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(delta) < 50) return;
    if (delta > 0) handlePreviousPhoto();
    else handleNextPhoto();
  };

  const revokeAllPreviews = useCallback((files: UploadFileEntry[]) => {
    files.forEach(f => URL.revokeObjectURL(f.preview));
  }, []);

  useEffect(() => {
    return () => {
      revokeAllPreviews(uploadFiles);
    };
  }, []);

  const { data: album, isLoading, isError } = useQuery<AlbumDetails>({
    queryKey: ['/api/vibes', albumId],
    queryFn: async () => {
      const res = await fetch(`/api/vibes/${albumId}`, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      return res.json();
    },
    enabled: open,
  });

  // Keyboard navigation — placed after useQuery so `album` is in scope in the dependency array
  useEffect(() => {
    if (selectedPhotoIndex === null) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePreviousPhoto();
      else if (e.key === 'ArrowRight') handleNextPhoto();
      else if (e.key === 'Escape') handleClosePhotoViewer();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPhotoIndex, album?.photos.length]);

  // Photo-count query: only run when user is logged in; treat 401 as null (no upload permission)
  const { data: photoCountData } = useQuery<{ count: number; max: number; isHostBusiness?: boolean; isAttendee?: boolean; canUpload?: boolean } | null>({
    queryKey: ['/api/vibes', albumId, 'my-photo-count'],
    queryFn: async () => {
      const res = await fetch(`/api/vibes/${albumId}/my-photo-count`, { credentials: 'include' });
      if (res.status === 401) return null;
      if (!res.ok) return null;
      return res.json();
    },
    enabled: open && !!user,
  });

  const isUnlimited = photoCountData ? photoCountData.max >= 999999 : false;
  const isHostBusiness = photoCountData?.isHostBusiness === true;
  const hasUploadPermission = photoCountData?.canUpload === true;

  const eventId = album?.event?.id;
  const eventEnded = album?.event?.endDate
    ? new Date(album.event.endDate) <= new Date()
    : false;

  const { data: myRatingData, refetch: refetchMyRating } = useQuery<{ rating: number | null }>({
    queryKey: ['/api/events', eventId, 'my-rating'],
    queryFn: async () => {
      const res = await fetch(`/api/events/${eventId}/my-rating`, { credentials: 'include' });
      if (!res.ok) return { rating: null };
      return res.json();
    },
    enabled: open && !!user && !!eventId,
    staleTime: 30000,
  });

  const rateEventMutation = useMutation({
    mutationFn: async (rating: number) => {
      const res = await apiRequest('POST', `/api/events/${eventId}/rate`, { rating });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to submit rating');
      }
      return res.json() as Promise<{ rating: number; averageRating: number; ratingCount: number }>;
    },
    onSuccess: (data) => {
      toast({ title: "Rating submitted!", description: `You rated this event ${data.rating}/5 stars.` });
      refetchMyRating();
      queryClient.setQueryData<AlbumDetails>(['/api/vibes', albumId], (old) => {
        if (!old) return old;
        return { ...old, averageRating: data.averageRating, ratingCount: data.ratingCount };
      });
    },
    onError: (err: Error) => {
      toast({ title: "Could not submit rating", description: err.message, variant: "destructive" });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const IMAGE_MAX_SIZE = 10 * 1024 * 1024;
    const errors: string[] = [];
    const pendingEntries: Array<Promise<UploadFileEntry | null>> = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');

      if (!isImage && !isVideo) {
        errors.push(`${file.name} is not a supported file type`);
        continue;
      }

      if (isImage && file.size > IMAGE_MAX_SIZE) {
        errors.push(`${file.name} is too large (max 10 MB for images)`);
        continue;
      }

      if (isVideo && file.size > MAX_VIDEO_SIZE_BYTES) {
        errors.push(`${file.name} is too large (max 50 MB for videos)`);
        continue;
      }

      const preview = URL.createObjectURL(file);

      if (isVideo) {
        const entryPromise = new Promise<UploadFileEntry | null>((resolve) => {
          const videoEl = document.createElement('video');
          videoEl.preload = 'metadata';
          const probeUrl = URL.createObjectURL(file);
          videoEl.onloadedmetadata = () => {
            const duration = videoEl.duration;
            URL.revokeObjectURL(probeUrl);
            resolve({
              file,
              preview,
              status: 'pending',
              isVideo: true,
              videoDuration: duration,
              trimStart: 0,
            });
          };
          videoEl.onerror = () => {
            URL.revokeObjectURL(probeUrl);
            URL.revokeObjectURL(preview);
            errors.push(`${file.name} could not be read as a video`);
            resolve(null);
          };
          videoEl.src = probeUrl;
        });
        pendingEntries.push(entryPromise);
      } else {
        pendingEntries.push(Promise.resolve({ file, preview, status: 'pending' as const }));
      }
    }

    Promise.all(pendingEntries).then((entries) => {
      const valid = entries.filter((e): e is UploadFileEntry => e !== null);
      if (errors.length > 0) {
        toast({ title: "Some files skipped", description: errors.join('. '), variant: "destructive" });
      }
      if (valid.length > 0) {
        setUploadFiles(prev => [...prev, ...valid]);
      }
    });

    if (e.target) e.target.value = '';
  };

  const removeFile = (index: number) => {
    setUploadFiles(prev => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const trimVideoClip = (entry: UploadFileEntry): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(entry.file);
      video.muted = true;
      video.preload = 'auto';

      const trimStart = entry.trimStart ?? 0;
      const duration = Math.min(MAX_VIDEO_CLIP_SECONDS, (entry.videoDuration ?? MAX_VIDEO_CLIP_SECONDS) - trimStart);

      video.oncanplaythrough = () => {
        const videoWithCapture = video as HTMLVideoElement & { captureStream?: () => MediaStream };
        const stream = videoWithCapture.captureStream ? videoWithCapture.captureStream() : null;
        if (!stream) {
          URL.revokeObjectURL(video.src);
          resolve(entry.file);
          return;
        }

        let recorder: MediaRecorder;
        try {
          const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
            ? 'video/webm;codecs=vp8'
            : MediaRecorder.isTypeSupported('video/webm')
              ? 'video/webm'
              : '';
          recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
        } catch {
          URL.revokeObjectURL(video.src);
          resolve(entry.file);
          return;
        }

        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
        recorder.onstop = () => {
          URL.revokeObjectURL(video.src);
          resolve(new Blob(chunks, { type: recorder.mimeType || 'video/webm' }));
        };
        recorder.onerror = () => {
          URL.revokeObjectURL(video.src);
          resolve(entry.file);
        };

        video.currentTime = trimStart;
        video.onseeked = () => {
          video.play().catch(() => {});
          try {
            recorder.start();
          } catch {
            URL.revokeObjectURL(video.src);
            resolve(entry.file);
            return;
          }
          setTimeout(() => {
            try { recorder.stop(); } catch { }
            video.pause();
          }, duration * 1000);
        };
      };

      video.onerror = () => {
        URL.revokeObjectURL(video.src);
        resolve(entry.file);
      };

      video.load();
    });
  };

  const handleUploadSubmit = async () => {
    const pendingFiles = uploadFiles.filter(f => f.status === 'pending');
    if (pendingFiles.length === 0) return;

    setIsUploading(true);
    setUploadFiles(prev => prev.map(f => f.status === 'pending' ? { ...f, status: 'uploading' as const } : f));

    try {
      const formData = new FormData();
      const pendingIndices: number[] = [];
      const trimmingUnsupported = !window.MediaRecorder || !(document.createElement('video') as HTMLVideoElement & { captureStream?: unknown }).captureStream;
      for (let idx = 0; idx < uploadFiles.length; idx++) {
        const entry = uploadFiles[idx];
        if (entry.status === 'pending' || entry.status === 'uploading') {
          if (entry.isVideo && entry.videoDuration && entry.videoDuration > MAX_VIDEO_CLIP_SECONDS) {
            if (trimmingUnsupported) {
              setUploadFiles(prev => prev.map((f, i) => {
                if (i === idx) return { ...f, status: 'error' as const, error: 'Trim your video to 15 seconds or less in your camera app, then upload.' };
                if (f.status === 'uploading') return { ...f, status: 'pending' as const };
                return f;
              }));
              setIsUploading(false);
              toast({ title: "Video too long", description: "Trim your video to 15 seconds or less in your camera app, then upload.", variant: "destructive" });
              return;
            }
            const trimmedBlob = await trimVideoClip(entry);
            const isUntrimmed = trimmedBlob === entry.file;
            if (isUntrimmed) {
              setUploadFiles(prev => prev.map((f, i) => {
                if (i === idx) return { ...f, status: 'error' as const, error: 'Video trimming failed. Please trim the video to 15s before uploading.' };
                if (f.status === 'uploading') return { ...f, status: 'pending' as const };
                return f;
              }));
              setIsUploading(false);
              toast({ title: "Trim failed", description: "Could not trim this video. Please trim it to 15 seconds or less before uploading.", variant: "destructive" });
              return;
            }
            const ext = entry.file.name.endsWith('.webm') ? '' : '.webm';
            const trimmedFile = new File([trimmedBlob], entry.file.name + ext, { type: trimmedBlob.type || 'video/webm' });
            formData.append('photo', trimmedFile);
          } else {
            formData.append('photo', entry.file);
          }
          pendingIndices.push(idx);
        }
      }
      if (uploadCaption) formData.append('caption', uploadCaption);

      const res = await fetch(`/api/vibes/${albumId}/photos`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      const data = await res.json();

      if (!res.ok && !data.results) {
        throw new Error(data.message || 'Upload failed');
      }

      if (pendingIndices.length === 1) {
        setUploadFiles(prev => {
          const updated = [...prev];
          updated[pendingIndices[0]] = { ...updated[pendingIndices[0]], status: 'done' };
          return updated;
        });
      } else if (data.results) {
        setUploadFiles(prev => {
          const updated = [...prev];
          data.results.forEach((result: { success: boolean; error?: string }, i: number) => {
            const idx = pendingIndices[i];
            if (idx !== undefined) {
              updated[idx] = {
                ...updated[idx],
                status: result.success ? 'done' : 'error',
                error: result.success ? undefined : result.error,
              };
            }
          });
          return updated;
        });
      }

      const successCount = pendingIndices.length === 1 ? 1 :
        (data.results?.filter((r: { success: boolean }) => r.success).length || 0);
      const failCount = pendingIndices.length === 1 ? 0 :
        (data.results?.filter((r: { success: boolean }) => !r.success).length || 0);

      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId, 'my-photo-count'] });

      if (successCount > 0 && failCount === 0) {
        toast({ title: `${successCount} file(s) uploaded!`, description: "Your media has been added to the album" });
        setShowUploadForm(false);
        revokeAllPreviews(uploadFiles);
        setUploadFiles([]);
        setUploadCaption('');
      } else if (successCount > 0 && failCount > 0) {
        toast({ title: `${successCount} uploaded, ${failCount} failed`, description: "Some files could not be uploaded", variant: "destructive" });
      } else {
        toast({ title: "Upload failed", description: "No files could be uploaded", variant: "destructive" });
      }
    } catch (error: unknown) {
      const cv = parseContentViolationError(error);
      const msg = error instanceof Error ? error.message : 'Upload failed';
      setUploadFiles(prev => prev.map(f =>
        f.status === 'uploading' ? { ...f, status: 'error' as const, error: cv.isContentViolation ? cv.message : msg } : f
      ));
      toast({ title: cv.isContentViolation ? "Content not allowed" : "Upload failed", description: cv.isContentViolation ? cv.message : msg, variant: "destructive" });
    }

    setIsUploading(false);
  };

  const remainingUploads = photoCountData ? (isUnlimited ? Infinity : photoCountData.max - photoCountData.count) : 3;
  const canUpload = hasUploadPermission && remainingUploads > 0;

  const likeMutation = useMutation({
    mutationFn: async (photoId: number) => {
      const res = await apiRequest('POST', `/api/vibes/photos/${photoId}/like`);
      return res.json() as Promise<{ liked: boolean; likeCount: number }>;
    },
    onMutate: async (photoId: number) => {
      const queryKey = ['/api/vibes', albumId];
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<AlbumDetails>(queryKey);
      if (prev) {
        queryClient.setQueryData<AlbumDetails>(queryKey, {
          ...prev,
          photos: prev.photos.map(p => {
            if (p.id !== photoId) return p;
            const newLiked = !p.liked;
            return { ...p, liked: newLiked, likeCount: newLiked ? p.likeCount + 1 : Math.max(0, p.likeCount - 1) };
          }),
        });
      }
      return { prev };
    },
    onError: (_err, _photoId, context) => {
      if (context?.prev) queryClient.setQueryData(['/api/vibes', albumId], context.prev);
    },
    onSuccess: (data, photoId) => {
      queryClient.setQueryData<AlbumDetails>(['/api/vibes', albumId], (old) => {
        if (!old) return old;
        return {
          ...old,
          photos: old.photos.map(p =>
            p.id === photoId ? { ...p, liked: data.liked, likeCount: data.likeCount } : p
          ),
        };
      });
    },
  });

  const captionEditMutation = useMutation({
    mutationFn: async ({ photoId, caption }: { photoId: number; caption: string }) => {
      const res = await apiRequest('PUT', `/api/vibes/photos/${photoId}/caption`, { caption });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Caption updated" });
      setEditingCaptionId(null);
      queryClient.invalidateQueries({ queryKey: ['/api/vibes', albumId] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update caption", variant: "destructive" });
    },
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

  const openReportDialog = (photoId: number) => {
    setReportPhotoId(photoId);
    setReportDialogOpen(true);
  };

  const selectedPhoto = selectedPhotoIndex !== null && album?.photos ? album.photos[selectedPhotoIndex] : null;

  const totalLikes = album?.photos.reduce((sum, p) => sum + p.likeCount, 0) || 0;
  const totalViews = album?.photos.reduce((sum, p) => sum + p.viewCount, 0) || 0;

  const VIDEO_EXT_RE = /\.(mp4|webm|mov|avi|mkv|ogg)($|\?)/i;

  const isVideoUrl = (url: string) => VIDEO_EXT_RE.test(url);

  const getPhotoSrc = (photo: Photo) => {
    if (photo.thumbnailKey) {
      return photo.thumbnailKey.startsWith('http') ? photo.thumbnailKey : `/uploads/${photo.thumbnailKey}`;
    }
    return null;
  };

  const getFullPhotoSrc = (photo: Photo) => {
    if (photo.storageKey) {
      return photo.storageKey.startsWith('http') ? photo.storageKey : `/uploads/${photo.storageKey}`;
    }
    return null;
  };

  const isAdminOrSuperAdmin = user?.role === 'ADMIN' || user?.role === 'SUPERADMIN';

  const canDeletePhoto = (photo: Photo) => {
    if (!user) return false;
    return photo.userId === user.id || isAdminOrSuperAdmin;
  };

  return (
    <>
      {/* Single dialog — photo viewer rendered as in-dialog overlay to avoid z-index conflicts */}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="max-w-5xl max-h-[90vh] overflow-y-auto p-0"
          data-testid="dialog-vibes-album"
          onPointerDownOutside={(e) => { if (isUploading) e.preventDefault(); }}
          onInteractOutside={(e) => { if (isUploading) e.preventDefault(); }}
        >
          <DialogTitle className="sr-only">{eventTitle}</DialogTitle>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading album...</p>
              </div>
            </div>
          ) : isError ? (
            <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
              <AlertCircle className="h-10 w-10 text-destructive/60" />
              <p className="font-medium">Could not load album</p>
              <p className="text-sm text-center px-4">The album may have been removed or is temporarily unavailable.</p>
            </div>
          ) : album && album.event ? (
            <div className="relative">
              {/* ─── IN-DIALOG PHOTO VIEWER OVERLAY ─── */}
              {selectedPhoto && (
                <div
                  className="absolute inset-0 z-50 bg-black backdrop-blur-sm flex flex-col overflow-y-auto rounded-lg"
                  data-testid="dialog-photo-viewer"
                >
                  {/* Close button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-3 right-3 z-10 text-white hover:bg-white/20"
                    onClick={handleClosePhotoViewer}
                    data-testid="button-close-photo-viewer"
                  >
                    <X className="h-6 w-6" />
                  </Button>

                  {/* Photo/Video + nav arrows */}
                  <div
                    className="relative flex items-center justify-center p-4 pt-12 flex-1 min-h-[50vh] select-none"
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                  >
                    {(() => {
                      const fullSrc = getFullPhotoSrc(selectedPhoto);
                      if (fullSrc) {
                        const isVideoFile = isVideoUrl(fullSrc) ||
                          (!!selectedPhoto.storageKey && isVideoUrl(selectedPhoto.storageKey));
                        if (isVideoFile) {
                          return (
                            <video
                              src={fullSrc}
                              controls
                              autoPlay
                              loop
                              playsInline
                              className="max-w-full max-h-[62vh] rounded-lg"
                            />
                          );
                        }
                        return (
                          <div className="relative">
                            <img
                              src={fullSrc}
                              alt={selectedPhoto.caption || 'Event photo'}
                              className="max-w-full max-h-[62vh] object-contain rounded-lg"
                              onContextMenu={(e) => e.preventDefault()}
                              draggable={false}
                            />
                            {/* Per-user watermark — deters misuse by making screenshots traceable */}
                            {user && (
                              <div className="absolute bottom-2 right-2 pointer-events-none select-none opacity-[0.12] text-white text-[11px] font-mono tracking-tight leading-tight text-right">
                                {user.username}<br />#{(user as any).accountId ?? user.id}
                              </div>
                            )}
                          </div>
                        );
                      }
                      const gradient = PHOTO_GRADIENTS[(selectedPhotoIndex ?? 0) % PHOTO_GRADIENTS.length];
                      return (
                        <div className={`w-full max-w-2xl aspect-[4/3] rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                          <span className="text-white text-xl font-medium drop-shadow-lg text-center px-6">
                            {selectedPhoto.caption || "Photo"}
                          </span>
                        </div>
                      );
                    })()}

                    {album.photos.length > 1 && (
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

                  {/* Caption, stats, actions */}
                  <div className="px-4 sm:px-6 pb-6 pt-3 max-w-2xl mx-auto w-full">
                    <div className="bg-white/10 backdrop-blur-md rounded-xl p-4 space-y-3 border border-white/20">
                      {/* Caption with inline editing for uploader */}
                      {editingCaptionId === selectedPhoto.id ? (
                        <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                          <input
                            className="w-full bg-white/20 text-white placeholder-white/60 rounded-lg px-3 py-2 text-sm border border-white/30 focus:outline-none focus:border-white/60"
                            value={editCaptionText}
                            onChange={(e) => setEditCaptionText(e.target.value)}
                            placeholder="Add a caption..."
                            maxLength={100}
                            autoFocus
                          />
                          <div className="flex justify-center gap-2">
                            <Button
                              size="sm"
                              className="bg-white/20 hover:bg-white/30 text-white border-0"
                              onClick={() => captionEditMutation.mutate({ photoId: selectedPhoto.id, caption: editCaptionText })}
                              disabled={captionEditMutation.isPending}
                            >
                              {captionEditMutation.isPending ? "Saving..." : "Save"}
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-white hover:bg-white/20"
                              onClick={() => setEditingCaptionId(null)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-center">
                          {selectedPhoto.caption ? (
                            <p className="text-white text-base sm:text-lg font-semibold drop-shadow-sm">
                              {selectedPhoto.caption}
                            </p>
                          ) : null}
                          {selectedPhoto.isEdited && (
                            <button
                              className="flex items-center gap-1 mx-auto mt-1 text-xs text-white/70 hover:text-white transition-colors"
                              onClick={() => {
                                if (user && selectedPhoto.userId === user.id) setHistoryPhotoId(selectedPhoto.id);
                              }}
                            >
                              <Edit2 className="h-3 w-3" />
                              <span>
                                Edited{selectedPhoto.lastEditedAt ? ` · ${format(new Date(selectedPhoto.lastEditedAt), 'MMM d')}` : ''}
                                {user && selectedPhoto.userId === user.id && <> · <span className="underline">View history</span></>}
                              </span>
                            </button>
                          )}
                          {user && selectedPhoto.userId === user.id && (
                            <button
                              className="flex items-center gap-1 mx-auto mt-1 text-xs text-white/60 hover:text-white transition-colors"
                              onClick={(e) => { e.stopPropagation(); setEditCaptionText(selectedPhoto.caption || ''); setEditingCaptionId(selectedPhoto.id); }}
                            >
                              <Pencil className="h-3 w-3" />
                              {selectedPhoto.caption ? 'Edit caption' : 'Add caption'}
                            </button>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-center gap-6 text-white text-sm font-medium">
                        <div className="flex items-center gap-1.5">
                          <Heart className={`h-4 w-4 ${selectedPhoto.liked ? 'fill-pink-400 text-pink-400' : 'text-pink-400'}`} />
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

                      <div className="flex items-center justify-center gap-3 pt-1 flex-wrap">
                        {user && (
                          <Button
                            size="sm"
                            onClick={() => likeMutation.mutate(selectedPhoto.id)}
                            disabled={likeMutation.isPending}
                            className={selectedPhoto.liked
                              ? "bg-pink-700 hover:bg-pink-800 text-white border-0 shadow-md"
                              : "bg-pink-500 hover:bg-pink-600 text-white border-0 shadow-md"
                            }
                            data-testid={`button-like-photo-${selectedPhoto.id}`}
                          >
                            <Heart className={`h-4 w-4 mr-1.5 ${selectedPhoto.liked ? 'fill-white' : ''}`} />
                            {selectedPhoto.liked ? 'Liked' : 'Like'}
                          </Button>
                        )}
                        {user && selectedPhoto.userId !== user.id && (
                          <Button
                            size="sm"
                            onClick={() => openReportDialog(selectedPhoto.id)}
                            className="bg-amber-500 hover:bg-amber-600 text-white border-0 shadow-md"
                            data-testid={`button-flag-photo-${selectedPhoto.id}`}
                          >
                            <Flag className="h-4 w-4 mr-1.5" />
                            Report
                          </Button>
                        )}
                        {canDeletePhoto(selectedPhoto) && (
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
                        )}
                      </div>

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
                          Event Attendee
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* ─── ALBUM CONTENT ─── */}

              {/* EVENT BANNER */}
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
                    {album.event.category && (
                      <Badge className="absolute top-3 right-3 bg-black/60 text-white border-none text-xs">
                        {getEventCategoryLabel(album.event.category)}
                      </Badge>
                    )}
                  </>
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center text-white">
                      <ImageIcon className="h-10 w-10 mx-auto mb-3 opacity-40" />
                      <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold drop-shadow-lg px-4">
                        {album.event.title}
                      </h1>
                    </div>
                    {album.event.category && (
                      <Badge className="absolute top-3 right-3 bg-black/60 text-white border-none text-xs">
                        {getEventCategoryLabel(album.event.category)}
                      </Badge>
                    )}
                  </div>
                )}
              </div>

              {/* ORGANIZER + EVENT DETAILS */}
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
                      {album.event.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-orange-500" />
                          <span>{album.event.location}</span>
                        </div>
                      )}
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-orange-500" />
                        <span>{album.ratingCount || 0} attendees rated this event</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5 mb-4">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const userRating = myRatingData?.rating ?? 0;
                            const displayRating = hoverRating || userRating;
                            const canRate = !!user && eventEnded && (hasUploadPermission || isAdminOrSuperAdmin);
                            const starFilled = star <= (canRate || userRating > 0 ? displayRating : (album.averageRating || 0));
                            return (
                              <button
                                key={star}
                                type="button"
                                title={
                                  !user ? 'Log in to rate this event' :
                                  !eventEnded ? 'Rating opens after the event ends' :
                                  !hasUploadPermission && !isAdminOrSuperAdmin ? 'Only registered attendees or ticket holders can rate' :
                                  undefined
                                }
                                disabled={!canRate || rateEventMutation.isPending}
                                onClick={() => canRate && rateEventMutation.mutate(star)}
                                onMouseEnter={() => { if (canRate) setHoverRating(star); }}
                                onMouseLeave={() => setHoverRating(0)}
                                className={`p-0.5 rounded transition-transform ${canRate ? 'cursor-pointer hover:scale-125 active:scale-110' : 'cursor-default'}`}
                              >
                                <Star
                                  className={`h-5 w-5 transition-colors ${
                                    starFilled ? 'fill-yellow-400 text-yellow-400' : 'fill-muted text-muted-foreground'
                                  } ${!canRate ? 'opacity-70' : ''}`}
                                />
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-sm text-muted-foreground">
                          {album.averageRating ? album.averageRating.toFixed(1) : '—'} ({album.ratingCount || 0} ratings)
                        </span>
                      </div>
                      {user && myRatingData?.rating && (
                        <p className="text-xs text-muted-foreground">
                          Your rating: {myRatingData.rating}/5 stars
                          {!eventEnded && ' · Rating opens after the event ends'}
                        </p>
                      )}
                      {user && !myRatingData?.rating && eventEnded && (hasUploadPermission || isAdminOrSuperAdmin) && (
                        <p className="text-xs text-muted-foreground">Tap the stars to rate this event</p>
                      )}
                      {user && !eventEnded && (
                        <p className="text-xs text-muted-foreground/60 italic">Rating opens after the event ends</p>
                      )}
                      {user && eventEnded && !hasUploadPermission && !isAdminOrSuperAdmin && (
                        <p className="text-xs text-muted-foreground/60 italic">Only registered attendees can rate</p>
                      )}
                    </div>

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
                            {(album.event.organizer || 'O').charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <h3 className="font-semibold text-base truncate">{album.event.organizer || 'Organizer'}</h3>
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
                      Photos & Videos ({album.photos.length})
                    </h3>
                    {canUpload ? (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowUploadForm(!showUploadForm)}
                        className="gap-1.5"
                      >
                        <Camera className="h-4 w-4" />
                        Add Media
                      </Button>
                    ) : photoCountData && !hasUploadPermission ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled
                        className="gap-1.5 opacity-50 cursor-not-allowed"
                        title="Only registered attendees or ticket holders can upload"
                      >
                        <Camera className="h-4 w-4" />
                        Add Media
                        <Lock className="h-3 w-3" />
                      </Button>
                    ) : null}
                  </div>

                  {showUploadForm && (
                    <Card className="p-4 mb-4 space-y-3 border-dashed border-2">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Upload Photos & Videos</p>
                        <Badge variant="secondary" className="text-xs">
                          {isUnlimited ? 'Unlimited uploads' : isHostBusiness ? `Host: ${remainingUploads} of ${photoCountData?.max || 20} remaining` : `${remainingUploads} of ${photoCountData?.max || 3} uploads remaining`}
                        </Badge>
                      </div>

                      {uploadFiles.length > 0 && (
                        <div className="space-y-3">
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {uploadFiles.map((entry, idx) => (
                              <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border">
                                {entry.isVideo ? (
                                  <div className="w-full h-full bg-black flex items-center justify-center">
                                    <video src={entry.preview} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                                      <Film className="h-6 w-6 text-white drop-shadow" />
                                    </div>
                                  </div>
                                ) : (
                                  <img src={entry.preview} alt={`Preview ${idx + 1}`} className="w-full h-full object-cover" />
                                )}
                                {entry.status === 'uploading' && (
                                  <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                    <div className="animate-spin rounded-full h-6 w-6 border-2 border-white border-t-transparent" />
                                  </div>
                                )}
                                {entry.status === 'done' && (
                                  <div className="absolute inset-0 bg-green-500/30 flex items-center justify-center">
                                    <div className="bg-green-500 rounded-full p-1">
                                      <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                                    </div>
                                  </div>
                                )}
                                {entry.status === 'error' && (
                                  <div className="absolute inset-0 bg-red-500/30 flex items-center justify-center">
                                    <div className="bg-red-500 rounded-full p-1">
                                      <X className="h-4 w-4 text-white" />
                                    </div>
                                  </div>
                                )}
                                {entry.status === 'pending' && !isUploading && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="absolute top-1 right-1 h-5 w-5 bg-black/50 hover:bg-black/70 text-white rounded-full"
                                    onClick={() => removeFile(idx)}
                                  >
                                    <X className="h-3 w-3" />
                                  </Button>
                                )}
                                {entry.error && (
                                  <div className="absolute bottom-0 left-0 right-0 bg-red-600 text-white text-[9px] px-1 py-0.5 truncate">
                                    {entry.error}
                                  </div>
                                )}
                                {entry.isVideo && entry.videoDuration && entry.videoDuration <= MAX_VIDEO_CLIP_SECONDS && (
                                  <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] px-1 py-0.5 text-center">
                                    {Math.round(entry.videoDuration)}s
                                  </div>
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Video trim sliders for long videos */}
                          {uploadFiles.filter(e => e.isVideo && e.videoDuration && e.videoDuration > MAX_VIDEO_CLIP_SECONDS && e.status === 'pending').map((entry, _) => {
                            const idx = uploadFiles.indexOf(entry);
                            const maxStart = (entry.videoDuration ?? MAX_VIDEO_CLIP_SECONDS) - MAX_VIDEO_CLIP_SECONDS;
                            const trimStart = entry.trimStart ?? 0;
                            const trimEnd = trimStart + MAX_VIDEO_CLIP_SECONDS;
                            return (
                              <div key={idx} className="border rounded-lg p-3 bg-muted/30 space-y-2">
                                <div className="flex items-center gap-2">
                                  <Film className="h-4 w-4 text-primary shrink-0" />
                                  <p className="text-xs font-medium truncate">{entry.file.name}</p>
                                  <Badge variant="outline" className="text-xs shrink-0">
                                    {Math.round(entry.videoDuration ?? 0)}s — trim to 15s
                                  </Badge>
                                </div>
                                <div className="space-y-1">
                                  <div className="flex justify-between text-xs text-muted-foreground">
                                    <span>Clip start: {trimStart.toFixed(1)}s</span>
                                    <span>End: {trimEnd.toFixed(1)}s</span>
                                  </div>
                                  <Slider
                                    min={0}
                                    max={maxStart}
                                    step={0.1}
                                    value={[trimStart]}
                                    onValueChange={([val]) => {
                                      setUploadFiles(prev => prev.map((e, i) => i === idx ? { ...e, trimStart: val } : e));
                                    }}
                                    disabled={isUploading}
                                    className="w-full"
                                  />
                                  <p className="text-xs text-muted-foreground">Drag slider to pick which 15-second segment to upload</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                        <Upload className="h-6 w-6 text-muted-foreground mb-1" />
                        <span className="text-sm text-muted-foreground">Click to select photos or videos</span>
                        <span className="text-xs text-muted-foreground mt-0.5">Images: max 10MB · Videos: max 50MB, 15s clip</span>
                        <input type="file" className="hidden" accept="image/*,video/*" multiple onChange={handleFileSelect} />
                      </label>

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
                          disabled={isUploading}
                          onClick={() => { setShowUploadForm(false); revokeAllPreviews(uploadFiles); setUploadFiles([]); setUploadCaption(''); }}
                        >
                          Cancel
                        </Button>
                        <Button
                          size="sm"
                          disabled={uploadFiles.filter(f => f.status === 'pending').length === 0 || isUploading}
                          onClick={handleUploadSubmit}
                        >
                          {isUploading ? 'Uploading...' : `Upload ${uploadFiles.filter(f => f.status === 'pending').length} File(s)`}
                        </Button>
                      </div>
                    </Card>
                  )}

                  {album.photos.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground border border-dashed rounded-lg">
                      <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-40" />
                      <p>No photos uploaded yet</p>
                      {!user && <p className="text-xs mt-1">Log in and attend the event to share your photos</p>}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {album.photos.map((photo, index) => {
                        const photoSrc = getPhotoSrc(photo);
                        const gradient = PHOTO_GRADIENTS[index % PHOTO_GRADIENTS.length];
                        const isVideoThumb = photoSrc ? isVideoUrl(photoSrc) : false;
                        return (
                          <div
                            key={photo.id}
                            className="relative aspect-square cursor-pointer group overflow-hidden rounded-lg"
                            onClick={() => handlePhotoClick(index)}
                            data-testid={`photo-thumbnail-${photo.id}`}
                          >
                            {photoSrc ? (
                              isVideoThumb ? (
                                <div className="w-full h-full bg-black flex items-center justify-center">
                                  <video
                                    src={photoSrc}
                                    className="w-full h-full object-cover"
                                    muted
                                    playsInline
                                    preload="metadata"
                                  />
                                  <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                                    <div className="bg-white/90 rounded-full p-2">
                                      <Play className="h-5 w-5 text-black fill-black" />
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <img
                                  src={photoSrc}
                                  alt={photo.caption || 'Event photo'}
                                  className="w-full h-full object-cover transition-transform group-hover:scale-110"
                                  onContextMenu={(e) => e.preventDefault()}
                                  draggable={false}
                                />
                              )
                            ) : (
                              <div className={`w-full h-full bg-gradient-to-br ${gradient} flex items-center justify-center`}>
                                <span className="text-white/80 text-xs text-center px-2 font-medium drop-shadow">
                                  {photo.caption || "Photo"}
                                </span>
                              </div>
                            )}

                            {/* Always-visible like badge */}
                            <div className="absolute bottom-1.5 left-1.5 z-10">
                              {user ? (
                                <button
                                  type="button"
                                  className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-white text-[10px] font-medium shadow transition-all hover:scale-105 active:scale-95 ${
                                    photo.liked ? 'bg-pink-500/90 hover:bg-pink-600/90' : 'bg-black/50 hover:bg-black/70'
                                  }`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    likeMutation.mutate(photo.id);
                                  }}
                                  title={photo.liked ? 'Unlike' : 'Like this photo'}
                                  disabled={likeMutation.isPending}
                                >
                                  <Heart className={`h-3 w-3 ${photo.liked ? 'fill-white text-white' : 'text-pink-300'}`} />
                                  <span>{photo.likeCount}</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-black/50 text-white text-[10px] font-medium shadow">
                                  <Heart className="h-3 w-3 text-pink-300" />
                                  <span>{photo.likeCount}</span>
                                </div>
                              )}
                            </div>

                            {/* Hover overlay — uploader name + view count */}
                            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex flex-col justify-end p-2">
                              <div className="opacity-0 group-hover:opacity-100 transition-opacity space-y-1">
                                {photo.uploader && (
                                  <p className="text-white text-[10px] truncate font-medium">
                                    {photo.uploader.fullName || photo.uploader.username}
                                  </p>
                                )}
                                <div className="flex items-center gap-3 text-white text-xs">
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
              <ImageIcon className="h-10 w-10 mx-auto mb-2 opacity-40" />
              <p className="font-medium">Album not found</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <ReportCommentDialog
        open={reportDialogOpen}
        onOpenChange={(open) => { setReportDialogOpen(open); if (!open) setReportPhotoId(null); }}
        endpoint={reportPhotoId !== null ? `/api/vibes/photos/${reportPhotoId}/flag` : ''}
      />

      <EditHistoryDialog
        open={historyPhotoId !== null}
        onOpenChange={(open) => !open && setHistoryPhotoId(null)}
        endpoint={historyPhotoId !== null ? `/api/vibes/photos/${historyPhotoId}/edit-history` : ''}
        title="Caption Edit History"
      />
    </>
  );
}
