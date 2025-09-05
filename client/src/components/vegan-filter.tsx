import { Leaf } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipProvider, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { QuestionMarkCircledIcon } from "@radix-ui/react-icons";

// This file is deprecated - use DietaryFilters component instead
// The new DietaryFilters component in dietary-filters.tsx provides
// comprehensive filtering with Vegan, Gluten-Free, and Healthy Choice options

interface VeganFilterProps {
  isActive: boolean;
  onClick: () => void;
  className?: string;
}

export function VeganFilter({ isActive, onClick, className }: VeganFilterProps) {
  return (
    <div className={className}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "flex items-center space-x-2 px-3 py-1.5 rounded-full text-sm border transition-colors",
          isActive
            ? "bg-green-100 border-green-500 text-green-800 hover:bg-green-200"
            : "bg-gray-50 border-gray-300 text-gray-700 hover:bg-gray-100 dark:bg-gray-800 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-700"
        )}
      >
        <Leaf className={cn("h-4 w-4", isActive ? "text-green-600" : "text-gray-500 dark:text-gray-400")} />
        <span>Vegan Filter</span>
        {isActive && (
          <span className="flex items-center justify-center bg-green-500 text-white text-xs rounded-full h-4 w-4">
            ✓
          </span>
        )}
      </button>

      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button 
              type="button" 
              className="ml-1 text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
            >
              <QuestionMarkCircledIcon className="h-4 w-4" />
            </button>
          </TooltipTrigger>
          <TooltipContent className="max-w-xs">
            <div>
              <p className="font-medium mb-1">What counts as vegan?</p>
              <ul className="text-xs list-disc pl-4 space-y-1">
                <li>Vegan-certified restaurants</li>
                <li>Restaurants with dedicated vegan options</li>
                <li>Eateries that identify as vegan-friendly</li>
              </ul>
              <p className="text-xs mt-2">
                Vegan badges are displayed on certified restaurants.
              </p>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </div>
  );
}