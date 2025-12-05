import { Home, UtensilsCrossed, Calendar, LayoutDashboard, User, Store, ShoppingCart, Package, BarChart3, ShoppingBag, Wrench } from "lucide-react";
import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme-minimal";
import { useAuth } from "@/hooks/use-auth";
import { useState, useEffect } from "react";
import { useLanguage } from '@/hooks/use-language';

const navigationItems = [
  { icon: UtensilsCrossed, label: "Food", path: "/" },
  { icon: ShoppingBag, label: "Shopping", path: "/shopping" },
  { icon: ShoppingCart, label: "Orders", path: "/orders" },
  { icon: Calendar, label: "Events", path: "/events" },
  { icon: User, label: "Profile", path: "/profile" },
];

export function BottomNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();

  const isActive = (path: string) => {
    if (path === '/') {
      return location === path;
    }
    return location.startsWith(path);
  };

  // Show business navigation for business users
  if (user && user.role === "BUSINESS") {
    return (
      <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-white/25 dark:bg-black/25">
        <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
          <Link
            href="/business-dashboard"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
              isActive('/business-dashboard') 
                ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Store className="h-6 w-6" />
            <span className="font-medium">{t('navigation.dashboard')}</span>
          </Link>

          <Link
            href="/business-orders"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
              isActive('/business-orders') 
                ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ShoppingCart className="h-6 w-6" />
            <span className="font-medium">{t('navigation.orders')}</span>
          </Link>

          <Link
            href="/business-inventory"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
              isActive('/business-inventory') 
                ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Package className="h-6 w-6" />
            <span className="font-medium">{t('business.inventory.title', 'Inventory')}</span>
          </Link>

          <Link
            href="/business-analytics"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
              isActive('/business-analytics') 
                ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <BarChart3 className="h-6 w-6" />
            <span className="font-medium">{t('navigation.analytics')}</span>
          </Link>

          <Link
            href="/profile"
            className={cn(
              "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
              isActive('/profile') 
                ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="h-6 w-6" />
            <span className="font-medium">{t('navigation.profile')}</span>
          </Link>
        </div>
      </nav>
    );
  }

  // Show consumer navigation for regular users or non-authenticated users
  return (
    <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-white/25 dark:bg-black/25">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
        <Link
          href="/"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
            isActive('/') 
              ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="nav-food"
        >
          <UtensilsCrossed className="h-6 w-6" />
          <span className="font-medium">{t('navigation.food')}</span>
        </Link>

        <Link
          href="/shopping"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
            isActive('/shopping') 
              ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="nav-shopping"
        >
          <ShoppingBag className="h-6 w-6" />
          <span className="font-medium">{t('navigation.shopping')}</span>
        </Link>

        <Link
          href="/orders"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
            isActive('/orders') 
              ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="nav-orders"
        >
          <ShoppingCart className="h-6 w-6" />
          <span className="font-medium">{t('navigation.orders', 'Orders')}</span>
        </Link>

        <Link
          href="/events"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
            isActive('/events') 
              ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="nav-events"
        >
          <Calendar className="h-6 w-6" />
          <span className="font-medium">{t('navigation.events')}</span>
        </Link>

        <Link
          href="/profile"
          className={cn(
            "flex flex-col items-center justify-center space-y-1 text-xs transition-all duration-300 min-w-0 flex-1",
            isActive('/profile') 
              ? "text-orange-500 drop-shadow-[0_0_8px_rgba(249,115,22,0.6)] scale-105" 
              : "text-muted-foreground hover:text-foreground"
          )}
          data-testid="nav-profile"
        >
          <User className="h-6 w-6" />
          <span className="font-medium">{t('navigation.profile')}</span>
        </Link>
      </div>
    </nav>
  );
}