import { ReactNode } from "react";
import { Route, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

interface BusinessRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

export function BusinessRoute({ component: Component, ...rest }: BusinessRouteProps): ReactNode {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();
  
  return (
    <Route
      {...rest}
      component={(props: any) => {
        // If auth is still loading, render nothing 
        if (isLoading) {
          return null;
        }
        
        // If not authenticated, redirect to login
        if (!user) {
          navigate("/auth");
          return null;
        }
        
        // If authenticated but not a business account, redirect to home
        if (user.role !== "BUSINESS") {
          navigate("/");
          return null;
        }
        
        // If authenticated and has business role, render the component
        return <Component {...props} />;
      }}
    />
  );
}