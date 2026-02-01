import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface LowStockBadgeProps {
  stock: number;
  threshold?: number;
  className?: string;
}

export function LowStockBadge({ stock, threshold = 5, className }: LowStockBadgeProps) {
  if (stock <= 0) {
    return (
      <Badge 
        variant="destructive" 
        className={cn("bg-red-600 text-white text-xs", className)}
      >
        Sold Out
      </Badge>
    );
  }
  
  if (stock <= threshold) {
    return (
      <Badge 
        variant="secondary" 
        className={cn(
          "bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300 text-xs",
          "animate-pulse",
          className
        )}
      >
        <AlertTriangle className="h-3 w-3 mr-1" />
        Only {stock} left!
      </Badge>
    );
  }
  
  return null;
}
