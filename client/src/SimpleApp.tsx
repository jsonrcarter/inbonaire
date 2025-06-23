import React from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "@/hooks/use-auth";
import { BottomNavigation } from "@/components/bottom-navigation";

// Static imports for critical pages
import HomePage from "@/pages/home-page";
import AuthPage from "@/pages/auth-page";
import BusinessDashboardPage from "@/pages/business-dashboard-page";

// Simple router without problematic providers
function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/home" component={HomePage} />
      <Route path="/auth" component={AuthPage} />
      <Route path="/business-dashboard" component={BusinessDashboardPage} />
      <Route>
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <h2 className="text-2xl font-bold mb-4">Page Not Found</h2>
            <p>The page you're looking for doesn't exist.</p>
          </div>
        </div>
      </Route>
    </Switch>
  );
}

// Minimal App component for testing business registration
function SimpleApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <div className="flex flex-col min-h-screen">
          <Router />
          <BottomNavigation />
        </div>
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default SimpleApp;