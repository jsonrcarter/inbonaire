import * as React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
// import { ThemeProvider } from "@/hooks/use-theme";
import { LanguageProvider } from "@/hooks/use-language";
import { LocationProvider } from "@/hooks/use-location";
import { AuthProvider } from "@/hooks/use-auth";
import { TourProvider } from "@/hooks/use-user-tour";
import { BottomNavigation } from "@/components/bottom-navigation";

// Import core pages
import HomePage from "@/pages/home-page";
import { Route, Switch } from "wouter";
import AuthPage from "@/pages/auth-page";
import NotFound from "@/pages/not-found";
import FoodPage from "@/pages/food-page";
import EventsPage from "@/pages/events-page";
import ShoppingPage from "@/pages/shopping-page";
import ServicesPage from "@/pages/services-page";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/food" component={FoodPage} />
      <Route path="/events" component={EventsPage} />
      <Route path="/shopping" component={ShoppingPage} />
      <Route path="/services" component={ServicesPage} />
      <Route path="/auth" component={AuthPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function SimpleApp() {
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