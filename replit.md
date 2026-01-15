# inBonaire - Local Marketplace & Restaurant Platform

---

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local restaurants, businesses, and community activities. It offers real-time synchronization, secure payment processing, inventory management, and community engagement tools. The platform aims to be the go-to for local commerce and services, supporting various business types to enhance local economic activity and user convenience. The project vision includes becoming the leading local commerce platform in Bonaire, fostering economic growth and simplifying daily transactions for residents and tourists.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture
The platform utilizes a modern web stack. The Frontend is built with React 18, TypeScript, Tailwind CSS, shadcn/ui components, and TanStack Query for state management, with Wouter for routing and Vite for building. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (via Neon serverless) as the database and Drizzle ORM. Authentication is managed by Passport.js, and real-time features use WebSockets. The application is configured as Bonaire-exclusive.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local username/password, Firebase Auth for social logins, session management, and a multi-tier Role-Based Access Control (RBAC) system. Account numbers for users are unique and can be manually entered or auto-generated during signup, with reserved ranges for administrative use.
-   **Business Management**: Accommodates various business types with Stripe-integrated subscriptions for promotions, real-time inventory management, and analytics dashboards. Business dashboards are reorganized into 8 primary tabs with clear sub-sections. An admin dashboard for managing business credits and broadcasting messages to business owners is implemented.
-   **Payment Integration**: Secure payment processing via Stripe, supporting multiple methods including digital wallets and QR code-based payments, with 3DS/SCA support. A gift order system is implemented with automatic fund freezing, 48-hour auto-expiration, and in-wallet payment enforcement. The checkout process is a unified 4-tab wizard covering summary, order type, payment, and receipt, dynamically adapting based on business capabilities. A wallet balance system with real database persistence and transaction logging is in place. Users can save multiple payment methods and addresses with default management.
-   **Real-time Capabilities**: WebSockets for live updates (orders, inventory), Web Push API for notifications, and live chat.
-   **Content Management**: Multi-language support powered by OpenAI for translations, media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system with light/dark mode, including an 'auto lighting' mode based on local sunset/sunrise. Standardized advertisement banners, redesigned business/deal cards, and a reordered bottom navigation are implemented.
-   **Database Schema**: Comprehensive schema implementation with TypeScript + Zod schemas, repository pattern for CRUD operations, and role-based security rules with composite indexes for optimized queries.
-   **Support System**: Includes support tickets with status workflows, a knowledge base with search and helpfulness tracking, and real-time chat between customers and agents, accessible via a dedicated support agent dashboard.
-   **Bookings System**: Full CRUD operations for bookings, business services, and business booking settings with PostgreSQL persistence.
-   **Google Cloud Migration**: A system for migrating data from PostgreSQL to Firestore, including an admin interface for monitoring and controlling migrations, and Google Cloud Storage integration for media files.

## External Dependencies
-   **Stripe**: Payment processing, subscriptions, and contactless payment solutions.
-   **Firebase**: User authentication and push notification services.
-   **OpenAI**: AI-powered translation services.
-   **Google Maps**: Location-based services and business discovery.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware for Node.js.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching based on local sunset/sunrise times.
-   **Google Cloud Storage**: For media file storage.

## Recent Changes

### Big Fix 1 - Comprehensive Endpoint Implementation (Completed - January 2026)
Implemented ~30 missing/mock endpoints with proper security patterns:

1. **Qredit Management** - POST /api/qredits/purchase (with ownership verification), campaign CRUD with analytics
2. **Booking Calendar** - Full CRUD for /api/business/:id/availability with input validation
3. **Gift Confirmation** - Accept/reject flows with wallet transaction support
4. **Wallet Enhancements** - Request money, disputes (as support tickets), CSV export
5. **Business Settings** - Vacation mode (uses isActive field), QR code generation
6. **Support Dashboard** - Agent assignment, priority management, canned responses
7. **Inventory** - Barcode lookup, supplier management endpoints
8. **Reviews** - Business owner response endpoint
9. **POS System** - Transaction processing, receipt generation, cash drawer operations

**Security Patterns Applied:**
- Business ownership verification (business.ownerId === userId) on all sensitive endpoints
- Authentication middleware (authMiddleware) on all endpoints
- Input validation with proper error messages
- RBAC checks for support agent endpoints

**Demo Accounts** (password: "Demo123!"):
- RestaurantDemo (Account #2)
- ShopDemo (Account #3)  
- ServiceDemo (Account #4)

### Big Job 2 - UI/UX Improvements (Completed - January 2026)
Implemented 15 UI/UX improvements across all tabs:

1. **SpecialOfferPopup** - Integrated into DealCard with photo, business name, dietary filters, pricing, and action buttons
2. **Food Tab Budget Filter** - Hides business cards, shows only menu items/offers under $14
3. **Meal/Drink/Dessert Classification** - Added itemType enum and budgetEligible field, budget API excludes drinks/desserts
4. **Fast Food Icon** - Changed from UtensilsCrossed to Sandwich icon
5. **Restaurant Card Rules** - Max 2 tags, removed Takeout indicator, max 3 indicators total
6. **Food Tab Favorites** - Section at bottom for logged-in users
7. **ViewServicesPopup** - New component for Services Tab with services list and Visit Profile
8. **Services Tab Favorites** - Section at bottom for logged-in users  
9. **Shopping Tab** - Correct icons for Health/Home Shop, hideDietaryFilters on DealCard
10. **Header Modals** - Location and Language modals for logged-out users
11. **Theme Schedule** - User-configurable hours for auto light/dark mode with validation (chronological order enforced)
12. **Budget Eligibility Toggle** - Added itemType selector and budgetEligible toggle to menu item form (auto-disabled for drinks/desserts)
13. **Community Challenges** - $12.62 cost display, max 1 active challenge limit with disabled button
14. **Events Payment Blocking** - Requires ticket assignment to friends before purchase (already implemented in TicketPurchaseModal)
15. **Category Selection Limit** - Min 1, max 2 cuisine categories for restaurants with toast notifications

### Big Job 3 - Admin Dashboard & Photo/Video Reviews (Completed - January 2026)

**Admin Dashboard** (accessible at /admin-dashboard, ADMIN/SUPERADMIN only):
1. **User Management** - Search/filter users, view wallet balances, suspend/unsuspend accounts, change roles
2. **Business Management Console** - Search/filter businesses, approve/reject pending businesses
3. **Financial Oversight** - Summary cards (users, businesses, orders, revenue, wallet totals), wallet balance tables, recent transactions
4. **System Monitoring** - Health status, uptime, memory usage, database stats, error logs with auto-refresh
5. **Dispute Resolution** - View/filter disputes, assign to agents, resolve with notes, full messaging workflow

**Photo/Video Reviews** (for RESTAURANT and SERVICE businesses):
- ReviewCard component with star rating, author info, media indicator badges, thumbnails
- ReviewDetailPopup with full-screen photo/video viewer, navigation, edit/delete for owners
- ReviewForm with star rating selection, comment field, photo/video upload (max 3 photos OR 1 video ≤80s)
- BusinessReviewsSection integrated on business detail pages (restaurants/services only)
- MyReviewsSection added to user profile dashboard with edit/delete functionality
- Two-step upload flow: files uploaded via /api/upload, then URLs attached to review via /api/reviews/:id/media

**Feature Gaps Report Updated**:
- Marked Admin Dashboard modules as completed
- Marked Photo/Video Reviews as completed  
- Removed from roadmap: AI Recommendations, Voice Ordering, AR Menu Previews, Cross-Business Loyalty
- Updated statistics: 18 remaining gaps (down from 35)

### Backend Storage Implementation (Completed - January 2026)

Verified and documented all P1/P2 user profile features have full database persistence:

1. **Shopping Cart** - Full CRUD operations (getShoppingCartByUser, addToCart, updateCartItem, removeFromCart, clearCart) with API routes
2. **Saved Events** - Calendar integration (getSavedEventsByUser, createSavedEvent, deleteSavedEvent) with API routes
3. **Messages System** - Using real database storage (not mock data)
4. **inWallet Balance** - Real user.walletBalance from database with transaction logging
5. **Bookings/Reservations** - Full CRUD with PostgreSQL persistence
6. **Payment Methods** - Full CRUD with default management (getPaymentMethodsByUser, createPaymentMethod, etc.)
7. **Saved Addresses** - Full CRUD with default management (getAddressesByUser, createAddress, etc.)
8. **User Sessions** - Session tracking and management
9. **Security Audit Logs** - User activity logging
10. **User Files** - File storage and retrieval
11. **Account Deletion Requests** - Request and status tracking

All features use DatabaseStorage class with proper authentication middleware and ownership verification on API endpoints.

### InWallet Module Redesign (Completed - January 2026)

Redesigned the InWallet module to focus on personal banking features:

1. **Tab Structure** - Simplified to 3 tabs: Overview, Transactions, My Bank
2. **Removed Payment Pool Features** - Removed "Create Payment Pool" and "Join Payment Pool" sections from overview, removed "Shared Orders" tab
3. **My Bank Tab** - New tab displaying saved payment methods with card brand, last 4 digits, and verification status
4. **Add Payment Method** - Modal with card form fields (card number, expiry, CVV, cardholder name) with client-side validation
5. **Auto Top-Up Feature** - Configurable automatic wallet top-up with amount selection and monthly schedule (days 1-28)
6. **Database Schema** - Added auto_topup_enabled (BOOLEAN), auto_topup_amount (DECIMAL), auto_topup_day (INTEGER) columns to users table
7. **API Endpoints** - GET/POST /api/wallet/auto-topup with authentication middleware and input validation

### Secure QR Token System (Completed - January 2026)

Implemented a comprehensive backend-validated QR code system for fraud prevention:

**Database Schema (qr_tokens table)**:
- Cryptographically secure token generation using crypto.randomUUID()
- QR types: EVENT_TICKET, POOL_SHARE, CHALLENGE_STEP, ORDER, PRODUCT_SERVICE, GIFT_ORDER
- Status tracking: ACTIVE, USED, EXPIRED, REVOKED
- Single-use tokens with automatic status update on validation
- Expiry support with automatic expiration checking
- Composite indexes for efficient lookups by token, type+reference, user

**Backend API Endpoints**:
- POST /api/qr/tokens - Create new secure token
- POST /api/qr/tokens/validate - Validate and use token (marks single-use tokens as used)
- GET /api/qr/tokens/:token - Get token information
- POST /api/qr/tokens/:token/revoke - Revoke token (for fraud prevention)

**Frontend Components**:
- SecureQRCode component (client/src/components/secure-qr-code.tsx) - Generates QR codes with backend tokens
- QRScanner component (client/src/components/qr-scanner.tsx) - Camera-based scanner with backend validation

**Business Dashboard Integration**:
- QRScannerSection detects secure tokens by prefix (eve_, poo_, cha_, ord_, pro_, gif_, qr_)
- Routes secure tokens to /api/qr/tokens/validate endpoint
- Falls back to legacy /api/qr/validate for backward compatibility

**Security Patterns**:
- No sensitive data embedded in QR codes - only opaque reference tokens
- All validation happens server-side
- Tokens tied to specific users and reference entities
- Revocation support for compromised tokens

## Pending Deep Scans
- **Deep Scan 1**: Comprehensive App QA and Bug Scanning. Objective: Perform a complete automated analysis and quality assurance check of the app, scanning every feature, page, tab, button, input, interactive element, and visual component to identify bugs, errors, nonresponsive features, layout issues, or usability problems. (Requested: January 2026)
