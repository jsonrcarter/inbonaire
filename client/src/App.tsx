import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { LanguageProvider } from "@/hooks/use-language";
import { ProtectedRoute } from "@/lib/protected-route";
import { BusinessRoute } from "@/lib/business-route";
import HomePage from "@/pages/home-page";
import EventsPage from "@/pages/events-page";
import ShoppingPage from "@/pages/shopping-page";
import ServicesPage from "@/pages/services-page";
import AuthPage from "@/pages/auth-page";
import BusinessDetailPage from "@/pages/business-detail-page";
import FavoritesPage from "@/pages/favorites-page";
import ProfilePage from "@/pages/profile-page";
import SearchPage from "@/pages/search-page";
import NotificationSettingsPage from "@/pages/notification-settings-page";
import BusinessDashboardPage from "@/pages/business-dashboard-page";
import BusinessSetupPage from "@/pages/business-setup-page";
import BusinessOrdersPage from "@/pages/business-orders-page";
import BusinessAnalyticsPage from "@/pages/business-analytics-page";
import BusinessMessagesPage from "@/pages/business-messages-page";
import LanguageSettingsPage from "@/pages/language-settings-page";
import NotFound from "@/pages/not-found";
import { BottomNavigation } from "@/components/bottom-navigation";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/events" component={EventsPage} />
      <Route path="/shopping" component={ShoppingPage} />
      <Route path="/services" component={ServicesPage} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/business/:id" component={BusinessDetailPage} />
      <ProtectedRoute path="/favorites" component={FavoritesPage} />
      <ProtectedRoute path="/profile" component={ProfilePage} />
      <ProtectedRoute path="/notification-settings" component={NotificationSettingsPage} />
      <ProtectedRoute path="/language-settings" component={LanguageSettingsPage} />
      <Route path="/search" component={SearchPage} />
      
      {/* Business Routes */}
      <BusinessRoute path="/business-dashboard" component={BusinessDashboardPage} />
      <BusinessRoute path="/business-setup" component={BusinessSetupPage} />
      <BusinessRoute path="/business-orders" component={BusinessOrdersPage} />
      <BusinessRoute path="/business-analytics" component={BusinessAnalyticsPage} />
      <BusinessRoute path="/business-messages" component={BusinessMessagesPage} />
      <BusinessRoute path="/business-settings" component={BusinessSetupPage} /> {/* Reusing setup page for settings */}
      <BusinessRoute path="/business-profile-edit" component={BusinessSetupPage} />
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageProvider>
          <Router />
          <BottomNavigation />
          <Toaster />
        </LanguageProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
