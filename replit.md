# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local restaurants, businesses, and community activities. It offers a rich set of features including real-time synchronization, secure payment processing, inventory management, and community engagement tools, aiming to be the go-to platform for local commerce and services on the island. The platform is designed to support various business types, including restaurants, retail, and service providers, with a focus on enhancing local economic activity and user convenience.

## User Preferences
Preferred communication style: Simple, everyday language.

## 📍 Important Checkpoints

### Demo Point 1 - November 11, 2025
**STABLE BASELINE CHECKPOINT** - Fully functional application state with all core features working

**System Status:**
- ✅ Application running successfully on port 5000
- ✅ PostgreSQL database with persistent storage
- ✅ All authentication systems operational (local + Firebase)
- ✅ Demo user auto-login working (username: demo_user, password: Demo123!)

**Feature Status:**
- ✅ **Swipe Navigation**: DISABLED (set to `true` in `client/src/contexts/swipe-navigation-context.tsx` line 26)
- ✅ **Services Tab**: Working with demo service businesses displayed correctly
- ✅ **Vibes Feature**: Event albums displaying with photos, ratings, and full functionality
- ✅ **Database Queries**: Fixed `listEventAlbums()` to return complete data (event info, photoCount, averageRating)
- ✅ **Payment Integration**: Stripe fully configured
- ✅ **Real-time Features**: WebSocket operational
- ✅ **Multi-language Support**: 4 languages (English, Spanish, Dutch, Papiamentu)

**Technical Implementation:**
- Database: `DatabaseStorage.listEventAlbums()` uses Drizzle ORM with inner join on events, left join on eventRatings, groupBy aggregation
- API: `/api/vibes` endpoint simplified to return enriched data directly from storage layer
- Configuration: Food tab as default landing page (`/food`)

**Demo Data:**
- 2 event albums ("Taste of Bonaire", "Bonaire Beach Festival") with 6 photos each
- Multiple service businesses across wellness/rental/technician/specialist categories
- Demo consumer account with saved preferences

**Known Issues:**
- Session deserialization warnings in logs (harmless, from old sessions)

**To Revert to This Point:**
You can use Replit's rollback feature to return to this exact state. This checkpoint includes all code, database state, and configuration as of November 11, 2025.

---

## Recent Updates

**December 5, 2025 - Complete Firestore Database Schema Implementation:**
- ✅ **18 Firestore Collections**: users, businesses, products, menuItems, orders, events, tickets, vibesAlbums, vibesPhotos, challenges, favorites, wishlists, gifts, friendships, poolShares, messages, supportTickets, ads, transactions, inbonaireTeamsSubscriptions
- ✅ **TypeScript + Zod Schemas**: Complete type-safe schema definitions with Insert schemas that omit server-managed fields (ratings, timestamps, counters, payment status)
- ✅ **Repository Pattern**: Domain-specific CRUD operations organized into 5 modules (accounts, commerce, events, social, support)
- ✅ **Security Rules**: Role-based access control with user ownership checks, business staff roles (isTeamMember), and support-only access patterns
- ✅ **38 Composite Indexes**: Optimized queries for orders, products, events, tickets, vibes, challenges, and other high-volume collections
- ✅ **Client Integration**: React hooks and Firestore helpers for frontend usage with proper type inference
- ✅ **API Routes**: Express routes with Zod validation using Insert schemas to prevent manipulation of server-managed fields
- 📝 **Key Files**: shared/firestore/schema.ts, server/firestore/repositories/*.ts, firestore.rules, firestore.indexes.json

**Firestore Security Pattern:**
- Owner access: `request.auth.uid == resource.data.userId` or `request.auth.uid == resource.data.ownerId`
- Business staff: `isTeamMember(request.auth.uid, businessId)` using inbonaireTeamsSubscriptions collection
- Support access: `isSupport(request.auth.uid)` for ticket management and moderation

**November 28, 2025 - Business Dashboard Reorganization:**
- ✅ **Complete Dashboard Restructure**: Reorganized business dashboard from scattered 8 tabs to well-organized 8 primary tabs with clear sub-sections
- ✅ **Overview Tab**: Stats cards (Revenue, Orders, Customers, Alerts), Ad Credits card, Quick Actions grid (9 actions), Recent Activity feed, Teams notice
- ✅ **Menu & Products Tab**: Uses MenuItemsTabContent with categories, bulk operations, dietary tags, size-based pricing
- ✅ **Orders & Fulfillment Tab**: Sub-tabs for Active Orders, Order History, Service Settings, Fulfillment Options
- ✅ **Marketing & Promotions Tab**: Sub-tabs for Active Promotions, Create Promotion (Banner Ads, Deals, Happy Hour, Featured Posts), Challenges, Ad Credits
- ✅ **Customer Engagement Tab**: Sub-tabs for CRP (loyalty), Reviews, Bookings, Customer Insights
- ✅ **Business Settings Tab**: Sub-tabs for Profile, Operating Hours, Chef Profile, Front Page Customization, Payment
- ✅ **Analytics & Reports Tab**: Revenue analytics, Order trends, Menu performance sections
- ✅ **Media & Gallery Tab**: Sub-tabs for Photo Gallery, Upload Center, Profile Media
- ✅ **Mobile-Friendly Tabs**: Horizontal scrollable tabs using ScrollArea component
- 📝 **Note**: Challenges feature uses local state - API integration needed for persistence in future iteration

**November 28, 2025 - Menu Items Management System:**
- ✅ **WebSocket Sync**: Real-time menu updates broadcast to all clients (business and customers)
- ✅ **Menu Categories Management**: Collapsible section with CRUD operations, drag handles for reordering
- ✅ **Size-Based Pricing**: priceKids, priceSmall, priceLarge fields with toggle-enabled inputs
- ✅ **Bulk Operations**: Select mode with checkboxes for batch deletion with proper async handling

**November 11, 2025 - UI Updates & Fixes:**
- ✅ **Restaurant Locations Map Removed**: Removed the Restaurant Locations map segment from Food tab as requested
- ✅ **Price Range for All Businesses**: Price range now calculates and displays for ALL business types (restaurants, shops, services) with fallback to enum-based ranges (LOW=$5-15, MEDIUM=$15-35, HIGH=$35-75)
- ✅ **Green Price Range Text**: Price range numbers displayed in green (#00A822) on business cards
- ✅ **Shopping Tab Theme Support**: Fixed business cards in Shopping tab to properly support light/dark mode with theme-aware colors
- ✅ **Loading Screen Images**: Verified all loading screen images (flamingo logo, background, animated rings) display correctly
- ✅ **Demo User Auto-Login**: Fixed auto-login for Consumer Demo account (username: demo_user, password: Demo123!) - now persists in seed function
- ✅ **Local Cuisine**: Renamed "Local Soul Food" to "Local Cuisine" in Food tab category bar
- ✅ **Language Selector Removed**: Removed language selector from header (still accessible via Settings menu)
- ✅ **Swipe Navigation Re-Enabled**: Re-activated swipe left/right functionality to navigate between tabs (Food → Shopping → Services → Events → Vibes)

**November 10, 2025 - Business Cards, Deals Management & App Configuration:**
- ✅ **Food Tab as Landing Page**: Set `/food` as default route when app starts
- ✅ **Language System Enhancement**: Added language selector to header dropdown menu with navigation to language settings
- ✅ **Multi-Language Translation Keys**: Added "navigation.language" key to all 4 languages (en, es, nl, pap)
- ✅ **Business Card Layout Improvements**: Repositioned Open/Closed status badge from image thumbnail to under star rating; updated order to: Star Rating → Price Range → Open/Closed Status
- ✅ **Price Range Display**: Removed restaurant-only restriction, now shows for all business types with price data
- ✅ **Deal Management System**: Complete CRUD functionality in Advertisement tab with secure API routes, Zod validation, business ownership verification
- ✅ **Database Bug Fix**: Fixed SQL syntax error in createEventPhoto method (removed COALESCE template literal issue)
- ✅ **Premium Business Cards**: Premium badges display on top-right of business card thumbnails
- ✅ **Dynamic Open/Closed Status**: Automatic calculation based on business hours using isBusinessOpen utility function

**November 10, 2025 - User Feedback & Tech Support Features:**
- ✅ **Send Feedback Button**: Implemented in User Settings tab with 1-5 star rating selector, message textarea (1-500 chars), Zod validation, and database persistence to `user_feedback` table
- ✅ **Contact Tech Support Button**: Implemented in User Settings tab with message popup dialog, Zod validation, and database persistence to `support_tickets` table
- ✅ **Backend API Routes**: Created /api/feedback/send and /api/support/ticket endpoints with proper validation and error handling
- ✅ **Database Tables**: Created user_feedback and support_tickets tables for integration with inBonaire Support app
- 📝 **Note**: Dev database tables created via SQL commands; production deployment may require proper Drizzle migration

**November 9, 2025 - Database Migration & Vibes Features:**
**Status:** ✅ **DATABASE MIGRATION COMPLETED** - Application now uses PostgreSQL with persistent storage!

**✅ Features Tested & Verified:**
- Authentication (local + Firebase social auth, RBAC, sessions)
- Business Management (CRUD, menu/inventory, promotions, analytics)
- Payment Integration (Stripe, InWallet, QR codes, subscriptions)
- Order System (creation, status updates, group orders)
- Real-Time Features (WebSocket sync, live updates)
- UI/UX (swipe navigation enabled, price range display, ticket purchase with QR codes)
- Vibes Feature: Album viewing with star ratings, demo photos, full-screen photo viewer, like/flag/delete functionality

**🎉 Database Migration Success:**
- Created all Vibes-related database tables (event_albums, event_photos, photo_likes, photo_flags, event_ratings)
- Created required enums (album_status, album_visibility, photo_hidden_reason, flag_status, flag_reason, ad_campaign_status)
- Added missing user table columns (share_favorites, allow_gifts_from_friends, stripe_* fields)
- Implemented DatabaseStorage methods for Vibes operations and RBAC permissions
- Successfully switched from MemStorage to DatabaseStorage - **data now persists across restarts!**
- Application running with PostgreSQL

**In Progress - Vibes Advanced Features:**
1. Photo upload functionality (3 photos per user limit, caption limit 50 chars)
2. Privacy controls (hide uploader unless friend)
3. Screenshot blocking for Vibes tab
4. Flag reason form dialog (currently uses hardcoded reason)
5. Flag moderation system for Support App integration

## System Architecture
The platform is built with a modern web stack. The **Frontend** uses React 18 with TypeScript, styled with Tailwind CSS and shadcn/ui components, and manages state with TanStack Query. Wouter handles routing, and Vite is used for development and building. The **Backend** is developed with Node.js and Express.js in TypeScript, utilizing PostgreSQL (via Neon serverless) as the database with Drizzle ORM for type-safe operations. Authentication is handled by Passport.js, and real-time features leverage WebSockets.

**Key Features:**
-   **Authentication System**: Supports local username/password, Firebase Auth for social logins (Google/Facebook), session management, and a multi-tier Role-Based Access Control (RBAC) system.
-   **Business Management**: Accommodates various business types (restaurants, retail, services) with Stripe-integrated subscription for promotions, real-time inventory management with barcode scanning, and an analytics dashboard.
-   **Payment Integration**: Secure payment processing via Stripe, supporting multiple payment methods, including digital wallets (Apple Pay, Google Pay) and QR code-based payments, with comprehensive 3DS/SCA support.
-   **Real-time Capabilities**: WebSocket for live updates (orders, inventory), Web Push API for notifications, and live chat functionality.
-   **Content Management**: Features multi-language support powered by OpenAI for translations, media management (image upload/optimization), and dynamic menu creation.
-   **UI/UX Decisions**: Incorporates a custom theme system with light/dark mode, standardized advertisement banners with unified styling, and redesigned business/deal cards for improved aesthetics and user engagement.
-   **Deployment**: Replit Autoscale for production, with Vite for frontend builds and esbuild for backend, utilizing Drizzle migrations for database schema management. The application is configured as Bonaire-exclusive.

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