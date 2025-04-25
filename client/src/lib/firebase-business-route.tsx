import * as React from "react";
import { Route, useLocation } from "wouter";
import { useFirebaseAuth } from "@/hooks/use-firebase-auth";

interface FirebaseBusinessRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

export function FirebaseBusinessRoute({ component: Component, ...rest }: FirebaseBusinessRouteProps): React.ReactNode {
  const { currentUser, isLoading } = useFirebaseAuth();
  const [, navigate] = useLocation();
  
  return (
    <Route
      {...rest}
      component={(props: any) => {
        // If auth is still loading, show loading indicator
        if (isLoading) {
          return (
            <div className="container mx-auto p-4 flex justify-center items-center h-screen">
              <div className="text-center">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
                <p>Loading...</p>
              </div>
            </div>
          );
        }
        
        // If not authenticated, redirect to business login
        if (!currentUser) {
          navigate("/business/auth");
          return null;
        }
        
        // If authenticated with Firebase, render the component
        return <Component {...props} />;
      }}
    />
  );
}