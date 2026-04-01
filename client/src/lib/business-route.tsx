import { ReactNode } from "react";
import { Route, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";

interface BusinessRouteProps {
  path: string;
  component: React.ComponentType<any>;
}

const BUSINESS_ROLES = ["BUSINESS", "MANAGER", "STAFF", "ADMIN", "SUPERADMIN"];

export function BusinessRoute({ component: Component, ...rest }: BusinessRouteProps): ReactNode {
  const { user, isLoading } = useAuth();
  const effectiveRole = useEffectiveRole();
  const [, navigate] = useLocation();

  return (
    <Route
      {...rest}
      component={(props: any) => {
        if (isLoading) {
          return null;
        }

        if (!user) {
          navigate("/auth");
          return null;
        }

        if (!BUSINESS_ROLES.includes(effectiveRole as string)) {
          navigate("/");
          return null;
        }

        return <Component {...props} />;
      }}
    />
  );
}
