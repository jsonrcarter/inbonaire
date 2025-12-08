# inBonaire - Local Marketplace & Restaurant Platform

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