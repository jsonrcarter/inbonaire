import React from 'react';
import { Button } from '@/components/ui/button';
import { Leaf, Wheat, Heart, Phone, MapPin, Fish, DollarSign, CalendarDays, ChefHat } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DietaryFiltersProps {
  veganActive: boolean;
  glutenFreeActive: boolean;
  healthyChoiceActive: boolean;
  pescatarianActive?: boolean;
  budgetActive?: boolean;
  budgetLimit?: number;
  seasonalActive?: boolean;
  specialActive?: boolean;
  onToggleVegan: () => void;
  onToggleGlutenFree: () => void;
  onToggleHealthyChoice: () => void;
  onTogglePescatarian?: () => void;
  onToggleBudget?: () => void;
  onToggleSeasonal?: () => void;
  onToggleSpecial?: () => void;
}

interface BusinessContactProps {
  business: {
    id: number;
    name: string;
    phone?: string | null;
    address?: string | null;
  };
}

// One-tap business contact component
export function BusinessContact({ business }: BusinessContactProps) {
  const handleCall = () => {
    if (business.phone) {
      window.location.href = `tel:${business.phone}`;
    }
  };

  const handleDirections = () => {
    if (business.address) {
      const encodedAddress = encodeURIComponent(business.address);
      window.open(`https://maps.google.com/maps?q=${encodedAddress}`, '_blank');
    }
  };

  return (
    <div className="flex gap-2">
      {business.phone && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleCall}
          className="flex items-center gap-1 hover:bg-blue-50 hover:border-blue-300"
        >
          <Phone className="h-4 w-4 text-blue-600" />
          <span className="text-blue-600">Call</span>
        </Button>
      )}
      {business.address && (
        <Button
          variant="outline"
          size="sm"
          onClick={handleDirections}
          className="flex items-center gap-1 hover:bg-green-50 hover:border-green-300"
        >
          <MapPin className="h-4 w-4 text-green-600" />
          <span className="text-green-600">Directions</span>
        </Button>
      )}
    </div>
  );
}

export function DietaryFilters({
  veganActive,
  glutenFreeActive,
  healthyChoiceActive,
  pescatarianActive,
  budgetActive,
  budgetLimit,
  seasonalActive,
  specialActive,
  onToggleVegan,
  onToggleGlutenFree,
  onToggleHealthyChoice,
  onTogglePescatarian,
  onToggleBudget,
  onToggleSeasonal,
  onToggleSpecial
}: DietaryFiltersProps) {
  return (
    <div className="flex flex-wrap gap-2 mb-4">
      {/* Budget Filter - Orange */}
      {onToggleBudget && (
        <Button
          variant={budgetActive ? "default" : "outline"}
          size="sm"
          onClick={onToggleBudget}
          className={cn(
            "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
            budgetActive
              ? "bg-orange-500 hover:bg-orange-600 text-white border-orange-500"
              : "text-orange-600 border-orange-500 hover:bg-orange-50 bg-transparent"
          )}
        >
          <DollarSign className="h-4 w-4" />
          <span className="font-medium">Budget {budgetLimit ? `≤$${budgetLimit}` : ''}</span>
        </Button>
      )}

      {/* Vegan Filter - Green */}
      <Button
        variant={veganActive ? "default" : "outline"}
        size="sm"
        onClick={onToggleVegan}
        className={cn(
          "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
          veganActive
            ? "bg-green-500 hover:bg-green-600 text-white border-green-500"
            : "text-green-600 border-green-500 hover:bg-green-50 bg-transparent"
        )}
      >
        <Leaf className="h-4 w-4" />
        <span className="font-medium">Vegan</span>
      </Button>

      {/* Gluten-Free Filter - Yellow */}
      <Button
        variant={glutenFreeActive ? "default" : "outline"}
        size="sm"
        onClick={onToggleGlutenFree}
        className={cn(
          "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
          glutenFreeActive
            ? "bg-yellow-500 hover:bg-yellow-600 text-white border-yellow-500"
            : "text-yellow-600 border-yellow-500 hover:bg-yellow-50 bg-transparent"
        )}
      >
        <Wheat className="h-4 w-4" />
        <span className="font-medium">Gluten-Free</span>
      </Button>

      {/* Healthy Choice Filter - Purple */}
      <Button
        variant={healthyChoiceActive ? "default" : "outline"}
        size="sm"
        onClick={onToggleHealthyChoice}
        className={cn(
          "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
          healthyChoiceActive
            ? "bg-purple-500 hover:bg-purple-600 text-white border-purple-500"
            : "text-purple-600 border-purple-500 hover:bg-purple-50 bg-transparent"
        )}
      >
        <Heart className="h-4 w-4" />
        <span className="font-medium">Healthy Choice</span>
      </Button>

      {/* Pescatarian Filter - Blue */}
      {onTogglePescatarian && (
        <Button
          variant={pescatarianActive ? "default" : "outline"}
          size="sm"
          onClick={onTogglePescatarian}
          className={cn(
            "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
            pescatarianActive
              ? "bg-blue-500 hover:bg-blue-600 text-white border-blue-500"
              : "text-blue-600 border-blue-500 hover:bg-blue-50 bg-transparent"
          )}
        >
          <Fish className="h-4 w-4" />
          <span className="font-medium">Pescatarian</span>
        </Button>
      )}

      {/* Seasonal Filter - Orange */}
      {onToggleSeasonal && (
        <Button
          variant={seasonalActive ? "default" : "outline"}
          size="sm"
          onClick={onToggleSeasonal}
          className={cn(
            "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
            seasonalActive
              ? "bg-orange-500 hover:bg-orange-600 text-white border-orange-500"
              : "text-orange-600 border-orange-500 hover:bg-orange-50 bg-transparent"
          )}
        >
          <CalendarDays className="h-4 w-4" />
          <span className="font-medium">Seasonal</span>
        </Button>
      )}

      {/* Chef's Special Filter - Amber */}
      {onToggleSpecial && (
        <Button
          variant={specialActive ? "default" : "outline"}
          size="sm"
          onClick={onToggleSpecial}
          className={cn(
            "flex items-center gap-2 transition-all duration-200 whitespace-nowrap",
            specialActive
              ? "bg-amber-500 hover:bg-amber-600 text-white border-amber-500"
              : "text-amber-600 border-amber-500 hover:bg-amber-50 bg-transparent"
          )}
        >
          <ChefHat className="h-4 w-4" />
          <span className="font-medium">Chef's Special</span>
        </Button>
      )}
    </div>
  );
}

export default DietaryFilters;