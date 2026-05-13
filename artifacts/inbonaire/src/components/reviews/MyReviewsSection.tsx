import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Star, MessageSquare, Edit2, Trash2, Store } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { ReviewCard } from "./ReviewCard";
import { ReviewDetailPopup } from "./ReviewDetailPopup";
import { ReviewForm } from "./ReviewForm";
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

interface ReviewBusiness {
  id: number;
  name: string;
  imageUrl?: string;
  businessType: string;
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
  business?: ReviewBusiness;
  media?: ReviewMedia[];
}

interface MyReviewsSectionProps {
  userId: number;
  isOwnProfile: boolean;
}

export function MyReviewsSection({ userId, isOwnProfile }: MyReviewsSectionProps) {
  const [selectedReview, setSelectedReview] = useState<Review | null>(null);
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [deletingReviewId, setDeletingReviewId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { t } = useLanguage();

  const { data: reviews, isLoading } = useQuery<Review[]>({
    queryKey: ['/api/users', userId, 'reviews'],
    queryFn: async () => {
      const res = await fetch(`/api/users/${userId}/reviews`);
      if (!res.ok) throw new Error('Failed to fetch reviews');
      return res.json();
    }
  });

  const updateReviewMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: { rating: number; comment: string } }) => {
      return apiRequest('PUT', `/api/reviews/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users', userId, 'reviews'] });
      setEditingReview(null);
      toast({
        title: t('businessProfile.reviews', 'Review updated'),
        description: t('common.success', 'Your review has been updated successfully')
      });
    },
    onError: () => {
      toast({
        title: t('common.error', 'Error'),
        description: t('common.error', 'Failed to update review'),
        variant: "destructive"
      });
    }
  });

  const deleteReviewMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/reviews/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/users', userId, 'reviews'] });
      setDeletingReviewId(null);
      setSelectedReview(null);
      toast({
        title: t('businessProfile.reviews', 'Review deleted'),
        description: t('common.success', 'Your review has been removed')
      });
    },
    onError: () => {
      toast({
        title: t('common.error', 'Error'),
        description: t('common.error', 'Failed to delete review'),
        variant: "destructive"
      });
    }
  });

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

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            {isOwnProfile ? t('businessProfile.customerReviews', 'My Reviews') : t('businessProfile.reviews', 'Reviews')}
            {reviews && reviews.length > 0 && (
              <Badge variant="secondary" className="ml-2">{reviews.length}</Badge>
            )}
          </CardTitle>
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
                <Card 
                  key={review.id} 
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => setSelectedReview(review)}
                >
                  <CardContent className="p-4">
                    <div className="flex gap-3">
                      {review.business?.imageUrl ? (
                        <Avatar className="h-12 w-12 rounded-lg flex-shrink-0">
                          <AvatarImage src={review.business.imageUrl} alt={review.business.name} />
                          <AvatarFallback className="rounded-lg">
                            <Store className="h-6 w-6" />
                          </AvatarFallback>
                        </Avatar>
                      ) : (
                        <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                          <Store className="h-6 w-6 text-muted-foreground" />
                        </div>
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="font-medium truncate">
                            {review.business?.name || t('common.unknown', 'Unknown Business')}
                          </span>
                          <span className="text-xs text-muted-foreground whitespace-nowrap">
                            {formatDistanceToNow(new Date(review.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-2 mb-2">
                          <Badge variant="outline" className="text-xs">
                            {review.business?.businessType}
                          </Badge>
                          <div className="flex">{renderStars(review.rating)}</div>
                        </div>
                        
                        {review.comment && (
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            <TranslatableText text={review.comment} context="customer review" />
                          </p>
                        )}
                        
                        {isOwnProfile && (
                          <div className="flex gap-2 mt-2" onClick={e => e.stopPropagation()}>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => setEditingReview(review)}
                            >
                              <Edit2 className="h-3 w-3 mr-1" />
                              {t('common.edit', 'Edit')}
                            </Button>
                            <Button 
                              size="sm" 
                              variant="destructive"
                              onClick={() => setDeletingReviewId(review.id)}
                            >
                              <Trash2 className="h-3 w-3 mr-1" />
                              {t('common.delete', 'Delete')}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <MessageSquare className="h-10 w-10 mx-auto mb-2 opacity-50" />
              <p>{isOwnProfile ? t('businessProfile.noReviews', "You haven't written any reviews yet") : t('businessProfile.noReviews', 'No reviews yet')}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <ReviewDetailPopup
        review={selectedReview}
        open={!!selectedReview && !editingReview}
        onClose={() => setSelectedReview(null)}
        isOwner={isOwnProfile}
        onEdit={isOwnProfile ? (review: any) => setEditingReview(review) : undefined}
        onDelete={isOwnProfile ? (id) => setDeletingReviewId(id) : undefined}
      />

      <Dialog open={!!editingReview} onOpenChange={(open) => !open && setEditingReview(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('common.edit', 'Edit Review')}</DialogTitle>
          </DialogHeader>
          {editingReview && (
            <ReviewForm
              businessId={editingReview.businessId}
              initialRating={editingReview.rating}
              initialComment={editingReview.comment || ""}
              isEditing
              onSubmit={async (data) => {
                await updateReviewMutation.mutateAsync({
                  id: editingReview.id,
                  data: { rating: data.rating, comment: data.comment }
                });
              }}
              onCancel={() => setEditingReview(null)}
              isLoading={updateReviewMutation.isPending}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingReviewId} onOpenChange={(open) => !open && setDeletingReviewId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('common.delete', 'Delete Review')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('common.confirmDelete', 'Are you sure you want to delete this review? This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingReviewId && deleteReviewMutation.mutate(deletingReviewId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteReviewMutation.isPending ? t('common.pleaseWait', 'Deleting...') : t('common.delete', 'Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export default MyReviewsSection;