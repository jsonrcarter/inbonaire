import { InbonaireIcon } from "@/lib/inbonaire-icon";
import { cn } from "@/lib/utils";

interface InbonaireRatingProps {
  rating: number;
  max?: number;
  className?: string;
  showCount?: boolean;
  count?: number;
  size?: 'sm' | 'md' | 'lg';
  onChange?: (rating: number) => void;
  readOnly?: boolean;
}

export function InbonaireRating({
  rating,
  max = 5,
  className,
  showCount = false,
  count = 0,
  size = 'md',
  onChange,
  readOnly = true
}: InbonaireRatingProps) {
  // Sizes not needed anymore as we use the InbonaireIcon's size prop directly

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
            <InbonaireIcon
              size={size === 'sm' ? 12 : size === 'md' ? 16 : 20}
              className={cn(
                i < rating ? "opacity-100" : "opacity-30",
                !readOnly && "transition-opacity duration-150"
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
