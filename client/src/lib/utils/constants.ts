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
  { id: "ALL_SERVICES", label: "All Services" },
  { id: "SPA_WELLNESS", label: "Spa & Wellness" },
  { id: "RENTAL", label: "Rental" },
  { id: "REPAIR", label: "Repair" },
  { id: "OTHER_SERVICES", label: "Other" }
];

export const SPA_WELLNESS_CATEGORIES = [
  { id: "MASSAGE", label: "Massage" },
  { id: "YOGA", label: "Yoga" },
  { id: "BEAUTY", label: "Beauty Treatments" },
  { id: "FITNESS", label: "Fitness" },
  { id: "DIVE_SHOPS", label: "Dive Shops" },
  { id: "TOUR_GUIDES", label: "Tour Guides" }
];

export const RENTAL_SERVICE_CATEGORIES = [
  { id: "EQUIPMENT_RENTAL", label: "Equipment Rental" },
  { id: "EVENT_SPACE", label: "Event Space" },
  { id: "COMMERCIAL_GEAR", label: "Commercial Gear" },
  { id: "CAR_RENTAL", label: "Car Rental" }
];

export const REPAIR_CATEGORIES = [
  { id: "MECHANICS", label: "Mechanics" },
  { id: "CONTRACTORS", label: "Builders/Contractors" },
  { id: "ELECTRICIANS", label: "Electricians" },
  { id: "PLUMBING", label: "Plumbing" },
  { id: "ELECTRONICS", label: "Electronics" }
];

export const OTHER_SERVICE_CATEGORIES = [
  { id: "TAILORING", label: "Sewing/Tailoring" },
  { id: "CHILDCARE", label: "Babysitting" },
  { id: "PETCARE", label: "Petsitting" },
  { id: "PHOTOGRAPHY", label: "Photography/Videography" },
  { id: "HOME_DECOR", label: "Home Decor/Assembly" },
  { id: "CLEANING", label: "Cleaning Services" },
  { id: "DIGITAL", label: "Digital Services" }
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
