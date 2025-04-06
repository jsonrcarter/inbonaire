import { cn } from "@/lib/utils";
import { Leaf } from "lucide-react";

interface VeganFilterProps {
  isActive: boolean;
  onClick: () => void;
  className?: string;
}

export function VeganFilter({ 
  isActive, 
  onClick,
  className
}: VeganFilterProps) {
  return (
    <button
      type="button"
      className={cn(
        "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium border transition-colors shadow-sm",
        isActive
          ? "bg-green-600 text-white hover:bg-green-700 border-green-600"
          : "bg-white text-green-700 hover:bg-green-50 border-green-400",
        className
      )}
      onClick={onClick}
    >
      <Leaf className="h-4 w-4" />
      <span>Vegan</span>
    </button>
  );
}