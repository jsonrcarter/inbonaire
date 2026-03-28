# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform designed to be the central hub for local commerce in Bonaire. It connects customers with local businesses, restaurants, and community activities, aiming to foster economic growth and simplify transactions for residents and tourists. Key capabilities include real-time synchronization, secure payment processing, inventory management, and community engagement tools. The project aims to be the central digital platform for commerce and community in Bonaire.

## User Preferences
Preferred communication style: Simple, everyday language.
- **No social media links**: Do NOT add social media link sections/fields to any business profile pages or dashboards. This has been explicitly rejected multiple times.

### Speed Commands
- **c41**: Refresh and restart all servers and databases to make sure updates are running for deployment

## System Architecture
The platform utilizes a modern web stack with React 18, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Wouter, and Vite for the Frontend. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (Neon serverless) and Drizzle ORM. Authentication is managed by Passport.js, and WebSockets provide real-time functionalities.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local and social logins (Firebase Auth), multi-tier Role-Based Access Control (RBAC), and multi-step registration with unique Profile Number generation.
-   **Business Management**: Includes diverse business type support, CXPay-integrated subscriptions, real-time inventory, analytics dashboards, and an admin dashboard for credit and communication. Features such as rental listing systems, business vacation mode, and review responses are integrated.
-   **Payment Integration**: Wallet-first consumer payment model, tiered platform/consumer service fees, integration with CXPay (card payments/subscriptions) and Sentoo (local bank transfers). Features a gift order system, persistent wallet balance, and a unified checkout wizard. Secure QR Token System for transactions.
-   **Real-time Capabilities**: WebSockets for live updates and Web Push API for notifications.
-   **Content Management**: Multi-language support (OpenAI for translations), media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system (light/dark/auto), standardized advertisement banners, redesigned cards, and reordered bottom navigation. Fully installable Progressive Web App (PWA) with offline capabilities and install banners.
-   **Database Schema**: Comprehensive schema with TypeScript + Zod, repository pattern for CRUD, role-based security, and composite indexes.
-   **Support System**: Support tickets, knowledge base, real-time chat with an agent dashboard, and dedicated tech support accounts with canned responses. User feedback system integrated.
-   **Bookings System**: Full CRUD functionality for bookings, business services, and settings, including enhanced reservations with staff selection and availability calendars.
-   **InWallet Module**: Enhanced personal banking features including overview, transactions, auto top-up, and payment method management.
-   **My Business Page** (`/my-business`): Consolidated business management page with 5 subtabs (Settings, inWallet, Analytics, My Purchases, Export). Password-protected. Bottom nav has "My Business" tab (replaced separate Wallet/Analytics tabs). Dashboard tabs (Analytics, Export, Settings/My Business) navigate to /my-business. Routes /inwallet and /wallet redirect to /my-business?tab=inwallet.
-   **Staff Management System**: Employee CRUD, time tracking with QR code validation, scheduling, and password-protected schedule editing.
-   **Multi-Location Business Support**: Businesses can have multiple locations (e.g., main branch, beach kiosk) with separate address, phone, coordinates, and operating hours per location. Location selector on business detail page, orders tied to specific locations, map view shows all business locations.
-   **Order Management**: Order status tracker with push notifications, item modification, stock validation, and full support for order rejection. POS systems for restaurant, events, services, rental, and retail with real payment API calls.
-   **LOC Software Gap Features (Retail POS)**: Returns & exchanges at POS (return mode, order search, restock toggle, refund to wallet/cash), Purchase order/supplier management (create/submit/receive POs with inventory auto-update), Employee POS permission levels (CASHIER/SUPERVISOR/MANAGER/OWNER with manager PIN override), Age-restricted item verification (age verification dialog blocks checkout).
-   **Universal POS Offline Mode**: All POS systems (Retail, Restaurant, Restaurant New, Services, Events, Rental, Quick Sell) support offline mode via shared `usePosOffline` hook. Transactions queue to localStorage when offline, auto-sync on reconnect, with visible offline indicator badge and queue count on each POS.
-   **Product Discovery & Offers**: Flash sale timer, low stock badges, product share buttons, recently viewed products, price filter, enhanced sort options, special offers system, and product Q&A. Menu item availability toggle for restaurants.
-   **Localization**: Multi-currency support (USD, EUR, ANG), Tourist Mode with localized tips, and language-aware search (English, Spanish, Dutch, Papiamento).
-   **Admin Features**: SuperAdmin dashboard for platform-wide ad and credit management, activity feed with deep-links, dispute resolution tools with searchable staff reassignment, and Platform Pricing & Settings tab for managing ad/subscription pricing via the `platformConfig` table.
-   **CRP (Customer Relationship & Loyalty Program)**: Full loyalty system with points-per-dollar, tiered rewards (Bronze/Silver/Gold), digital punch cards ("buy X get 1 free"), and checkout reward redemption. Auto-awards points on order completion. Business owners configure via Engagement > Loyalty Program tab. Consumers see loyalty status on business detail pages and profile dashboard. Tables: `loyalty_programs`, `customer_loyalty`, `reward_redemptions`.
-   **Analytics & Reporting**: Financial Reports tab with gross sales, tax collected, platform fees, net earnings, period selector, monthly tax summary, and per-order transaction table with CSV/PDF export. Revenue calculation corrected to use business subtotal. **Financial Export** feature on business dashboard (Export tab) with date range picker, report type selector (Sales Summary, Transaction Detail, Tax Report), and CSV/PDF/Email export. Customers are anonymized in exports. Admin/SuperAdmin can export platform-wide financial summaries from the Financial tab.
-   **Security Hardening**: Enforced CUSTOMER role for registration, Admin/BusinessRoute protection, business ownership verification, and removal of demo login bypass endpoints. Robust password verification and account deletion flows. XSS sanitization middleware on all API inputs (skips auth/payment paths). Helmet CSP enabled in production. Process crash handlers for uncaught exceptions. CXPay amount conversion fixed (dollars, not cents). Content moderation middleware (`server/content-moderation.ts`) blocks profanity, sexual terms, slurs, hate speech, and threats across all POST/PUT/PATCH endpoints. Uses word-boundary matching with leet-speak evasion detection. Logs violations to `moderation_logs` table. SuperAdmin can view moderation logs in Admin Dashboard "Moderation" tab.
-   **AI Integration**: AI Poster Maker for promotional posters using OpenAI DALL-E 3.
-   **File Storage**: All image/file uploads (business logos, hero banners, profile photos, deal images, gallery photos, vibes album photos, inventory photos, menu items, products, services, rentals) go directly to **Firebase Storage** via the Admin SDK (`server/firebase.ts` → `uploadToFirebaseStorage`). Returns permanent `storage.googleapis.com` public URLs. No Replit object storage fallback. Files are made publicly accessible via `makePublic()`. If upload fails, a real HTTP 500 error is returned — no silent fake-success fallback. The broken Replit Object Storage (`cloud-storage.ts`) is only retained for deleting legacy `/objects/...` URLs that remain in the database.
-   **Email Verification**: Full token-based email verification flow. Resend generates a cryptographic token stored with 24-hour expiry, emails a clickable link, and GET `/api/verify-email/:token` validates and marks the user verified. Auth page shows toast on `?verified=true`.
-   **Unified Search**: Search page covers businesses, events, menu items, products, rental listings, and tour listings. Server-side product search via `/api/products/search`. Client-side filtering for rentals and tours.
-   **Order Receipt Emails**: Automatic HTML email receipt sent to customer when order status changes to COMPLETED. Includes itemized table, subtotal, tax, fees, tip, and total. Non-blocking (errors logged, don't fail the response).
-   **Business Notification Emails**: Business owners receive email notifications when new orders are placed and when new reviews are received. Includes order details (number, total, items, service type) or review details (rating stars, comment). Non-blocking.
-   **Admin Content Hub**: SuperAdmin can create/edit/delete Deals and Happy Hours from the admin dashboard. Rental Access Accounts section shows all accounts from `/api/admin/rental-access-accounts`.
-   **Content Moderation Queue**: Admin moderation tab with Pending/History views, action buttons (Dismiss, Warn, Remove, Suspend), repeat offender sidebar with quick suspend.
-   **Dispute Auto-Escalation**: Unresolved disputes auto-escalate after 48 hours (elevated) and 5 days (critical). Priority bumps, SuperAdmin assignment, push notifications, and escalation timeline in admin UI.
-   **API Rate Limiting**: Custom sliding window rate limiter. Auth: 10/min, General API: 100/min, File uploads: 20/min, Payments: 10/min. 429 responses with Retry-After header.
-   **Profile Sharing**: "Share" button on own profile copies public profile URL to clipboard.
-   **Performance**: Global error boundary plus local `SectionErrorBoundary` on critical routes (dashboard, admin, wallet, orders, teams) for graceful degradation. Optimized queries and caching strategies.
-   **Subscription Auto-Renewal**: Daily background job processes subscription renewals. On failure, sets 3-day grace period with past_due status. After grace expires, retries once then deactivates. Push + email notifications at each stage. 7-day advance expiry warning emails.
-   **Event Ticket Refunds & Waitlist**: Per-event "Refunds Allowed" toggle (default enabled). Consumer can request refund on active tickets via TicketDetailsPopup (or profile ticket detail). Business owner reviews/approves/denies refund requests from event management. Approved refunds credit wallet, decrement soldCount, and auto-notify waitlisted users. Sold-out events show "Join Waitlist" in ticket purchase modal. Waitlist uses transactional position assignment. Purchasers auto-removed from waitlist on ticket buy. Schema: `events.refundsEnabled`, ticket statuses `REFUND_REQUESTED`/`REFUNDED`, `event_waitlist` table. All state transitions use atomic conditional updates with row locks to prevent double-refund/race conditions.
-   **Delivery System**: Delivery order type for SHOP businesses. Configurable delivery fee/radius/time per business. Driver assignment and delivery status tracking in order management.
-   **Production Infrastructure**: Structured Winston logging throughout all route handlers (replaced console.error). Email delivery with exponential backoff retry (up to 3 attempts). Sliding window rate limiting on all API endpoints. Startup environment variable validation warnings for SENTOO_WEBHOOK_SECRET, SESSION_SECRET, and VAPID keys. Database connection pooling with production-tuned settings (20 max connections, 30s idle timeout, 10s connection timeout). Health check endpoint at `/api/health` verifying DB connectivity, uptime, and memory usage.

## External Dependencies
-   **Firebase**: User authentication and push notifications.
-   **OpenAI**: AI-powered translation services and poster generation (DALL-E 3).
-   **Google Maps**: Location-based services and direct links.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching.
-   **Replit Object Storage**: Server-side file storage for all image/video uploads. Client uses `uploadToServer()` from `client/src/lib/upload.ts` → `POST /api/upload` → `server/cloud-storage.ts` → Object Storage (GCS) with automatic local filesystem fallback to `.uploads/` directory. Files served at `/objects/uploads/...`. Storage validation is awaited at startup with background retry (30s/60s/120s) if cloud storage initially fails. The `useUpload` hook (`client/src/hooks/use-upload.ts`) accepts optional `type` and `businessId` parameters. Upload routes in `server/routes/upload.ts` handle general, menu-item, product, service, and rental uploads. **Note**: The `businesses` table does NOT have a `profileImageUrl` column — only `imageUrl` and `logoUrl` exist. The `profileImageUrl` field must never be sent in PATCH requests.
-   **CXPay**: Card payments, wallet top-ups, subscriptions, POS card terminals, and Cybersource REST API integration for payment processing.
-   **Sentoo**: Local bank-to-bank payments and POS SoftPOS.
-   **jsPDF**: Client-side PDF generation for financial reports and pricing guides.

## Payment System Notes
-   **Wallet Balance Checks**: All wallet deduction points use `getUserAvailableBalance()` which subtracts active wallet holds from the total balance. This prevents spending frozen/held funds.
-   **Refund Protection**: The refund endpoint prevents double refunds (checks for `REFUNDED` status) and creates a wallet transaction record for audit trails.
-   **Discount Caps**: Fixed-amount discounts are capped at the order subtotal to prevent negative totals. Legacy deal fallback also validates expiry dates.
-   **Top-Up Limits**: Both card and bank top-ups enforce a $1,000 maximum.
-   **Route Ordering**: `/api/wallet/balance` is registered before `/api/wallet/user/:userId` to prevent Express route shadowing. The user-specific wallet route uses `/api/wallet/user/:userId` (not `/api/wallet/:userId`).