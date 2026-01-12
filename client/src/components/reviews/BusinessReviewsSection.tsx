import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Star, MessageSquare, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ReviewCard } from "./ReviewCard";
import { ReviewDetailPopup } from "./ReviewDetailPopup";
import { ReviewForm } from "./ReviewForm";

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
  author?: ReviewAuthor;
  media?: ReviewMedia[];
}

interface BusinessReviewsSectionProps {
  businessId: number;
  businessType: string;
  currentUserId?: number;
}

export function BusinessReviewsSection({ businessId, businessType, currentUserId }: BusinessReviewsSectionProps) {
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: reviews, isLoading } = useQuery<Review[]>({
    queryKey: ['/api/businesses', businessId, 'reviews'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/reviews`);
      if (!res.ok) throw new Error('Failed to fetch reviews');
      return res.json();
    },
    enabled: businessType === 'RESTAURANT' || businessType === 'SERVICE'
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
        
        for (const file of data.media) {
          const formData = new FormData();
          formData.append('file', file);
          formData.append('businessId', `review-${review.id}`);
          
          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
            credentials: 'include'
          });
          
          if (!uploadRes.ok) {
            throw new Error('Failed to upload media file');
          }
          
          const uploadData = await uploadRes.json();
          
          const mediaRes = await apiRequest('POST', `/api/reviews/${review.id}/media`, {
            mediaType,
            mediaUrl: uploadData.url,
            thumbnailUrl: uploadData.url
          });
          
          if (!mediaRes.ok) {
            const error = await mediaRes.json().catch(() => ({ message: 'Failed to attach media to review' }));
            throw new Error(error.message || 'Failed to attach media to review');
          }
        }
      }
      
      return review;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'reviews'] });
      setIsFormOpen(false);
      toast({
        title: "Review submitted",
        description: "Thank you for your feedback!"
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to submit review",
        variant: "destructive"
      });
    }
  });

  if (businessType !== 'RESTAURANT' && businessType !== 'SERVICE') {
    return null;
  }

  const avgRating = reviews?.length 
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '0.0';

  const hasUserReviewed = currentUserId && reviews?.some(r => r.userId === currentUserId);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            Reviews
          </CardTitle>
          {reviews && reviews.length > 0 && (
            <div className="flex items-center gap-1 text-sm">
              <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
              <span className="font-medium">{avgRating}</span>
              <span className="text-muted-foreground">({reviews.length})</span>
            </div>
          )}
        </div>
        
        {currentUserId && !hasUserReviewed && (
          <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1" />
                Write Review
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Write a Review</DialogTitle>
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
      </CardHeader>
      
      <CardContent>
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
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>No reviews yet</p>
            {currentUserId && (
              <p className="text-sm mt-1">Be the first to leave a review!</p>
            )}
          </div>
        )}
      </CardContent>

      <ReviewDetailPopup
        review={selectedReview}
        open={!!selectedReview}
        onClose={() => setSelectedReview(null)}
        isOwner={currentUserId === selectedReview?.userId}
      />
    </Card>
  );
}

export default BusinessReviewsSection;