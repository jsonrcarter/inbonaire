import React from 'react';
import { Button } from '@/components/ui/button';
import { Leaf, Wheat, Heart, Phone, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DietaryFiltersProps {
  veganActive: boolean;
  glutenFreeActive: boolean;
  healthyChoiceActive: boolean;
  onToggleVegan: () => void;
  onToggleGlutenFree: () => void;
  onToggleHealthyChoice: () => void;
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
  onToggleVegan,
  onToggleGlutenFree,
  onToggleHealthyChoice
}: DietaryFiltersProps) {
  return (
    <div className="flex gap-2 mb-4">
      {/* Vegan Filter - Green */}
      <Button
        variant={veganActive ? "default" : "outline"}
        size="sm"
        onClick={onToggleVegan}
        className={cn(
          "flex items-center gap-2 transition-all duration-200",
          veganActive
            ? "bg-green-600 hover:bg-green-700 text-white border-green-600"
            : "text-green-600 border-green-300 hover:bg-green-50"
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
          "flex items-center gap-2 transition-all duration-200",
          glutenFreeActive
            ? "bg-yellow-500 hover:bg-yellow-600 text-white border-yellow-500"
            : "text-yellow-600 border-yellow-300 hover:bg-yellow-50"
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
          "flex items-center gap-2 transition-all duration-200",
          healthyChoiceActive
            ? "bg-purple-600 hover:bg-purple-700 text-white border-purple-600"
            : "text-purple-600 border-purple-300 hover:bg-purple-50"
        )}
      >
        <Heart className="h-4 w-4" />
        <span className="font-medium">Healthy Choice</span>
      </Button>
    </div>
  );
}

export default DietaryFilters;