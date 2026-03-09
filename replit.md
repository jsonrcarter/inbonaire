# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local businesses, restaurants, and community activities. It features real-time synchronization, secure payment processing, inventory management, and community engagement tools. The platform aims to be the central hub for local commerce, fostering economic growth and simplifying transactions for residents and tourists.

## User Preferences
Preferred communication style: Simple, everyday language.
- **No social media links**: Do NOT add social media link sections/fields to any business profile pages or dashboards. This has been explicitly rejected multiple times.

### Speed Commands
- **c41**: Refresh and restart all servers and databases to make sure updates are running for deployment

## System Architecture
The platform uses a modern web stack. The Frontend is built with React 18, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Wouter, and Vite. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (Neon serverless) and Drizzle ORM. Authentication is managed by Passport.js, and WebSockets provide real-time functionalities.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local and social logins (Firebase Auth), session management, and multi-tier Role-Based Access Control (RBAC). Unique Profile Numbers (1-8 digit, user-chosen) generated upon registration. Reserved numbers: 1-100, 666, 777, 1989, 1993, 11324. Login via username, email, or Profile Number. Real-time username/email/profile-number availability checks during registration (`/api/check-username/:username`, `/api/check-email/:email`, `/api/check-profile-number/:number`). Multi-step registration (6 steps for business, 5 for consumer) with wallet-first payment info step. Privacy dialog and Terms dialog shown inline during registration. Terms and privacy acceptance timestamps stored in `termsAcceptedAt`/`privacyAcceptedAt` columns. Generate button creates 4-6 digit unique IDs. Business feature flags (menu/reservation/inventory/booking/staff) are persisted during registration. Form data persisted to localStorage for session recovery.
-   **Business Management**: Supports diverse business types with CXPay-integrated subscriptions (via Customer Vault), real-time inventory, and analytics dashboards. An admin dashboard manages business credits and communications.
-   **Payment Integration**: Wallet-first consumer payment model. Consumer app orders are WALLET-ONLY (no direct card/cash/QR). Business POS retains all payment options (cash, card, wallet, QR, contactless). Tiered pricing: sliding scale platform fee (10% under $15, drops 0.1% per $1 above $15, floors at 6.5% at $50+), consumer service fees ($0.50/$0.75/$1.00 by order size), POS 2.8%+$0.15, $2.50 minimum order. CXPay handles card payments/subscriptions, Sentoo handles local bank-to-bank. Includes gift order system, persistent wallet balance, transaction logging, and unified 4-tab checkout wizard.
-   **Real-time Capabilities**: WebSockets for live updates and Web Push API for notifications.
-   **Content Management**: Multi-language support (OpenAI for translations), media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system (light/dark/auto), standardized advertisement banners, redesigned cards, and reordered bottom navigation.
-   **Database Schema**: Comprehensive schema with TypeScript + Zod, repository pattern for CRUD operations, and role-based security with composite indexes.
-   **Support System**: Includes support tickets, a knowledge base, and real-time chat with an agent dashboard.
-   **Bookings System**: Full CRUD for bookings, business services, and settings with PostgreSQL persistence.
-   **Google Cloud Migration**: System for migrating data from PostgreSQL to Firestore, including an admin interface and Google Cloud Storage integration for media files.
-   **InWallet Module**: Redesigned for personal banking features with overview, transactions, "My Bank" tabs, auto top-up configuration, and enhanced payment method management.
-   **Secure QR Token System**: Implemented backend-validated QR codes for various transaction types (event tickets, orders, gifts) with cryptographic token generation, status tracking, and expiration.
-   **Staff Management System**: Comprehensive system for business owners including employee CRUD, time tracking with QR code validation, weekly scheduling, and password-protected schedule editing.
-   **Order Status Tracker**: Visual stepper component showing order progress (Placed→Confirmed→Preparing→Ready→Picked Up) with ETA display and QR code pickup for ready orders.
-   **Push Notifications**: Order status notifications (READY, CONFIRMED, CANCELLED) sent via Web Push API with syncManager integration.
-   **Product Discovery Features**: Flash sale timer, low stock badges, product share buttons, recently viewed products tracking, price filter slider, and enhanced sort options.
-   **Special Offers System**: Business owners can create promotional offers ($3/day paid to inBonaire) via the Marketing tab in the Business Dashboard. Features include colorful gradient cards, flash sale timers, wallet-based payment (deducted from business owner's inWallet), and display on business profiles and the Shopping page. Maximum 4 active offers per business.
-   **Product Q&A**: Customer question/answer section for products with owner response functionality.
-   **Menu Availability Toggle**: Restaurant owners can toggle menu item availability with duration and reason tracking.
-   **Multi-Currency Support**: Currency toggle (USD, EUR, ANG) with Zustand-based state management.
-   **Tourist Mode**: Resident vs Tourist mode selector with localized tips, nearby attractions, and currency preferences.
-   **Language-Aware Search**: Multi-language search supporting English, Spanish, Dutch, and Papiamento.
-   **Enhanced Reservations**: Multi-step table reservation with party size, occasion selection, accessibility options.
-   **Enhanced Appointments**: Service appointment booking with staff selection, ratings, and multiple payment options.
-   **Google Maps Integration**: Direct Google Maps links for business locations.
-   **Wishlist Page**: Dedicated page at /wishlist for viewing saved/favorited products with grid layout and add-to-cart functionality.
-   **Advanced Product Filters**: Collapsible filter panel with price range slider, rating filter, in-stock toggle, and sort options.
-   **Business Switch Warning**: Alert dialog when adding items from a different business while cart has items, preventing accidental cart clearing.
-   **Load Saved Cart**: Button in floating cart summary to load previously saved carts for the current business.
-   **Enhanced Promo Validation**: Visual feedback states (loading, success, error) for promo code validation with clear messages.
-   **Pickup Time Scheduler**: Enhanced date/time picker with ASAP option, quick date buttons, business hours display, and 30-minute time slots.
-   **Order Item Modification**: Ability to modify order items (adjust quantities, remove items) for PENDING/CONFIRMED/PREPARING orders.
-   **Stock Validation**: Pre-order validation to prevent overselling, with automatic stock decrement when orders are placed.
-   **REJECTED Order Status**: Full support for order rejection including notifications and push alerts.
-   **Event Posting Fee**: SERVICE business owners pay a $20 fee per event post via CXPay card charge or deduct from wallet. Admins bypass payment.
-   **Rental Listing System**: SERVICE businesses can list rental items (vehicles, housing, equipment, water sports, tools) with daily/weekly/monthly pricing, deposit management, insurance options, and quantity tracking. Consumers can browse and book rentals from business profile pages with date selection and cost estimation. Consumer "My Rentals" tab on orders page tracks booking status. Business dashboard includes RentalManagementPanel for listing management and booking confirmations with full status lifecycle (PENDING→CONFIRMED→ACTIVE→COMPLETED/CANCELLED) and automatic stock quantity management.
-   **Review Responses**: Business owners can reply to customer reviews directly from the business profile page. Responses are stored in both the reviews table (ownerResponse field) and a dedicated reviewResponses audit table.
-   **Business Vacation Mode**: Business owners can toggle vacation mode from the Settings tab in the Business Dashboard, temporarily marking their business as closed for customers.
-   **User Feedback System**: Floating feedback button accessible from anywhere in the app (visible to logged-in users). Supports 3 feedback types (Bug Report, Suggestion, General) with 7 categories (UI, Payments, Orders, Business, Account, Performance, Other), star rating, and free-text message. Submissions stored in `user_feedback` table with status tracking (NEW→REVIEWED→IN_PROGRESS→RESOLVED→DISMISSED). Support Dashboard has a "Feedback" tab (7th tab) for viewing, filtering, and managing feedback with status updates.
-   **Support Account (ID 0)**: Dedicated tech support account (username: inBonaire_Support, profileNumber: 0, role: SUPPORT) with full support dashboard access. Dashboard includes 7 tabs: Overview (stats/metrics), Users (lookup/search users, view details/orders/wallet), Orders (search/filter all orders), Businesses (view-only business lookup), Knowledge Base (article management), Canned Responses (reply templates), and Feedback (user feedback management). Backend support APIs: /api/support/user-lookup, /api/support/user/:id/details, /api/support/orders, /api/support/businesses, /api/support/stats, /api/feedback, /api/feedback/:id/status.
-   **Support Canned Responses**: Pre-written reply templates for support agents, managed via the "Canned Responses" tab in the Support Dashboard. CRUD operations with usage tracking and category filtering.
-   **POS Transactions**: Point-of-sale transaction logging with support for cash, card, wallet, and split payments. Full CRUD via `/api/business/:businessId/pos/transactions` endpoints.
-   **Inventory Suppliers**: Real supplier management backed by the `inventorySuppliers` table with contact info, linked business references, and active/inactive status.
-   **Inventory Barcodes**: Barcode/SKU tracking for inventory items via the `inventoryBarcodes` table, supporting multiple barcode types (EAN13 default).
-   **Ads & Promotions Tab (March 2026)**: Centralized "Ads & Promos" tab added to all business dashboards (Restaurant, Retail, Service) and the general dashboard. Consolidates: Special Offers Manager, Happy Hours Club (Restaurant only), Banner Ads/Featured Listings, Qredit balance display. Replaces the former Marketing→Promotions sub-tab. Marketing tab renamed to "Media" (keeps gallery, upload, profile-media). QreditManagement removed from password-gated "My Business" settings and is now always visible at the top of the Ads tab.
-   **AI Poster Maker**: Sub-tab inside Ads & Promos. Businesses generate promotional posters using OpenAI DALL-E 3 via `POST /api/ads/generate-poster`. Workflow: select ad type (adapts by business type, includes Community Challenge Poster for all types) → title → optional concept/style/colors → promo text → branding (logo + 3 brand colors) → generate → preview → download or "Post This Ad". The Post Ad step publishes the poster directly as a Special Offer or Banner Ad using existing endpoints with no duplication. Gracefully returns `{configured: false}` without OpenAI key.
-   **SuperAdmin Ads & Credits Tab**: New "Ads & Credits" tab in the Admin dashboard. Shows platform-wide stats (active ads, active special offers, total Qredits distributed, premium businesses). Credit management panel for sending/broadcasting Qredits. Active advertisements table showing all live ads across all businesses. Backed by new admin-only endpoints: `GET /api/admin/ads` and `GET /api/admin/ads/stats`.

-   **Security Hardening (March 2026)**: Registration endpoint now forces CUSTOMER role (prevents privilege escalation). Business role is only assigned server-side when business registration data is provided via `accountType` field. All admin pages use AdminRoute protection, business pages use BusinessRoute. Business ownership verification middleware added to server/rbac.ts. Dead code files removed (App-minimal, App-simple, SimpleApp, MinimalApp, EmergencyFallback, food-page-working, backup files). Support dashboard enhanced with KB article edit/delete, order detail views, canned response insertion, and admin feedback notes. Business dashboards now have inline Edit/Delete buttons for services, products, reservations, and inventory. CSS theme fixes for dark mode readability. Profile editing uses consistent `fullName` field naming.
-   **Deep Audit Fixes (March 2026)**: Fixed broken wishlist/favorites/bookings API endpoints (wrong method names). Fixed SUPPORT role mismatch (SUPPORT_AGENT → SUPPORT in rbacMiddleware). Disabled mock notification testing. Wallet withdraw implemented for Business ($50 min) and SuperAdmin (no min); consumers cannot withdraw. Dark mode CSS hardcoded colors replaced with theme tokens (bg-background, border-border). Removed mock/demo data fallbacks from POS, events, staff management, kitchen display. Replaced window.confirm/alert with shadcn AlertDialog/toast. Support dashboard business cards now clickable with detail dialog. Support stats calculated from real ticket data. Verification code no longer logged. Silent error swallowing fixed (proper 500 status codes returned).
-   **61-Issue Full Audit Fix (March 2026)**: Comprehensive fix pass across all account types:
    - **Security**: Demo login bypass endpoints removed (`/api/demo/business-login`, `/api/demo/employee-login`). Mock ID-availability check replaced with real `/api/check-id-availability` DB lookup.
    - **Wishlist**: Remove and "Save Changes" buttons wired to real PATCH/DELETE mutations. Outgoing friend requests now show "Cancel" button; backend allows requester to withdraw pending requests.
    - **Real data**: All hardcoded/demo arrays removed from food, events, services, and challenges pages. Pages now query real APIs with clean empty states. `shared/models/chat.ts` dead-code file deleted.
    - **Image uploads**: ProductUploadForm, ServiceUploadForm, RentalUploadForm all switched from base64 to real FormData multipart upload (`POST /api/upload/:type`). AddListingModal updated the same way. MenuItemUploadForm has "Remove image" button.
    - **Action buttons**: Events favorite toggle calls real `/api/favorites` endpoints. Events "Invite Friends" sends real messages. Services "Contact Provider" creates a real chat thread and navigates to `/chat`.
    - **Support dashboard**: Knowledge Base "Published" toggle added. User-side support tickets are now clickable, showing full conversation history with reply capability.
    - **Business dashboard**: Service POS mock data removed, replaced with real bookings/services queries. CSV bulk upload has an editable preview/confirm table step. Business settings "Forgot PIN?" recovery flow added (email verification + new PIN).
    - **Payments**: Wallet payments in payment dialog now call `POST /api/wallet/charge` (real debit). Sentoo webhook handles `Cancelled`/`Failed` statuses. Abandoned order cleanup background job runs hourly (cancels PENDING orders > 60 min old).
    - **UI polish**: Filters on food/shopping pages persist to localStorage across refreshes. Empty cart state shows visible message + "Browse Menu" button. Staff/Manager role blocked from Gift orders upfront. Admin User Details dialog added.
    - **Leaderboard**: New `/leaderboard` page and `GET /api/leaderboard` endpoint. CRP tab labeled "Coming Soon" with development roadmap. Referral filter has "Coming Soon" badge.
    - **Map view**: Food and Events pages have "Map View" toggle button using RestaurantMap. Business PIN recovery flow also added to Settings tab.

## Payment Architecture (CXPay + Sentoo)
- **CXPay** (`server/cxpayClient.ts`): Handles card payments (Visa/MC/Amex/Discover), wallet top-ups by card, event/tour posting fees, business subscriptions (recurring via Customer Vault), and POS card terminals. Requires `CXPAY_API_KEY` and `CXPAY_TOKENIZATION_KEY` env vars.
- **Sentoo** (`server/sentooClient.ts`): Handles local bank-to-bank payments via MCB Bonaire, wallet top-ups by bank, and POS SentooGo softPOS. Requires `SENTOO_MERCHANT_KEY`, `SENTOO_MERCHANT_ID`, `SENTOO_CALLBACK_URL`, and optionally `SENTOO_WEBHOOK_SECRET` env vars.
- **User experience**: Users NEVER see "CXPay" or "Sentoo". They see "Pay by Card" and "Pay by Local Bank" only. Preferred method is saved once after first top-up — returning users top up in one click. Either method alone is sufficient; both are not required.
- **Wallet-centric model**: Card/Bank → inWallet → everything (orders, gifts, bookings, special offers). Special offer boosts ($3/day) deducted directly from business owner's wallet. Consumer orders deducted from consumer wallet. Gifts flow entirely through wallet with no processor involvement.
- **Bank payment return flow**: After bank payment, user is redirected to `/payment/bank-return` page which polls `/api/payment/bank-status` every 5 seconds. On success, the endpoint credits the wallet automatically and shows a confirmation screen.
- **Sentoo webhook** (`POST /api/webhooks/sentoo`): Backup credit path for users who don't return to the app. Verifies SENTOO_WEBHOOK_SECRET signature if set.
- **Auto top-up billing job** (`server/billing-jobs.ts`): Runs daily. Charges CXPay vault for card users, sends push notification reminder for bank users. Started in `server/index.ts` on startup.
- **Graceful fallback**: If API keys are not yet configured, all payment endpoints return `{ configured: false }` with a user-friendly message instead of crashing.
- **Stripe**: `server/stripeClient.ts` kept dormant for historical reference only. Zero active Stripe API calls remain in the codebase.

## External Dependencies
-   **Firebase**: User authentication and push notifications.
-   **OpenAI**: AI-powered translation services.
-   **Google Maps**: Location-based services.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching.
-   **Google Cloud Storage**: For media file storage.