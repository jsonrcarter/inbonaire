export const RESTAURANT_CATEGORIES = [
  { id: "LOCAL_CUISINE", label: "Local Cuisine" },
  { id: "DINING", label: "Fine Dining" },
  { id: "INTERNATIONAL", label: "International" },
  { id: "FAST_FOOD", label: "Fast Food" },
  { id: "VEGAN", label: "Vegan / Health Food" },
  { id: "FOOD_TRUCK", label: "Food Truck" },
  { id: "HOME_KITCHEN", label: "Home Kitchen" },
  { id: "BAKERY", label: "Bakery" }
];

export const SHOP_CATEGORIES = [
  { id: "ALL", label: "All", icon: "ShoppingBag" },
  { id: "CLOTHING", label: "Clothing", icon: "Shirt" },
  { id: "GROCERIES", label: "Groceries & Food", icon: "Apple" },
  { id: "JEWELRY", label: "Gifts & Jewelry", icon: "Gift" },
  { id: "ART", label: "Art & Crafts", icon: "Heart" },
  { id: "SOUVENIRS", label: "Souvenirs", icon: "Gift" },
  { id: "ELECTRONICS", label: "Electronics", icon: "Laptop" },
  { id: "PRODUCTS", label: "General Products", icon: "ShoppingBag" },
  { id: "OTHER", label: "Other", icon: "Home" },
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
  { id: "SPECIALISTS", label: "Specialist", icon: "Wrench" },
  { id: "RENTAL", label: "Rentals", icon: "Car" }
];

export const CATEGORY_OPTIONS: Record<string, { value: string; label: string }[]> = {
  RESTAURANT: [
    { value: "LOCAL_CUISINE", label: "Local Cuisine" },
    { value: "DINING", label: "Fine Dining" },
    { value: "INTERNATIONAL", label: "International" },
    { value: "FAST_FOOD", label: "Fast Food" },
    { value: "FOOD_TRUCK", label: "Food Truck" },
    { value: "HOME_KITCHEN", label: "Home Kitchen" },
    { value: "BAKERY", label: "Bakery / Café" },
    { value: "VEGAN", label: "Vegan / Health Food" },
  ],
  SHOP: [
    { value: "CLOTHING", label: "Clothing & Fashion" },
    { value: "GROCERIES", label: "Groceries & Food" },
    { value: "JEWELRY", label: "Gifts & Jewelry" },
    { value: "ART", label: "Art & Crafts" },
    { value: "SOUVENIRS", label: "Souvenirs" },
    { value: "ELECTRONICS", label: "Electronics" },
    { value: "PRODUCTS", label: "General Products" },
    { value: "OTHER", label: "Other" },
  ],
  SERVICE: [
    { value: "SPA_WELLNESS", label: "Spa & Wellness" },
    { value: "BEAUTY", label: "Beauty & Salon" },
    { value: "MASSAGE", label: "Massage" },
    { value: "FITNESS", label: "Gym & Fitness" },
    { value: "YOGA", label: "Yoga & Sports" },
    { value: "DIVE_SHOPS", label: "Dive & Water Sports" },
    { value: "RENTAL", label: "Rentals (Vehicles, Housing)" },
    { value: "CAR_RENTAL", label: "Car Rental" },
    { value: "REPAIR", label: "Repair Services" },
    { value: "MECHANICS", label: "Auto Mechanic" },
    { value: "CONTRACTORS", label: "Contractors & Builders" },
    { value: "ELECTRICIANS", label: "Electricians" },
    { value: "PLUMBING", label: "Plumbing" },
    { value: "ELECTRONICS", label: "IT & Electronics Repair" },
    { value: "PHOTOGRAPHY", label: "Photography & Media" },
    { value: "CHILDCARE", label: "Childcare" },
    { value: "PETCARE", label: "Pet Care" },
    { value: "TAILORING", label: "Tailor" },
    { value: "CLEANING", label: "Cleaning" },
    { value: "OTHER_SERVICES", label: "Health & Clinic" },
    { value: "DIGITAL", label: "Digital Services" },
    { value: "OTHER", label: "Other Services" },
  ],
};

// Wellness Sub-tabs (Beauty, Care, Fitness)
export const WELLNESS_SUB_TABS = [
  { id: "BEAUTY", label: "Beauty" },
  { id: "CARE", label: "Care" },
  { id: "FITNESS", label: "Fitness" }
];

// Wellness - Beauty Categories (using actual DB enum values)
export const BEAUTY_CATEGORIES = [
  { id: "SPA_WELLNESS", label: "Spa & Wellness" },
  { id: "BEAUTY", label: "Beauty & Salon" },
  { id: "MASSAGE", label: "Massage" },
  { id: "TAILORING", label: "Tailor" }
];

// Wellness - Care Categories (using actual DB enum values)
export const CARE_CATEGORIES = [
  { id: "OTHER_SERVICES", label: "Health & Clinic" },
  { id: "CHILDCARE", label: "Childcare" },
  { id: "PETCARE", label: "Pet Care" }
];

// Wellness - Fitness Categories (using actual DB enum values)
export const FITNESS_CATEGORIES = [
  { id: "FITNESS", label: "Gym & Fitness" },
  { id: "YOGA", label: "Yoga & Sports" },
  { id: "DIVE_SHOPS", label: "Dive & Water Sports" }
];

// Rentals Sub-tabs (Vehicles and Housing only per spec)
export const RENTAL_SUB_TABS = [
  { id: "VEHICLES", label: "Vehicles" },
  { id: "HOUSING", label: "Housing" }
];

// Legacy exports for backward compatibility (no filters on rentals per spec)
export const VEHICLE_RENTAL_CATEGORIES: { id: string; label: string }[] = [];
export const HOUSING_RENTAL_CATEGORIES: { id: string; label: string }[] = [];
export const EQUIPMENT_RENTAL_CATEGORIES: { id: string; label: string }[] = [];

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

// Specialist Categories (no subcategories, direct categories only)
export const SPECIALIST_CATEGORIES = [
  { id: "TECHNICIAN", label: "Technician" },
  { id: "EDUCATION", label: "Education" },
  { id: "LAW_FINANCE", label: "Law & Finance" },
  { id: "MEDIA", label: "Media" },
  { id: "OTHER", label: "Other" }
];

// Legacy: Specialists Sub-tabs (kept for backward compatibility)
export const SPECIALIST_SUB_TABS = [
  { id: "TECHNICIAN", label: "Technician" },
  { id: "EDUCATION", label: "Education" },
  { id: "LAW_FINANCE", label: "Law & Finance" },
  { id: "MEDIA", label: "Media" },
  { id: "OTHER", label: "Other" }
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