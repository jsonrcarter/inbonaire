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
-   **Authentication System**: Supports local and social logins (Firebase Auth), session management, and multi-tier Role-Based Access Control (RBAC). Unique account numbers can be auto-generated or manually entered.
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