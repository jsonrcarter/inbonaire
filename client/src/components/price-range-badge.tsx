import { cn } from "@/lib/utils";

interface PriceRangeBadgeProps {
  priceRange: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  className?: string;
}

export function PriceRangeBadge({ priceRange, className }: PriceRangeBadgeProps) {
  const getPriceText = (range: string) => {
    switch (range) {
      case 'LOW': return '$0-30';
      case 'MEDIUM': return '$30-60';
      case 'HIGH': return '$60+';
      default: return range;
    }
  };

  return (
    <span className={cn(
      "text-xs bg-gray-100 rounded px-1.5 py-0.5 text-gray-700",
      className
    )}>
      {getPriceText(priceRange)}
    </span>
  );
}
