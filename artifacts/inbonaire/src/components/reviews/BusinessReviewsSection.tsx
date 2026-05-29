import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Star, MessageSquare, Plus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ReviewCard } from "./ReviewCard";
import { ReviewDetailPopup } from "./ReviewDetailPopup";
import { ReviewForm } from "./ReviewForm";
import { useLanguage } from "@/hooks/use-language";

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
  userId: number;
  rating: number;
  comment?: string;
  hasPhotos?: boolean;
  hasVideo?: boolean;
  createdAt: string;
  updatedAt?: string;
  isEdited?: boolean;
  lastEditedAt?: string;
  author?: ReviewAuthor;
  media?: ReviewMedia[];
  ownerResponse?: string;
  ownerResponseAt?: string;
}

interface BusinessReviewsSectionProps {
  businessId: number;
  businessType: string;
  currentUserId?: number;
  isBusinessOwner?: boolean;
}

export function BusinessReviewsSection({ businessId, businessType, currentUserId, isBusinessOwner }: BusinessReviewsSectionProps) {
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [replyingToReview, setReplyingToReview] = useState<Review | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [editComment, setEditComment] = useState("");
  const [editRating, setEditRating] = useState(5);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { t } = useLanguage();

  const { data: reviews, isLoading } = useQuery<Review[]>({
    queryKey: ['/api/businesses', businessId, 'reviews'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/reviews`);
      if (!res.ok) throw new Error('Failed to fetch reviews');
      return res.json();
    },
    enabled: !!(businessId)
  });

  const reviewIds = reviews?.map(r => r.id) || [];
  const { data: reportedData } = useQuery<{ reportedIds: number[] }>({
    queryKey: ['/api/reviews/check-reported', ...reviewIds],
    queryFn: async () => {
      const res = await apiRequest('POST', '/api/reviews/check-reported', { reviewIds });
      return res.json();
    },
    enabled: !!currentUserId && reviewIds.length > 0,
  });
  const reportedReviewIds = new Set(reportedData?.reportedIds || []);

  const getVideoDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const video = document.createElement('video');
      const url = URL.createObjectURL(file);
      video.preload = 'metadata';
      video.onloadedmetadata = () => { URL.revokeObjectURL(url); resolve(Math.round(video.duration)); };
      video.onerror = () => { URL.revokeObjectURL(url); resolve(0); };
      video.src = url;
    });

  const createReviewMutation = useMutation({
    mutationFn: async (data: { rating: number; comment: string; media?: File[] }) => {
      const reviewRes = await apiRequest('POST', '/api/reviews', {
        businessId,
        rating: data.rating,
        comment: data.comment
      });
      const review = await reviewRes.json();
      
      if (data.media && data.media.length > 0 && review.id) {
        const isVideo = data.media[0].type.startsWith('video/');
        const mediaType = isVideo ? 'VIDEO' : 'PHOTO';

        if (isVideo) {
          const durationSeconds = await getVideoDuration(data.media[0]);
          if (durationSeconds > 80) {
            throw new Error('Video is too long. Maximum duration is 1 minute 20 seconds (80 seconds).');
          }

          const formData = new FormData();
          formData.append('file', data.media[0]);
          const uploadRes = await fetch('/api/upload/review-media', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });
          if (!uploadRes.ok) {
            const err = await uploadRes.json().catch(() => ({ message: 'Failed to upload video' }));
            throw new Error(err.message || 'Failed to upload video');
          }
          const uploadData = await uploadRes.json();
          const mediaRes = await apiRequest('POST', `/api/reviews/${review.id}/media`, {
            mediaType: 'VIDEO',
            mediaUrl: uploadData.url,
            thumbnailUrl: uploadData.url,
            durationSeconds
          });
          if (!mediaRes.ok) {
            const error = await mediaRes.json().catch(() => ({ message: 'Failed to attach video to review' }));
            throw new Error(error.message || 'Failed to attach video to review');
          }
        } else {
          for (const file of data.media) {
            const formData = new FormData();
            formData.append('file', file);
            const uploadRes = await fetch('/api/upload/review-media', {
              method: 'POST',
              body: formData,
              credentials: 'include'
            });
            if (!uploadRes.ok) {
              const err = await uploadRes.json().catch(() => ({ message: 'Failed to upload photo' }));
              throw new Error(err.message || 'Failed to upload photo');
            }
            const uploadData = await uploadRes.json();
            const mediaRes = await apiRequest('POST', `/api/reviews/${review.id}/media`, {
              mediaType: 'PHOTO',
              mediaUrl: uploadData.url,
              thumbnailUrl: uploadData.url
            });
            if (!mediaRes.ok) {
              const error = await mediaRes.json().catch(() => ({ message: 'Failed to attach photo to review' }));
              throw new Error(error.message || 'Failed to attach photo to review');
            }
          }
        }
      }
      
      return review;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      setIsFormOpen(false);
      toast({
        title: t('businessProfile.reviews', 'Review submitted'),
        description: t('common.success', 'Thank you for your feedback!')
      });
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('common.error', 'Failed to submit review'),
        variant: "destructive"
      });
    }
  });

  const replyToReviewMutation = useMutation({
    mutationFn: async ({ reviewId, response }: { reviewId: number; response: string }) => {
      const res = await apiRequest('POST', `/api/reviews/${reviewId}/respond`, { response });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      setReplyingToReview(null);
      setReplyText("");
      toast({
        title: t('businessProfile.ownerResponse', 'Response posted'),
        description: t('businessProfile.ownerResponse', 'Your response has been added to the review')
      });
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('common.error', 'Failed to post response'),
        variant: "destructive"
      });
    }
  });

  const updateReviewMutation = useMutation({
    mutationFn: async ({ reviewId, comment, rating }: { reviewId: number; comment: string; rating: number }) => {
      const res = await apiRequest('PATCH', `/api/reviews/${reviewId}`, { comment, rating });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      setEditingReview(null);
      setSelectedReview(null);
      toast({ title: t('common.saved', 'Review updated'), description: t('businessProfile.reviews', 'Your review has been updated') });
    },
    onError: (error: Error) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('common.error', 'Failed to update review'), variant: "destructive" });
    }
  });

  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: number) => {
      const res = await apiRequest('DELETE', `/api/reviews/${reviewId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      setSelectedReview(null);
      toast({
        title: t('common.deleted', 'Review deleted'),
        description: t('businessProfile.reviews', 'Your review has been removed')
      });
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('common.error', 'Failed to delete review'),
        variant: "destructive"
      });
    }
  });

  const avgRating = reviews?.length 
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '0.0';

  const ratingCounts = [0, 0, 0, 0, 0];
  reviews?.forEach(r => {
    if (r.rating >= 1 && r.rating <= 5) {
      ratingCounts[r.rating - 1]++;
    }
  });

  return (
    <Card>
      <CardHeader className="flex flex-col space-y-4">
        <div className="flex items-center justify-between w-full">
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            {t('businessProfile.reviews', 'Reviews')}
          </CardTitle>
          
          {currentUserId && (
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <Plus className="h-4 w-4 mr-1" />
                  {t('businessProfile.writeReview', 'Write Review')}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{t('businessProfile.writeReview', 'Write a Review')}</DialogTitle>
                </DialogHeader>
                <ReviewForm
                  businessId={businessId}
                  onSubmit={async (data) => {
                    await createReviewMutation.mutateAsync(data);
                  }}
                  onCancel={() => setIsFormOpen(false)}
                  isLoading={createReviewMutation.isPending}
                />
              </DialogContent>
            </Dialog>
          )}
        </div>

        {reviews && reviews.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4 border-b border-t">
            <div className="flex flex-col items-center justify-center">
              <span className="text-4xl font-bold">{avgRating}</span>
              <div className="flex items-center gap-0.5 my-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`h-4 w-4 ${
                      star <= Math.round(Number(avgRating))
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground"
                    }`}
                  />
                ))}
              </div>
              <span className="text-sm text-muted-foreground">
                {reviews.length} {t('businessProfile.reviews', 'total reviews')}
              </span>
            </div>

            <div className="md:col-span-2 space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = ratingCounts[star - 1];
                const percentage = reviews.length > 0 ? (count / reviews.length) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-2 text-sm">
                    <span className="w-3 text-right">{star}</span>
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                    <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-yellow-400 transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <span className="w-10 text-right text-muted-foreground">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardHeader>
      
      <CardContent className="pt-6">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
        ) : reviews && reviews.length > 0 ? (
          <div className="space-y-3">
            {reviews.map(review => (
              <ReviewCard
                key={review.id}
                review={review}
                onClick={() => setSelectedReview(review)}
                showReplyButton={isBusinessOwner && !review.ownerResponse}
                onReply={() => setReplyingToReview(review)}
                isReported={reportedReviewIds.has(review.id)}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>{t('businessProfile.noReviews', 'No reviews yet')}</p>
            {currentUserId && (
              <p className="text-sm mt-1">{t('businessProfile.beFirstToReview', 'Be the first to leave a review!')}</p>
            )}
          </div>
        )}
      </CardContent>

      <ReviewDetailPopup
        review={selectedReview}
        open={!!selectedReview}
        onClose={() => setSelectedReview(null)}
        isOwner={currentUserId === selectedReview?.userId}
        onDelete={(reviewId) => deleteReviewMutation.mutate(reviewId)}
        onEdit={(review) => {
          setEditingReview(review as unknown as Review);
          setEditComment(review.comment || '');
          setEditRating(review.rating);
          setSelectedReview(null);
        }}
      />

      <Dialog open={!!editingReview} onOpenChange={(open) => !open && setEditingReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('businessProfile.editReview', 'Edit Your Review')}</DialogTitle>
          </DialogHeader>
          {editingReview && (
            <div className="space-y-4">
              <div>
                <Label>{t('businessProfile.rating', 'Rating')}</Label>
                <div className="flex gap-1 mt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} type="button" onClick={() => setEditRating(star)}>
                      <Star className={`h-6 w-6 cursor-pointer ${star <= editRating ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <Label>{t('businessProfile.reviewComment', 'Comment')}</Label>
                <Textarea
                  value={editComment}
                  onChange={(e) => setEditComment(e.target.value)}
                  className="mt-1"
                  rows={4}
                />
              </div>
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setEditingReview(null)}>{t('common.cancel', 'Cancel')}</Button>
                <Button
                  onClick={() => updateReviewMutation.mutate({ reviewId: editingReview.id, comment: editComment, rating: editRating })}
                  disabled={updateReviewMutation.isPending}
                >
                  {t('common.save', 'Save')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!replyingToReview} onOpenChange={(open) => !open && setReplyingToReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('businessProfile.ownerResponse', 'Reply to Review')}</DialogTitle>
          </DialogHeader>
          
          {replyingToReview && (
            <div className="space-y-4">
              <div className="p-3 bg-muted rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <div className="flex">
                    {Array.from({ length: 5 }, (_, i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${
                          i < replyingToReview.rating ? "fill-yellow-400 text-yellow-400" : "text-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-medium">
                    {replyingToReview.author?.fullName || replyingToReview.author?.username || t('common.anonymous', 'Customer')}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground line-clamp-3">
                  {replyingToReview.comment || t('businessProfile.noReviews', 'No comment')}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="reply">{t('businessProfile.ownerResponse', 'Your Response')}</Label>
                <Textarea
                  id="reply"
                  placeholder={t('businessProfile.ownerResponse', 'Write your response to this review...')}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  rows={4}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setReplyingToReview(null)}>
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={() => {
                if (replyingToReview && replyText.trim()) {
                  replyToReviewMutation.mutate({
                    reviewId: replyingToReview.id,
                    response: replyText.trim()
                  });
                }
              }}
              disabled={!replyText.trim() || replyToReviewMutation.isPending}
            >
              {replyToReviewMutation.isPending ? (
                t('common.pleaseWait', 'Posting...')
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  {t('common.submit', 'Post Response')}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

export default BusinessReviewsSection;