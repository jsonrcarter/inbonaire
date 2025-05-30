Adding TeamsSyncProvider to enable real-time synchronization with the inBonaire Teams app.
```

```replit_final_file
import * as React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { LanguageProvider } from "@/hooks/use-language";
import { ThemeProvider } from "@/hooks/use-theme";
import { LocationProvider } from "@/hooks/use-location";
import { FirebaseAuthProvider } from "@/hooks/use-firebase-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import { BusinessRoute } from "@/lib/business-route";
import { FirebaseBusinessRoute } from "@/lib/firebase-business-route";
import { BottomNavigation } from "@/components/bottom-navigation";
import { Loader2 } from "lucide-react";
import { WebSocketProvider } from './hooks/use-websocket';
import { AppSyncProvider } from './hooks/use-app-sync';
import { TeamsSyncProvider } from './components/teams-sync-provider';

// Core pages - loaded immediately for fast navigation
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page-working";
import AuthPage from "@/pages/auth-page";
import NotFound from "@/pages/not-found";


// Lazy load secondary pages for better performance
const EventsPage = React.lazy(() => import("@/pages/events-page"));
const ShoppingPage = React.lazy(() => import("@/pages/shopping-page"));
const ServicesPage = React.lazy(() => import("@/pages/services-page"));
const BusinessDetailPage = React.lazy(() => import("@/pages/business-detail-page"));
const FavoritesPage = React.lazy(() => import("@/pages/favorites-page"));
const ProfilePage = React.lazy(() => import("@/pages/profile-page"));
const SearchPage = React.lazy(() => import("@/pages/search-page"));
const NotificationSettingsPage = React.lazy(() => import("@/pages/notification-settings-page"));
const ThemeSettingsPage = React.lazy(() => import("@/pages/theme-settings-page"));
const BusinessDashboardPage = React.lazy(() => import("@/pages/business-dashboard-page"));
const BusinessSetupPage = React.lazy(() => import("@/pages/business-setup-page"));
const BusinessOrdersPage = React.lazy(() => import("@/pages/business-orders-page"));
const BusinessAnalyticsPage = React.lazy(() => import("@/pages/business-analytics-page"));
const BusinessMessagesPage = React.lazy(() => import("@/pages/business-messages-page"));
const BusinessInventoryPage = React.lazy(() => import("@/pages/business-inventory-page"));
const LanguageSettingsPage = React.lazy(() => import("@/pages/language-settings-page"));
const LocationSettingsPage = React.lazy(() => import("@/pages/location-settings-page"));
const BusinessAuth = React.lazy(() => import("@/pages/business/auth"));
const BusinessDashboard = React.lazy(() => import("@/pages/business/dashboard"));
const CheckoutPage = React.lazy(() => import("@/pages/checkout-page"));
const PaymentSuccessPage = React.lazy(() => import("@/pages/payment-success-page"));
const BusinessSubscriptionPage = React.lazy(() => import("@/pages/business-subscription-page"));
const SubscriptionSuccessPage = React.lazy(() => import("@/pages/subscription-success-page"));
const DemoLoginPage = React.lazy(() => import("@/pages/demo-login-page"));
const OrderingDemo = React.lazy(() => import("@/pages/ordering-demo"));
const ChallengeBoardPage = React.lazy(() => import("@/pages/challenge-board-page"));
const PaymentDemoPage = React.lazy(() => import("@/pages/payment-demo-page"));
const ChatPage = React.lazy(() => import("@/pages/chat-page"));
import { TourProvider } from "@/hooks/use-user-tour";

// Fast loading spinner
const FastLoader = () => (
  <div className="flex items-center justify-center min-h-screen">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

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
      <Route path="/" component={HomePage} />
      <Route path="/food" component={FoodPage} />
      <Route path="/events" component={() => <LazyRoute Component={EventsPage} />} />
      <Route path="/shopping" component={() => <LazyRoute Component={ShoppingPage} />} />
      <Route path="/services" component={() => <LazyRoute Component={ServicesPage} />} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/demo-login" component={() => <LazyRoute Component={DemoLoginPage} />} />
      <Route path="/business/:id" component={() => <LazyRoute Component={BusinessDetailPage} />} />
      <ProtectedRoute path="/favorites" component={() => <LazyRoute Component={FavoritesPage} />} />
      <Route path="/profile" component={() => <LazyRoute Component={ProfilePage} />} />
      <ProtectedRoute path="/notification-settings" component={() => <LazyRoute Component={NotificationSettingsPage} />} />
      <ProtectedRoute path="/language-settings" component={() => <LazyRoute Component={LanguageSettingsPage} />} />
      <ProtectedRoute path="/location-settings" component={() => <LazyRoute Component={LocationSettingsPage} />} />
      <ProtectedRoute path="/theme-settings" component={() => <LazyRoute Component={ThemeSettingsPage} />} />
      <Route path="/search" component={() => <LazyRoute Component={SearchPage} />} />

      <Route path="/ordering-demo" component={() => <LazyRoute Component={OrderingDemo} />} />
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
      <BusinessRoute path="/business-settings" component={BusinessSetupPage} />
      <BusinessRoute path="/business-profile-edit" component={BusinessSetupPage} />

      {/* New Firebase-integrated Business Routes */}
      <Route path="/business/auth" component={BusinessAuth} />
      <FirebaseBusinessRoute path="/business/dashboard" component={BusinessDashboard} />

      <Route component={NotFound} />
    </Switch>
  );
};

// Application providers wrapper component
const AppProviders: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Organize providers with the most global/least dependent ones first
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <LocationProvider>
            <AuthProvider>
              <FirebaseAuthProvider>
                <TourProvider>
                  <WebSocketProvider>
                    <TeamsSyncProvider>
                      <AppSyncProvider>
                        {children}
                      </AppSyncProvider>
                    </TeamsSyncProvider>
                  </WebSocketProvider>
                </TourProvider>
              </FirebaseAuthProvider>
            </AuthProvider>
          </LocationProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

// Main application component
const App: React.FC = () => {
  const [error, setError] = React.useState<Error | null>(null);

  // Error handling for the entire app
  React.useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error("Global error:", event.error);
      setError(event.error);
    };

    window.addEventListener('error', handleError);
    return () => window.removeEventListener('error', handleError);
  }, []);

  if (error) {
    console.error("App error:", error);
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }

  try {
    return (
      <AppProviders>
        <Router />
        <BottomNavigation />
        <Toaster />

      </AppProviders>
    );
  } catch (err) {
    console.error("Fatal app error:", err);
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center space-y-4">
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <button 
            onClick={() => window.location.reload()} 
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md"
          >
            Refresh Page
          </button>
        </div>
      </div>
    );
  }
};

export default App;