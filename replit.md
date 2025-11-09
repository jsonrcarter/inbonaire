# inBonaire - Local Marketplace & Restaurant Platform

## Overview
inBonaire is a comprehensive local marketplace platform for Bonaire, connecting customers with local restaurants, businesses, and community activities. It offers a rich set of features including real-time synchronization, secure payment processing, inventory management, and community engagement tools, aiming to be the go-to platform for local commerce and services on the island. The platform is designed to support various business types, including restaurants, retail, and service providers, with a focus on enhancing local economic activity and user convenience.

## User Preferences
Preferred communication style: Simple, everyday language.

## Recent System Review (November 9, 2025)
**Status:** Full system review completed - all core features verified and working.

**✅ Features Tested & Verified:**
- Authentication (local + Firebase social auth, RBAC, sessions)
- Business Management (CRUD, menu/inventory, promotions, analytics)
- Payment Integration (Stripe, InWallet, QR codes, subscriptions)
- Order System (creation, status updates, group orders)
- Real-Time Features (WebSocket sync, live updates)
- UI/UX (swipe navigation, price range display, ticket purchase with QR codes)

**⚠️ Current Limitation:**
- Application uses **MemStorage** (in-memory storage) - all data is lost on server restart
- This is acceptable for development/demo but blocks production deployment
- **DatabaseStorage** class exists and is fully implemented (zero errors in implementation)
- Migration to PostgreSQL blocked by database schema synchronization issues

**Next Steps for Production:**
1. Complete database schema migration via `npm run db:push --force`
2. Resolve enum creation conflicts (ad_campaign_status)
3. Switch storage export to DatabaseStorage for persistent data
4. Test data persistence across server restarts
5. Deploy to production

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