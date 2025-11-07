import { Home, UtensilsCrossed, Calendar, LayoutDashboard, User, Store, ShoppingCart, Package, BarChart3, ShoppingBag, Wrench } from "lucide-react";
import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme-minimal";
import { useAuth } from "@/hooks/use-auth";
import { useState, useEffect } from "react";

const navigationItems = [
  { icon: UtensilsCrossed, label: "Food", path: "/" },
  { icon: ShoppingBag, label: "Shopping", path: "/shopping" },
  { icon: Calendar, label: "Events", path: "/events" },
  { icon: Wrench, label: "Services", path: "/services" },
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
];

export function BottomNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();

  const isActive = (path: string) => {
    if (path === '/') {
      return location === path;
    }
    return location.startsWith(path);
  };

  // Show business navigation for business users
  if (user && user.role === "BUSINESS") {
    return (
      <nav className="fixed bottom-0 left-0 right-0 bg-card/50 backdrop-blur-sm border-t border-border z-40">
        <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
          <Link
            href="/business-dashboard"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
              isActive('/business-dashboard') ? "text-primary" : "text-muted-foreground"
            )}
          >
            <Store className="h-5 w-5" />
            <span>Dashboard</span>
          </Link>

          <Link
            href="/business-orders"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
              isActive('/business-orders') ? "text-primary" : "text-muted-foreground"
            )}
          >
            <ShoppingCart className="h-5 w-5" />
            <span>Orders</span>
          </Link>

          <Link
            href="/business-inventory"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
              isActive('/business-inventory') ? "text-primary" : "text-muted-foreground"
            )}
          >
            <Package className="h-5 w-5" />
            <span>Inventory</span>
          </Link>

          <Link
            href="/business-analytics"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
              isActive('/business-analytics') ? "text-primary" : "text-muted-foreground"
            )}
          >
            <BarChart3 className="h-5 w-5" />
            <span>Analytics</span>
          </Link>

          <Link
            href="/profile"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
              isActive('/profile') ? "text-primary" : "text-muted-foreground"
            )}
          >
            <User className="h-5 w-5" />
            <span>Profile</span>
          </Link>
        </div>
      </nav>
    );
  }

  // Show consumer navigation for regular users or non-authenticated users
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-card/50 backdrop-blur-sm border-t border-border z-40">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
            isActive('/') ? "text-primary" : "text-muted-foreground"
          )}
          data-testid="nav-food"
        >
          <UtensilsCrossed className="h-5 w-5" />
          <span>Food</span>
        </Link>

        <Link
          href="/shopping"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
            isActive('/shopping') ? "text-primary" : "text-muted-foreground"
          )}
          data-testid="nav-shopping"
        >
          <ShoppingBag className="h-5 w-5" />
          <span>Shopping</span>
        </Link>

        <Link
          href="/events"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
            isActive('/events') ? "text-primary" : "text-muted-foreground"
          )}
          data-testid="nav-events"
        >
          <Calendar className="h-5 w-5" />
          <span>Events</span>
        </Link>

        <Link
          href="/services"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
            isActive('/services') ? "text-primary" : "text-muted-foreground"
          )}
          data-testid="nav-services"
        >
          <Wrench className="h-5 w-5" />
          <span>Services</span>
        </Link>

        <Link
          href="/profile"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-colors min-w-0 flex-1",
            isActive('/profile') ? "text-primary" : "text-muted-foreground"
          )}
          data-testid="nav-profile"
        >
          <User className="h-5 w-5" />
          <span>Account</span>
        </Link>
      </div>
    </nav>
  );
}