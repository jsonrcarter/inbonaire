
import React from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";

// Simple router component without wouter to avoid hook issues
const SimpleRouter: React.FC = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="container mx-auto px-4 py-8">
        <h1 className="text-2xl font-bold text-primary mb-4">inBonaire</h1>
        <p className="text-muted-foreground mb-8">
          Your local business discovery platform
        </p>
        
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <div className="p-6 border rounded-lg">
            <h2 className="text-lg font-semibold mb-2">Food & Dining</h2>
            <p className="text-sm text-muted-foreground">
              Discover local restaurants and cafes
            </p>
          </div>
          
          <div className="p-6 border rounded-lg">
            <h2 className="text-lg font-semibold mb-2">Events</h2>
            <p className="text-sm text-muted-foreground">
              Find local events and activities
            </p>
          </div>
          
          <div className="p-6 border rounded-lg">
            <h2 className="text-lg font-semibold mb-2">Services</h2>
            <p className="text-sm text-muted-foreground">
              Connect with local service providers
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

// Simplified App component without problematic providers
function SimpleApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen">
        <SimpleRouter />
      </div>
    </QueryClientProvider>
  );
}

export default SimpleApp;
