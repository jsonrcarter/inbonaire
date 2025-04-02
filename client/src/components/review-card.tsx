import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { InbonaireRating } from "./inbonaire-rating";
import { formatDistanceToNow } from "date-fns";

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
  return (
    <div className="p-3 bg-gray-100 rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center">
          <Avatar className="w-8 h-8 mr-2">
            <AvatarFallback className="bg-primary text-white text-xs font-bold">
              {review.author.initials}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-medium">{review.author.fullName || review.author.username}</p>
            <InbonaireRating rating={review.rating} size="sm" />
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {formatDistanceToNow(new Date(review.createdAt), { addSuffix: true })}
        </span>
      </div>
      <p className="text-sm">{review.comment}</p>
    </div>
  );
}
