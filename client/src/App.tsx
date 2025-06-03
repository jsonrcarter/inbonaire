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



// Static imports for critical pages
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page";
import AuthPage from "@/pages/auth-page";

// Direct imports without lazy loading
import EventsPage from "@/pages/events-page";
import ShoppingPage from "@/pages/shopping-page";
import ServicesPage from "@/pages/services-page";
import BusinessDetailPage from "@/pages/business-detail-page";
import ProfilePage from "@/pages/profile-page";
import SearchPage from "@/pages/search-page";
import NotificationSettingsPage from "@/pages/notification-settings-page";
import ThemeSettingsPage from "@/pages/theme-settings-page";
import BusinessDashboardPage from "@/pages/business-dashboard-page";
import BusinessSetupPage from "@/pages/business-setup-page";
import BusinessOrdersPage from "@/pages/business-orders-page";
import BusinessAnalyticsPage from "@/pages/business-analytics-page";
import BusinessMessagesPage from "@/pages/business-messages-page";
import BusinessInventoryPage from "@/pages/business-inventory-page";
import LanguageSettingsPage from "@/pages/language-settings-page";
import LocationSettingsPage from "@/pages/location-settings-page";
import CheckoutPage from "@/pages/checkout-page";
import PaymentSuccessPage from "@/pages/payment-success-page";
import BusinessSubscriptionPage from "@/pages/business-subscription-page";
import SubscriptionSuccessPage from "@/pages/subscription-success-page";
import DemoLoginPage from "@/pages/demo-login-page";
import OrderingDemo from "@/pages/ordering-demo";
import ChallengeBoardPage from "@/pages/challenge-board-page";
import SyncDemoPage from "@/pages/sync-demo-page";
import PaymentDemoPage from "@/pages/payment-demo-page";
import ChatPage from "@/pages/chat-page";
import RestaurantDemo from "@/pages/restaurant-demo";
import { TourProvider } from "@/hooks/use-user-tour";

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
      <Route path="/" component={RestaurantDemo} />
      <Route path="/food" component={FoodPage} />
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
      <Route path="/restaurant-demo" component={() => <LazyRoute Component={RestaurantDemo} />} />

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
                </div>
              </TourProvider>
            </AuthProvider>
          </LocationProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}