import { Star, Image, Video, User } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";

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

interface Review {
  id: number;
  rating: number;
  comment?: string;
  hasPhotos?: boolean;
  hasVideo?: boolean;
  createdAt: string;
  author?: ReviewAuthor;
  media?: ReviewMedia[];
}

interface ReviewCardProps {
  review: Review;
  onClick?: () => void;
}

export function ReviewCard({ review, onClick }: ReviewCardProps) {
  const { author, rating, comment, hasPhotos, hasVideo, createdAt, media } = review;
  
  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${
          i < rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
        }`}
      />
    ));
  };

  const thumbnailMedia = media?.find(m => m.thumbnailUrl || m.mediaUrl);
  const photoCount = media?.filter(m => m.mediaType === 'PHOTO').length || 0;
  const hasVideoMedia = media?.some(m => m.mediaType === 'VIDEO') || hasVideo;
  const hasPhotoMedia = photoCount > 0 || hasPhotos;

  return (
    <Card 
      className="cursor-pointer hover:shadow-md transition-shadow"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex gap-3">
          <Avatar className="h-10 w-10 flex-shrink-0">
            <AvatarImage src={author?.profilePicture || undefined} alt={author?.fullName || author?.username} />
            <AvatarFallback>
              {author?.initials || <User className="h-5 w-5" />}
            </AvatarFallback>
          </Avatar>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="font-medium text-sm truncate">
                {author?.fullName || author?.username || "Anonymous"}
              </span>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {formatDistanceToNow(new Date(createdAt), { addSuffix: true })}
              </span>
            </div>
            
            <div className="flex items-center gap-2 mb-2">
              <div className="flex">{renderStars(rating)}</div>
              
              {(hasPhotoMedia || hasVideoMedia) && (
                <div className="flex gap-1">
                  {hasPhotoMedia && (
                    <Badge variant="secondary" className="text-xs py-0 px-1.5 gap-0.5">
                      <Image className="h-3 w-3" />
                      {photoCount > 1 && <span>{photoCount}</span>}
                    </Badge>
                  )}
                  {hasVideoMedia && (
                    <Badge variant="secondary" className="text-xs py-0 px-1.5 gap-0.5">
                      <Video className="h-3 w-3" />
                    </Badge>
                  )}
                </div>
              )}
            </div>
            
            {comment && (
              <p className="text-sm text-muted-foreground line-clamp-3">
                {comment}
              </p>
            )}
            
            {thumbnailMedia && (
              <div className="mt-2 flex gap-1 overflow-x-auto">
                {media?.slice(0, 3).map((m, idx) => (
                  <div 
                    key={m.id || idx} 
                    className="relative h-16 w-16 flex-shrink-0 rounded-md overflow-hidden bg-muted"
                  >
                    <img 
                      src={m.thumbnailUrl || m.mediaUrl} 
                      alt="" 
                      className="h-full w-full object-cover"
                    />
                    {m.mediaType === 'VIDEO' && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <Video className="h-5 w-5 text-white" />
                      </div>
                    )}
                  </div>
                ))}
                {(media?.length || 0) > 3 && (
                  <div className="h-16 w-16 flex-shrink-0 rounded-md bg-muted flex items-center justify-center text-sm text-muted-foreground">
                    +{(media?.length || 0) - 3}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default ReviewCard;