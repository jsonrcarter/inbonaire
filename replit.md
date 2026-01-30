# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform designed for Bonaire, aiming to connect customers with local businesses, restaurants, and community activities. It provides features like real-time synchronization, secure payment processing, inventory management, and community engagement tools. The platform seeks to become the primary hub for local commerce and services, fostering economic growth and simplifying transactions for residents and tourists.

## User Preferences
Preferred communication style: Simple, everyday language.

### Speed Commands
- **c41**: Refresh and restart all servers and databases to make sure updates are running for deployment

## System Architecture
The platform is built with a modern web stack. The Frontend uses React 18, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Wouter, and Vite. The Backend utilizes Node.js and Express.js in TypeScript, with PostgreSQL (Neon serverless) and Drizzle ORM. Authentication is handled by Passport.js, and WebSockets enable real-time features.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local and social logins (Firebase Auth), session management, and multi-tier Role-Based Access Control (RBAC). Unique Profile Numbers (1-8 digits) can be auto-generated or manually entered during registration. Profile Numbers are immutable after account creation. Reserved numbers (1-100, 666, 1134, 11324, 391993) cannot be claimed by users. Login supports username, email, or Profile Number.

**Demo Account Credentials:**
| Role | Username | Profile # | Password |
|------|----------|-----------|----------|
| Super Admin | The.Founder | 1 | Bonaireishome01 |
| Restaurant | demo_restaurant_owner | 2 | Demo123! |
| Shopping | demo_shopping_owner | 3 | Demo123! |
| Services | demo_service_owner | 4 | Demo123! |
| Customer | demo_user | 101 | Demo123! |
-   **Business Management**: Accommodates diverse business types with Stripe-integrated subscriptions for promotions, real-time inventory, and analytics dashboards. An admin dashboard manages business credits and communications.
-   **Payment Integration**: Secure processing via Stripe, supporting multiple methods including digital wallets and QR codes. Includes a gift order system and a persistent wallet balance with transaction logging. Users can manage multiple payment methods and addresses. The checkout process is a unified 4-tab wizard.
-   **Real-time Capabilities**: WebSockets for live updates and Web Push API for notifications.
-   **Content Management**: Multi-language support (OpenAI for translations), media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system with light/dark and 'auto lighting' modes. Features standardized advertisement banners, redesigned cards, and a reordered bottom navigation.
-   **Database Schema**: Comprehensive schema with TypeScript + Zod, repository pattern for CRUD, and role-based security with composite indexes.
-   **Support System**: Includes support tickets, a knowledge base, and real-time chat with a dedicated agent dashboard.
-   **Bookings System**: Full CRUD for bookings, business services, and settings with PostgreSQL persistence.
-   **Google Cloud Migration**: System for migrating data from PostgreSQL to Firestore, including an admin interface and Google Cloud Storage integration for media files.
-   **InWallet Module**: Redesigned for personal banking features with overview, transactions, and "My Bank" tabs, auto top-up configuration, and enhanced payment method management.
-   **Secure QR Token System**: Implemented backend-validated QR codes for various transaction types (event tickets, orders, gifts) with cryptographic token generation, status tracking, and expiration. Security features include server-side validation and token revocation.
-   **Staff Management System**: Comprehensive system for business owners including employee CRUD, time tracking with QR code validation, weekly scheduling, and password-protected schedule editing.

## Restaurant List A - Feature Audit (93 Items)

### Consumer-Facing (Food Page & Business Detail)
1. Menu item popup - No "Add to Cart" button for logged-out users
2. Restaurant hours display - Shows "Hours not available" when business has no hours data
3. Address display - Falls back to "Address not available" when missing
4. Menu item quick add - Cannot add items to cart directly from food page listing
5. Restaurant rating/reviews - No consumer review submission UI

### Business Dashboard
6. Staff gallery images - Only accepts profile numbers, no photo upload for employees
7. Chef profile photo - Editor exists but image may not persist to database
8. Business logo upload - No dedicated logo upload in settings
9. Cover/Hero image - Editor exists but upload may not work consistently
10. Social media links - No section to add Instagram, Facebook, etc.

### POS System
11. Mock tables hardcoded - POS uses mockTables array instead of fetching real floor plan tables
12. Edit cart item - No handler to edit quantity/modifiers after adding to cart
13. Modifiers not saved - Modifiers selected in popup not persisted with order
14. Split bill tracking - Button exists but individual splits not tracked per person
15. Void order - No void/cancel order functionality in POS
16. Reprint receipt - No option to reprint customer receipt
17. Discount/promo codes - Input field exists but no backend validation
18. Quick cash buttons - No preset cash amount buttons ($10, $20, $50)
19. Drawer open trigger - No cash drawer kick function
20. Order hold/park - Cannot park an order to serve another customer

### Kitchen Display System (KDS)
21. Cooking steps - Steps are hardcoded demo data, not pulled from actual order items
22. Sound alerts - No audio notification when new order arrives
23. Kitchen ticket printing - No print-to-kitchen functionality
24. Rush order flag - No ability to mark orders as rush/priority from POS
25. Course timing - No course sequencing (appetizers before mains)
26. Prep station routing - Orders don't route to specific stations (grill, fry, salad)

### Floor Plan
27. Table click opens order - Clicking occupied table should show open tab(s) like pool payment; every open tab is automatically an open pool payment tab
28. Merge tables - No functionality to combine tables for large parties
29. Table capacity enforcement - Capacity not checked during reservation
30. Section assignment - No server section assignment for tables (OPTIONAL)
31. Wait time display - No estimated wait time for available tables
32. Table turn tracking - No tracking of table turnover times

### Staff Management
33. Break time tracking - No break clock-in/out functionality
34. Overtime calculation - Create settings to input regular work hours in My Business tab (under Staff Management section) for overtime flagging
35. Payroll export - No CSV/PDF export of time records for payroll
36. Tips tracking - No tip pool or individual tip tracking
37. Role-based POS permissions - All staff see same POS view regardless of role
38. Performance metrics - No individual employee performance dashboard

### Checkout & Payment
39. Tip selection UI - No tip percentage buttons (15%, 18%, 20%, custom)
40. Promo code validation - Field exists but backend doesn't validate codes
41. Save payment method - Payment methods may not persist to user profile
42. Gift card balance check - No way to check gift card balance before applying
43. Partial payment - Cannot split payment across multiple methods
44. Email receipt - No option to email receipt to customer
45. SMS confirmation - No text confirmation for pickup/delivery orders

### Orders Page (Consumer)
46. Reorder button - May not properly populate cart with previous order items
47. Cancel order - No cancel within grace period functionality
48. Rate order - No rating/review UI after order delivery
49. Track delivery - Delivery tracking map not implemented
50. Modify order - Cannot modify order after submission within time window

### Menu Item Management
51. Modifiers/Add-ons - No UI to create modifiers (extra cheese, no onions, sides)
52. Combo/Meal deals - No bundling functionality for meal combos
53. Scheduled availability - No "only available at lunch" time-based restrictions
54. Stock linking enforcement - Inventory link exists but doesn't auto-disable when out of stock
55. Bulk menu upload - Shows "Coming Soon" - not implemented
56. Menu item duplicate - No quick duplicate button for similar items
57. Seasonal/special flags - No way to mark items as seasonal or chef's special
58. Preparation notes - No internal kitchen notes field

### Inventory Management
59. Bulk inventory upload - Shows "Coming Soon" - not implemented
60. Supplier management - No supplier contacts or ordering integration
61. Auto-reorder alerts - Low stock alerts exist but no auto-reorder trigger
62. Waste tracking - No spoilage/waste logging
63. Recipe costing - No ingredient cost rollup for menu items
64. Inventory count scheduling - No scheduled inventory count reminders

### Business Media & Content
65. Image Gallery - Shows "Image Gallery Coming Soon" - not implemented
66. Video upload - No video support for business profile
67. PDF menu upload - Exists but may not display properly
68. Menu translation - No automatic translation of menu items

### Bookings & Reservations
69. Booking confirmation email - May not send confirmation to customer
70. Booking reminder - No reminder SMS/email before reservation
71. Deposit/prepayment - No deposit requirement for large parties
72. Waitlist - No waitlist functionality when fully booked
73. Special occasion notes - No field for birthday/anniversary flags

### Analytics & Reporting
74. Sales by item report - No breakdown of sales per menu item
75. Peak hours analysis - No heatmap of busy periods
76. Customer demographics - No customer data insights
77. Comparison reports - No week-over-week or month-over-month comparisons
78. Export reports - No PDF/CSV export of analytics

### Dead-End Buttons (No Handlers)
79. Eye button on event cards (events-pos.tsx line 710) - No onClick handler
80. Edit button on event cards (events-pos.tsx line 713) - No onClick handler
81. Services section in service layout - Shows "Services Coming Soon"
82. Teams Portal POS - Shows "POS functionality coming soon"
83. "No categories - create one first" option - Disabled, no inline create

### Data & API Gaps
84. POS doesn't fetch floor plan tables - Uses mock array instead of API
85. Order modifiers not in database - Schema exists but not populated
86. Cooking steps not in order data - KDS generates fake steps
87. Table-order linkage - Orders don't reference actual table IDs
88. Prep time not enforced - Menu prep time not used in KDS timing

### Integration Gaps
89. Kitchen printer integration - No printer support
90. POS hardware - No barcode scanner support
91. Loyalty points - No points earning/redemption system
92. Third-party delivery - No DoorDash/UberEats integration
93. Accounting export - No QuickBooks/Xero sync

---

## Restaurant List B - Orders & Payments System Audit

### CRITICAL ISSUES (Blocking Functionality)

| # | Issue | Severity | Location | Impact |
|---|-------|----------|----------|--------|
| 94 | **Consumer checkout doesn't persist orders** - handlePlaceOrder generates local ID only, no API call | CRITICAL | checkout-wizard.tsx:545-654 | All consumer orders (food, gift, pool) are lost on refresh |
| 95 | **Duplicate POST /api/orders routes** - Two handlers at lines ~7488 and ~9838 | HIGH | server/routes.ts | Route conflicts, inconsistent behavior |
| 96 | **Split payment no backend** - UI exists but no server endpoint | HIGH | routes.ts (missing) | Split payments never reconcile with backend |
| 97 | **Wallet not validated on order** - Only pool contributions check balance | MEDIUM | routes.ts:7488-7622 | Wallet orders could fail or overdraft |
| 98 | **No direct order refund API** - Only dispute resolution refunds exist | MEDIUM | routes.ts:13899 | Cannot refund cancelled orders directly |

### Flow Analysis

**Working Flows:**
- Business POS → Creates orders via POST /api/orders ✅
- Open tabs → Creates via POST /api/user/open-tabs ✅
- Pool contribution → Validates wallet, deducts balance ✅
- Gift order backend → Endpoints exist at /api/gift-orders ✅

**Broken Flows:**
- Consumer checkout wizard → Shows receipt but order NOT persisted ❌
- Split payment → UI shows but no backend support ❌
- Wallet payment on standard orders → Not validated/deducted ❌
- Consumer gift order → Backend exists but checkout doesn't call it ❌

### Data Integrity Gaps

| Issue | Description |
|-------|-------------|
| Order-Table linkage | Orders reference tableId but tables use mock data |
| Modifiers | Selected in UI but not saved to order_items |
| Popular tag | Works correctly - auto-calculated from order counts |
| 5-min item removal | Works correctly - backend enforces time window |

### Recommended Fix Priority

1. **IMMEDIATE**: Wire checkout-wizard to call POST /api/orders
2. **HIGH**: Remove duplicate /api/orders route (consolidate)
3. **HIGH**: Add wallet validation/deduction to order creation
4. **MEDIUM**: Implement split payment backend endpoint
5. **MEDIUM**: Add direct order refund/cancel endpoint

---

## External Dependencies
-   **Stripe**: Payment processing, subscriptions, and contactless payments.
-   **Firebase**: User authentication and push notifications.
-   **OpenAI**: AI-powered translation services.
-   **Google Maps**: Location-based services.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching.
-   **Google Cloud Storage**: For media file storage.