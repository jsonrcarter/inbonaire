import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider } from "@/hooks/use-auth";
import { ProtectedRoute } from "@/lib/protected-route";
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
import NotFound from "@/pages/not-found";
import BusinessApp from "@/pages/business";
import { BottomNavigation } from "@/components/bottom-navigation";

function Router() {
  const [location] = useLocation();
  const isBusinessPage = location.startsWith("/business") && 
                        !location.match(/^\/business\/\d+$/); // Exclude business detail pages
  
  // If it's a business page, show the business app
  if (isBusinessPage) {
    return <BusinessApp />;
  }

  // Otherwise show the main consumer app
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
      <Route path="/search" component={SearchPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const [location] = useLocation();
  const isBusinessPage = location.startsWith("/business") && 
                        !location.match(/^\/business\/\d+$/); // Exclude business detail pages
  
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <Router />
        {!isBusinessPage && <BottomNavigation />}
        <Toaster />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
