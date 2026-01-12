import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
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
  Trash2
} from "lucide-react";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
  flagCount: number;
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

export function VibesAlbumModal({ open, onOpenChange, albumId, eventTitle }: VibesAlbumModalProps) {
  const [, navigate] = useLocation();
  const [selectedPhotoIndex, setSelectedPhotoIndex] = useState<number | null>(null);
  const { toast } = useToast();

  const { data: album, isLoading } = useQuery<AlbumDetails>({
    queryKey: ['/api/vibes', albumId],
    enabled: open
  });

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

  return (
    <>
      {/* Album Details Modal */}
      <Dialog open={open && selectedPhotoIndex === null} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-vibes-album">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
                <p className="text-muted-foreground">Loading album...</p>
              </div>
            </div>
          ) : album && album.event ? (
            <div className="space-y-6">
              {/* Organizer Business Card */}
              <Card className="p-4 bg-gradient-to-r from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src="/api/placeholder/48/48" />
                      <AvatarFallback className="bg-orange-200 text-orange-800">
                        {album.event.organizer.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-semibold">{album.event.organizer}</h3>
                      <p className="text-sm text-muted-foreground">Event Organizer</p>
                    </div>
                  </div>
                  {album.event.businessId && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => navigate(`/business/${album.event.businessId}`)}
                      data-testid="button-view-organizer-profile"
                    >
                      <ExternalLink className="h-4 w-4 mr-2" />
                      View Profile
                    </Button>
                  )}
                </div>
              </Card>

              {/* Event Details */}
              <div>
                <h2 className="text-2xl font-bold mb-2">{album.event.title}</h2>
                <div className="flex flex-wrap gap-4 text-sm text-muted-foreground mb-2">
                  <div className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    <span>{format(new Date(album.event.startDate), 'MMMM d, yyyy')}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    <span>{album.event.location}</span>
                  </div>
                </div>
                
                {/* Event Rating */}
                <div className="flex items-center gap-2">
                  <div className="flex items-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= (album.averageRating || 4.8)
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'fill-muted text-muted-foreground'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {album.averageRating ? album.averageRating.toFixed(1) : '4.8'} ({album.ratingCount || 48} ratings)
                  </span>
                </div>
              </div>

              {/* Photo Gallery */}
              <div>
                <h3 className="text-lg font-semibold mb-3">
                  Photos ({album.photos.length})
                </h3>
                {album.photos.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <p>No photos uploaded yet</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {album.photos.map((photo, index) => (
                      <div
                        key={photo.id}
                        className="relative aspect-square cursor-pointer group overflow-hidden rounded-lg"
                        onClick={() => handlePhotoClick(index)}
                        data-testid={`photo-thumbnail-${photo.id}`}
                      >
                        <img
                          src={photo.thumbnailKey ? (photo.thumbnailKey.startsWith('http') ? photo.thumbnailKey : `/uploads/${photo.thumbnailKey}`) : `/api/placeholder/300/300`}
                          alt={photo.caption || 'Event photo'}
                          className="w-full h-full object-cover transition-transform group-hover:scale-110"
                        />
                        
                        {/* Overlay with stats */}
                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-end p-2">
                          <div className="flex gap-3 text-white text-xs opacity-0 group-hover:opacity-100 transition-opacity">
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
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <p>Album not found</p>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Full Screen Photo Viewer */}
      {selectedPhoto && (
        <Dialog open={true} onOpenChange={handleClosePhotoViewer}>
          <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95" data-testid="dialog-photo-viewer">
            <div className="relative h-[95vh] flex flex-col">
              {/* Close button */}
              <Button
                variant="ghost"
                size="icon"
                className="absolute top-4 right-4 z-50 text-white hover:bg-white/20"
                onClick={handleClosePhotoViewer}
                data-testid="button-close-photo-viewer"
              >
                <X className="h-6 w-6" />
              </Button>

              {/* Photo */}
              <div className="flex-1 flex items-center justify-center p-4">
                <img
                  src={selectedPhoto.storageKey ? (selectedPhoto.storageKey.startsWith('http') ? selectedPhoto.storageKey : `/uploads/${selectedPhoto.storageKey}`) : `/api/placeholder/800/800`}
                  alt={selectedPhoto.caption || 'Event photo'}
                  className="max-w-full max-h-full object-contain"
                />
              </div>

              {/* Photo Info */}
              <div className="bg-black/80 text-white p-4 space-y-3">
                {selectedPhoto.caption && (
                  <p className="text-sm">{selectedPhoto.caption}</p>
                )}
                
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 text-sm">
                    <div className="flex items-center gap-1">
                      <Heart className="h-4 w-4" />
                      {selectedPhoto.likeCount}
                    </div>
                    <div className="flex items-center gap-1">
                      <Eye className="h-4 w-4" />
                      {selectedPhoto.viewCount}
                    </div>
                  </div>
                  
                  <div className="text-sm text-muted-foreground">
                    {selectedPhotoIndex !== null && album?.photos && 
                      `${selectedPhotoIndex + 1} / ${album.photos.length}`
                    }
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => likeMutation.mutate(selectedPhoto.id)}
                    disabled={likeMutation.isPending}
                    className="bg-white/10 hover:bg-white/20 border-white/30 text-white"
                    data-testid={`button-like-photo-${selectedPhoto.id}`}
                  >
                    <Heart className="h-4 w-4 mr-2" />
                    Like
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => flagMutation.mutate({ photoId: selectedPhoto.id, reason: 'INAPPROPRIATE' })}
                    disabled={flagMutation.isPending}
                    className="bg-white/10 hover:bg-white/20 border-white/30 text-white"
                    data-testid={`button-flag-photo-${selectedPhoto.id}`}
                  >
                    <Flag className="h-4 w-4 mr-2" />
                    Flag
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteMutation.mutate(selectedPhoto.id)}
                    disabled={deleteMutation.isPending}
                    className="bg-white/10 hover:bg-white/20 border-white/30 text-white"
                    data-testid={`button-delete-photo-${selectedPhoto.id}`}
                  >
                    <Trash2 className="h-4 w-4 mr-2" />
                    Delete
                  </Button>
                </div>

                <div className="text-xs text-muted-foreground">
                  Uploaded by Event Attendee
                </div>
              </div>

              {/* Navigation Arrows */}
              {album && album.photos.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
                    onClick={handlePreviousPhoto}
                    data-testid="button-previous-photo"
                  >
                    <ChevronLeft className="h-8 w-8" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/20 h-12 w-12"
                    onClick={handleNextPhoto}
                    data-testid="button-next-photo"
                  >
                    <ChevronRight className="h-8 w-8" />
                  </Button>
                </>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
