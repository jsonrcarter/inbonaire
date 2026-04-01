import { useState } from "react";
import { Star, Image, Video, User, Store, MessageSquare, Flag, MoreVertical } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDistanceToNow } from "date-fns";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { ReportReviewDialog } from "./ReportReviewDialog";
import { useAuth } from "@/hooks/use-auth";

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
  ownerResponse?: string;
  ownerResponseAt?: string;
  reportCount?: number;
}

interface ReviewCardProps {
  review: Review;
  onClick?: () => void;
  showReplyButton?: boolean;
  onReply?: () => void;
  isReported?: boolean;
}

export function ReviewCard({ review, onClick, showReplyButton, onReply, isReported: initialReported }: ReviewCardProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [locallyReported, setLocallyReported] = useState(false);
  const isReported = initialReported || locallyReported;
  const { author, rating, comment, hasPhotos, hasVideo, createdAt, media, ownerResponse, ownerResponseAt } = review;
  
  const isOwnReview = user && author && user.id === author.id;
  const canReport = user && !isOwnReview && !isReported;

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
    <>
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
                  {author?.fullName || author?.username || t('common.anonymous', 'Anonymous')}
                </span>
                <div className="flex items-center gap-1">
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatDistanceToNow(new Date(createdAt), { addSuffix: true })}
                  </span>
                  {user && !isOwnReview && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenuItem
                          disabled={isReported || !canReport}
                          onClick={(e) => {
                            e.stopPropagation();
                            setReportDialogOpen(true);
                          }}
                          className={isReported ? "text-muted-foreground" : "text-destructive"}
                        >
                          <Flag className="h-4 w-4 mr-2" />
                          {isReported ? "Reported" : "Report"}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
              
              <div className="flex items-center gap-2 mb-2">
                <div className="flex">{renderStars(rating)}</div>

                {review.reportCount != null && review.reportCount > 0 && (
                  <Badge variant="destructive" className="text-[10px] py-0 px-1.5 gap-0.5">
                    <Flag className="h-3 w-3" />
                    {review.reportCount} {review.reportCount === 1 ? 'report' : 'reports'}
                  </Badge>
                )}
                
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
                  <TranslatableText text={comment} context="customer review" />
                </p>
              )}
              
              {thumbnailMedia && (
                <div className="mt-2 flex gap-1 overflow-x-auto">
                  {media?.slice(0, 3).map((m, idx) => (
                    <div 
                      key={m.id || idx} 
                      className="relative h-16 w-16 flex-shrink-0 rounded-md overflow-hidden bg-muted"
                    >
                      {m.mediaType === 'VIDEO' ? (
                        <div className="h-full w-full bg-gray-900 flex items-center justify-center">
                          <Video className="h-6 w-6 text-white/80" />
                        </div>
                      ) : (
                        <img 
                          src={m.thumbnailUrl || m.mediaUrl} 
                          alt="" 
                          className="h-full w-full object-cover"
                        />
                      )}
                      {m.mediaType === 'VIDEO' && (
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="h-7 w-7 rounded-full bg-white/90 flex items-center justify-center">
                            <Video className="h-3.5 w-3.5 text-black" />
                          </div>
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

              {ownerResponse && (
                <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-950/30 rounded-lg border-l-4 border-blue-500">
                  <div className="flex items-center gap-2 mb-1">
                    <Store className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-400">{t('businessProfile.ownerResponse', 'Business Response')}</span>
                    {ownerResponseAt && (
                      <span className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(ownerResponseAt), { addSuffix: true })}
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-blue-900 dark:text-blue-100 line-clamp-3">
                    <TranslatableText text={ownerResponse} context="business owner response to review" />
                  </p>
                </div>
              )}

              {showReplyButton && !ownerResponse && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onReply?.();
                  }}
                  className="mt-2 flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <MessageSquare className="h-3 w-3" />
                  {t('businessProfile.ownerResponse', 'Reply to this review')}
                </button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <ReportReviewDialog
        reviewId={review.id}
        open={reportDialogOpen}
        onOpenChange={setReportDialogOpen}
        onReported={() => setLocallyReported(true)}
      />
    </>
  );
}

export default ReviewCard;
