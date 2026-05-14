import { ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Route, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";

interface BusinessRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

const BUSINESS_ROLES = ["BUSINESS", "MANAGER", "STAFF", "ADMIN", "SUPERADMIN"];

export function BusinessRoute({ component: Component, ...rest }: BusinessRouteProps): ReactNode {
  const { user, isLoading } = useAuth();
  const [, navigate] = useLocation();

  return (
    <Route
      {...rest}
      component={(props: any) => {
        if (isLoading) {
          return (
            <div className="flex items-center justify-center min-h-screen">
              <Loader2 className="h-8 w-8 animate-spin text-border" />
            </div>
          );
        }

        if (!user) {
          navigate("/auth");
          return null;
        }

        if (!BUSINESS_ROLES.includes(user.role as string)) {
          navigate("/");
          return null;
        }

        return <Component {...props} />;
      }}
    />
  );
}
