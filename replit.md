# inBonaire - Local Marketplace & Restaurant Platform

---
## 📌 CHECKPOINT V2.2 - January 5, 2026
**Saved Checkpoint:** This version represents a stable state after comprehensive application audit.
- **35 Feature Gaps Identified** and documented
- **Comprehensive audit completed** covering authentication, consumer features, business dashboards, payments, orders, and UI flows
- **Feature Gaps Report** available at `/feature-gaps-report`
- **To revert to this checkpoint:** Use the Checkpoints panel in the Agent tab and select the checkpoint from January 5, 2026

---

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local restaurants, businesses, and community activities. It offers real-time synchronization, secure payment processing, inventory management, and community engagement tools. The platform aims to be the go-to for local commerce and services, supporting various business types to enhance local economic activity and user convenience.

## User Preferences
Preferred communication style: Simple, everyday language.

## System Architecture
The platform utilizes a modern web stack. The Frontend is built with React 18, TypeScript, Tailwind CSS, shadcn/ui components, and TanStack Query for state management, with Wouter for routing and Vite for building. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (via Neon serverless) as the database and Drizzle ORM. Authentication is managed by Passport.js, and real-time features use WebSockets.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local username/password, Firebase Auth for social logins, session management, and a multi-tier Role-Based Access Control (RBAC) system.
-   **Business Management**: Accommodates various business types with Stripe-integrated subscriptions for promotions, real-time inventory management, and analytics dashboards.
-   **Payment Integration**: Secure payment processing via Stripe, supporting multiple methods including digital wallets and QR code-based payments, with 3DS/SCA support. A gift order system is implemented with automatic fund freezing, 48-hour auto-expiration, and in-wallet payment enforcement.
-   **Real-time Capabilities**: WebSockets for live updates (orders, inventory), Web Push API for notifications, and live chat.
-   **Content Management**: Multi-language support powered by OpenAI for translations, media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system with light/dark mode, standardized advertisement banners, and redesigned business/deal cards. Business dashboards are reorganized into 8 primary tabs with clear sub-sections for better usability.
-   **Database Schema**: Comprehensive Firestore schema implementation with 18 collections, TypeScript + Zod schemas, repository pattern for CRUD operations, and role-based security rules with 38 composite indexes for optimized queries.
-   **Deployment**: Replit Autoscale for production, with Vite for frontend and esbuild for backend, utilizing Drizzle migrations for database schema management. The application is configured as Bonaire-exclusive.

## External Dependencies
-   **Stripe**: Payment processing, subscriptions, and contactless payment solutions.
-   **Firebase**: User authentication and push notification services.
-   **OpenAI**: AI-powered translation services.
-   **Google Maps**: Location-based services and business discovery.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware for Node.js.
-   **Radix UI / shadcn/ui**: UI component library.
-   **React Hook Form & Zod**: Form management and validation.
-   **Recharts**: Charting library for analytics.
-   **@react-google-maps/api**: React components for Google Maps.
-   **ws**: WebSocket library for real-time communication.

## Recent Updates

**January 6, 2026 - SUPERADMIN Business Credit Management:**
- ✅ **Admin Credits Dashboard**: New `/admin/credits` page for SUPERADMIN-only access
- ✅ **Business Search**: Search and view all businesses with credit balances
- ✅ **Send Credits to Individual Business**: Grant advertisement credits to specific businesses with optional message
- ✅ **Broadcast Credits**: Send credits to ALL businesses simultaneously with message notification
- ✅ **Broadcast Messages**: Send messages to all business owners via inbox system
- ✅ **Credit Transaction Logging**: All credit grants logged with origin type (MANUAL/PROMOTION)
- ✅ **Inbox Integration**: Credit grants automatically send notification messages to business owners
- ✅ **Storage Methods**: addBusinessCredit, getAllBusinessCredits, searchBusinesses in both MemStorage and DatabaseStorage
- ✅ **API Endpoints**:
  - `GET /api/admin/businesses/search` - Search businesses by name
  - `GET /api/admin/businesses/credits` - Get all businesses with credit info
  - `POST /api/admin/credits/send` - Send credits to specific business
  - `POST /api/admin/credits/broadcast` - Broadcast credits to all businesses
  - `POST /api/admin/messages/broadcast` - Broadcast messages to business owners
- 📝 **Key Files**: `server/storage.ts`, `server/routes.ts`, `admin-credits-page.tsx`, `profile-page.tsx`, `App.tsx`

**January 6, 2026 - Account Number System & User Validation:**
- ✅ **Account Number Registration**: Users can manually enter or auto-generate unique account numbers during signup
- ✅ **Blocked Numbers**: Numbers 10-100 and specific numbers (666, 3091993, 1132024) are reserved
- ✅ **Master Admin Override**: SUPERADMIN can assign blocked numbers via `/api/admin/assign-blocked-account`
- ✅ **Account ID #1**: Master admin (MasterJ-son) now uses account number #1
- ✅ **Login with Account ID**: Login form now accepts username, email, OR account ID
- ✅ **Uniqueness Enforcement**: Username, email, and account ID must all be unique (no duplicates)
- ✅ **Bio Limit Extended**: Profile bio/about me extended from 70 to 200 characters
- ✅ **Auto-Generation**: Starts from 101 (after blocked range) using optimized MAX query
- 📝 **Key Files Modified**: `server/auth.ts`, `server/storage.ts`, `server/routes.ts`, `auth-page.tsx`, `profile-view.tsx`

**January 5, 2026 - P4 Support App Foundation:**
- ✅ **Support Tickets System**: Full CRUD operations with status workflow (OPEN → IN_PROGRESS → RESOLVED → CLOSED)
  - getSupportTicket, getSupportTickets, getSupportTicketsByUser
  - createSupportTicket, updateSupportTicket, updateSupportTicketStatus, deleteSupportTicket
- ✅ **Knowledge Base System**: Full CRUD operations with search and helpfulness tracking
  - getKnowledgeBaseArticles, searchKnowledgeBase, createKnowledgeBaseArticle
  - incrementArticleViewCount, markArticleHelpful
- ✅ **Support Chat Messages**: Real-time messaging between customers and agents
  - getSupportChatMessages, createSupportChatMessage, markSupportChatMessagesAsRead
- ✅ **Support API Routes**:
  - `/api/support/tickets` (GET/POST/PATCH/DELETE) - Ticket management
  - `/api/support/tickets/:id/messages` (GET/POST) - Chat messages
  - `/api/knowledge-base/articles` (GET/POST/PATCH/DELETE) - Knowledge base
- ✅ **Support Agent Dashboard**: `/support-dashboard` page for support agents
  - Ticket list with filtering and search
  - Real-time chat interface for ticket conversations
  - Knowledge base article management
  - Overview statistics (open, in progress, resolved)
- 📝 **Key Files**: `shared/schema.ts`, `server/storage.ts`, `server/routes.ts`, `support-dashboard-page.tsx`

**January 5, 2026 - P3 Social Login & Bookings System:**
- ✅ **Consumer Social Login**: `/api/auth/social` endpoint for Google/Facebook login via Firebase
  - Verifies Firebase ID tokens server-side
  - Auto-creates users with CONSUMER role if not existing
  - Detects provider (Google/Facebook) from `firebase.sign_in_provider`
- ✅ **Bookings Database Storage**: Full CRUD operations with real PostgreSQL persistence
  - getBooking, getBookingsByBusiness, getBookingsByCustomer
  - createBooking, updateBooking, updateBookingStatus, cancelBooking, deleteBooking
- ✅ **Business Services Storage**: Full CRUD for service offerings
  - getBusinessServices, createBusinessService, updateBusinessService, deleteBusinessService
- ✅ **Business Booking Settings**: Configuration for booking availability
  - getBusinessBookingSettings, upsertBusinessBookingSettings
- ✅ **Bookings API Routes**: GET/POST/PATCH/DELETE for `/api/bookings`
- ✅ **Business Services API Routes**: GET/POST for `/api/business/:id/services`
- ✅ **Booking Settings API Routes**: GET/PUT for `/api/business/:id/booking-settings`
- 📝 **Key Files Modified**: `server/storage.ts`, `server/routes.ts`

**January 5, 2026 - P2 Payment Methods & Addresses Storage:**
- ✅ **Payment Methods Storage**: Full CRUD operations for saved payment methods with automatic default management
- ✅ **Addresses Storage**: Full CRUD operations for saved addresses with automatic default management
- ✅ **Default Uniqueness**: Only one default payment method and one default address per user enforced at storage level
- ✅ **Auto-Promotion**: Deleting default item automatically promotes next item to default
- ✅ **API Routes**: GET/POST/PATCH/DELETE for `/api/payment-methods` and `/api/addresses`
- 📝 **Key Files Modified**: `server/storage.ts`, `server/routes.ts`

**January 5, 2026 - P1 Database Persistence Fixes:**
- ✅ **Wallet Balance System**: Replaced mock $250 balance with real database storage via users.walletBalance field
- ✅ **Wallet Top-up/Transfer**: Now persists balance updates and creates transaction records with balanceBefore/balanceAfter tracking
- ✅ **Wallet Transactions API**: Returns formatted transactions with descriptions, types, and balance history
- ✅ **Messages System**: Connected to real database with sender metadata enrichment (senderName, businessName from joins)
- ✅ **DatabaseStorage Methods**: Added createMessage, getMessagesByRecipient, getUnreadMessageCountForUser, markMessageAsRead
- 📝 **Key Files Modified**: `shared/schema.ts`, `server/storage.ts`, `server/routes.ts`

**December 8, 2025 - Complete Checkout/Payment Process Reorganization:**
- ✅ **New CheckoutWizard Component**: Unified 4-tab checkout flow replacing OrderReviewPopup + PaymentDialog
- ✅ **TAB 1 - Summary**: Items, costs, tip options (10%/15%/20%/Custom), NO tax display, fees shown only when applicable
- ✅ **Transaction Fee Logic**: Consumer online orders show 1.9% + $0.10 fee; Business POS hides fee entirely
- ✅ **TAB 2 - Order Type**: Business-type-specific options with real booking calendars
  - Restaurant: Dine-In (with calendar), Take Out, Delivery, Send Gift
  - Service: Online Booking (with calendar), Mobile Service, Send Gift
  - Retail: Pick Up, Delivery, Send Gift
  - Options hidden when business has them disabled via capabilities flags
- ✅ **TAB 3 - Payment**: 5 payment methods (Card, Cash, QR, Wallet, Pool)
  - Pool Payment mode with animated progress meter, add members, contribution tracking
  - Unique QR code and invite code for pool invitations
  - Gift orders restricted to inWallet payment only
- ✅ **TAB 4 - Receipt**: Opens ONLY after order placed
  - Print/Email Receipt (business accounts only)
  - Download Receipt (everyone)
  - Finish button saves to transaction history
- ✅ **Business Capability Gating**: CheckoutWizard reads business flags (acceptsOrders, dineInEnabled, deliveryAvailable, giftsEnabled) to show/hide options
- 📝 **Key Files**: `checkout-wizard.tsx`, `restaurant-layout.tsx` (integration)

**December 8, 2025 - Send Gift Order Type:**
- ✅ **Database Schema**: gift_orders, wallet_holds, wallet_transactions, gift_notifications tables
- ✅ **Gift Order Status Flow**: INITIATED → PENDING_RECIPIENT → ACCEPTED/REJECTED/EXPIRED/CANCELLED
- ✅ **48-Hour Auto-Expiration**: Background job runs every 10 minutes to expire stale gifts
- ✅ **Security**: All gift notifications use authenticated HTTP polling

**January 4, 2026 - Google Cloud Migration System:**
- ✅ **Firestore Service**: Complete database service with 30+ collections and repository pattern
- ✅ **Migration Service**: Automated data migration from PostgreSQL to Firestore
- ✅ **Admin Migration Page**: SUPERADMIN-only interface at `/admin/migration`
  - Real-time progress tracking
  - Individual collection or full migration options
  - Source (PostgreSQL) and target (Firestore) counts comparison
- ✅ **Migration API Endpoints**: `/api/admin/migration/*` for programmatic access
- ✅ **Cloud Storage Integration**: Media files upload to Google Cloud Storage bucket
- 📝 **Key Files**: `firestore-service.ts`, `migration-service.ts`, `admin-migration-page.tsx`

**January 4, 2026 - Feature Gaps Report:**
- ✅ **Feature Gaps Report Page**: Downloadable PDF at `/feature-gaps-report`
- ✅ **35 Feature Gaps Identified**: Categorized by severity (Critical, Partial, Planned)
- ✅ **Priority Recommendations**: P1-P4 prioritization for development roadmap