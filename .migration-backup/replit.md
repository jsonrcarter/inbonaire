# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local businesses, restaurants, and community activities. It aims to foster economic growth and simplify transactions for residents and tourists. Key capabilities include real-time synchronization, secure payment processing, inventory management, and community engagement tools, positioning it as the central digital platform for commerce and community in Bonaire.

## User Preferences
Preferred communication style: Simple, everyday language.
- No social media links: Do NOT add social media link sections/fields to any business profile pages or dashboards. This has been explicitly rejected multiple times.
- Speed Commands:
  - **c41**: Refresh and restart all servers and databases to make sure updates are running for deployment

## System Architecture
The platform uses a modern web stack: React 18, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, Wouter, and Vite for the Frontend. The Backend uses Node.js and Express.js in TypeScript, with PostgreSQL (Neon serverless) and Drizzle ORM. Passport.js handles authentication, and WebSockets provide real-time functionalities.

**Key Architectural Decisions & Features:**
-   **Authentication System**: Supports local/social logins, multi-tier Role-Based Access Control (RBAC), and multi-step registration with unique Profile Number generation.
-   **Business Management**: Supports diverse business types, CXPay-integrated subscriptions, real-time inventory, analytics dashboards, admin credit/communication tools, rental listings, business vacation mode, and review responses. Multi-location support is integrated.
-   **Payment Integration**: Wallet-first consumer payment model with tiered service fees. Integrates CXPay (card payments/subscriptions) and Sentoo (local bank transfers). Features gift orders, persistent wallet balance, a unified checkout wizard, and a secure QR Token System. Wallet deductions consider active holds.
-   **Real-time Capabilities**: WebSockets for live updates and Web Push API for notifications. VAPID keys auto-generated on startup if not set. Push notifications fire for: order status changes (all statuses), new messages, payment confirmations, refund completions, gift received/accepted/rejected, new deals, and new events. User notification preferences (per category) are checked before dispatching.
-   **Content Management**: Multi-language support (OpenAI for translations), media management, and dynamic menu creation.
-   **UI/UX**: Custom theme system (light/dark/auto), standardized advertisement banners, redesigned cards, reordered bottom navigation, and fully installable Progressive Web App (PWA) with offline capabilities.
-   **Database Schema**: TypeScript + Zod schema, repository pattern for CRUD, role-based security, and composite indexes.
-   **Support System**: Support tickets, knowledge base, real-time chat with agent dashboard, dedicated tech support accounts, and user feedback.
-   **Bookings System**: Full CRUD for bookings, services, and settings, including enhanced reservations with staff selection and availability calendars.
-   **InWallet Module**: Enhanced personal banking features including overview, transactions, auto top-up, and payment method management.
-   **My Business Page**: Consolidated business management page (`/my-business`) with 5 subtabs (Settings, inWallet, Analytics, My Purchases, Export), password-protected.
-   **Staff Management System**: Employee CRUD, time tracking with QR code validation, scheduling, and password-protected schedule editing.
-   **Order Management**: Order status tracking with push notifications, item modification, stock validation, order rejection support. POS systems for restaurant, events, services, rental, and retail with real payment API calls.
-   **Retail POS Enhancements**: Includes returns/exchanges, purchase order/supplier management, employee POS permission levels, and age-restricted item verification.
-   **Universal POS Offline Mode**: All POS systems support offline mode via `usePosOffline` hook, queuing transactions to localStorage and auto-syncing on reconnect.
-   **Product Discovery & Offers**: Flash sale timer, low stock badges, product share buttons, recently viewed products, price filter, enhanced sort options, special offers system, and product Q&A. Menu item availability toggle.
-   **Localization**: Multi-currency support (USD, EUR, ANG), Tourist Mode, and language-aware search (English, Spanish, Dutch, Papiamento).
-   **Admin Features**: SuperAdmin dashboard for platform-wide ad/credit management, activity feed, dispute resolution, and platform pricing/settings management. Admin content hub for Deals and Happy Hours.
-   **Community Challenge Prize Fulfillment**: Automated prize distribution on challenge completion. Three prize types: InWallet Credit (auto-credited to wallet), Promo Code (unique single-use code generated), Physical Prize (claim QR for business verification). Business owners see Prize Claims log. Duplicate-claim prevention via unique DB constraint with atomic insert-first pattern.
-   **CRP (Customer Relationship & Loyalty Program)**: Full loyalty system with points-per-dollar, tiered rewards, digital punch cards, and checkout reward redemption.
-   **Analytics & Reporting**: Financial Reports tab with gross sales, tax collected, platform fees, net earnings, period selector, monthly tax summary, and per-order transaction table with CSV/PDF export. Export feature on business dashboard (Sales Summary, Transaction Detail, Tax Report).
-   **Security Hardening**: Enforced CUSTOMER role for registration, Admin/BusinessRoute protection, business ownership verification, robust password verification, account deletion flows, XSS sanitization, Helmet CSP, process crash handlers, and content moderation middleware blocking profanity. API rate limiting implemented.
-   **AI Integration**: AI Poster Maker for promotional posters using OpenAI gpt-image-1 via Replit AI Integrations. Supports Replicate Flux fallback.
-   **PDF Menu Upload**: Restaurant businesses can upload a single active PDF menu (up to 20MB) via `/api/business/:id/pdf-menu`. Appears as "View Full Menu (PDF)" on the public business detail page.
-   **File Storage**: All image/file uploads directly to Firebase Storage via Admin SDK, returning permanent public URLs.
-   **Email Verification**: Full token-based email verification flow.
-   **Unified Search**: Search page covers businesses, events, menu items, products, rental listings, and tour listings.
-   **Order Receipt Emails**: Automatic HTML email receipt sent to customer on order completion.
-   **Business Notification Emails**: Business owners receive email notifications for new orders and reviews.
-   **Content Moderation Queue**: Admin moderation tab with Pending/History views and action buttons.
-   **Dispute Auto-Escalation**: Unresolved disputes auto-escalate with priority bumps and SuperAdmin assignment.
-   **Profile Sharing**: "Share" button copies public profile URL.
-   **Performance**: Global and local error boundaries for graceful degradation, optimized queries, and caching strategies.
-   **Subscription Auto-Renewal**: Daily background job processes renewals with grace periods, retries, and notifications.
-   **Event Ticket Refunds & Waitlist**: Per-event refund toggle, consumer refund requests, business owner approval, wallet credit, and waitlist for sold-out events.
-   **Delivery System**: Delivery order type for SHOP businesses with configurable fees, radius, and time. Driver assignment and tracking.
-   **Gift Cards**: Store-value gift cards purchasable per-business ($10/$25/$50/$100 denominations) via wallet. Gift card wallet view in Profile showing purchased/received cards with QR codes. "Have a gift card?" field in checkout wizard validates code and deducts balance from order total. Business dashboard shows issued cards, balances, and redemption history. Tables: `gift_cards`, `gift_card_redemptions`.
-   **Trading Marketplace with Escrow**: Peer-to-peer marketplace for buying/selling/trading items. Features: listing CRUD, image upload (up to 5), condition/category filters, Buy Now with inWallet escrow (7-day hold), dual handoff confirmation (anti-scam — both buyer and seller must confirm), auto-chat on interest/purchase, push/in-app notifications, seller profile display, cancel purchase with automatic escrow release. Status flow: PENDING → ACTIVE → RESERVED (escrow) → SOLD. Tables: `trading_items` (with buyerId, buyerConfirmed, sellerConfirmed, escrowHoldId columns), `wallet_holds` (with tradingItemId).
-   **Production Infrastructure**: Structured Winston logging, email delivery with exponential backoff, sliding window rate limiting, startup environment variable validation, database connection pooling, and health check endpoint.

## External Dependencies
-   **Firebase**: User authentication and push notifications, image/file storage.
-   **OpenAI**: AI-powered translation services and poster generation (DALL-E 3).
-   **Google Maps**: Location-based services and direct links.
-   **Neon**: Serverless PostgreSQL database hosting.
-   **Passport.js**: Authentication middleware.
-   **Radix UI / shadcn/ui**: UI component library.
-   **sunrise-sunset.org API**: For automatic theme switching.
-   **CXPay**: Card payments, wallet top-ups, subscriptions, POS card terminals, and Cybersource REST API.
-   **Sentoo**: Local bank-to-bank payments and POS SoftPOS.
-   **jsPDF**: Client-side PDF generation for financial reports and pricing guides.