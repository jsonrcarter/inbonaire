import * as React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { ThemeProvider } from "@/hooks/use-theme";
import { LanguageProvider } from "@/hooks/use-language";
import { LocationProvider } from "@/hooks/use-location";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { ProtectedRoute } from "@/lib/protected-route";
import { BusinessRoute } from "@/lib/business-route";
import { BottomNavigation } from "@/components/bottom-navigation";
import { PerformanceOptimizer } from "@/components/performance-optimizer";


// Static imports for critical pages
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page";
import AuthPage from "@/pages/auth-page";

// Optimized lazy loaded components with preloading
import { createLazyComponent } from "@/components/lazy-components";

const EventsPage = createLazyComponent(() => import("@/pages/events-page"));
const ShoppingPage = createLazyComponent(() => import("@/pages/shopping-page"));
const ServicesPage = createLazyComponent(() => import("@/pages/services-page"));
const BusinessDetailPage = createLazyComponent(() => import("@/pages/business-detail-page"));
const ProfilePage = createLazyComponent(() => import("@/pages/profile-page"));
const SearchPage = createLazyComponent(() => import("@/pages/search-page"));
const NotificationSettingsPage = createLazyComponent(() => import("@/pages/notification-settings-page"));
const ThemeSettingsPage = createLazyComponent(() => import("@/pages/theme-settings-page"));
const BusinessDashboardPage = createLazyComponent(() => import("@/pages/business-dashboard-page"));
const BusinessSetupPage = createLazyComponent(() => import("@/pages/business-setup-page"));
const BusinessOrdersPage = createLazyComponent(() => import("@/pages/business-orders-page"));
const BusinessAnalyticsPage = createLazyComponent(() => import("@/pages/business-analytics-page"));
const BusinessMessagesPage = createLazyComponent(() => import("@/pages/business-messages-page"));
const BusinessInventoryPage = createLazyComponent(() => import("@/pages/business-inventory-page"));
const LanguageSettingsPage = createLazyComponent(() => import("@/pages/language-settings-page"));
const LocationSettingsPage = createLazyComponent(() => import("@/pages/location-settings-page"));
const CheckoutPage = createLazyComponent(() => import("@/pages/checkout-page"));
const PaymentSuccessPage = createLazyComponent(() => import("@/pages/payment-success-page"));
const BusinessSubscriptionPage = createLazyComponent(() => import("@/pages/business-subscription-page"));
const SubscriptionSuccessPage = createLazyComponent(() => import("@/pages/subscription-success-page"));
const DemoLoginPage = createLazyComponent(() => import("@/pages/demo-login-page"));
const OrderingDemo = createLazyComponent(() => import("@/pages/ordering-demo"));
const ChallengeBoardPage = createLazyComponent(() => import("@/pages/challenge-board-page"));
const SyncDemoPage = createLazyComponent(() => import("@/pages/sync-demo-page"));
const PaymentDemoPage = createLazyComponent(() => import("@/pages/payment-demo-page"));
const ChatPage = createLazyComponent(() => import("@/pages/chat-page"));
import { TourProvider } from "@/hooks/use-user-tour";
import { PerformanceMetrics } from "@/components/performance-metrics";

// Fast loader component
const FastLoader: React.FC = React.memo(() => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
  </div>
));

// Optimized lazy route wrapper
const LazyRoute = React.memo(({ Component, ...props }: { Component: React.ComponentType; [key: string]: any }) => (
  <React.Suspense fallback={<FastLoader />}>
    <Component {...props} />
  </React.Suspense>
));

// Application routing component
const Router: React.FC = () => {
  return (
    <Switch>
      <Route path="/" component={FoodPage} />
      <Route path="/events" component={() => <LazyRoute Component={EventsPage} />} />
      <Route path="/shopping" component={() => <LazyRoute Component={ShoppingPage} />} />
      <Route path="/services" component={() => <LazyRoute Component={ServicesPage} />} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/demo-login" component={() => <LazyRoute Component={DemoLoginPage} />} />
      <Route path="/business/:id" component={() => <LazyRoute Component={BusinessDetailPage} />} />

      {/* Profile and Settings routes */}
      <ProtectedRoute path="/profile" component={() => <LazyRoute Component={ProfilePage} />} />
      <ProtectedRoute path="/notification-settings" component={() => <LazyRoute Component={NotificationSettingsPage} />} />
      <ProtectedRoute path="/language-settings" component={() => <LazyRoute Component={LanguageSettingsPage} />} />
      <ProtectedRoute path="/location-settings" component={() => <LazyRoute Component={LocationSettingsPage} />} />
      <ProtectedRoute path="/theme-settings" component={() => <LazyRoute Component={ThemeSettingsPage} />} />
      <Route path="/search" component={() => <LazyRoute Component={SearchPage} />} />

      <Route path="/ordering-demo" component={() => <LazyRoute Component={OrderingDemo} />} />
      <Route path="/sync-demo" component={() => <LazyRoute Component={SyncDemoPage} />} />
      <Route path="/challenges" component={() => <LazyRoute Component={ChallengeBoardPage} />} />
      <Route path="/chat" component={() => <LazyRoute Component={ChatPage} />} />

      {/* Payment and Checkout routes */}
      <Route path="/payment-demo" component={() => <LazyRoute Component={PaymentDemoPage} />} />
      <ProtectedRoute path="/checkout" component={() => <LazyRoute Component={CheckoutPage} />} />
      <ProtectedRoute path="/payment-success" component={() => <LazyRoute Component={PaymentSuccessPage} />} />
      <ProtectedRoute path="/business-subscription" component={() => <LazyRoute Component={BusinessSubscriptionPage} />} />
      <ProtectedRoute path="/subscription-success" component={() => <LazyRoute Component={SubscriptionSuccessPage} />} />

      {/* Legacy Business Routes */}
      <BusinessRoute path="/business-dashboard" component={BusinessDashboardPage} />
      <BusinessRoute path="/business-setup" component={BusinessSetupPage} />
      <BusinessRoute path="/business-orders" component={BusinessOrdersPage} />
      <BusinessRoute path="/business-analytics" component={BusinessAnalyticsPage} />
      <BusinessRoute path="/business-messages" component={BusinessMessagesPage} />
      <BusinessRoute path="/business-inventory" component={BusinessInventoryPage} />

      {/* Business routes handled by existing components */}

      {/* Fallback for unknown routes */}
      <Route component={() => <div className="p-8 text-center">Page not found</div>} />
    </Switch>
  );
};

// Main App component
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <LocationProvider>
            <AuthProvider>
              <TourProvider>
                <div className="App" suppressHydrationWarning>
                  <Router />
                  <BottomNavigation />
                  <Toaster />
                  <PerformanceMetrics />
                </div>
              </TourProvider>
            </AuthProvider>
          </LocationProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}