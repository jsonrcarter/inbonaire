export const RESTAURANT_CATEGORIES = [
  { id: "LOCAL_CUISINE", label: "Local Cuisine" },
  { id: "FINE_DINING", label: "Fine dining" },
  { id: "INTERNATIONAL", label: "International" },
  { id: "FAST_FOOD", label: "Fast food" },
  { id: "FOOD_TRUCK", label: "Food Trucks & Home Kitchens" },
  { id: "SEAFOOD", label: "Seafood" },
  { id: "ITALIAN", label: "Italian" },
  { id: "ASIAN", label: "Asian" },
  { id: "MEXICAN", label: "Mexican" }
];

export const SHOP_CATEGORIES = [
  { id: "ALL", label: "All", icon: "ShoppingBag" },
  { id: "CLOTHING", label: "Clothing", icon: "Shirt" },
  { id: "FOOD_SUPPLIES", label: "Food & Supplies", icon: "Apple" },
  { id: "GIFTS_JEWELRY", label: "Gifts & Jewelry", icon: "Gift" },
  { id: "FURNITURE_HOME", label: "Furniture & Home", icon: "Sofa" },
  { id: "HARDWARE", label: "Hardware", icon: "Wrench" },
  { id: "TECH", label: "Electronics", icon: "Laptop" },
  { id: "HEALTH", label: "Health", icon: "Heart" },
  { id: "HOME_SHOP", label: "Home Shop", icon: "Home" },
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
  { id: "WELLNESS", label: "Wellness", icon: "Heart" },
  { id: "RENTAL", label: "Rentals", icon: "Car" },
  { id: "SPECIALISTS", label: "Specialists", icon: "GraduationCap" }
];

// Wellness Sub-tabs
export const WELLNESS_SUB_TABS = [
  { id: "BEAUTY", label: "Beauty" },
  { id: "FITNESS", label: "Fitness" },
  { id: "CARE", label: "Care" }
];

// Wellness - Beauty Categories
export const BEAUTY_CATEGORIES = [
  { id: "SPA", label: "Spa" },
  { id: "SALON", label: "Salon" },
  { id: "BARBERSHOP", label: "Barbershop" },
  { id: "MAKEUP", label: "Makeup" },
  { id: "TAILORS", label: "Tailors" }
];

// Wellness - Fitness Categories
export const FITNESS_CATEGORIES = [
  { id: "GYM", label: "Gym" },
  { id: "PHYSIOTHERAPIST", label: "Physiotherapist" },
  { id: "PRIVATE_TRAINER", label: "Private Trainer" },
  { id: "SELF_DEFENCE", label: "Self Defence" },
  { id: "GROUP_CLASSES", label: "Group Classes" }
];

// Wellness - Care Categories
export const CARE_CATEGORIES = [
  { id: "ELDERLY_CARE", label: "Elderly Care" },
  { id: "DENTAL", label: "Dental Services" },
  { id: "PSYCHOLOGIST", label: "Psychologist" },
  { id: "BABYSITTING", label: "Babysitting" }
];

// Rentals Sub-tabs
export const RENTAL_SUB_TABS = [
  { id: "VEHICLES", label: "Vehicles" },
  { id: "HOUSING", label: "Housing" },
  { id: "EQUIPMENT", label: "Equipment" }
];

// Rentals - Vehicles Categories
export const VEHICLE_RENTAL_CATEGORIES = [
  { id: "CAR_RENTAL", label: "Car Rental" },
  { id: "MOTORBIKE_RENTAL", label: "Motorbike Rental" },
  { id: "OTHER_VEHICLE", label: "Other Vehicles" }
];

// Rentals - Housing Categories
export const HOUSING_RENTAL_CATEGORIES = [
  { id: "LONG_TERM", label: "Long-term Rent" },
  { id: "SHORT_TERM", label: "Short-term Rent" },
  { id: "COMMERCIAL", label: "Commercial Rent" }
];

// Rentals - Equipment Categories
export const EQUIPMENT_RENTAL_CATEGORIES = [
  { id: "HEAVY_EQUIPMENT", label: "Heavy Equipment" },
  { id: "PARTY_RENTAL", label: "Party Rental" },
  { id: "OTHER_EQUIPMENT", label: "Other Equipment" }
];

// Technicians Sub-tabs
export const TECHNICIAN_SUB_TABS = [
  { id: "TECHNICIANS", label: "Technicians" },
  { id: "BUILDERS", label: "Builders" }
];

// Technicians - Technicians Categories
export const TECHNICIAN_CATEGORIES = [
  { id: "AUTO_MECHANIC", label: "Auto Mechanic" },
  { id: "ELECTRICIAN", label: "Electrician" },
  { id: "IT_SPECIALIST", label: "IT Specialist" },
  { id: "OTHER_TECH", label: "Other Technicians" }
];

// Technicians - Builders Categories
export const BUILDER_CATEGORIES = [
  { id: "BUILDER", label: "Builder" },
  { id: "CONTRACTOR", label: "Contractor" },
  { id: "CONSTRUCTION", label: "Construction Company" },
  { id: "PLUMBER", label: "Plumber" },
  { id: "LANDSCAPER", label: "Landscaper" },
  { id: "POOL_CLEANER", label: "Pool Cleaner" }
];

// Specialists Sub-tabs (now includes Technicians and Builders)
export const SPECIALIST_SUB_TABS = [
  { id: "TECHNICIANS", label: "Technicians" },
  { id: "BUILDERS", label: "Builders" },
  { id: "EDUCATION", label: "Education" },
  { id: "LAW_FINANCE", label: "Law & Finance" },
  { id: "MEDIA", label: "Media" },
  { id: "NON_PROFIT", label: "Non-profit" }
];

// Specialists - Education Categories
export const EDUCATION_CATEGORIES = [
  { id: "TUTOR", label: "Tutor Services" },
  { id: "MUSIC_LESSONS", label: "Music Lessons" },
  { id: "DANCE_LESSONS", label: "Dance Lessons" },
  { id: "SELF_DEFENSE", label: "Self-Defense Classes" },
  { id: "MARTIAL_ARTS", label: "Martial Arts" }
];

// Specialists - Law & Finance Categories
export const LAW_FINANCE_CATEGORIES = [
  { id: "ACCOUNTING", label: "Accounting Services" },
  { id: "LAW_OFFICE", label: "Law Office" },
  { id: "FINANCIAL", label: "Financial Firms" }
];

// Specialists - Media Categories
export const MEDIA_CATEGORIES = [
  { id: "PHOTOGRAPHY", label: "Photography" },
  { id: "DJ_ENTERTAINMENT", label: "DJ & Entertainment" },
  { id: "RADIO", label: "Radio Station" },
  { id: "VIDEOGRAPHY", label: "Videography" },
  { id: "TV_STATION", label: "TV Station" },
  { id: "INTERNET_PROVIDER", label: "Internet Provider" }
];

// Specialists - Non-profit Categories
export const NON_PROFIT_CATEGORIES = [
  { id: "CHARITY", label: "Charity Organization" },
  { id: "FOUNDATION", label: "Foundation" },
  { id: "COMMUNITY_ORG", label: "Community Organization" },
  { id: "ENVIRONMENTAL", label: "Environmental Organization" },
  { id: "ANIMAL_WELFARE", label: "Animal Welfare" },
  { id: "YOUTH_ORG", label: "Youth Organization" },
  { id: "OTHER_NON_PROFIT", label: "Other Non-profit" }
];

// Legacy exports for backward compatibility
export const SPA_WELLNESS_CATEGORIES = WELLNESS_SUB_TABS;
export const RENTAL_SERVICE_CATEGORIES = RENTAL_SUB_TABS;
export const REPAIR_CATEGORIES = TECHNICIAN_CATEGORIES;
export const OTHER_SERVICE_CATEGORIES = EDUCATION_CATEGORIES;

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