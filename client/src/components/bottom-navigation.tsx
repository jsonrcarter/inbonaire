import { Home, UtensilsCrossed, Calendar, LayoutDashboard, User, ShoppingCart, ShoppingBag, Handshake, BarChart3 } from "lucide-react";
import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLanguage } from '@/hooks/use-language';

export function BottomNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();
  const { business, isLoading: isBusinessLoading } = useBusinessAccount();
  const { t } = useLanguage();

  const isActive = (path: string) => {
    if (path === '/') {
      return location === path || location === '/food';
    }
    return location.startsWith(path);
  };

  const linkClass = (path: string) => cn(
    "flex flex-col items-center justify-center text-xs transition-all duration-300 min-w-0 flex-1 relative pt-1",
    isActive(path) 
      ? "text-orange-500 font-semibold" 
      : "text-muted-foreground hover:text-foreground"
  );

  const iconClass = (path: string) => cn(
    "transition-all duration-300",
    isActive(path) 
      ? "h-7 w-7 text-orange-500" 
      : "h-6 w-6"
  );

  const dotClass = (path: string) => cn(
    "absolute -bottom-0.5 w-1.5 h-1.5 rounded-full bg-orange-500 transition-all duration-300",
    isActive(path) ? "opacity-100 scale-100" : "opacity-0 scale-0"
  );

  // LOGGED IN USER - BUSINESS ACCOUNT (ALL TYPES)
  if (user && user.role === "BUSINESS") {
    const businessId = business?.id;
    const isServiceBusiness = business?.businessType === "SERVICE";

    return (
      <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-white/25 dark:bg-black/25">
        <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
          {/* 1. Home - View business page as consumer sees it */}
          <Link
            href={businessId ? `/business/${businessId}` : "/"}
            className={linkClass(businessId ? `/business/${businessId}` : "/")}
            data-testid="nav-home"
          >
            <Home className={iconClass(businessId ? `/business/${businessId}` : "/")} />
            <span className="font-medium">{t('navigation.home', 'Home')}</span>
            <span className={dotClass(businessId ? `/business/${businessId}` : "/")} />
          </Link>

          {/* 2. Dashboard */}
          <Link
            href="/business-dashboard"
            className={linkClass('/business-dashboard')}
            data-testid="nav-dashboard"
          >
            <LayoutDashboard className={iconClass('/business-dashboard')} />
            <span className="font-medium">{t('navigation.dashboard', 'Dashboard')}</span>
            <span className={dotClass('/business-dashboard')} />
          </Link>

          {/* 3. Orders */}
          <Link
            href="/orders"
            className={linkClass('/orders')}
            data-testid="nav-orders"
          >
            <ShoppingCart className={iconClass('/orders')} />
            <span className="font-medium">{t('navigation.orders', 'Orders')}</span>
            <span className={dotClass('/orders')} />
          </Link>

          {/* 4. Profile */}
          <Link
            href="/profile"
            className={linkClass('/profile')}
            data-testid="nav-profile"
          >
            <User className={iconClass('/profile')} />
            <span className="font-medium">{t('navigation.profile', 'Profile')}</span>
            <span className={dotClass('/profile')} />
          </Link>

          {/* 5. Analytics - ONLY for SERVICE business type */}
          {isServiceBusiness && (
            <Link
              href="/business-analytics"
              className={linkClass('/business-analytics')}
              data-testid="nav-analytics"
            >
              <BarChart3 className={iconClass('/business-analytics')} />
              <span className="font-medium">{t('navigation.analytics', 'Analytics')}</span>
              <span className={dotClass('/business-analytics')} />
            </Link>
          )}
        </div>
      </nav>
    );
  }

  // LOGGED OUT USER or LOGGED IN USER - CONSUMER ACCOUNT
  // Both show: Food, Shopping, Events, Services
  return (
    <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-white/25 dark:bg-black/25">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
        {/* 1. Food */}
        <Link
          href="/"
          className={linkClass('/')}
          data-testid="nav-food"
        >
          <UtensilsCrossed className={iconClass('/')} />
          <span className="font-medium">{t('navigation.food', 'Food')}</span>
          <span className={dotClass('/')} />
        </Link>

        {/* 2. Shopping */}
        <Link
          href="/shopping"
          className={linkClass('/shopping')}
          data-testid="nav-shopping"
        >
          <ShoppingBag className={iconClass('/shopping')} />
          <span className="font-medium">{t('navigation.shopping', 'Shopping')}</span>
          <span className={dotClass('/shopping')} />
        </Link>

        {/* 3. Events */}
        <Link
          href="/events"
          className={linkClass('/events')}
          data-testid="nav-events"
        >
          <Calendar className={iconClass('/events')} />
          <span className="font-medium">{t('navigation.events', 'Events')}</span>
          <span className={dotClass('/events')} />
        </Link>

        {/* 4. Services */}
        <Link
          href="/services"
          className={linkClass('/services')}
          data-testid="nav-services"
        >
          <Handshake className={iconClass('/services')} />
          <span className="font-medium">{t('navigation.services', 'Services')}</span>
          <span className={dotClass('/services')} />
        </Link>
      </div>
    </nav>
  );
}