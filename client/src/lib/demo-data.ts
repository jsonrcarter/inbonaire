// Demo data service for business type customization system
// Optimized for crisp image display and realistic content

export interface DemoMenuItem {
  id: number;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  dietary?: string[];
  popular?: boolean;
}

export interface DemoProduct {
  id: number;
  name: string;
  description: string;
  price: string;
  image: string;
  category: string;
  inStock: boolean;
  rating?: number;
  tags?: string[];
}

export interface DemoService {
  id: number;
  name: string;
  description: string;
  price: string;
  duration: string;
  category: string;
  staff?: string[];
  popular?: boolean;
}

// High-quality restaurant menu items
export const restaurantMenuItems: DemoMenuItem[] = [
  {
    id: 1,
    name: "Keshi Yena Traditional",
    description: "Bonaire's signature stuffed cheese with chicken, olives, raisins and local spices",
    price: "32",
    image: "https://images.unsplash.com/photo-1574484284002-952d92456975?w=800&h=600&fit=crop&auto=format&q=85",
    category: "mains",
    dietary: ["gluten-free"],
    popular: true
  },
  {
    id: 2,
    name: "Fresh Catch Ceviche",
    description: "Daily fresh fish marinated in citrus with red onion, cilantro and scotch bonnet",
    price: "24",
    image: "https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=800&h=600&fit=crop&auto=format&q=85",
    category: "appetizers",
    dietary: ["pescatarian", "gluten-free"],
    popular: true
  },
  {
    id: 3,
    name: "Coconut Curry Grouper",
    description: "Local grouper in coconut curry with plantains and island vegetables",
    price: "38",
    image: "https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?w=800&h=600&fit=crop&auto=format&q=85",
    category: "mains",
    dietary: ["gluten-free"],
    popular: false
  },
  {
    id: 4,
    name: "Iguana Soup",
    description: "Traditional island soup with iguana meat, vegetables and herbs",
    price: "28",
    image: "https://images.unsplash.com/photo-1547592166-23ac45744acd?w=800&h=600&fit=crop&auto=format&q=85",
    category: "mains",
    dietary: [],
    popular: false
  },
  {
    id: 5,
    name: "Caribbean Rum Punch",
    description: "Traditional island rum punch with fresh tropical fruits and spices",
    price: "12",
    image: "https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=800&h=600&fit=crop&auto=format&q=85",
    category: "drinks",
    dietary: ["vegan"],
    popular: true
  },
  {
    id: 6,
    name: "Fresh Coconut Water",
    description: "Straight from the coconut, naturally refreshing and hydrating",
    price: "8",
    image: "https://images.unsplash.com/photo-1587486937773-7f9b6f391bb2?w=800&h=600&fit=crop&auto=format&q=85",
    category: "drinks",
    dietary: ["vegan", "healthy"],
    popular: false
  },
  {
    id: 7,
    name: "Mango Passion Smoothie",
    description: "Blend of fresh mango, passion fruit, and island honey",
    price: "10",
    image: "https://images.unsplash.com/photo-1505252585461-04db1eb84625?w=800&h=600&fit=crop&auto=format&q=85",
    category: "drinks",
    dietary: ["vegan", "healthy"],
    popular: true
  },
  {
    id: 8,
    name: "Local Coffee",
    description: "Bonaire roasted coffee served hot or iced",
    price: "6",
    image: "https://images.unsplash.com/photo-1511920170033-f8396924c348?w=800&h=600&fit=crop&auto=format&q=85",
    category: "drinks",
    dietary: ["vegan"],
    popular: false
  },
  {
    id: 9,
    name: "Tropical Acai Bowl",
    description: "Acai, mango, passion fruit with coconut flakes, granola and local honey",
    price: "18",
    image: "https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?w=800&h=600&fit=crop&auto=format&q=85",
    category: "desserts",
    dietary: ["vegan", "gluten-free"],
    popular: false
  },
  {
    id: 6,
    name: "Conch Fritters",
    description: "Crispy conch fritters with spicy mayo and lime zest",
    price: "16",
    image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=800&h=600&fit=crop&auto=format&q=85",
    category: "appetizers",
    dietary: [],
    popular: true
  }
];

// High-quality retail products
export const retailProducts: DemoProduct[] = [
  {
    id: 1,
    name: "Bonaire Salt Crystals",
    description: "Premium sea salt crystals harvested from Bonaire's solar salt works",
    price: "12",
    image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=800&h=600&fit=crop&auto=format&q=85",
    category: "gourmet",
    inStock: true,
    rating: 4.8,
    tags: ["local", "gourmet", "authentic"]
  },
  {
    id: 2,
    name: "Handwoven Caribbean Bag",
    description: "Colorful handwoven bag by local artisans using traditional techniques",
    price: "45",
    image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&h=600&fit=crop&auto=format&q=85",
    category: "accessories",
    inStock: true,
    rating: 4.9,
    tags: ["handmade", "local", "sustainable"]
  },
  {
    id: 3,
    name: "Coral Reef Print Shirt",
    description: "Lightweight cotton shirt featuring Bonaire's coral reef artwork",
    price: "38",
    image: "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&h=600&fit=crop&auto=format&q=85",
    category: "clothing",
    inStock: true,
    rating: 4.6,
    tags: ["cotton", "local-design", "sustainable"]
  },
  {
    id: 4,
    name: "Flamingo Coffee Beans",
    description: "Single-origin coffee beans roasted on the island with tropical notes",
    price: "22",
    image: "https://images.unsplash.com/photo-1559056199-641a0ac8b55e?w=800&h=600&fit=crop&auto=format&q=85",
    category: "gourmet",
    inStock: true,
    rating: 4.7,
    tags: ["coffee", "local-roasted", "premium"]
  },
  {
    id: 5,
    name: "Diving Mask & Snorkel Set",
    description: "Professional diving equipment perfect for exploring Bonaire's reefs",
    price: "85",
    image: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800&h=600&fit=crop&auto=format&q=85",
    category: "sports",
    inStock: false,
    rating: 4.9,
    tags: ["diving", "professional", "reef-ready"]
  },
  {
    id: 6,
    name: "Island Spice Collection",
    description: "Collection of 6 authentic Caribbean spices used in local cuisine",
    price: "28",
    image: "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?w=800&h=600&fit=crop&auto=format&q=85",
    category: "gourmet",
    inStock: true,
    rating: 4.8,
    tags: ["spices", "authentic", "cooking"]
  }
];

// High-quality service offerings
export const serviceOfferings: DemoService[] = [
  {
    id: 1,
    name: "Deep Tissue Massage",
    description: "Therapeutic deep tissue massage using local coconut oils and island techniques",
    price: "85",
    duration: "75 minutes",
    category: "massage",
    staff: ["Maria Santos", "Elena Rodriguez"],
    popular: true
  },
  {
    id: 2,
    name: "Tropical Facial Treatment",
    description: "Rejuvenating facial using aloe vera, coconut and tropical fruit extracts",
    price: "65",
    duration: "60 minutes",
    category: "skincare",
    staff: ["Isabella Garcia", "Sofia Martinez"],
    popular: false
  },
  {
    id: 3,
    name: "Hot Stone Therapy",
    description: "Relaxing hot stone therapy using volcanic stones from the island",
    price: "95",
    duration: "90 minutes",
    category: "massage",
    staff: ["Maria Santos"],
    popular: true
  },
  {
    id: 4,
    name: "Couples Relaxation Package",
    description: "Side-by-side massage and facial treatment for couples",
    price: "180",
    duration: "120 minutes",
    category: "packages",
    staff: ["Maria Santos", "Elena Rodriguez"],
    popular: false
  },
  {
    id: 5,
    name: "Reflexology Session",
    description: "Traditional foot reflexology to improve circulation and reduce stress",
    price: "55",
    duration: "45 minutes",
    category: "wellness",
    staff: ["Sofia Martinez"],
    popular: false
  },
  {
    id: 6,
    name: "Island Wellness Consultation",
    description: "Personalized wellness consultation with nutrition and lifestyle guidance",
    price: "75",
    duration: "60 minutes",
    category: "consultation",
    staff: ["Dr. Carmen Lopez"],
    popular: false
  }
];

// Business hero images optimized for different types
export const businessHeroImages = {
  RESTAURANT: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=1200&h=600&fit=crop&auto=format&q=85",
  SHOP: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&h=600&fit=crop&auto=format&q=85",
  SERVICE: "https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=1200&h=600&fit=crop&auto=format&q=85"
};

// Get demo data based on business type
export function getDemoDataForBusinessType(businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE') {
  switch (businessType) {
    case 'RESTAURANT':
      return {
        items: restaurantMenuItems,
        heroImage: businessHeroImages.RESTAURANT,
        type: 'menu'
      };
    case 'SHOP':
      return {
        items: retailProducts,
        heroImage: businessHeroImages.SHOP,
        type: 'products'
      };
    case 'SERVICE':
      return {
        items: serviceOfferings,
        heroImage: businessHeroImages.SERVICE,
        type: 'services'
      };
    default:
      return {
        items: [],
        heroImage: businessHeroImages.RESTAURANT,
        type: 'menu'
      };
  }
}

// Image error fallback URLs
export const fallbackImages = {
  menu: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=400&fit=crop&auto=format&q=85',
  product: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop&auto=format&q=85',
  service: 'https://images.unsplash.com/photo-1540555700478-4be289fbecef?w=400&h=400&fit=crop&auto=format&q=85',
  hero: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&h=600&fit=crop&auto=format&q=85'
};