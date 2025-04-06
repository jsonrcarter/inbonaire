export const RESTAURANT_CATEGORIES = [
  { id: "LOCAL_CUISINE", label: "Local Cuisine" },
  { id: "DINING", label: "Dining" },
  { id: "SOUL_FOOD", label: "Soul Food" },
  { id: "FAST_FOOD", label: "Fast Food" },
  { id: "INTERNATIONAL", label: "International" },
  { id: "VEGAN", label: "Vegan" }
];

export const SHOP_CATEGORIES = [
  { id: "CLOTHING", label: "Clothing" },
  { id: "SOUVENIRS", label: "Souvenirs" },
  { id: "GROCERIES", label: "Groceries" },
  { id: "ART", label: "Art" },
  { id: "JEWELRY", label: "Jewelry" }
];

export const SERVICE_CATEGORIES = [
  { id: "DIVE_SHOPS", label: "Dive Shops" },
  { id: "SPA_WELLNESS", label: "Spa & Wellness" },
  { id: "CAR_RENTAL", label: "Car Rental" },
  { id: "TOUR_GUIDES", label: "Tour Guides" }
];

export const DAYS_OF_WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday"
];

export const formatCategory = (category: string): string => {
  return category
    .replace(/_/g, ' ')
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export const formatPriceRange = (priceRange: string): string => {
  switch (priceRange) {
    case 'LOW': return '$0-30';
    case 'MEDIUM': return '$30-60';
    case 'HIGH': return '$60+';
    default: return priceRange;
  }
};
