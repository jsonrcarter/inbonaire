# inBonaire Support App - Complete Technical Specification

## Table of Contents
1. [System Overview](#system-overview)
2. [Authentication & Security Architecture](#authentication--security-architecture)
3. [API Gateway & Communication Protocols](#api-gateway--communication-protocols)
4. [Database Architecture & Models](#database-architecture--models)
5. [Real-time Communication Systems](#real-time-communication-systems)
6. [Payment & Financial Systems](#payment--financial-systems)
7. [Business Management Features](#business-management-features)
8. [Customer Management Features](#customer-management-features)
9. [Analytics & Reporting Systems](#analytics--reporting-systems)
10. [Integration Architecture for Support App](#integration-architecture-for-support-app)
11. [Security Gates & Access Control](#security-gates--access-control)
12. [Inter-App Communication Protocols](#inter-app-communication-protocols)
13. [Environment Variables & Configuration](#environment-variables--configuration)
14. [Deployment & Infrastructure](#deployment--infrastructure)

---

## System Overview

### Core Platform Details
- **Platform Name**: inBonaire - Local Marketplace & Restaurant Platform
- **Primary Domain**: Bonaire (Kralendijk), Caribbean Netherlands
- **Architecture**: Full-stack TypeScript (Node.js + React)
- **Database**: PostgreSQL with Drizzle ORM
- **Real-time**: WebSocket with custom sync manager
- **Payments**: Stripe integration
- **Authentication**: Passport.js + Firebase Auth
- **Hosting**: Replit Platform (Port 5000)

### Business Model
- Multi-tenant SaaS for local businesses (Restaurants, Shops, Services)
- Consumer marketplace for discovering businesses
- Premium subscription tiers for enhanced business features
- Commission-based transaction processing

---

## Authentication & Security Architecture

### User Role Hierarchy
```typescript
enum UserRole {
  CUSTOMER = 'CUSTOMER',        // Basic users (Level 0)
  BUSINESS = 'BUSINESS',        // Business owners (Level 1)
  MANAGER = 'MANAGER',          // Platform managers (Level 2)
  ADMIN = 'ADMIN',              // Platform administrators (Level 3)
  SUPERADMIN = 'SUPERADMIN'     // System superadmin (Level 4)
}

// Role inheritance: Higher roles inherit lower role permissions
const roleHierarchy = {
  'SUPERADMIN': ['ADMIN', 'MANAGER', 'BUSINESS', 'CUSTOMER'],
  'ADMIN': ['MANAGER', 'BUSINESS', 'CUSTOMER'],
  'MANAGER': ['BUSINESS', 'CUSTOMER'],
  'BUSINESS': ['CUSTOMER'],
  'CUSTOMER': []
};
```

### Authentication Methods

#### 1. Local Authentication
- **Endpoint**: `POST /api/login`
- **Method**: Passport.js LocalStrategy
- **Password Hashing**: scrypt with salt
- **Session Storage**: Database-backed sessions (7-day expiry)

```typescript
// Login Request
POST /api/login
{
  "username": "email_or_username",
  "password": "user_password"
}

// Response
{
  "success": true,
  "user": {
    "id": 123,
    "username": "user123",
    "email": "user@example.com",
    "role": "BUSINESS",
    "fullName": "John Doe"
  }
}
```

#### 2. Social Authentication (Firebase)
- **Providers**: Google, Facebook
- **Endpoint**: `POST /api/business-auth/verify`
- **Token Validation**: Firebase Admin SDK

```typescript
// Social Auth Request
POST /api/business-auth/verify
{
  "idToken": "firebase_id_token",
  "provider": "google"
}
```

#### 3. Session Management
- **Session Store**: Database-backed (connect-pg-simple)
- **Session Name**: 'inbonaire.sid'
- **Security Features**:
  - HTTP-only cookies
  - CSRF protection (SameSite: lax)
  - Secure cookies in production
  - Session rotation on role change

### RBAC Permission System

#### Permission Structure
```typescript
interface Permission {
  id: number;
  role: UserRole;
  resource: ResourceType; // 'USER', 'BUSINESS', 'ORDER', 'PAYMENT', etc.
  permission: PermissionLevel; // 'READ', 'WRITE', 'DELETE', 'MANAGE'
}
```

#### Security Middlewares
```typescript
// Authentication Gates
app.use('/api/admin/*', requireAdmin);
app.use('/api/superadmin/*', requireSuperAdmin);
app.use('/api/business/*', requirePermission('BUSINESS', 'WRITE'));

// Permission Validation
const hasPermission = async (userId: number, resource: string, permission: string) => {
  // Check user role and resource permissions
  // Returns boolean
};
```

---

## API Gateway & Communication Protocols

### Core API Structure
**Base URL**: `https://your-domain.replit.app/api`

### Authentication Endpoints
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/api/register` | User registration | No |
| POST | `/api/login` | User login | No |
| POST | `/api/logout` | User logout | Yes |
| GET | `/api/user` | Get current user | Yes |
| POST | `/api/business-auth/verify` | Verify Firebase token | No |

### Business Management Endpoints
| Method | Endpoint | Description | Auth Required | Permission |
|--------|----------|-------------|---------------|------------|
| GET | `/api/businesses` | List businesses by type | No | - |
| GET | `/api/businesses/:id` | Get business details | No | - |
| POST | `/api/business/setup` | Create/update business | Yes | BUSINESS:WRITE |
| PUT | `/api/business/:id` | Update business | Yes | BUSINESS:WRITE |
| POST | `/api/business/menu-items` | Add menu item | Yes | BUSINESS:WRITE |
| PUT | `/api/business/menu-items/:id` | Update menu item | Yes | BUSINESS:WRITE |
| DELETE | `/api/business/menu-items/:id` | Delete menu item | Yes | BUSINESS:WRITE |

### Order Management Endpoints
| Method | Endpoint | Description | Auth Required | Permission |
|--------|----------|-------------|---------------|------------|
| GET | `/api/orders` | Get user orders | Yes | ORDER:READ |
| POST | `/api/orders` | Create order | Yes | ORDER:WRITE |
| GET | `/api/orders/:id` | Get order details | Yes | ORDER:READ |
| PUT | `/api/orders/:id/status` | Update order status | Yes | ORDER:WRITE |
| POST | `/api/orders/join-group` | Join group order | Yes | ORDER:WRITE |
| GET | `/api/orders/group/:token` | Get group order | No | - |

### Payment Endpoints
| Method | Endpoint | Description | Auth Required | Permission |
|--------|----------|-------------|---------------|------------|
| POST | `/api/create-payment-intent` | Create Stripe payment | Yes | PAYMENT:WRITE |
| POST | `/api/create-subscription` | Create subscription | Yes | PAYMENT:WRITE |
| POST | `/api/orders/:orderId/payment-intent` | Confirm payment | Yes | PAYMENT:WRITE |

### Administrative Endpoints
| Method | Endpoint | Description | Auth Required | Permission |
|--------|----------|-------------|---------------|------------|
| GET | `/api/admin/users` | List all users | Yes | ADMIN |
| GET | `/api/admin/businesses` | List all businesses | Yes | ADMIN |
| GET | `/api/admin/orders` | List all orders | Yes | ADMIN |
| GET | `/api/admin/analytics` | System analytics | Yes | ADMIN |
| POST | `/api/admin/promote-user` | Promote user role | Yes | ADMIN |

### Dashboard & Analytics Endpoints
| Method | Endpoint | Description | Auth Required | Permission |
|--------|----------|-------------|---------------|------------|
| GET | `/api/dashboard/overview` | Dashboard stats | Yes | READ |
| GET | `/api/notifications` | User notifications | Yes | READ |
| GET | `/api/dashboard/activity` | Recent activity | Yes | READ |
| GET | `/api/business/analytics` | Business analytics | Yes | BUSINESS:READ |

---

## Database Architecture & Models

### Core Database Schema

#### Users Table
```typescript
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  password: text("password"),
  fullName: text("full_name"),
  profilePicture: text("profile_picture"),
  authProvider: authProviderEnum("auth_provider").default('LOCAL'),
  authProviderId: text("auth_provider_id"),
  role: userRoleEnum("role").default('CUSTOMER'),
  emailVerified: boolean("email_verified").default(false),
  lastLogin: timestamp("last_login"),
  preferredLanguage: text("preferred_language").default('en'),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});
```

#### Businesses Table
```typescript
export const businesses = pgTable("businesses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  address: text("address"),
  phone: text("phone"),
  website: text("website"),
  email: text("email"),
  imageUrl: text("image_url"),
  latitude: text("latitude"),
  longitude: text("longitude"),
  priceRange: priceRangeEnum("price_range"),
  businessType: businessTypeEnum("business_type").notNull(),
  isPremium: boolean("is_premium").default(false),
  verificationStatus: verificationStatusEnum("verification_status").default('PENDING'),
  createdAt: timestamp("created_at").defaultNow(),
});
```

#### Orders Table
```typescript
export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  customerId: integer("customer_id").notNull(),
  businessId: integer("business_id").notNull(),
  status: orderStatusEnum("status").default('PENDING'),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  paymentStatus: paymentStatusEnum("payment_status").default('PENDING'),
  deliveryType: text("delivery_type"), // 'PICKUP', 'DELIVERY'
  deliveryAddress: text("delivery_address"),
  orderDate: timestamp("order_date").defaultNow(),
  estimatedDelivery: timestamp("estimated_delivery"),
  specialInstructions: text("special_instructions"),
  createdAt: timestamp("created_at").defaultNow(),
});
```

#### Permissions Table (RBAC)
```typescript
export const permissions = pgTable("permissions", {
  id: serial("id").primaryKey(),
  role: userRoleEnum("role").notNull(),
  resource: text("resource").notNull(),
  permission: text("permission").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});
```

---

## Real-time Communication Systems

### WebSocket Architecture

#### Server-Side Implementation
```typescript
// WebSocket Server Setup
const wss = new WebSocketServer({ 
  server: httpServer, 
  path: '/ws' 
});

// Client Connection Management
interface SyncClient {
  id: string;
  ws: WebSocket;
  type: 'customer' | 'business' | 'support';
  userId?: number;
  businessId?: number;
  supportLevel?: 'admin' | 'superadmin';
}
```

#### Message Protocol
```typescript
interface SyncMessage {
  type: 'order_created' | 'order_updated' | 'inventory_updated' | 
        'business_status_changed' | 'menu_updated' | 'support_request' |
        'user_assistance' | 'admin_broadcast';
  data: any;
  businessId?: number;
  customerId?: number;
  supportId?: number;
  timestamp: Date;
}
```

#### Client Connection (Support App)
```typescript
// Support App WebSocket Connection
const supportWs = new WebSocket('wss://domain.replit.app/ws');

// Registration as Support Client
const registerSupport = () => {
  supportWs.send(JSON.stringify({
    type: 'register_support',
    supportLevel: 'admin', // 'admin' | 'superadmin'
    supportId: currentSupportUserId,
    capabilities: ['user_assistance', 'business_support', 'system_monitoring']
  }));
};

// Listen for Support Events
supportWs.onmessage = (event) => {
  const message = JSON.parse(event.data);
  
  switch(message.type) {
    case 'support_request':
      handleSupportRequest(message.data);
      break;
    case 'user_assistance':
      handleUserAssistance(message.data);
      break;
    case 'system_alert':
      handleSystemAlert(message.data);
      break;
  }
};
```

### Event Broadcasting System
```typescript
// Broadcast to Support App
const notifySupport = (eventType: string, data: any) => {
  const supportMessage = {
    type: eventType,
    data: data,
    timestamp: new Date(),
    priority: getPriority(eventType),
    source: 'main_app'
  };
  
  // Send to all connected support clients
  supportClients.forEach(client => {
    client.ws.send(JSON.stringify(supportMessage));
  });
};
```

---

## Payment & Financial Systems

### Stripe Integration

#### Configuration
```typescript
// Stripe Instance
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// Required Environment Variables
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
```

#### Payment Processing Flow
```typescript
// 1. Create Payment Intent
POST /api/create-payment-intent
{
  "amount": 25.99,
  "currency": "usd",
  "description": "Order #12345"
}

// Response
{
  "clientSecret": "pi_..._secret_...",
  "id": "pi_..."
}

// 2. Confirm Payment
POST /api/orders/:orderId/confirm-payment
{
  "paymentIntentId": "pi_..."
}
```

#### Subscription Management
```typescript
// Business Subscription Plans
const subscriptionPlans = {
  BASIC: 'price_basic_monthly',
  PREMIUM: 'price_premium_monthly',
  ENTERPRISE: 'price_enterprise_monthly'
};

// Create Business Subscription
POST /api/create-subscription
{
  "planId": "price_premium_monthly",
  "businessId": 123
}
```

### Financial Tracking
```typescript
// Financial Summary Schema
export const financialSummaries = pgTable("financial_summaries", {
  id: serial("id").primaryKey(),
  businessId: integer("business_id"),
  month: integer("month").notNull(),
  year: integer("year").notNull(),
  totalRevenue: decimal("total_revenue", { precision: 12, scale: 2 }),
  totalOrders: integer("total_orders"),
  averageOrderValue: decimal("average_order_value", { precision: 10, scale: 2 }),
  stripeFees: decimal("stripe_fees", { precision: 10, scale: 2 }),
  platformFees: decimal("platform_fees", { precision: 10, scale: 2 }),
  netRevenue: decimal("net_revenue", { precision: 12, scale: 2 }),
});
```

---

## Business Management Features

### Business Dashboard Components

#### 1. Overview Dashboard
```typescript
// Dashboard Metrics API
GET /api/business/dashboard/overview
{
  "monthlyRevenue": 1250.00,
  "totalOrders": 42,
  "avgRating": 4.5,
  "reviewCount": 28,
  "upcomingAppointments": 5,
  "lowStockItems": 3,
  "recentOrders": [...],
  "quickStats": {...}
}
```

#### 2. Inventory Management
```typescript
// Inventory Item Schema
interface InventoryItem {
  id: number;
  businessId: number;
  name: string;
  category: string;
  currentStock: number;
  minStockThreshold: number;
  supplier?: string;
  price?: number;
  barcode?: string;
  sku?: string;
  lastRestockDate?: Date;
}

// Inventory APIs
GET /api/business/inventory
POST /api/business/inventory
PUT /api/business/inventory/:id
DELETE /api/business/inventory/:id
```

#### 3. Order Management
```typescript
// Business Order States
enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMED = 'CONFIRMED',
  PREPARING = 'PREPARING',
  READY = 'READY',
  DELIVERED = 'DELIVERED',
  CANCELLED = 'CANCELLED'
}

// Order Management APIs
GET /api/business/orders?status=pending
PUT /api/business/orders/:id/status
```

#### 4. Service Business Features
```typescript
// Service-Specific Dashboard
interface ServiceDashboard {
  tabs: [
    'overview',      // Revenue, appointments, clients, services
    'services',      // Service catalog management
    'availability',  // Booking calendar & hours
    'appointments',  // Booking management
    'staff',         // Team management
    'gallery',       // Media management
    'reviews',       // Customer feedback
    'businessInfo'   // Profile & settings
  ];
}

// Booking System
interface Booking {
  id: number;
  businessId: number;
  customerId: number;
  serviceId: number;
  staffId?: number;
  bookingDate: Date;
  startTime: string;
  endTime: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  totalAmount: string;
  paymentStatus: 'PENDING' | 'PAID' | 'REFUNDED';
}
```

---

## Customer Management Features

### Customer Dashboard
```typescript
// Dashboard Overview API
GET /api/dashboard/overview
{
  "user": {
    "id": 123,
    "fullName": "John Doe",
    "profilePicture": "...",
    "memberSince": "2024-01-15"
  },
  "activityOverview": {
    "totalOrders": 15,
    "savedEvents": 8,
    "activeRentals": 2,
    "upcomingBookings": 3
  },
  "quickStats": {
    "ordersThisMonth": 5,
    "favoriteBusinesses": 12,
    "reviewsWritten": 8
  },
  "recentActivity": [...],
  "upcomingEvents": [...],
  "notifications": [...]
}
```

### Features Available
1. **Order History & Tracking**
2. **Favorite Businesses**
3. **Event Discovery & Saved Events**
4. **Business Reviews & Ratings**
5. **Location-Based Discovery**
6. **Personalized Recommendations**
7. **Social Features** (Friend system)
8. **Notification Preferences**

---

## Analytics & Reporting Systems

### Business Analytics
```typescript
// Analytics Data Structure
interface BusinessAnalytics {
  revenue: {
    daily: Array<{date: string, amount: number}>;
    monthly: Array<{month: string, amount: number}>;
    yearly: Array<{year: number, amount: number}>;
  };
  orders: {
    totalCount: number;
    statusBreakdown: Record<OrderStatus, number>;
    averageValue: number;
    peakHours: Array<{hour: number, count: number}>;
  };
  customers: {
    totalCustomers: number;
    newCustomers: number;
    returningCustomers: number;
    customerRetentionRate: number;
  };
  inventory: {
    totalItems: number;
    lowStockItems: number;
    outOfStockItems: number;
    topSellingItems: Array<{name: string, quantity: number}>;
  };
}
```

### Platform Analytics (Admin)
```typescript
// Platform-wide Analytics
GET /api/admin/analytics/platform
{
  "totalBusinesses": 156,
  "totalCustomers": 2847,
  "totalOrders": 15632,
  "totalRevenue": 247856.32,
  "subscriptionBreakdown": {
    "basic": 98,
    "premium": 45,
    "enterprise": 13
  },
  "growthMetrics": {
    "businessGrowthRate": 15.2,
    "customerGrowthRate": 22.8,
    "revenueGrowthRate": 18.5
  }
}
```

---

## Integration Architecture for Support App

### Direct Database Access
```typescript
// Support App Database Configuration
// Use same connection string but with different access patterns

import { drizzle } from 'drizzle-orm/neon-http';
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL!);
export const supportDb = drizzle(sql);

// Support-specific queries with elevated permissions
const getAllUsers = async () => {
  return await supportDb.select().from(users);
};

const getBusinessById = async (businessId: number) => {
  return await supportDb.select().from(businesses)
    .where(eq(businesses.id, businessId));
};
```

### API Communication Layer
```typescript
// Support App API Client
class inBonaireAPIClient {
  private baseURL: string;
  private adminToken: string;

  constructor(baseURL: string, adminToken: string) {
    this.baseURL = baseURL;
    this.adminToken = adminToken;
  }

  // Authenticated requests with admin privileges
  private async request(endpoint: string, options: RequestInit = {}) {
    const response = await fetch(`${this.baseURL}${endpoint}`, {
      ...options,
      headers: {
        'Authorization': `Bearer ${this.adminToken}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      throw new Error(`API request failed: ${response.statusText}`);
    }

    return response.json();
  }

  // User management methods
  async getAllUsers(page: number = 1, limit: number = 50) {
    return this.request(`/api/admin/users?page=${page}&limit=${limit}`);
  }

  async promoteUser(userId: number, newRole: string) {
    return this.request(`/api/admin/promote-user`, {
      method: 'POST',
      body: JSON.stringify({ userId, newRole })
    });
  }

  // Business management methods
  async getAllBusinesses() {
    return this.request('/api/admin/businesses');
  }

  async verifyBusiness(businessId: number) {
    return this.request(`/api/admin/businesses/${businessId}/verify`, {
      method: 'PUT'
    });
  }

  // System monitoring methods
  async getSystemHealth() {
    return this.request('/api/admin/system/health');
  }

  async getAnalytics(timeframe: string = 'month') {
    return this.request(`/api/admin/analytics?timeframe=${timeframe}`);
  }
}
```

### Real-time Integration
```typescript
// Support App WebSocket Integration
class SupportAppWebSocket {
  private ws: WebSocket;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;

  constructor(private wsUrl: string, private supportUserId: number) {
    this.connect();
  }

  private connect() {
    this.ws = new WebSocket(this.wsUrl);
    
    this.ws.onopen = () => {
      console.log('Support WebSocket connected');
      this.registerAsSupport();
      this.reconnectAttempts = 0;
    };

    this.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      this.handleMessage(message);
    };

    this.ws.onclose = () => {
      console.log('Support WebSocket disconnected');
      this.attemptReconnect();
    };
  }

  private registerAsSupport() {
    this.send({
      type: 'register_support',
      data: {
        supportId: this.supportUserId,
        capabilities: [
          'user_assistance',
          'business_support', 
          'system_monitoring',
          'order_management',
          'payment_issues'
        ]
      }
    });
  }

  private handleMessage(message: any) {
    switch (message.type) {
      case 'support_request':
        this.onSupportRequest?.(message.data);
        break;
      case 'order_issue':
        this.onOrderIssue?.(message.data);
        break;
      case 'payment_failure':
        this.onPaymentFailure?.(message.data);
        break;
      case 'business_verification_needed':
        this.onBusinessVerification?.(message.data);
        break;
    }
  }

  // Event handlers (to be implemented by support app)
  onSupportRequest?: (data: any) => void;
  onOrderIssue?: (data: any) => void;
  onPaymentFailure?: (data: any) => void;
  onBusinessVerification?: (data: any) => void;

  // Support actions
  sendUserAssistance(userId: number, message: string, ticketId?: string) {
    this.send({
      type: 'user_assistance',
      data: {
        userId,
        message,
        ticketId,
        supportId: this.supportUserId,
        timestamp: new Date()
      }
    });
  }

  broadcastSystemAnnouncement(message: string, targetRole?: string) {
    this.send({
      type: 'system_announcement',
      data: {
        message,
        targetRole, // 'BUSINESS', 'CUSTOMER', or undefined for all
        supportId: this.supportUserId,
        timestamp: new Date()
      }
    });
  }

  private send(message: any) {
    if (this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }
}
```

---

## Security Gates & Access Control

### API Security Gates

#### 1. Authentication Gates
```typescript
// Require authenticated user
const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  next();
};

// Require specific role
const requireRole = (role: UserRole) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
};
```

#### 2. Resource-Based Access Control
```typescript
// Permission-based middleware
const requirePermission = (resource: string, permission: string) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const hasAccess = await checkUserPermission(
      req.user.id, 
      resource, 
      permission
    );
    
    if (!hasAccess) {
      return res.status(403).json({ message: 'Access denied' });
    }
    next();
  };
};

// Apply to routes
app.use('/api/admin/*', requirePermission('ADMIN', 'READ'));
app.use('/api/business/setup', requirePermission('BUSINESS', 'WRITE'));
```

#### 3. Business Ownership Validation
```typescript
// Ensure user owns business
const requireBusinessOwnership = async (req: Request, res: Response, next: NextFunction) => {
  const businessId = parseInt(req.params.businessId);
  const userBusinesses = await getUserBusinesses(req.user.id);
  
  if (!userBusinesses.find(b => b.id === businessId)) {
    return res.status(403).json({ message: 'Business access denied' });
  }
  next();
};
```

### Support App Security Keys

#### 1. Admin API Keys
```typescript
// Support App Authentication
interface SupportAppCredentials {
  apiKey: string;          // For API access
  adminToken: string;      // For elevated permissions
  supportUserId: number;   // Support user ID
  permissions: string[];   // List of granted permissions
}

// Environment configuration for support app
SUPPORT_APP_API_KEY=sk_support_...
SUPPORT_APP_ADMIN_TOKEN=sat_...
SUPPORT_USER_ID=1
```

#### 2. WebSocket Authentication
```typescript
// WebSocket connection with authentication
const supportWs = new WebSocket('wss://domain.replit.app/ws', {
  headers: {
    'Authorization': `Bearer ${SUPPORT_APP_ADMIN_TOKEN}`,
    'X-Support-App': 'true',
    'X-Support-User-ID': SUPPORT_USER_ID
  }
});
```

---

## Inter-App Communication Protocols

### 1. HTTP API Communication
```typescript
// Support App → Main App
interface APIMessage {
  endpoint: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers: Record<string, string>;
  body?: any;
  timestamp: Date;
}

// Example: User account management
const promoteUserRole = async (userId: number, newRole: string) => {
  const response = await fetch('/api/admin/promote-user', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${adminToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ userId, newRole })
  });
  return response.json();
};
```

### 2. WebSocket Real-time Communication
```typescript
// Bidirectional real-time communication
interface WebSocketMessage {
  type: string;
  source: 'main_app' | 'support_app';
  target?: 'main_app' | 'support_app' | 'all';
  data: any;
  timestamp: Date;
  messageId: string;
}

// Main App → Support App Events
const supportEvents = [
  'order_issue',              // Order problems needing attention
  'payment_failure',          // Payment processing issues
  'business_verification',    // Business needs verification
  'user_complaint',          // Customer service requests
  'system_error',            // Technical issues
  'subscription_issue',      // Billing problems
  'inventory_alert'          // Critical stock levels
];

// Support App → Main App Actions
const supportActions = [
  'resolve_order_issue',     // Fix order problems
  'process_refund',          // Handle refunds
  'verify_business',         // Approve business
  'send_notification',       // Send user notifications
  'update_user_status',      // Modify user accounts
  'system_maintenance',      // System operations
  'broadcast_announcement'   // Platform announcements
];
```

### 3. Database-Level Communication
```typescript
// Shared database triggers for real-time updates
CREATE TRIGGER support_notification
AFTER INSERT ON orders
WHEN NEW.status = 'PROBLEM'
EXECUTE FUNCTION notify_support_app();

// Support app database queries
const getSupportTickets = async () => {
  return db.select()
    .from(supportTickets)
    .where(eq(supportTickets.status, 'open'))
    .orderBy(desc(supportTickets.priority));
};
```

---

## Environment Variables & Configuration

### Main App Environment
```bash
# Database
DATABASE_URL=postgresql://...

# Authentication
SESSION_SECRET=your-session-secret-key
VITE_FIREBASE_PROJECT_ID=your-firebase-project

# Payment Processing
STRIPE_SECRET_KEY=sk_live_...
STRIPE_PUBLISHABLE_KEY=pk_live_...

# External Services
OPENAI_API_KEY=sk-...
GOOGLE_MAPS_API_KEY=...

# Server Configuration
NODE_ENV=production
PORT=5000
```

### Support App Environment
```bash
# Main App Connection
MAIN_APP_BASE_URL=https://your-domain.replit.app
MAIN_APP_DATABASE_URL=postgresql://...

# Support App Authentication
SUPPORT_APP_API_KEY=sk_support_...
SUPPORT_APP_ADMIN_TOKEN=sat_...
SUPPORT_USER_ID=1

# WebSocket Configuration
WEBSOCKET_URL=wss://your-domain.replit.app/ws

# Notification Services
SLACK_WEBHOOK_URL=...
EMAIL_SERVICE_API_KEY=...
```

---

## Deployment & Infrastructure

### Main App Deployment (Replit)
```json
// .replit configuration
{
  "language": "nodejs",
  "run": "npm run dev",
  "env": {
    "NODE_ENV": "production"
  },
  "ports": {
    "5000": {
      "port": 5000,
      "host": "0.0.0.0"
    }
  }
}
```

### Support App Deployment Options

#### Option 1: Separate Replit Instance
```typescript
// Support app as independent service
const supportApp = express();
const supportPort = process.env.PORT || 3001;

// API proxy to main app
supportApp.use('/api/main', proxy('https://main-app-domain.replit.app'));

// WebSocket connection to main app
const mainAppWs = new WebSocket('wss://main-app-domain.replit.app/ws');

supportApp.listen(supportPort);
```

#### Option 2: Integrated Admin Panel
```typescript
// Add admin routes to main app
app.use('/admin', adminAuthMiddleware, adminRoutes);
app.use('/support', supportAuthMiddleware, supportRoutes);

// Serve support interface
app.get('/support/*', (req, res) => {
  res.sendFile(path.join(__dirname, 'support-app', 'index.html'));
});
```

---

## Support App Implementation Checklist

### Core Features Required
- [ ] **User Management Dashboard**
  - View all users with filtering/search
  - Edit user profiles and permissions
  - Promote/demote user roles
  - Suspend/activate accounts

- [ ] **Business Management Console**
  - Approve/reject business applications
  - Verify business information
  - Manage premium subscriptions
  - Monitor business performance

- [ ] **Order Management System**
  - View all orders across platform
  - Handle order disputes
  - Process refunds
  - Track order issues

- [ ] **Financial Oversight**
  - Platform revenue tracking
  - Subscription management
  - Payment issue resolution
  - Financial reporting

- [ ] **System Monitoring**
  - Real-time system health
  - Error tracking and alerts
  - Performance metrics
  - Database monitoring

- [ ] **Communication Tools**
  - In-app messaging system
  - Email/SMS notifications
  - Announcement broadcasting
  - Support ticket system

### Technical Implementation
- [ ] **API Integration**
  - HTTP client for main app APIs
  - Authentication with admin tokens
  - Error handling and retry logic

- [ ] **Real-time Communication**
  - WebSocket connection to main app
  - Event handling and broadcasting
  - Connection resilience

- [ ] **Database Access**
  - Direct database queries
  - Read/write permissions
  - Data consistency checks

- [ ] **Security Implementation**
  - Role-based access control
  - Audit logging
  - Secure credential management

This specification provides complete technical documentation for building a comprehensive support app that can directly communicate with and manage the inBonaire platform. The support app will have full administrative capabilities while maintaining security and data integrity.