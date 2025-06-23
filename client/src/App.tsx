import React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
// Temporarily disable theme provider to fix React hook error
// import { ThemeProvider } from "@/hooks/use-theme";
import { LanguageProvider } from "@/hooks/use-language";
import { LocationProvider } from "@/hooks/use-location";
import { TourProvider } from "@/hooks/use-user-tour";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { ProtectedRoute } from "@/lib/protected-route";
import { BusinessRoute } from "@/lib/business-route";
import { BottomNavigation } from "@/components/bottom-navigation";
import { ErrorBoundary } from "@/components/error-recovery";
import { useSimpleErrorRecovery } from "@/hooks/use-simple-error-recovery";

// Static imports for critical pages
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page";
import AuthPage from "@/pages/auth-page";

// Lazy imports for better performance
const EventsPage = React.lazy(() => import("@/pages/events-page"));
const ShoppingPage = React.lazy(() => import("@/pages/shopping-page"));
const ServicesPage = React.lazy(() => import("@/pages/services-page"));
const BusinessDetailPage = React.lazy(() => import("@/pages/business-detail-page"));
const ProfilePage = React.lazy(() => import("@/pages/profile-page"));
const NotificationSettingsPage = React.lazy(() => import("@/pages/notification-settings-page"));
const LanguageSettingsPage = React.lazy(() => import("@/pages/language-settings-page"));
const LocationSettingsPage = React.lazy(() => import("@/pages/location-settings-page"));
const ThemeSettingsPage = React.lazy(() => import("@/pages/theme-settings-page"));
const SearchPage = React.lazy(() => import("@/pages/search-page"));
const ChatPage = React.lazy(() => import("@/pages/chat-page"));
const ChallengeBoardPage = React.lazy(() => import("@/pages/challenge-board-page"));
// Business pages temporarily removed
const OrderingDemo = React.lazy(() => import("@/pages/ordering-demo"));
const SyncDemoPage = React.lazy(() => import("@/pages/sync-demo-page"));
const DemoLoginPage = React.lazy(() => import("@/pages/demo-login-page"));
const PaymentDemoPage = React.lazy(() => import("@/pages/payment-demo-page"));
const CheckoutPage = React.lazy(() => import("@/pages/checkout-page"));
const PaymentSuccessPage = React.lazy(() => import("@/pages/payment-success-page"));
const BusinessSubscriptionPage = React.lazy(() => import("@/pages/business-subscription-page"));
const SubscriptionSuccessPage = React.lazy(() => import("@/pages/subscription-success-page"));
const DashboardPage = React.lazy(() => import("@/pages/dashboard-page"));

// Simple loading component
const LazyRoute: React.FC<{ Component: React.ComponentType }> = ({ Component }) => {
  return (
    <React.Suspense fallback={
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" aria-label="Loading"/>
      </div>
    }>
      <Component />
    </React.Suspense>
  );
};

// Router component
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
      <ProtectedRoute path="/dashboard" component={() => <LazyRoute Component={DashboardPage} />} />

      {/* Demo and feature routes */}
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

      {/* Business routes temporarily removed */}

      {/* Fallback for unknown routes */}
      <Route component={() => <div>Page not found</div>} />
    </Switch>
  );
};

// Main App component with integrated error recovery
function App() {
  const errorRecovery = useSimpleErrorRecovery();

  // Set up global error handlers
  React.useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      errorRecovery.handleError(new Error(event.message));
    };

    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      errorRecovery.handleError(new Error(event.reason?.message || 'Network error occurred'));
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, [errorRecovery]);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <LanguageProvider>
            <LocationProvider>
              <TourProvider>
                <React.Suspense fallback={
                  <div className="flex items-center justify-center min-h-screen">
                    <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" aria-label="Loading"/>
                  </div>
                }>
                  <div className="flex flex-col min-h-screen">
                    <GoogleMapsProvider>
                      <Router />
                      <BottomNavigation />
                    </GoogleMapsProvider>
                    <Toaster />
                  </div>
                </React.Suspense>
              </TourProvider>
            </LocationProvider>
          </LanguageProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;