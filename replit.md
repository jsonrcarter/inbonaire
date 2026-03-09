# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire. It connects customers with local businesses, restaurants, and community activities, aiming to be the central hub for local commerce. Key capabilities include real-time synchronization, secure payment processing, inventory management, and community engagement tools, fostering economic growth and simplifying transactions for residents and tourists.

## User Preferences
Preferred communication style: Simple, everyday language.
- **No social media links**: Do NOT add social media link sections/fields to any business profile pages or dashboards. This has been explicitly rejected multiple times.

### Speed Commands
- **c41**: Refresh and restart all servers and databases to make sure updates are running for deployment

## System Architecture
The platform utilizes a modern web stack. The Frontend is built with React 18, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Wouter, and Vite. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (Neon serverless) and Drizzle ORM. Authentication is managed by Passport.js, and WebSockets provide real-time functionalities.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local and social logins (Firebase Auth), multi-tier Role-Based Access Control (RBAC), and multi-step registration for consumers and businesses with unique Profile Number generation and availability checks.
-   **Business Management**: Includes diverse business type support, CXPay-integrated subscriptions, real-time inventory, analytics dashboards, and an admin dashboard for credit and communication management.
-   **Payment Integration**: Features a wallet-first consumer payment model, tiered platform and consumer service fees, and integration with CXPay for card payments/subscriptions and Sentoo for local bank transfers. Includes a gift order system, persistent wallet balance, and a unified checkout wizard.
-   **Real-time Capabilities**: Implemented using WebSockets for live updates and Web Push API for notifications.
-   **Content Management**: Provides multi-language support (OpenAI for translations), media management, and dynamic menu creation.
-   **UI/UX**: Features a custom theme system (light/dark/auto), standardized advertisement banners, redesigned cards, and reordered bottom navigation.
-   **Database Schema**: A comprehensive schema designed with TypeScript + Zod, utilizing a repository pattern for CRUD operations and role-based security with composite indexes.
-   **Support System**: Includes support tickets, a knowledge base, real-time chat with an agent dashboard, and dedicated tech support accounts.
-   **Bookings System**: Full CRUD functionality for bookings, business services, and settings.
-   **Google Cloud Integration**: System for migrating data from PostgreSQL to Firestore, including an admin interface and Google Cloud Storage for media files.
-   **InWallet Module**: Enhanced for personal banking features, including overview, transactions, "My Bank" tabs, auto top-up configuration, and payment method management.
-   **Secure QR Token System**: Backend-validated QR codes for various transaction types (event tickets, orders, gifts) with cryptographic token generation and status tracking.
-   **Staff Management System**: Comprehensive system for business owners, including employee CRUD, time tracking with QR code validation, scheduling, and password-protected schedule editing.
-   **Order Status Tracker**: Visual stepper component for order progress (Placed→Confirmed→Preparing→Ready→Picked Up) with ETA and QR code pickup.
-   **Push Notifications**: Order status notifications (READY, CONFIRMED, CANCELLED) via Web Push API.
-   **Product Discovery Features**: Flash sale timer, low stock badges, product share buttons, recently viewed products, price filter slider, and enhanced sort options.
-   **Special Offers System**: Business owners can create promotional offers with wallet-based payment for display on profiles and the shopping page.
-   **Product Q&A**: Customer question/answer section for products with owner response functionality.
-   **Menu Availability Toggle**: Restaurant owners can toggle menu item availability with duration and reason tracking.
-   **Multi-Currency Support**: Currency toggle (USD, EUR, ANG) with Zustand-based state management.
-   **Tourist Mode**: Resident vs Tourist mode selector with localized tips, nearby attractions, and currency preferences.
-   **Language-Aware Search**: Multi-language search supporting English, Spanish, Dutch, and Papiamento.
-   **Enhanced Reservations**: Multi-step table reservation with party size, occasion, and accessibility options.
-   **Enhanced Appointments**: Service appointment booking with staff selection, ratings, and multiple payment options.
-   **Google Maps Integration**: Direct Google Maps links for business locations.
-   **Wishlist Page**: Dedicated page for saved/favorited products with add-to-cart functionality.
-   **Advanced Product Filters**: Collapsible filter panel with price range, rating, in-stock toggle, and sort options.
-   **Cart Management**: Warning for adding items from different businesses, ability to load saved carts, and enhanced promo code validation.
-   **Pickup Time Scheduler**: Enhanced date/time picker with ASAP option, quick date buttons, business hours, and 30-minute time slots.
-   **Order Item Modification**: Ability to modify items in PENDING/CONFIRMED/PREPARING orders.
-   **Stock Validation**: Pre-order validation to prevent overselling and automatic stock decrement.
-   **REJECTED Order Status**: Full support for order rejection including notifications.
-   **Event Posting Fee**: Service business owners pay a fee per event post via CXPay or wallet deduction.
-   **Rental Listing System**: SERVICE businesses can list rental items with flexible pricing, deposit management, and insurance options. Consumers can browse and book with date selection and cost estimation.
-   **Review Responses**: Business owners can reply to customer reviews.
-   **Business Vacation Mode**: Business owners can temporarily mark their business as closed.
-   **User Feedback System**: Floating feedback button for logged-in users to submit bug reports, suggestions, or general feedback with categories and star ratings. Submissions are managed via a Support Dashboard.
-   **Support Account**: Dedicated tech support account with full access to a support dashboard for user management, order lookup, business viewing, knowledge base, canned responses, and feedback management.
-   **Support Canned Responses**: Pre-written reply templates for support agents.
-   **POS Transactions**: Point-of-sale transaction logging with support for cash, card, wallet, and split payments.
-   **Inventory Management**: Features supplier management and barcode/SKU tracking for inventory items.
-   **Ads & Promotions Tab**: Centralized "Ads & Promos" tab in business dashboards, consolidating Special Offers, Happy Hours, Banner Ads, and Qredit balance display.
-   **AI Poster Maker**: Sub-tab inside Ads & Promos for generating promotional posters using OpenAI DALL-E 3, adaptable by business type.
-   **SuperAdmin Ads & Credits Tab**: New tab in the Admin dashboard for platform-wide ad and credit statistics and management.
-   **Security Hardening**: Enforced CUSTOMER role for registration, Admin/BusinessRoute protection, business ownership verification, and removed demo login bypass endpoints.
-   **Comprehensive Audits**: Fixed API endpoints, role mismatches, replaced mock data with real data, implemented FormData for image uploads, and improved UI polish across the platform.
-   **Second Audit (55 Issues)**: Removed all remaining mock/hardcoded data from POS components (restaurant, retail, services), fixed in-memory payment storage to use PostgreSQL, added missing admin endpoints (reset-password, edit-business), support endpoints (cancel-order, PATCH canned-responses), fixed leaderboard API field mapping, wired events favorites/invites to real APIs, fixed challenge board imports, added delivery order type to checkout, business dashboard real reviews/insights/purchases, profile/auth cleanup, admin/support CRUD gaps filled, chat WebSocket polling, and DB schema sync for subscription columns.
-   **Third Audit Fixes**: Added `getBusinessByOwner` to storage interface/implementations (fixing 30 "not a function" 500 errors in staff management routes), added missing DB columns to payments table (is_disputed, dispute fields, payout_date), fixed duplicate /pool/:code route in App.tsx, added NaN guard for booking ID lookups, removed demoOpenTabs mock data from orders page, removed demo-data dependency from employee dashboard widgets, added food.noFavorites Papiamentu translation, deleted unused dev-only page files.
-   **Fourth Audit Fixes (49 issues)**: Removed 7 duplicate routes (forgot-password, reset-password, favorites POST/DELETE, wishlists POST/DELETE, special-offers/pricing); upgraded QR validation from Base64 to HMAC-SHA256; `/api/payments/process` now routes to wallet/CXPay/Sentoo/cash based on paymentMethod field; challenge participate/join/leave/step-complete now write to `challengeParticipations` and `userChallengeProgress` DB tables; added `taxRate` column (decimal 5,4 default 0.06) to businesses table; fixed promo validate to return 400 for invalid/expired/exceeded codes; added NaN guards to 7 routes; fixed wallet transfer to validate recipient exists AND credit recipient balance; `searchUsersByPhone` now queries DB by phoneNumber; removed Stripe user methods from IStorage/MemStorage; fixed admin DELETE businesses route to use direct DB; fixed `advertisements` and `deals` schema imports; added `select` transform to admin businesses useQuery to handle `{businesses:[], total:0}` API shape; all 6 POS files now read taxRate from business object and have promo code discount fields; restaurant POS fetches menu from DB; activity log has server-side pagination with Load More; admin dashboard has delete buttons for businesses (SUPERADMIN) and ads; pool "already paid" returns 409; pool "already exists" returns 409.
-   **Sixth Audit Fixes (67 issues, 8 tasks)**: Stub routes given real DB queries (users/search via ilike, suppliers search, dietary tags from DB, rental listings from DB); added authMiddleware to translation endpoint; removed 4 duplicate route definitions conflicting between routes.ts and auth.ts; implemented getWalletBalances, getRecentTransactions, getActivityLog, getSupportStats, getBusinessAnalyticsByCategory in DatabaseStorage; admin system monitoring metrics now calculated from live data (uptime, memory, user counts); admin role dropdown "USER" corrected to "CUSTOMER"; SUPERADMIN removed from assignment dropdown; notification badge (app-header hasNewMessages) changed from hardcoded `true` to dynamic fetch from `/api/messages/unread-count` every 30s; orders page demo text and demo badge removed; auth page Firebase reset dialog removed, forgot-password now navigates to /forgot-password page; firebase.ts warns on missing API key; all 4 POS files (restaurant, services, retail, rental) now derive categories from DB instead of static hardcoded arrays; restaurant POS reservation/order IDs come from real API calls; services POS addon-1 50% hardcoded rule removed; inventory-tab-content onAddItem now calls POST /api/business/inventory instead of just logging; analytics export generates real CSV download instead of window.print(); password fields excluded from localStorage in enhanced-registration; wallet transactions paginated (20 per page with Load More); tour listing photos uploaded to cloud storage instead of Base64; BUSINESS role allowed to create tour listings; STAFF role added to BusinessRoute allowed list; analytics bottom nav link shown for all business types (RESTAURANT/RETAIL/SERVICE); messages nav button goes to /chat directly.
-   **Fifth Audit Fixes (8 task areas)**: Added `GET /api/check-username/:username` and `GET /api/check-email/:email` endpoints; secured `GET /api/rental-bookings` and `PATCH /api/rental-bookings/:id` with authMiddleware + role-based filtering; fixed `validate-reset-token` to return proper 400/404 status codes; implemented `getOrdersByUserId` in DatabaseStorage with real DB query; implemented `getTourListingsByBusiness` and `getTourListingsByUser` with real DB queries; fixed dead nav links (help→chat, favorites→wishlist, /business/dashboard→/business-dashboard); upgraded `BusinessAnalyticsPage`, `MyPeoplePage`, `BusinessProfilePage` to use `BusinessRoute` instead of `ProtectedRoute`; added `/favorites` redirect to `/wishlist`; replaced hardcoded zeros in business analytics page with real data (bookings count, revenue sum, unique customers, avg rating from DB); ads-tab shows real active banner ad count and total impressions; service dashboard counts PENDING+CONFIRMED bookings for "Upcoming" stat; added `CHECKED_IN` and `IN_PROGRESS` to booking_status enum (schema + DB); Services POS Check In/Start Service buttons now call `PATCH /api/bookings/:id` with loading states and cache invalidation; chat voice/video call buttons replaced fake calling dialog with informative "coming soon" toasts; profile page standardized ticket queries (event vs support tickets); poster maker now downloads file via `<a download>` instead of opening new tab; profile Challenges section now uses `/api/challenges/my` endpoint (new route added); wallet "Reserved" balance row removed; checkout gift flow checks wallet balance before submission; appointment booking failure shows actionable error with order number.

## External Dependencies
-   **Firebase**: User authentication and push notifications.
-   **OpenAI**: AI-powered translation services and poster generation.
-   **Google Maps**: Location-based services.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching.
-   **Google Cloud Storage**: For media file storage.
-   **CXPay**: Card payments, wallet top-ups, subscriptions, and POS card terminals.
-   **Sentoo**: Local bank-to-bank payments and POS SoftPOS.