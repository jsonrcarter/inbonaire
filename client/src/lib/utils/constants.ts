export const RESTAURANT_CATEGORIES = [
  { id: "LOCAL_CUISINE", label: "Local Cuisine" },
  { id: "DINING", label: "Dining" },
  { id: "SOUL_FOOD", label: "Soul Food" },
  { id: "FAST_FOOD", label: "Fast Food" },
  { id: "INTERNATIONAL", label: "International" },
  { id: "VEGAN", label: "Vegan" }
];

export const SHOP_CATEGORIES = [
  { id: "PRODUCTS", label: "Products" },
  { id: "CLOTHING", label: "Clothing" },
  { id: "SOUVENIRS", label: "Souvenirs" },
  { id: "GROCERIES", label: "Groceries" },
  { id: "ART", label: "Art" },
  { id: "JEWELRY", label: "Jewelry" },
  { id: "SERVICES", label: "Services" },
  { id: "OTHER", label: "Other" }
];

export const RENTAL_CATEGORIES = [
  { id: "ALL_RENTALS", label: "All Rentals" },
  { id: "VEHICLE_RENTALS", label: "Vehicle Rentals" },
  { id: "CAR_RENTALS", label: "Cars" },
  { id: "BIKE_RENTALS", label: "Bikes" },
  { id: "BOAT_RENTALS", label: "Boats" },
  { id: "HOME_RENTALS", label: "Home Rentals" },
  { id: "VACATION_HOMES", label: "Vacation Homes" },
  { id: "ROOM_RENTALS", label: "Rooms" },
  { id: "EQUIPMENT_RENTALS", label: "Equipment Rentals" },
  { id: "EVENT_GEAR", label: "Event Gear" },
  { id: "OTHER_RENTALS", label: "Other Rentals" }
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
