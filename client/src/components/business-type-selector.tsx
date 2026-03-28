import React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  UtensilsCrossed, 
  ShoppingBag, 
  Calendar,
  Check,
  ChefHat,
  Coffee,
  Package,
  Scissors,
  Wrench,
  Heart
} from "lucide-react";

interface BusinessTypeOption {
  type: "RESTAURANT" | "SHOP" | "SERVICE";
  title: string;
  description: string;
  icon: React.ComponentType<any>;
  features: string[];
  examples: string[];
  color: string;
}

const businessTypes: BusinessTypeOption[] = [
  {
    type: "RESTAURANT",
    title: "Restaurant",
    description: "Food service and dining establishments",
    icon: UtensilsCrossed,
    features: [
      "Menu management with categories",
      "Table reservation system", 
      "Food ordering (pickup/delivery/dine-in)",
      "Kitchen order management"
    ],
    examples: ["Restaurants", "Cafes", "Bars", "Food Trucks"],
    color: "bg-orange-50 border-orange-200 hover:bg-orange-100"
  },
  {
    type: "SHOP", 
    title: "Retail",
    description: "Product sales and retail businesses",
    icon: ShoppingBag,
    features: [
      "Inventory management with SKU tracking",
      "Bulk CSV product uploads",
      "Wishlist & back-in-stock notifications",
      "Product catalog with variants"
    ],
    examples: ["Boutiques", "Gift Shops", "Electronics", "Groceries"],
    color: "bg-blue-50 border-blue-200 hover:bg-blue-100"
  },
  {
    type: "SERVICE",
    title: "Service",
    description: "Professional services and bookings",
    icon: Calendar,
    features: [
      "Booking calendar with time slots",
      "Service packages and pricing",
      "Staff assignment integration",
      "Appointment management"
    ],
    examples: ["Spas", "Salons", "Repairs", "Consultations"],
    color: "bg-green-50 border-green-200 hover:bg-green-100"
  }
];

interface BusinessTypeSelectorProps {
  selectedType: string | null;
  onSelect: (type: "RESTAURANT" | "SHOP" | "SERVICE") => void;
  disabled?: boolean;
}

export function BusinessTypeSelector({ selectedType, onSelect, disabled = false }: BusinessTypeSelectorProps) {
  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Choose Your Business Type</h2>
        <p className="text-muted-foreground">
          Select the type that best describes your business. This will customize your dashboard and features.
        </p>
        <Badge variant="outline" className="text-xs">
          This cannot be changed after registration
        </Badge>
      </div>

      <div className="grid md:grid-cols-3 gap-4">
        {businessTypes.map((option) => {
          const Icon = option.icon;
          const isSelected = selectedType === option.type;
          
          return (
            <Card 
              key={option.type}
              className={`cursor-pointer transition-all duration-200 relative ${
                isSelected 
                  ? `ring-2 ring-primary ${option.color}` 
                  : `${option.color} hover:shadow-md`
              } ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
              onClick={(event) => {
                if (!disabled) {
                  // Prevent event bubbling that might cause form issues
                  event?.stopPropagation();
                  onSelect(option.type);
                }
              }}
            >
              {isSelected && (
                <div className="absolute -top-2 -right-2 bg-primary text-primary-foreground rounded-full p-1">
                  <Check className="h-4 w-4" />
                </div>
              )}
              
              <CardHeader className="text-center pb-4">
                <div className="flex justify-center mb-2">
                  <Icon className="h-8 w-8 text-primary" />
                </div>
                <CardTitle className="text-lg">{option.title}</CardTitle>
                <CardDescription className="text-sm">
                  {option.description}
                </CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-medium text-sm mb-2">Key Features:</h4>
                  <ul className="space-y-1">
                    {option.features.map((feature, index) => (
                      <li key={index} className="text-xs text-muted-foreground flex items-start gap-1">
                        <span className="text-primary mt-1">•</span>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                
                <div>
                  <h4 className="font-medium text-sm mb-2">Examples:</h4>
                  <div className="flex flex-wrap gap-1">
                    {option.examples.map((example, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {example}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {selectedType && (
        <div className="bg-muted/50 rounded-lg p-4 text-center">
          <p className="text-sm text-muted-foreground">
            Selected: <span className="font-medium text-foreground">
              {businessTypes.find(t => t.type === selectedType)?.title}
            </span>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Your dashboard will be optimized for this business type
          </p>
        </div>
      )}
    </div>
  );
}

// Business type-specific sub-category selectors
interface SubCategorySelectorProps {
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
  selectedCategory: string | null;
  onSelect: (category: string) => void;
}

export function SubCategorySelector({ businessType, selectedCategory, onSelect }: SubCategorySelectorProps) {
  const getSubCategories = () => {
    switch (businessType) {
      case "RESTAURANT":
        return [
          { value: "LOCAL_CUISINE", label: "Local Cuisine", icon: Coffee },
          { value: "DINING", label: "Fine Dining", icon: ChefHat },
          { value: "FAST_FOOD", label: "Fast Food", icon: Coffee },
          { value: "INTERNATIONAL", label: "International", icon: UtensilsCrossed },
          { value: "BAKERY", label: "Bakery / Cafe", icon: Coffee }
        ];
      case "SHOP":
        return [
          { value: "CLOTHING", label: "Clothing / Fashion", icon: Package },
          { value: "ELECTRONICS", label: "Electronics", icon: Package },
          { value: "GROCERIES", label: "Groceries / Food", icon: ShoppingBag },
          { value: "JEWELRY", label: "Gifts / Jewelry", icon: Package },
          { value: "SOUVENIRS", label: "Souvenirs", icon: Package }
        ];
      case "SERVICE":
        return [
          { value: "SPA_WELLNESS", label: "Spa/Wellness", icon: Heart },
          { value: "BEAUTY", label: "Beauty/Salon", icon: Scissors },
          { value: "REPAIR", label: "Repair Services", icon: Wrench },
          { value: "PROFESSIONAL", label: "Professional Services", icon: Calendar }
        ];
      default:
        return [];
    }
  };

  const subCategories = getSubCategories();

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-medium">Select Specific Category</h3>
      <div className="grid grid-cols-2 gap-3">
        {subCategories.map((category) => {
          const Icon = category.icon;
          const isSelected = selectedCategory === category.value;
          
          return (
            <Button
              key={category.value}
              type="button"
              variant={isSelected ? "default" : "outline"}
              className="justify-start h-auto p-4"
              onClick={() => onSelect(category.value)}
            >
              <Icon className="h-4 w-4 mr-2" />
              <span className="text-sm">{category.label}</span>
            </Button>
          );
        })}
      </div>
    </div>
  );
}