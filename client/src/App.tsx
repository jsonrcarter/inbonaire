import { Route, Switch, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/hooks/use-theme";
import { LanguageProvider } from "@/hooks/use-language";
import { TeamsIntegrationProvider } from "@/hooks/use-teams-integration";
import { GoogleMapsProvider } from "@/components/google-maps-provider";
import { WebSocketProvider } from "@/hooks/use-websocket";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
import { BottomNavigation } from "@/components/bottom-navigation";
import { NotificationProvider } from "@/hooks/use-notifications";
import { UserTour } from "@/components/user-tour";
import { PerformanceMonitor } from "@/components/performance-monitor";
import { ThemeEnforcer } from "@/components/theme-enforcer";

// Pages
import HomePage from "@/pages/home-page";
import FoodPage from "@/pages/food-page";
import EventsPage from "@/pages/events-page";
import ServicesPage from "@/pages/services-page";
import ShoppingPage from "@/pages/shopping-page";
import AuthPage from "@/pages/auth-page";
import DashboardPage from "@/pages/dashboard-page";
import ProfilePage from "@/pages/profile-page";
import BusinessDetailPage from "@/pages/business-detail-page";
import CheckoutPage from "@/pages/checkout-page";
import PaymentSuccessPage from "@/pages/payment-success-page";
import FavoritesPage from "@/pages/favorites-page";
import ChatPage from "@/pages/chat-page";
import SearchPage from "@/pages/search-page";
import NotFound from "@/pages/not-found";
import BusinessSetupPage from "@/pages/business-setup-page";
import BusinessDashboardPage from "@/pages/business-dashboard-page";
import BusinessOrdersPage from "@/pages/business-orders-page";
import BusinessAnalyticsPage from "@/pages/business-analytics-page";
import BusinessInventoryPage from "@/pages/business-inventory-page";
import BusinessMessagesPage from "@/pages/business-messages-page";
import BusinessSubscriptionPage from "@/pages/business-subscription-page";
import ChallengesRedesigned from "@/pages/challenges-redesigned";
import ChallengeBoardPage from "@/pages/challenge-board-page";
import DemoLoginPage from "@/pages/demo-login-page";
import OrderingDemo from "@/pages/ordering-demo";
import PaymentDemoPage from "@/pages/payment-demo-page";
import SyncDemoPage from "@/pages/sync-demo-page";
import SubscriptionSuccessPage from "@/pages/subscription-success-page";
import LanguageSettingsPage from "@/pages/language-settings-page";
import LocationSettingsPage from "@/pages/location-settings-page";
import NotificationSettingsPage from "@/pages/notification-settings-page";
import ThemeSettingsPage from "@/pages/theme-settings-page";

// Business Auth
import BusinessAuth from "@/pages/business/auth";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Dashboard route component that redirects based on user role
function DashboardRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center">Loading...</div>;
  }

  if (user?.role === "BUSINESS") {
    return <Redirect to="/business-dashboard" />;
  }

  return <DashboardPage />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <LanguageProvider>
          <NotificationProvider>
            <AuthProvider>
              <TeamsIntegrationProvider>
                <GoogleMapsProvider>
                  <WebSocketProvider>
                    <ThemeEnforcer />
                    <PerformanceMonitor />
                    <div className="min-h-screen bg-background">
                      <Switch>
                        <Route path="/" component={HomePage} />
                        <Route path="/food" component={FoodPage} />
                        <Route path="/events" component={EventsPage} />
                        <Route path="/services" component={ServicesPage} />
                        <Route path="/shopping" component={ShoppingPage} />
                        <Route path="/auth" component={AuthPage} />
                        <Route path="/dashboard" component={DashboardRoute} />
                        <Route path="/profile" component={ProfilePage} />
                        <Route path="/business/:id" component={BusinessDetailPage} />
                        <Route path="/checkout" component={CheckoutPage} />
                        <Route path="/payment-success" component={PaymentSuccessPage} />
                        <Route path="/favorites" component={FavoritesPage} />
                        <Route path="/chat" component={ChatPage} />
                        <Route path="/search" component={SearchPage} />
                        <Route path="/challenges" component={ChallengesRedesigned} />
                        <Route path="/challenge-board" component={ChallengeBoardPage} />
                        <Route path="/demo-login" component={DemoLoginPage} />
                        <Route path="/ordering-demo" component={OrderingDemo} />
                        <Route path="/payment-demo" component={PaymentDemoPage} />
                        <Route path="/sync-demo" component={SyncDemoPage} />
                        <Route path="/subscription-success" component={SubscriptionSuccessPage} />

                        {/* Settings Routes */}
                        <Route path="/settings/language" component={LanguageSettingsPage} />
                        <Route path="/settings/location" component={LocationSettingsPage} />
                        <Route path="/settings/notifications" component={NotificationSettingsPage} />
                        <Route path="/settings/theme" component={ThemeSettingsPage} />

                        {/* Business Routes */}
                        <Route path="/business-auth" component={BusinessAuth} />
                        <Route path="/business-setup" component={BusinessSetupPage} />
                        <Route path="/business-dashboard" component={BusinessDashboardPage} />
                        <Route path="/business-orders" component={BusinessOrdersPage} />
                        <Route path="/business-analytics" component={BusinessAnalyticsPage} />
                        <Route path="/business-inventory" component={BusinessInventoryPage} />
                        <Route path="/business-messages" component={BusinessMessagesPage} />
                        <Route path="/business-subscription" component={BusinessSubscriptionPage} />

                        <Route component={NotFound} />
                      </Switch>
                      <BottomNavigation />
                      <UserTour />
                    </div>
                    <Toaster />
                    <ReactQueryDevtools initialIsOpen={false} />
                  </WebSocketProvider>
                </GoogleMapsProvider>
              </TeamsIntegrationProvider>
            </AuthProvider>
          </NotificationProvider>
        </LanguageProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}