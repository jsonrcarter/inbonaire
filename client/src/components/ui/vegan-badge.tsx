import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";

interface VeganBadgeProps {
  size?: 'sm' | 'md';
  className?: string;
}

export function VeganBadge({ size = 'md', className }: VeganBadgeProps) {
  return (
    <div 
      className={cn(
        "flex items-center bg-green-600 text-white rounded-full",
        size === 'sm' ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-1 text-sm',
        className
      )}
    >
      <Leaf className={size === 'sm' ? 'h-3 w-3 mr-0.5' : 'h-4 w-4 mr-1'} />
      <span>Vegan</span>
    </div>
  );
}