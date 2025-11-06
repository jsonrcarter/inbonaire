# inBonaire - Local Marketplace & Restaurant Platform

## Overview

inBonaire is a comprehensive local marketplace platform built for Bonaire, focusing on restaurants, businesses, and community engagement. The application provides both customer and business-facing features with real-time synchronization, payment processing, and inventory management capabilities.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **State Management**: TanStack Query (React Query) for server state
- **Routing**: Wouter for client-side routing
- **Build Tool**: Vite with hot module replacement
- **Theme System**: Custom theme provider with light/dark mode support

### Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL via Neon serverless
- **ORM**: Drizzle ORM for type-safe database operations
- **Authentication**: Passport.js with local and social strategies
- **Real-time**: WebSocket server for live updates
- **File Handling**: Express-fileupload with local/cloud storage support

### Database Architecture
- **Primary Database**: PostgreSQL (configured for Neon serverless)
- **ORM**: Drizzle with schema-first approach
- **Migrations**: Drizzle-kit for database migrations
- **Connection**: Pooled connections via @neondatabase/serverless

## Key Components

### Authentication System
- **Local Authentication**: Username/password with bcrypt hashing
- **Social Login**: Firebase Auth integration for Google/Facebook
- **Session Management**: Express-session with database store
- **Role-Based Access Control (RBAC)**: Multi-tier permission system

### Business Management
- **Multi-Type Support**: Restaurants, retail shops, and service providers
- **Subscription System**: Stripe integration for business promotions
- **Inventory Management**: Real-time stock tracking with barcode scanning
- **Analytics Dashboard**: Comprehensive business metrics and reporting

### Payment Integration
- **Stripe Integration**: Secure payment processing for orders and subscriptions
- **Multiple Payment Methods**: Support for various payment types
- **Transaction Tracking**: Complete audit trail for all financial operations

### Real-time Features
- **WebSocket Communication**: Live order updates and inventory sync
- **Push Notifications**: Web Push API for customer engagement
- **Live Chat**: Real-time messaging between customers and businesses

### Content Management
- **Multi-language Support**: OpenAI-powered translation service
- **Media Management**: Image upload and optimization
- **Menu Management**: Dynamic menu creation with categories and dietary tags

## Data Flow

### Customer Journey
1. User authentication via local or social login
2. Browse businesses by category with filtering options
3. View detailed business profiles with real-time availability
4. Place orders with integrated payment processing
5. Real-time order tracking and notifications
6. Post-purchase reviews and community engagement

### Business Operations
1. Business owner registration and verification
2. Profile setup with media uploads and menu management
3. Real-time order management and customer communication
4. Inventory tracking with automated low-stock alerts
5. Analytics and performance monitoring
6. Subscription management for promotional features

### Data Synchronization
- Real-time inventory updates across all clients
- Order status synchronization between customer and business apps
- Live business status updates (open/closed, special offers)
- Cross-platform notification delivery

## External Dependencies

### Third-Party Services
- **Stripe**: Payment processing and subscription management
- **Firebase**: Authentication and push notifications
- **OpenAI**: Translation services for multi-language support
- **Google Maps**: Location services and business discovery
- **Neon**: Serverless PostgreSQL hosting

### Key Libraries
- **Authentication**: Passport.js, Firebase Auth
- **UI Components**: Radix UI primitives via shadcn/ui
- **Forms**: React Hook Form with Zod validation
- **Charts**: Recharts for analytics visualization
- **Maps**: @react-google-maps/api
- **Real-time**: WebSocket with ws library

## Deployment Strategy

### Development Environment
- **Local Development**: Vite dev server with proxy configuration
- **Hot Reload**: Full-stack hot module replacement
- **Database**: Development database via Neon
- **Environment Variables**: Comprehensive .env configuration

### Production Deployment
- **Platform**: Replit Autoscale deployment
- **Build Process**: Vite build for frontend, esbuild for backend
- **Port Configuration**: Port 5000 with external port 80
- **Asset Serving**: Static file serving with caching headers

### Database Management
- **Schema Management**: Drizzle migrations for version control
- **Backup Strategy**: Automated backups via Neon
- **Performance**: Connection pooling and query optimization

## Changelog
- November 6, 2025. Production-ready contactless payment system with comprehensive 3DS/SCA support
  - Integrated Stripe Payment Request API for Apple Pay, Google Pay, and Samsung Pay digital wallets
  - Built ContactlessPayment component with PaymentRequestButtonElement for seamless wallet integration
  - Added QR code-based contactless payment with qrcode library generating scan-to-pay links
  - Created dedicated /qr-payment page with Stripe PaymentElement for secure payment confirmation
  - Enhanced PaymentDialog with fully integrated contactless payment option via Stripe Elements wrapper
  - ContactlessPayment component embedded directly in PaymentDialog payment tab with proper context
  - Contactless payment method appears first in payment selection grid (card remains default for backward compatibility)
  - Implemented robust 3DS/SCA authentication handling in Payment Request API flow:
    - Payment Request handler properly waits for 3DS authentication before completing
    - event.complete('success') only called after paymentIntent.status === 'succeeded'
    - event.complete('fail') called for all error cases including authentication failures
    - Secondary confirmCardPayment wrapped in dedicated try/catch for exception safety
    - Single completion event per payment attempt prevents protocol violations
  - QR payment flow generates links with client_secret to /qr-payment for full payment confirmation
  - All contactless payments route through /api/create-payment-intent with proper PaymentIntent lifecycle
  - Payment success handling includes proper callbacks to onPaymentComplete with complete transaction data
  - Comprehensive error handling with user-friendly toast notifications across all payment paths
  - Maintained full backward compatibility with existing card, cash, and wallet payment methods
  - System architecture supports all web-available contactless payment methods (digital wallets + QR codes)
- June 15, 2025. Initial setup
- June 17, 2025. Advertisement banner system implemented across all tabs with unified styling
  - Removed all text content from advertisement banners for cleaner design
  - Updated premium tag with crown icon
  - Standardized "View More" button with orange color (50% transparency) and white text
  - Integrated AdBanner component in food, events, shopping, and services pages
- June 17, 2025. Premium tag sync system for active advertisements completed
  - Built ad campaign service managing active business promotions
  - Implemented dynamic premium status synchronization across business cards and layouts
  - Added API routes for ad campaign activation/deactivation (/api/ad-campaigns/*)
  - Premium tags now display crown icon based on real-time campaign status
  - Enhanced business API responses to include premium status from active campaigns
- June 17, 2025. Enhanced "View Deals" popup with refined business cards implemented
  - Redesigned deal cards with 30/70 layout: round logos left, details right
  - Added dietary category tags with orange styling and emoji icons
  - Implemented conditional pricing display (deal vs original price with strikethrough)
  - Made entire deal card clickable for direct business page navigation
  - Integrated fake logo system for development testing with food emojis
- June 17, 2025. Comprehensive consumer dashboard implementation completed
  - Built centralized dashboard accessible via header notification icon
  - Created real-time API endpoints for dashboard data (/api/dashboard/overview, /api/notifications, etc.)
  - Implemented activity overview cards: Orders, Events, Challenges, Trading, Rentals, Bookings
  - Added interactive calendar with color-coded activity indicators
  - Integrated notification system with unread count badges
  - Connected all cards to real data sources with loading states and empty state handling
  - Included quick stats display and personalized welcome message
  - Added navigation shortcuts to related app sections from empty states
- July 2, 2025. Critical business account creation bug fix completed
  - Fixed session termination issue during business account creation
  - Resolved circular dependency where CUSTOMER users couldn't access business setup endpoint
  - Modified /api/business/setup to accept both CUSTOMER and BUSINESS roles
  - Implemented automatic role elevation from CUSTOMER to BUSINESS upon successful setup
  - Enhanced frontend cache invalidation for seamless role transitions
  - Updated business setup page access controls to allow CUSTOMER users
  - All business types (RESTAURANT, SHOP, SERVICE) now create successfully without logout
  - Comprehensive test suite validation shows 100% success rate for business account creation
- July 3, 2025. Service Business Dashboard Implementation Completed
  - Built comprehensive service business dashboard with 8 specialized tabs matching JSON specification
  - Implemented Overview tab with real-time stats (revenue, appointments, clients, services)
  - Created Services tab for service catalog management with pricing and categories
  - Added Availability tab for booking calendar and working hours management
  - Integrated Appointments tab for upcoming/past bookings and request management
  - Built Staff tab for team directory and role management
  - Included Gallery tab for media management (photos/videos)
  - Added Reviews tab for customer feedback management
  - Implemented Business Info tab with profile, contact, location, and payment sub-tabs
  - Fixed critical React hook rule violation in ThemeProvider causing app crashes
  - Added conditional rendering logic to detect SERVICE business type and display specialized dashboard
  - Resolved Firebase configuration syntax error blocking application startup
  - Service businesses now have dedicated dashboard while other business types use standard dashboard
- July 6, 2025. Critical Business Account Creation React Hook Bug Fixed
  - Resolved critical React hook rules violation causing "Cannot read properties of null (reading 'useState')" error
  - Identified that missing ThemeProvider wrapper in App.tsx was causing useState to return null
  - Created minimal working ThemeProvider replacement (use-theme-minimal.tsx) using proper React namespace imports
  - Added ThemeProvider to App.tsx component tree and updated all theme imports across components
  - Fixed cascade failure where frontend crashes made business account creation appear broken
  - Confirmed backend APIs work perfectly - issue was purely frontend React component mounting failure
  - Business account creation "Select Specific Category" step no longer causes app crashes/resets
  - App now loads successfully without React hook violations blocking user functionality
- July 6, 2025. Bottom Navigation Always-Visible Enhancement Completed
  - Modified BottomNavigation component to always display navigation tabs regardless of login status
  - Food, Events, Shopping, and Services tabs now visible at all times for better user experience
  - Dashboard tab conditionally shows only when user is authenticated
  - Added proper null checks to prevent crashes when user object is null
  - Enhanced demo login page with dedicated restaurant business account demo option
  - Demo restaurant login navigates directly to business dashboard for testing business features
- September 4, 2025. Bonaire-Exclusive Platform Configuration Completed
  - Made application exclusive to Bonaire (Kralendijk) by removing all country/location selection options
  - Updated multi-step registration form to display fixed Bonaire location instead of selectable input field
  - Moved language and theme preferences from step 4 to step 2 in registration flow
  - Simplified registration to 4 steps (removed payment step, consolidated preferences)
  - Fixed all TypeScript errors and form schema mismatches in registration component
  - Updated database schema to default country field to 'Caribbean Netherlands' with future expansion comment
  - Modified user tour to reflect Bonaire-only approach ("Your Bonaire Location" instead of "Set Your Island Location")
  - Preserved existing location settings page GPS functionality for precise positioning within Bonaire
  - Maintained architecture for easy re-enabling of multi-country support in future updates

## User Preferences

Preferred communication style: Simple, everyday language.