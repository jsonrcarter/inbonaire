import { cn } from "@/lib/utils";
import { Leaf, Info } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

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
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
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
            {isActive && <span className="ml-1 text-xs bg-white text-green-700 px-1.5 py-0.5 rounded-full">ON</span>}
          </button>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <div className="space-y-2 p-1">
            <div className="flex items-center gap-2">
              <Info className="h-4 w-4 text-green-500" />
              <p className="font-medium">What counts as vegan?</p>
            </div>
            <p className="text-xs text-muted-foreground">
              Only restaurants and items certified as vegan with no animal products or byproducts. Businesses must mark items as vegan-friendly in their menu settings.
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}