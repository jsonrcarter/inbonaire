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
      className={cn(
        "flex items-center space-x-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition-colors",
        isActive
          ? "bg-green-500 text-white hover:bg-green-600 border-green-500"
          : "bg-white text-green-700 hover:bg-green-50 border-green-300",
        className
      )}
      onClick={onClick}
    >
      <Leaf className="h-3.5 w-3.5" />
      <span>Vegan</span>
    </button>
  );
}