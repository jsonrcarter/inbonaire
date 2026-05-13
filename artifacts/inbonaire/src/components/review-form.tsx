import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { FlamingoIcon } from "@/lib/flamingo-icon";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";

const reviewSchema = z.object({
  rating: z.number().min(1, "Please select a rating").max(5),
  comment: z.string().min(3, "Comment must be at least 3 characters").max(500, "Comment cannot exceed 500 characters"),
});

type ReviewFormValues = z.infer<typeof reviewSchema>;

interface ReviewFormProps {
  businessId: number;
  onSuccess: () => void;
  onCancel: () => void;
}

export function ReviewForm({ businessId, onSuccess, onCancel }: ReviewFormProps) {
  const [hoverRating, setHoverRating] = useState(0);
  const { toast } = useToast();
  const { t } = useLanguage();
  
  const form = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 0,
      comment: "",
    },
  });
  
  const reviewMutation = useMutation({
    mutationFn: async (data: ReviewFormValues) => {
      const res = await apiRequest("POST", "/api/reviews", {
        businessId,
        rating: data.rating,
        comment: data.comment,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({
        title: t('businessProfile.reviews', 'Review submitted'),
        description: t('common.success', 'Thank you for your feedback!'),
      });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({
        title: t('common.error', 'Error submitting review'),
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  function onSubmit(data: ReviewFormValues) {
    reviewMutation.mutate(data);
  }
  
  return (
    <div className="bg-gray-100 rounded-lg p-4 mb-4">
      <h3 className="font-medium mb-4">{t('businessProfile.writeReview', 'Write a Review')}</h3>
      
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="rating"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('businessProfile.rating', 'Rating')}</FormLabel>
                <FormControl>
                  <div className="flex items-center">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className="mr-1 text-gray-300 focus:outline-none"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => field.onChange(star)}
                      >
                        <FlamingoIcon
                          className={`h-8 w-8 ${
                            (hoverRating || field.value) >= star
                              ? "text-amber-500 fill-amber-500"
                              : "text-gray-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <FormField
            control={form.control}
            name="comment"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('businessProfile.customerReviews', 'Your Review')}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t('businessProfile.writeReview', 'Share your experience with this business...')}
                    className="resize-none min-h-[100px]"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          
          <div className="flex justify-end space-x-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={reviewMutation.isPending}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              type="submit"
              disabled={reviewMutation.isPending}
            >
              {reviewMutation.isPending ? t('common.pleaseWait', 'Submitting...') : t('common.submit', 'Submit Review')}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
