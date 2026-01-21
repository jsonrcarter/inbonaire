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

// ============================================================================
// STAFF MANAGEMENT, KITCHEN DISPLAY, FLOOR PLAN & EMPLOYEE DASHBOARD DEMO DATA
// ============================================================================

export interface DemoEmployee {
  id: number;
  name: string;
  email: string;
  phone: string;
  position: string;
  department: string;
  hireDate: string;
  hourlyRate: number;
  status: 'active' | 'on_break' | 'off_duty';
  avatar?: string;
  permissions: string[];
  performance: {
    ordersCompleted: number;
    avgServiceTime: number;
    customerRating: number;
    punctualityScore: number;
  };
}

export interface DemoShift {
  id: number;
  employeeId: number;
  employeeName: string;
  date: string;
  startTime: string;
  endTime: string;
  position: string;
  color: string;
  notes?: string;
}

export interface DemoTimeRecord {
  id: number;
  employeeId: number;
  employeeName: string;
  clockIn: string;
  clockOut?: string;
  breakStart?: string;
  breakEnd?: string;
  breakType?: 'lunch' | 'regular';
  totalHours?: number;
  status: 'clocked_in' | 'on_break' | 'clocked_out';
}

export interface DemoKitchenOrder {
  id: string;
  orderNumber: string;
  tableNumber?: string;
  customerName: string;
  serverName: string;
  timestamp: Date;
  status: 'new' | 'preparing' | 'ready';
  priority: 'normal' | 'rush' | 'urgent';
  items: {
    id: string;
    name: string;
    quantity: number;
    status: 'pending' | 'in_progress' | 'completed';
    category: string;
    specialInstructions?: string;
    modifiers: string[];
    prepTime: number;
    prepStation?: string;
    cookingSteps: { step: string; completed: boolean }[];
  }[];
}

export interface DemoTable {
  id: string;
  number: string;
  x: number;
  y: number;
  width: number;
  height: number;
  shape: 'rectangle' | 'circle' | 'square';
  capacity: number;
  status: 'available' | 'occupied' | 'reserved' | 'cleaning';
  section: string;
  currentOrder?: string;
  reservation?: {
    name: string;
    time: string;
    partySize: number;
  };
}

export interface DemoReservation {
  id: string;
  customerName: string;
  phone: string;
  email?: string;
  partySize: number;
  date: string;
  time: string;
  duration: number;
  tableId?: string;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  notes?: string;
  specialRequests?: string;
}

export interface DemoFloorZone {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DemoWall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  type: 'wall' | 'window' | 'door';
}

const today = new Date();
const getDateStr = (daysOffset: number) => {
  const d = new Date(today);
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().split('T')[0];
};

export const demoEmployees: DemoEmployee[] = [
  {
    id: 1,
    name: "Maria Santos",
    email: "maria@inbonaire.com",
    phone: "+599-717-1234",
    position: "Head Chef",
    department: "Kitchen",
    hireDate: "2023-01-15",
    hourlyRate: 28.50,
    status: "active",
    permissions: ["kitchen", "inventory", "orders"],
    performance: { ordersCompleted: 847, avgServiceTime: 12.3, customerRating: 4.9, punctualityScore: 98 }
  },
  {
    id: 2,
    name: "Carlos Rivera",
    email: "carlos@inbonaire.com",
    phone: "+599-717-2345",
    position: "Sous Chef",
    department: "Kitchen",
    hireDate: "2023-03-20",
    hourlyRate: 22.00,
    status: "active",
    permissions: ["kitchen", "orders"],
    performance: { ordersCompleted: 623, avgServiceTime: 14.1, customerRating: 4.7, punctualityScore: 95 }
  },
  {
    id: 3,
    name: "Anna van der Berg",
    email: "anna@inbonaire.com",
    phone: "+599-717-3456",
    position: "Server",
    department: "Front of House",
    hireDate: "2023-06-01",
    hourlyRate: 15.00,
    status: "on_break",
    permissions: ["pos", "orders", "tables"],
    performance: { ordersCompleted: 1234, avgServiceTime: 8.5, customerRating: 4.8, punctualityScore: 97 }
  },
  {
    id: 4,
    name: "Miguel Hernandez",
    email: "miguel@inbonaire.com",
    phone: "+599-717-4567",
    position: "Bartender",
    department: "Bar",
    hireDate: "2023-04-15",
    hourlyRate: 18.00,
    status: "active",
    permissions: ["pos", "bar", "inventory"],
    performance: { ordersCompleted: 956, avgServiceTime: 5.2, customerRating: 4.9, punctualityScore: 99 }
  },
  {
    id: 5,
    name: "Sophie Williams",
    email: "sophie@inbonaire.com",
    phone: "+599-717-5678",
    position: "Host",
    department: "Front of House",
    hireDate: "2023-08-10",
    hourlyRate: 14.00,
    status: "active",
    permissions: ["reservations", "tables"],
    performance: { ordersCompleted: 0, avgServiceTime: 0, customerRating: 4.6, punctualityScore: 100 }
  },
  {
    id: 6,
    name: "James Peterson",
    email: "james@inbonaire.com",
    phone: "+599-717-6789",
    position: "Line Cook",
    department: "Kitchen",
    hireDate: "2023-09-01",
    hourlyRate: 16.50,
    status: "off_duty",
    permissions: ["kitchen"],
    performance: { ordersCompleted: 412, avgServiceTime: 15.8, customerRating: 4.5, punctualityScore: 92 }
  },
  {
    id: 7,
    name: "Elena Dominguez",
    email: "elena@inbonaire.com",
    phone: "+599-717-7890",
    position: "Server",
    department: "Front of House",
    hireDate: "2024-01-05",
    hourlyRate: 15.00,
    status: "active",
    permissions: ["pos", "orders", "tables"],
    performance: { ordersCompleted: 289, avgServiceTime: 9.2, customerRating: 4.7, punctualityScore: 94 }
  },
  {
    id: 8,
    name: "David Chen",
    email: "david@inbonaire.com",
    phone: "+599-717-8901",
    position: "Dishwasher",
    department: "Kitchen",
    hireDate: "2024-02-15",
    hourlyRate: 12.50,
    status: "active",
    permissions: ["kitchen"],
    performance: { ordersCompleted: 0, avgServiceTime: 0, customerRating: 0, punctualityScore: 96 }
  }
];

export const demoShifts: DemoShift[] = [
  { id: 1, employeeId: 1, employeeName: "Maria Santos", date: getDateStr(0), startTime: "06:00", endTime: "14:00", position: "Head Chef", color: "#ef4444", notes: "Morning prep" },
  { id: 2, employeeId: 2, employeeName: "Carlos Rivera", date: getDateStr(0), startTime: "10:00", endTime: "18:00", position: "Sous Chef", color: "#f97316" },
  { id: 3, employeeId: 3, employeeName: "Anna van der Berg", date: getDateStr(0), startTime: "11:00", endTime: "19:00", position: "Server", color: "#22c55e" },
  { id: 4, employeeId: 4, employeeName: "Miguel Hernandez", date: getDateStr(0), startTime: "16:00", endTime: "00:00", position: "Bartender", color: "#3b82f6" },
  { id: 5, employeeId: 5, employeeName: "Sophie Williams", date: getDateStr(0), startTime: "11:00", endTime: "19:00", position: "Host", color: "#a855f7" },
  { id: 6, employeeId: 7, employeeName: "Elena Dominguez", date: getDateStr(0), startTime: "17:00", endTime: "23:00", position: "Server", color: "#22c55e" },
  { id: 7, employeeId: 1, employeeName: "Maria Santos", date: getDateStr(1), startTime: "06:00", endTime: "14:00", position: "Head Chef", color: "#ef4444" },
  { id: 8, employeeId: 2, employeeName: "Carlos Rivera", date: getDateStr(1), startTime: "14:00", endTime: "22:00", position: "Sous Chef", color: "#f97316" },
  { id: 9, employeeId: 6, employeeName: "James Peterson", date: getDateStr(1), startTime: "10:00", endTime: "18:00", position: "Line Cook", color: "#eab308" },
  { id: 10, employeeId: 3, employeeName: "Anna van der Berg", date: getDateStr(1), startTime: "17:00", endTime: "23:00", position: "Server", color: "#22c55e" },
  { id: 11, employeeId: 4, employeeName: "Miguel Hernandez", date: getDateStr(1), startTime: "16:00", endTime: "00:00", position: "Bartender", color: "#3b82f6" },
  { id: 12, employeeId: 1, employeeName: "Maria Santos", date: getDateStr(2), startTime: "10:00", endTime: "18:00", position: "Head Chef", color: "#ef4444" },
  { id: 13, employeeId: 6, employeeName: "James Peterson", date: getDateStr(2), startTime: "06:00", endTime: "14:00", position: "Line Cook", color: "#eab308" },
  { id: 14, employeeId: 7, employeeName: "Elena Dominguez", date: getDateStr(2), startTime: "11:00", endTime: "19:00", position: "Server", color: "#22c55e" },
  { id: 15, employeeId: 5, employeeName: "Sophie Williams", date: getDateStr(2), startTime: "17:00", endTime: "23:00", position: "Host", color: "#a855f7" },
  { id: 16, employeeId: 1, employeeName: "Maria Santos", date: getDateStr(3), startTime: "06:00", endTime: "14:00", position: "Head Chef", color: "#ef4444" },
  { id: 17, employeeId: 2, employeeName: "Carlos Rivera", date: getDateStr(3), startTime: "10:00", endTime: "18:00", position: "Sous Chef", color: "#f97316" },
  { id: 18, employeeId: 3, employeeName: "Anna van der Berg", date: getDateStr(3), startTime: "11:00", endTime: "19:00", position: "Server", color: "#22c55e" },
  { id: 19, employeeId: 4, employeeName: "Miguel Hernandez", date: getDateStr(4), startTime: "16:00", endTime: "00:00", position: "Bartender", color: "#3b82f6" },
  { id: 20, employeeId: 7, employeeName: "Elena Dominguez", date: getDateStr(4), startTime: "11:00", endTime: "19:00", position: "Server", color: "#22c55e" },
];

export const demoTimeRecords: DemoTimeRecord[] = [
  { id: 1, employeeId: 1, employeeName: "Maria Santos", clockIn: new Date(Date.now() - 7.5 * 3600000).toISOString(), status: "clocked_in", totalHours: 7.5 },
  { id: 2, employeeId: 2, employeeName: "Carlos Rivera", clockIn: new Date(Date.now() - 4.2 * 3600000).toISOString(), status: "clocked_in", totalHours: 4.2 },
  { id: 3, employeeId: 3, employeeName: "Anna van der Berg", clockIn: new Date(Date.now() - 5 * 3600000).toISOString(), breakStart: new Date(Date.now() - 0.5 * 3600000).toISOString(), status: "on_break", breakType: "lunch" },
  { id: 4, employeeId: 4, employeeName: "Miguel Hernandez", clockIn: new Date(Date.now() - 2.1 * 3600000).toISOString(), status: "clocked_in", totalHours: 2.1 },
  { id: 5, employeeId: 5, employeeName: "Sophie Williams", clockIn: new Date(Date.now() - 5 * 3600000).toISOString(), status: "clocked_in", totalHours: 5.0 },
  { id: 6, employeeId: 7, employeeName: "Elena Dominguez", clockIn: new Date(Date.now() - 1 * 3600000).toISOString(), status: "clocked_in", totalHours: 1.0 },
];

export const demoKitchenOrders: DemoKitchenOrder[] = [
  {
    id: "order-1",
    orderNumber: "#ORD-1847",
    tableNumber: "T12",
    customerName: "Johnson Family",
    serverName: "Anna",
    timestamp: new Date(Date.now() - 25 * 60000),
    status: "new",
    priority: "normal",
    items: [
      { id: "item-1-1", name: "Grilled Caribbean Lobster", quantity: 2, status: "pending", category: "Seafood", specialInstructions: "Extra butter sauce", modifiers: ["Extra Butter", "Lemon wedges"], prepTime: 18, prepStation: "Grill", cookingSteps: [{ step: "Prep lobster", completed: false }, { step: "Season and marinate", completed: false }, { step: "Grill 8 min per side", completed: false }, { step: "Plate with garnish", completed: false }] },
      { id: "item-1-2", name: "Tropical Salad", quantity: 2, status: "pending", category: "Salads", modifiers: ["Dressing on side"], prepTime: 5, prepStation: "Salad", cookingSteps: [{ step: "Prep greens", completed: false }, { step: "Add toppings", completed: false }, { step: "Plate presentation", completed: false }] }
    ]
  },
  {
    id: "order-2",
    orderNumber: "#ORD-1848",
    tableNumber: "T5",
    customerName: "Tourist Group",
    serverName: "Elena",
    timestamp: new Date(Date.now() - 18 * 60000),
    status: "new",
    priority: "rush",
    items: [
      { id: "item-2-1", name: "Bonaire BBQ Ribs", quantity: 4, status: "pending", category: "Mains", specialInstructions: "2 mild, 2 spicy", modifiers: ["2x Mild sauce", "2x Spicy sauce"], prepTime: 25, prepStation: "Grill", cookingSteps: [{ step: "Season ribs", completed: false }, { step: "Slow cook 20 min", completed: false }, { step: "Apply glaze", completed: false }, { step: "Final grill", completed: false }] },
      { id: "item-2-2", name: "Garlic Fries", quantity: 4, status: "pending", category: "Sides", modifiers: [], prepTime: 8, prepStation: "Fry", cookingSteps: [{ step: "Fry potatoes", completed: false }, { step: "Toss with garlic", completed: false }] },
      { id: "item-2-3", name: "Coleslaw", quantity: 4, status: "pending", category: "Sides", modifiers: [], prepTime: 3, prepStation: "Salad", cookingSteps: [] }
    ]
  },
  {
    id: "order-3",
    orderNumber: "#ORD-1849",
    tableNumber: "Bar",
    customerName: "Mike S.",
    serverName: "Miguel",
    timestamp: new Date(Date.now() - 12 * 60000),
    status: "preparing",
    priority: "normal",
    items: [
      { id: "item-3-1", name: "Fish Tacos", quantity: 1, status: "in_progress", category: "Mains", specialInstructions: "No cilantro", modifiers: ["No cilantro", "Extra lime"], prepTime: 12, prepStation: "Fry", cookingSteps: [{ step: "Batter fish", completed: true }, { step: "Fry until golden", completed: true }, { step: "Prep toppings", completed: false }, { step: "Assemble tacos", completed: false }] },
      { id: "item-3-2", name: "Chips & Guacamole", quantity: 1, status: "completed", category: "Appetizers", modifiers: [], prepTime: 5, prepStation: "Salad", cookingSteps: [] }
    ]
  },
  {
    id: "order-4",
    orderNumber: "#ORD-1850",
    tableNumber: "T8",
    customerName: "Anniversary Couple",
    serverName: "Anna",
    timestamp: new Date(Date.now() - 8 * 60000),
    status: "preparing",
    priority: "urgent",
    items: [
      { id: "item-4-1", name: "Surf & Turf Special", quantity: 2, status: "in_progress", category: "Specials", specialInstructions: "1 medium rare, 1 medium", modifiers: ["1x Medium Rare", "1x Medium"], prepTime: 22, prepStation: "Grill", cookingSteps: [{ step: "Prep steak", completed: true }, { step: "Season and rest", completed: true }, { step: "Grill steak", completed: false }, { step: "Prep shrimp", completed: true }, { step: "Sauté shrimp", completed: false }, { step: "Plate presentation", completed: false }] },
      { id: "item-4-2", name: "Champagne Risotto", quantity: 2, status: "in_progress", category: "Sides", modifiers: [], prepTime: 18, prepStation: "Grill", cookingSteps: [{ step: "Toast rice", completed: true }, { step: "Add stock gradually", completed: true }, { step: "Finish with champagne", completed: false }, { step: "Add parmesan", completed: false }] }
    ]
  },
  {
    id: "order-5",
    orderNumber: "#ORD-1851",
    tableNumber: "Patio",
    customerName: "Beach Group",
    serverName: "Elena",
    timestamp: new Date(Date.now() - 5 * 60000),
    status: "preparing",
    priority: "normal",
    items: [
      { id: "item-5-1", name: "Coconut Shrimp", quantity: 3, status: "in_progress", category: "Appetizers", modifiers: [], prepTime: 10, prepStation: "Fry", cookingSteps: [{ step: "Bread shrimp", completed: true }, { step: "Fry until golden", completed: true }, { step: "Prep dipping sauce", completed: false }] }
    ]
  },
  {
    id: "order-6",
    orderNumber: "#ORD-1843",
    tableNumber: "T3",
    customerName: "Business Lunch",
    serverName: "Anna",
    timestamp: new Date(Date.now() - 35 * 60000),
    status: "ready",
    priority: "normal",
    items: [
      { id: "item-6-1", name: "Caesar Salad", quantity: 3, status: "completed", category: "Salads", modifiers: ["Grilled Chicken"], prepTime: 8, prepStation: "Salad", cookingSteps: [] },
      { id: "item-6-2", name: "Iced Tea", quantity: 3, status: "completed", category: "Beverages", modifiers: [], prepTime: 2, prepStation: "Drinks", cookingSteps: [] }
    ]
  },
  {
    id: "order-7",
    orderNumber: "#ORD-1845",
    tableNumber: "T15",
    customerName: "Smith Party",
    serverName: "Elena",
    timestamp: new Date(Date.now() - 28 * 60000),
    status: "ready",
    priority: "rush",
    items: [
      { id: "item-7-1", name: "Kids Chicken Fingers", quantity: 2, status: "completed", category: "Kids Menu", modifiers: ["Extra crispy"], prepTime: 10, prepStation: "Fry", cookingSteps: [] },
      { id: "item-7-2", name: "Burger Deluxe", quantity: 2, status: "completed", category: "Mains", specialInstructions: "1 no onions", modifiers: ["1x No onions"], prepTime: 15, prepStation: "Grill", cookingSteps: [] }
    ]
  }
];

export const demoTables: DemoTable[] = [
  { id: "t1", number: "1", x: 50, y: 80, width: 80, height: 80, shape: "square", capacity: 2, status: "available", section: "Window" },
  { id: "t2", number: "2", x: 150, y: 80, width: 80, height: 80, shape: "square", capacity: 2, status: "occupied", section: "Window", currentOrder: "#ORD-1852" },
  { id: "t3", number: "3", x: 250, y: 80, width: 120, height: 80, shape: "rectangle", capacity: 4, status: "reserved", section: "Window", reservation: { name: "Williams", time: "19:30", partySize: 4 } },
  { id: "t4", number: "4", x: 400, y: 80, width: 80, height: 80, shape: "square", capacity: 2, status: "available", section: "Window" },
  { id: "t5", number: "5", x: 50, y: 200, width: 120, height: 80, shape: "rectangle", capacity: 6, status: "occupied", section: "Main", currentOrder: "#ORD-1848" },
  { id: "t6", number: "6", x: 200, y: 200, width: 80, height: 80, shape: "circle", capacity: 4, status: "cleaning", section: "Main" },
  { id: "t7", number: "7", x: 320, y: 200, width: 80, height: 80, shape: "circle", capacity: 4, status: "available", section: "Main" },
  { id: "t8", number: "8", x: 440, y: 200, width: 100, height: 80, shape: "rectangle", capacity: 4, status: "occupied", section: "Main", currentOrder: "#ORD-1850" },
  { id: "t9", number: "9", x: 50, y: 320, width: 80, height: 80, shape: "square", capacity: 2, status: "reserved", section: "Quiet", reservation: { name: "Chen", time: "20:00", partySize: 2 } },
  { id: "t10", number: "10", x: 150, y: 320, width: 80, height: 80, shape: "square", capacity: 2, status: "available", section: "Quiet" },
  { id: "t11", number: "11", x: 280, y: 320, width: 150, height: 100, shape: "rectangle", capacity: 8, status: "reserved", section: "Private", reservation: { name: "Corporate Event", time: "18:00", partySize: 8 } },
  { id: "t12", number: "12", x: 460, y: 320, width: 80, height: 80, shape: "circle", capacity: 4, status: "occupied", section: "Main", currentOrder: "#ORD-1847" },
  { id: "bar1", number: "Bar-1", x: 50, y: 450, width: 60, height: 60, shape: "circle", capacity: 1, status: "occupied", section: "Bar", currentOrder: "#ORD-1849" },
  { id: "bar2", number: "Bar-2", x: 120, y: 450, width: 60, height: 60, shape: "circle", capacity: 1, status: "occupied", section: "Bar" },
  { id: "bar3", number: "Bar-3", x: 190, y: 450, width: 60, height: 60, shape: "circle", capacity: 1, status: "available", section: "Bar" },
  { id: "bar4", number: "Bar-4", x: 260, y: 450, width: 60, height: 60, shape: "circle", capacity: 1, status: "available", section: "Bar" },
  { id: "patio1", number: "P1", x: 380, y: 450, width: 100, height: 80, shape: "rectangle", capacity: 4, status: "occupied", section: "Patio", currentOrder: "#ORD-1851" },
  { id: "patio2", number: "P2", x: 500, y: 450, width: 100, height: 80, shape: "rectangle", capacity: 4, status: "available", section: "Patio" },
];

export const demoReservations: DemoReservation[] = [
  { id: "res-1", customerName: "Williams Family", phone: "+599-717-1111", partySize: 4, date: getDateStr(0), time: "19:30", duration: 90, tableId: "t3", status: "confirmed", notes: "Anniversary dinner" },
  { id: "res-2", customerName: "Chen", phone: "+599-717-2222", partySize: 2, date: getDateStr(0), time: "20:00", duration: 60, tableId: "t9", status: "confirmed" },
  { id: "res-3", customerName: "Corporate Event - TechCorp", phone: "+599-717-3333", email: "events@techcorp.com", partySize: 8, date: getDateStr(0), time: "18:00", duration: 180, tableId: "t11", status: "confirmed", specialRequests: "Need projector, vegetarian options" },
  { id: "res-4", customerName: "Martinez", phone: "+599-717-4444", partySize: 6, date: getDateStr(0), time: "20:30", duration: 90, status: "pending", notes: "Birthday celebration" },
  { id: "res-5", customerName: "Van Dyke", phone: "+599-717-5555", partySize: 2, date: getDateStr(0), time: "21:00", duration: 60, status: "pending" },
  { id: "res-6", customerName: "Johnson", phone: "+599-717-6666", partySize: 4, date: getDateStr(1), time: "19:00", duration: 90, status: "confirmed" },
  { id: "res-7", customerName: "Cruise Ship Group", phone: "+599-717-7777", partySize: 12, date: getDateStr(1), time: "12:30", duration: 120, status: "confirmed", specialRequests: "Pre-ordered set menu" },
  { id: "res-8", customerName: "Local Business Lunch", phone: "+599-717-8888", partySize: 6, date: getDateStr(2), time: "12:00", duration: 90, status: "pending" },
];

export const demoFloorZones: DemoFloorZone[] = [
  { id: "zone-1", name: "Window Section", color: "rgba(59, 130, 246, 0.1)", x: 30, y: 60, width: 470, height: 130 },
  { id: "zone-2", name: "Main Dining", color: "rgba(34, 197, 94, 0.1)", x: 30, y: 180, width: 530, height: 130 },
  { id: "zone-3", name: "Quiet Area", color: "rgba(168, 85, 247, 0.1)", x: 30, y: 300, width: 200, height: 110 },
  { id: "zone-4", name: "Private Dining", color: "rgba(234, 179, 8, 0.1)", x: 260, y: 300, width: 190, height: 130 },
  { id: "zone-5", name: "Bar Area", color: "rgba(239, 68, 68, 0.1)", x: 30, y: 430, width: 310, height: 100 },
  { id: "zone-6", name: "Patio", color: "rgba(20, 184, 166, 0.1)", x: 360, y: 430, width: 260, height: 100 },
];

export const demoWalls: DemoWall[] = [
  { id: "wall-1", x1: 20, y1: 50, x2: 580, y2: 50, type: "wall" },
  { id: "wall-2", x1: 20, y1: 50, x2: 20, y2: 540, type: "wall" },
  { id: "wall-3", x1: 580, y1: 50, x2: 580, y2: 420, type: "wall" },
  { id: "wall-4", x1: 350, y1: 420, x2: 350, y2: 540, type: "wall" },
  { id: "wall-5", x1: 20, y1: 540, x2: 350, y2: 540, type: "wall" },
  { id: "window-1", x1: 50, y1: 50, x2: 150, y2: 50, type: "window" },
  { id: "window-2", x1: 200, y1: 50, x2: 300, y2: 50, type: "window" },
  { id: "window-3", x1: 350, y1: 50, x2: 450, y2: 50, type: "window" },
  { id: "door-1", x1: 500, y1: 50, x2: 560, y2: 50, type: "door" },
];

export const demoPerformanceMetrics = {
  todayOrders: 47,
  todayRevenue: 2847.50,
  avgTicketTime: 12.4,
  customerSatisfaction: 4.7,
  topSeller: "Grilled Caribbean Lobster",
  peakHour: "7:00 PM - 8:00 PM",
  staffOnDuty: 6,
  tablesTurned: 23
};

export const demoEmployeePortalData = {
  clockedIn: true,
  clockInTime: new Date(Date.now() - 5.5 * 3600000).toISOString(),
  currentBreak: null,
  todayHours: 5.5,
  weekHours: 28.5,
  upcomingShifts: [
    { date: getDateStr(0), start: "11:00", end: "19:00", position: "Server" },
    { date: getDateStr(1), start: "17:00", end: "23:00", position: "Server" },
    { date: getDateStr(3), start: "11:00", end: "19:00", position: "Server" },
    { date: getDateStr(4), start: "11:00", end: "19:00", position: "Server" },
  ],
  performance: {
    ordersServed: 1234,
    avgRating: 4.8,
    tipsThisWeek: 342.50,
    punctualityScore: 97
  },
  notifications: [
    { id: 1, type: "schedule", message: "Your shift on Saturday has been updated", time: "2 hours ago" },
    { id: 2, type: "achievement", message: "You earned the 'Customer Favorite' badge!", time: "Yesterday" },
    { id: 3, type: "reminder", message: "Team meeting tomorrow at 10 AM", time: "Yesterday" }
  ]
};