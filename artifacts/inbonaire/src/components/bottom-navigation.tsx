import { Home, UtensilsCrossed, Calendar, LayoutDashboard, User, ShoppingCart, ShoppingBag, Handshake, BarChart3, Users, Globe, Wallet, Building2 } from "lucide-react";
import { useLocation, Link } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useLanguage } from '@/hooks/use-language';
import { useUrlTab } from '@/hooks/use-url-tab';
import { useEffectiveRole } from '@/hooks/use-effective-role';

export function BottomNavigation() {
  const [location] = useLocation();
  const { user } = useAuth();
  const effectiveRole = useEffectiveRole();
  const { business, isLoading: isBusinessLoading } = useBusinessAccount();
  const { t } = useLanguage();
  const urlTab = useUrlTab();

  // Hide navigation when the user is forced to change their password
  // (guard is placed AFTER all hooks to satisfy React's Rules of Hooks)
  if (user?.passwordResetRequired) {
    return null;
  }

  const isActive = (path: string, queryCheck?: string) => {
    if (path === '/') {
      return location === path || location === '/food';
    }
    const currentPath = location.startsWith(path);
    if (!currentPath) return false;
    
    if (queryCheck === 'profile') {
      return urlTab === 'profile';
    }
    if (queryCheck === undefined) {
      return urlTab !== 'profile';
    }
    return currentPath;
  };

  const linkClass = (path: string, queryCheck?: string) => cn(
    "flex flex-col items-center justify-center text-xs transition-all duration-300 min-w-0 flex-1 relative pt-1",
    isActive(path, queryCheck) 
      ? "text-orange-500 font-semibold" 
      : "text-muted-foreground hover:text-foreground"
  );

  const iconClass = (path: string, queryCheck?: string) => cn(
    "transition-all duration-300",
    isActive(path, queryCheck) 
      ? "h-7 w-7 text-orange-500" 
      : "h-6 w-6"
  );

  const dotClass = (path: string, queryCheck?: string) => cn(
    "absolute -bottom-0.5 h-0.5 bg-orange-500 rounded-full transition-all duration-300",
    isActive(path, queryCheck) ? "opacity-100 w-8" : "opacity-0 w-0"
  );

  // LOGGED IN USER - BUSINESS ACCOUNT (ALL TYPES) — but not when superadmin is in consumer mode
  if (user && effectiveRole === "BUSINESS") {
    const businessId = business?.id;
    const isServiceBusiness = business?.businessType === "SERVICE";

    return (
      <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-background/90 dark:bg-background/95">
        <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
          {/* 1. Profile - Business profile management */}
          <Link
            href="/business-profile"
            className={linkClass('/business-profile')}
            data-testid="nav-profile"
          >
            <User className={iconClass('/business-profile')} />
            <span className="font-medium text-[10px] block w-full text-center leading-none truncate" title={t('navigation.profile', 'Profile')}>{t('navigation.profile', 'Profile')}</span>
            <span className={dotClass('/business-profile')} />
          </Link>

          {/* 2. Dashboard */}
          <Link
            href="/business-dashboard?tab=overview"
            className={linkClass('/business-dashboard')}
            data-testid="nav-dashboard"
          >
            <LayoutDashboard className={iconClass('/business-dashboard')} />
            <span className="font-medium text-[10px] block w-full text-center leading-none truncate" title={t('navigation.dashboard', 'Dashboard')}>{t('navigation.dashboard', 'Dashboard')}</span>
            <span className={dotClass('/business-dashboard')} />
          </Link>

          {/* 3. Orders */}
          <Link
            href="/orders"
            className={linkClass('/orders')}
            data-testid="nav-orders"
          >
            <ShoppingCart className={iconClass('/orders')} />
            <span className="font-medium text-[10px] block w-full text-center leading-none truncate" title={t('navigation.orders', 'P.O.S')}>{t('navigation.orders', 'P.O.S')}</span>
            <span className={dotClass('/orders')} />
          </Link>

          {/* 4. My People */}
          <Link
            href="/my-people"
            className={linkClass('/my-people')}
            data-testid="nav-mypeople"
          >
            <Users className={iconClass('/my-people')} />
            <span className="font-medium text-[10px] block w-full text-center leading-none truncate" title={t('navigation.mypeople', 'My People')}>{t('navigation.mypeople', 'My People')}</span>
            <span className={dotClass('/my-people')} />
          </Link>

          {/* 5. My Business - consolidated settings, wallet, analytics, purchases, export */}
          <Link
            href="/my-business"
            className={linkClass('/my-business')}
            data-testid="nav-mybusiness"
          >
            <Building2 className={iconClass('/my-business')} />
            <span className="font-medium text-[10px] block w-full text-center leading-none truncate" title={t('navigation.myBusiness', 'My Business')}>{t('navigation.myBusiness', 'My Business')}</span>
            <span className={dotClass('/my-business')} />
          </Link>
        </div>
      </nav>
    );
  }

  // LOGGED OUT USER or LOGGED IN USER - CONSUMER ACCOUNT
  // Both show: Food, Shopping, Events, Services
  return (
    <nav className="fixed bottom-0 left-0 right-0 backdrop-blur-md border-t border-border z-40 bg-background/90 dark:bg-background/95">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto px-4">
        {/* 1. Food */}
        <Link
          href="/"
          className={linkClass('/')}
          data-testid="nav-food"
        >
          <UtensilsCrossed className={iconClass('/')} />
          <span className="font-medium block w-full text-center leading-none truncate" title={t('navigation.food', 'Food')}>{t('navigation.food', 'Food')}</span>
          <span className={dotClass('/')} />
        </Link>

        {/* 2. Shopping */}
        <Link
          href="/shopping"
          className={linkClass('/shopping')}
          data-testid="nav-shopping"
        >
          <ShoppingBag className={iconClass('/shopping')} />
          <span className="font-medium block w-full text-center leading-none truncate" title={t('navigation.shopping', 'Shopping')}>{t('navigation.shopping', 'Shopping')}</span>
          <span className={dotClass('/shopping')} />
        </Link>

        {/* 3. Services */}
        <Link
          href="/services"
          className={linkClass('/services')}
          data-testid="nav-services"
        >
          <Handshake className={iconClass('/services')} />
          <span className="font-medium block w-full text-center leading-none truncate" title={t('navigation.services', 'Services')}>{t('navigation.services', 'Services')}</span>
          <span className={dotClass('/services')} />
        </Link>

        {/* 4. Events */}
        <Link
          href="/events"
          className={linkClass('/events')}
          data-testid="nav-events"
        >
          <Calendar className={iconClass('/events')} />
          <span className="font-medium block w-full text-center leading-none truncate" title={t('navigation.events', 'Events')}>{t('navigation.events', 'Events')}</span>
          <span className={dotClass('/events')} />
        </Link>

      </div>
    </nav>
  );
}