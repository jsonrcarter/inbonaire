import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";
import { Loader2 } from "lucide-react";
import { Redirect, Route } from "wouter";

export function AdminRoute({
  path,
  component: Component,
}: {
  path: string;
  component: () => React.JSX.Element;
}) {
  const { user, isLoading } = useAuth();
  const effectiveRole = useEffectiveRole();

  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  if (!user || (effectiveRole !== 'ADMIN' && effectiveRole !== 'SUPERADMIN')) {
    return (
      <Route path={path}>
        <Redirect to="/auth" />
      </Route>
    );
  }

  if (user.id === 1) {
    return (
      <Route path={path}>
        <Redirect to="/profile" />
      </Route>
    );
  }

  return <Route path={path} component={Component} />;
}

export function SupportRoute({
  path,
  component: Component,
}: {
  path: string;
  component: () => React.JSX.Element;
}) {
  const { user, isLoading } = useAuth();
  const effectiveRole = useEffectiveRole();

  if (isLoading) {
    return (
      <Route path={path}>
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="h-8 w-8 animate-spin text-border" />
        </div>
      </Route>
    );
  }

  if (!user || (effectiveRole !== 'ADMIN' && effectiveRole !== 'SUPERADMIN' && effectiveRole !== 'SUPPORT')) {
    return (
      <Route path={path}>
        <Redirect to="/auth" />
      </Route>
    );
  }

  return <Route path={path} component={Component} />;
}
