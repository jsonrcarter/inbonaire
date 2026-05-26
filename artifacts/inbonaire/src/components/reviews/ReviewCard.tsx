import { useState } from "react";
import { Star, Image, Video, User, Store, MessageSquare, Flag, MoreVertical, Edit2, Trash2, Pencil, History } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { formatDistanceToNow, format } from "date-fns";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { ReportReviewDialog } from "./ReportReviewDialog";
import { EditHistoryDialog } from "./EditHistoryDialog";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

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
  businessId: number;
  userId?: number;
  rating: number;
  comment?: string;
  hasPhotos?: boolean;
  hasVideo?: boolean;
  createdAt: string;
  isEdited?: boolean;
  lastEditedAt?: string;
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
  onUpdated?: () => void;
  onDeleted?: () => void;
}

export function ReviewCard({ review, onClick, showReplyButton, onReply, isReported: initialReported, onUpdated, onDeleted }: ReviewCardProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [historyDialogOpen, setHistoryDialogOpen] = useState(false);
  const [locallyReported, setLocallyReported] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(review.comment || '');
  const [editRating, setEditRating] = useState(review.rating);
  const [hoveredStar, setHoveredStar] = useState(0);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const isReported = initialReported || locallyReported;
  const { author, rating, comment, hasPhotos, hasVideo, createdAt, media, ownerResponse, ownerResponseAt } = review;
  
  const isOwnReview = user && (author?.id === user.id || review.userId === user.id);
  const canReport = user && !isOwnReview && !isReported;

  const updateMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('PUT', `/api/reviews/${review.id}`, { rating: editRating, comment: editText });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Review updated" });
      setIsEditing(false);
      onUpdated?.();
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', review.businessId, 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update review", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest('DELETE', `/api/reviews/${review.id}`);
    },
    onSuccess: () => {
      toast({ title: "Review deleted" });
      setDeleteDialogOpen(false);
      onDeleted?.();
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', review.businessId, 'reviews'] });
      queryClient.invalidateQueries({ queryKey: ['/api/users'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete review", variant: "destructive" });
    },
  });

  const renderStars = (r: number, interactive = false) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={`h-4 w-4 ${interactive ? 'cursor-pointer' : ''} ${
          i < (interactive ? (hoveredStar || editRating) : r) ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
        }`}
        onClick={interactive ? (e) => { e.stopPropagation(); setEditRating(i + 1); } : undefined}
        onMouseEnter={interactive ? () => setHoveredStar(i + 1) : undefined}
        onMouseLeave={interactive ? () => setHoveredStar(0) : undefined}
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
        className={`hover:shadow-md transition-shadow ${isEditing ? '' : 'cursor-pointer'}`}
        onClick={isEditing ? undefined : onClick}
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
                  {user && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                        <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                          <MoreVertical className="h-3.5 w-3.5" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                        {isOwnReview ? (
                          <>
                            <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setEditText(review.comment || ''); setEditRating(review.rating); setIsEditing(true); }}>
                              <Pencil className="h-4 w-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={(e) => { e.stopPropagation(); setDeleteDialogOpen(true); }}
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </>
                        ) : (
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
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
              
              <div className="flex items-center gap-2 mb-2">
                <div className="flex">{renderStars(isEditing ? editRating : rating, isEditing)}</div>

                {review.reportCount != null && review.reportCount > 0 && (
                  <Badge variant="destructive" className="text-[10px] py-0 px-1.5 gap-0.5">
                    <Flag className="h-3 w-3" />
                    {review.reportCount} {review.reportCount === 1 ? 'report' : 'reports'}
                  </Badge>
                )}
                
                {(hasPhotoMedia || hasVideoMedia) && !isEditing && (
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

              {isEditing ? (
                <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                  <Textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    rows={3}
                    placeholder="Your review..."
                    className="text-sm"
                  />
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => updateMutation.mutate()} disabled={updateMutation.isPending}>
                      {updateMutation.isPending ? "Saving..." : "Save"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  {comment && (
                    <p className="text-sm text-muted-foreground line-clamp-3">
                      <TranslatableText text={comment} context="customer review" />
                    </p>
                  )}

                  {review.isEdited && (
                    <button
                      className="flex items-center gap-1 mt-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isOwnReview) setHistoryDialogOpen(true);
                      }}
                    >
                      <Edit2 className="h-3 w-3" />
                      <span>
                        Edited{review.lastEditedAt ? ` · ${format(new Date(review.lastEditedAt), 'MMM d')}` : ''}
                        {isOwnReview && <> · <span className="underline">View history</span></>}
                      </span>
                    </button>
                  )}
                </>
              )}
              
              {!isEditing && thumbnailMedia && (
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

              {!isEditing && ownerResponse && (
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

              {!isEditing && showReplyButton && !ownerResponse && (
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

      <EditHistoryDialog
        open={historyDialogOpen}
        onOpenChange={setHistoryDialogOpen}
        endpoint={`/api/reviews/${review.id}/edit-history`}
        title="Review Edit History"
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent onClick={(e) => e.stopPropagation()}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Review</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this review? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteMutation.mutate()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default ReviewCard;
