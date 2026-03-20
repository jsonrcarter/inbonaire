import { useLocation } from "wouter";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { InbonaireRating } from "./inbonaire-rating";
import { formatDistanceToNow } from "date-fns";
import { useLanguage } from "@/hooks/use-language";
import { TranslatableText } from "@/components/translatable-text";
import { sanitizePlainText } from "@/lib/sanitize";

interface ReviewCardProps {
  review: {
    id: number;
    rating: number;
    comment: string;
    createdAt: string;
    author: {
      id: number;
      username: string;
      fullName?: string;
      initials: string;
    };
  };
}

export function ReviewCard({ review }: ReviewCardProps) {
  const [, navigate] = useLocation();
  const { t } = useLanguage();

  return (
    <div className="p-3 bg-gray-100 rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          <div
            className="cursor-pointer"
            onClick={() => navigate(`/profile/${review.author.id}`)}
            data-testid={`avatar-review-author-${review.id}`}
          >
            <Avatar className="w-8 h-8 mr-2">
              <AvatarFallback className="bg-primary text-white text-xs font-bold">
                {review.author.initials}
              </AvatarFallback>
            </Avatar>
          </div>
          <div>
            <p className="text-sm font-medium">{review.author.fullName || review.author.username}</p>
            <InbonaireRating rating={review.rating} size="sm" />
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(review.createdAt), { addSuffix: true })}
        </span>
      </div>
      <p className="text-sm"><TranslatableText text={sanitizePlainText(review.comment)} context="customer review" /></p>
    </div>
  );
}
