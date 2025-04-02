import { FlamingoIcon } from "@/lib/flamingo-icon";
import { cn } from "@/lib/utils";

interface FlamingoRatingProps {
  rating: number;
  max?: number;
  className?: string;
  showCount?: boolean;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (rating: number) => void;
  readOnly?: boolean;
}

export function FlamingoRating({
  rating,
  max = 5,
  className,
  showCount = false,
  count = 0,
  size = 'md',
  onChange,
  readOnly = true
}: FlamingoRatingProps) {
  const sizeClasses = {
    sm: 'h-3 w-3',
    md: 'h-4 w-4',
    lg: 'h-5 w-5'
  };

  return (
    <div className={cn("flex items-center", className)}>
      <div className="flex items-center">
        {Array.from({ length: max }).map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => !readOnly && onChange?.(i + 1)}
            className={cn(
              "text-gray-300",
              size === 'sm' ? 'mr-0.5' : size === 'md' ? 'mr-1' : 'mr-1.5',
              readOnly && "cursor-default"
            )}
            disabled={readOnly}
          >
            <FlamingoIcon
              className={cn(
                sizeClasses[size],
                i < rating ? "text-amber-500 fill-amber-500" : "text-gray-300",
                !readOnly && "transition-colors duration-150"
              )}
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
      {showCount && (
        <span className={cn(
          "text-muted-foreground ml-1",
          size === 'sm' ? 'text-xs' : size === 'md' ? 'text-sm' : 'text-base'
        )}>
          ({count})
        </span>
      )}
    </div>
  );
}
