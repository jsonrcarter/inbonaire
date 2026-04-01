import { useState } from "react";
import { Star, Image, Video, User, X, ChevronLeft, ChevronRight, Play, Pause, Edit2, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatDistanceToNow } from "date-fns";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";

interface ReviewMedia {
  id: number;
  mediaType: 'PHOTO' | 'VIDEO';
  mediaUrl: string;
  thumbnailUrl?: string;
  durationSeconds?: number;
}

interface ReviewAuthor {
  id: number;
  username: string;
  fullName?: string;
  profilePicture?: string;
  initials: string;
}

interface ReviewBusiness {
  id: number;
  name: string;
  imageUrl?: string;
  businessType: string;
}

interface Review {
  id: number;
  rating: number;
  comment?: string;
  hasPhotos?: boolean;
  hasVideo?: boolean;
  createdAt: string;
  updatedAt?: string;
  author?: ReviewAuthor;
  business?: ReviewBusiness;
  media?: ReviewMedia[];
}

interface ReviewDetailPopupProps {
  review: Review | null;
  open: boolean;
  onClose: () => void;
  onEdit?: (review: Review) => void;
  onDelete?: (reviewId: number) => void;
  isOwner?: boolean;
}

export function ReviewDetailPopup({ 
  review, 
  open, 
  onClose, 
  onEdit, 
  onDelete,
  isOwner = false 
}: ReviewDetailPopupProps) {
  const [selectedMediaIndex, setSelectedMediaIndex] = useState<number | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const { t } = useLanguage();

  if (!review) return null;

  const { author, rating, comment, createdAt, updatedAt, media, business } = review;
  
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-5 w-5 ${
          i < rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
        }`}
      />
    ));
  };

  const photos = media?.filter(m => m.mediaType === 'PHOTO') || [];
  const videos = media?.filter(m => m.mediaType === 'VIDEO') || [];

  const selectedMedia = selectedMediaIndex !== null ? media?.[selectedMediaIndex] : null;

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const navigateMedia = (direction: 'prev' | 'next') => {
    if (!media || selectedMediaIndex === null) return;
    if (direction === 'prev' && selectedMediaIndex > 0) {
      setSelectedMediaIndex(selectedMediaIndex - 1);
    } else if (direction === 'next' && selectedMediaIndex < media.length - 1) {
      setSelectedMediaIndex(selectedMediaIndex + 1);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-2xl max-h-[90vh] p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-0">
            <DialogTitle className="flex items-center justify-between">
              <span>{t('businessProfile.reviews', 'Review Details')}</span>
              {isOwner && (
                <div className="flex gap-2">
                  {onEdit && (
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => onEdit(review)}
                    >
                      <Edit2 className="h-4 w-4 mr-1" />
                      {t('common.edit', 'Edit')}
                    </Button>
                  )}
                  {onDelete && (
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={() => onDelete(review.id)}
                    >
                      <Trash2 className="h-4 w-4 mr-1" />
                      {t('common.delete', 'Delete')}
                    </Button>
                  )}
                </div>
              )}
            </DialogTitle>
          </DialogHeader>
          
          <ScrollArea className="max-h-[calc(90vh-60px)]">
            <div className="p-4 space-y-4">
              <div className="flex gap-4">
                <Avatar className="h-12 w-12 flex-shrink-0">
                  <AvatarImage src={author?.profilePicture || undefined} alt={author?.fullName || author?.username} />
                  <AvatarFallback>
                    {author?.initials || <User className="h-6 w-6" />}
                  </AvatarFallback>
                </Avatar>
                
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">
                      {author?.fullName || author?.username || t('common.anonymous', 'Anonymous')}
                    </span>
                    <span className="text-sm text-muted-foreground">
                      {formatDistanceToNow(new Date(createdAt), { addSuffix: true })}
                    </span>
                  </div>
                  
                  {business && (
                    <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                      <span>{t('businessProfile.reviews', 'Review for')}</span>
                      <span className="font-medium text-foreground">{business.name}</span>
                      <Badge variant="outline" className="text-xs">
                        {business.businessType}
                      </Badge>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-2 mt-2">
                    <div className="flex">{renderStars(rating)}</div>
                    <span className="text-sm font-medium">{rating}/5</span>
                  </div>
                  
                  {updatedAt && new Date(updatedAt) > new Date(createdAt) && (
                    <span className="text-xs text-muted-foreground italic">
                      (edited)
                    </span>
                  )}
                </div>
              </div>
              
              {comment && (
                <div className="bg-muted/50 rounded-lg p-4">
                  <p className="text-sm whitespace-pre-wrap"><TranslatableText text={comment} context="customer review" /></p>
                </div>
              )}
              
              {media && media.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h4 className="font-medium text-sm">{t('businessProfile.photos', 'Photos')} & {t('businessProfile.gallery', 'Videos')}</h4>
                    {photos.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        <Image className="h-3 w-3 mr-1" />
                        {photos.length} photo{photos.length > 1 ? 's' : ''}
                      </Badge>
                    )}
                    {videos.length > 0 && (
                      <Badge variant="secondary" className="text-xs">
                        <Video className="h-3 w-3 mr-1" />
                        {videos.length} video{videos.length > 1 ? 's' : ''}
                      </Badge>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-3 gap-2">
                    {media.map((m, idx) => (
                      <button
                        key={m.id}
                        className="relative aspect-square rounded-lg overflow-hidden bg-muted hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-ring"
                        onClick={() => setSelectedMediaIndex(idx)}
                      >
                        {m.mediaType === 'VIDEO' ? (
                          <div className="h-full w-full bg-gray-900 flex items-center justify-center">
                            <Video className="h-8 w-8 text-white/60" />
                          </div>
                        ) : (
                          <img 
                            src={m.thumbnailUrl || m.mediaUrl} 
                            alt="" 
                            className="h-full w-full object-cover"
                          />
                        )}
                        {m.mediaType === 'VIDEO' && (
                          <>
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                              <div className="h-10 w-10 rounded-full bg-white/90 flex items-center justify-center">
                                <Play className="h-5 w-5 text-black ml-0.5" />
                              </div>
                            </div>
                            {m.durationSeconds && (
                              <span className="absolute bottom-1 right-1 text-xs bg-black/70 text-white px-1.5 py-0.5 rounded">
                                {formatDuration(m.durationSeconds)}
                              </span>
                            )}
                          </>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>

      <Dialog 
        open={selectedMediaIndex !== null} 
        onOpenChange={(open) => !open && setSelectedMediaIndex(null)}
      >
        <DialogContent className="max-w-4xl max-h-[95vh] p-0 bg-black/95">
          <button
            onClick={() => setSelectedMediaIndex(null)}
            className="absolute right-4 top-4 z-50 rounded-full bg-white/10 hover:bg-white/20 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          
          {selectedMedia && (
            <div className="relative w-full h-full min-h-[50vh] flex items-center justify-center">
              {media && media.length > 1 && (
                <>
                  <button
                    onClick={() => navigateMedia('prev')}
                    disabled={selectedMediaIndex === 0}
                    className="absolute left-4 z-50 rounded-full bg-white/10 hover:bg-white/20 p-2 text-white disabled:opacity-30"
                  >
                    <ChevronLeft className="h-6 w-6" />
                  </button>
                  <button
                    onClick={() => navigateMedia('next')}
                    disabled={selectedMediaIndex === media.length - 1}
                    className="absolute right-4 z-50 rounded-full bg-white/10 hover:bg-white/20 p-2 text-white disabled:opacity-30"
                  >
                    <ChevronRight className="h-6 w-6" />
                  </button>
                </>
              )}
              
              {selectedMedia.mediaType === 'PHOTO' ? (
                <img 
                  src={selectedMedia.mediaUrl} 
                  alt="" 
                  className="max-w-full max-h-[85vh] object-contain"
                />
              ) : (
                <video
                  src={selectedMedia.mediaUrl}
                  controls
                  autoPlay
                  className="max-w-full max-h-[85vh]"
                  onPlay={() => setIsVideoPlaying(true)}
                  onPause={() => setIsVideoPlaying(false)}
                />
              )}
              
              {media && media.length > 1 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-1">
                  {media.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedMediaIndex(idx)}
                      className={`h-2 w-2 rounded-full ${
                        idx === selectedMediaIndex ? 'bg-white' : 'bg-white/40'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export default ReviewDetailPopup;