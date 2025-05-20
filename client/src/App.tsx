import * as React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { LanguageProvider } from "@/hooks/use-language";
import { ThemeProvider } from "@/hooks/use-theme";
// Temporarily disabled for troubleshooting
// import { WebSocketProvider } from "@/hooks/use-websocket";
import { FirebaseAuthProvider } from "@/hooks/use-firebase-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import { BusinessRoute } from "@/lib/business-route";
import { FirebaseBusinessRoute } from "@/lib/firebase-business-route";
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page";
import EventsPage from "@/pages/events-page";
import ShoppingPage from "@/pages/shopping-page";
import ServicesPage from "@/pages/services-page";
import AuthPage from "@/pages/auth-page";
import BusinessDetailPage from "@/pages/business-detail-page";
import FavoritesPage from "@/pages/favorites-page";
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
import NotFound from "@/pages/not-found";
// New Firebase-integrated business pages
import BusinessAuth from "@/pages/business/auth";
import BusinessDashboard from "@/pages/business/dashboard";
// New payment pages
import CheckoutPage from "@/pages/checkout-page";
import PaymentSuccessPage from "@/pages/payment-success-page";
import BusinessSubscriptionPage from "@/pages/business-subscription-page";
import SubscriptionSuccessPage from "@/pages/subscription-success-page";
import { BottomNavigation } from "@/components/bottom-navigation";

// Application routing component
const Router: React.FC = () => {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/food" component={FoodPage} />
      <Route path="/events" component={EventsPage} />
      <Route path="/shopping" component={ShoppingPage} />
      <Route path="/services" component={ServicesPage} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/business/:id" component={BusinessDetailPage} />
      <ProtectedRoute path="/favorites" component={FavoritesPage} />
      <ProtectedRoute path="/profile" component={ProfilePage} />
      <ProtectedRoute path="/notification-settings" component={NotificationSettingsPage} />
      <ProtectedRoute path="/language-settings" component={LanguageSettingsPage} />
      <ProtectedRoute path="/theme-settings" component={ThemeSettingsPage} />
      <Route path="/search" component={SearchPage} />
      
      {/* Payment and Checkout routes */}
      <ProtectedRoute path="/checkout" component={CheckoutPage} />
      <ProtectedRoute path="/payment-success" component={PaymentSuccessPage} />
      <ProtectedRoute path="/business-subscription" component={BusinessSubscriptionPage} />
      <ProtectedRoute path="/subscription-success" component={SubscriptionSuccessPage} />
      
      {/* Legacy Business Routes */}
      <BusinessRoute path="/business-dashboard" component={BusinessDashboardPage} />
      <BusinessRoute path="/business-setup" component={BusinessSetupPage} />
      <BusinessRoute path="/business-orders" component={BusinessOrdersPage} />
      <BusinessRoute path="/business-analytics" component={BusinessAnalyticsPage} />
      <BusinessRoute path="/business-messages" component={BusinessMessagesPage} />
      <BusinessRoute path="/business-inventory" component={BusinessInventoryPage} />
      <BusinessRoute path="/business-settings" component={BusinessSetupPage} /> {/* Reusing setup page for settings */}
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
          {/* 
            Split these auth providers to avoid conflicts
            Regular app auth is managed by AuthProvider
            Business-specific auth is managed by FirebaseAuthProvider
            
            WebSocketProvider is temporarily disabled for troubleshooting
          */}
          <AuthProvider>
            <FirebaseAuthProvider>
              {children}
            </FirebaseAuthProvider>
          </AuthProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

// Main application component
const App: React.FC = () => {
  return (
    <AppProviders>
      <React.Fragment>
        <Router />
        <BottomNavigation />
        <Toaster />
      </React.Fragment>
    </AppProviders>
  );
};

export default App;
