import { Link, useRoute } from "wouter";
import { cn } from "@/lib/utils";
import { Utensils, Calendar, ShoppingBag, Bell, Store, BarChart2, ShoppingCart, MessageSquare, Package, Newspaper } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useBusinessAccount } from "@/hooks/use-business-account";

export function BottomNavigation() {
  const { user } = useAuth();
  const { t } = useLanguage(); 
  const { hasBusinessAccount } = useBusinessAccount();
  const isBusinessUser = user?.role === "BUSINESS";
  
  // Consumer routes
  const [isHomeActive] = useRoute("/");
  const [isEventsActive] = useRoute("/events");
  const [isShoppingActive] = useRoute("/shopping");
  const [isServicesActive] = useRoute("/services");
  const [isNewspaperActive] = useRoute("/newspaper");
  const [isChatActive] = useRoute("/chat");
  
  // Business routes
  const [isBusinessDashboardActive] = useRoute("/business-dashboard");
  const [isBusinessOrdersActive] = useRoute("/business-orders");
  const [isBusinessAnalyticsActive] = useRoute("/business-analytics");
  const [isBusinessMessagesActive] = useRoute("/business-messages");
  const [isBusinessInventoryActive] = useRoute("/business-inventory");
  
  // Don't show bottom navigation on certain pages
  const [isAuthActive] = useRoute("/auth");
  const [isBusinessDetailActive] = useRoute("/business/:id");
  if (isAuthActive || isBusinessDetailActive) return null;
  
  // Show business navigation for business users
  if (isBusinessUser && hasBusinessAccount) {
    return (
      <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 dark:border-gray-800 shadow-lg border-t z-40">
        <div className="flex justify-around">
          <Link href="/business-dashboard">
            <a className={cn(
              "p-2 flex flex-col items-center justify-center w-1/5 pt-2 pb-1",
              isBusinessDashboardActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
            )}>
              <Store className="text-lg mb-1 h-5 w-5" />
              <span className="text-xs">{t('navigation.dashboard')}</span>
            </a>
          </Link>
          
          <Link href="/business-orders">
            <a className={cn(
              "p-2 flex flex-col items-center justify-center w-1/5 pt-2 pb-1",
              isBusinessOrdersActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
            )}>
              <ShoppingCart className="text-lg mb-1 h-5 w-5" />
              <span className="text-xs">{t('navigation.orders')}</span>
            </a>
          </Link>
          
          <Link href="/business-inventory">
            <a className={cn(
              "p-2 flex flex-col items-center justify-center w-1/5 pt-2 pb-1",
              isBusinessInventoryActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
            )}>
              <Package className="text-lg mb-1 h-5 w-5" />
              <span className="text-xs">Inventory</span>
            </a>
          </Link>
          
          <Link href="/business-analytics">
            <a className={cn(
              "p-2 flex flex-col items-center justify-center w-1/5 pt-2 pb-1",
              isBusinessAnalyticsActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
            )}>
              <BarChart2 className="text-lg mb-1 h-5 w-5" />
              <span className="text-xs">{t('navigation.analytics')}</span>
            </a>
          </Link>
          
          <Link href="/business-messages">
            <a className={cn(
              "p-2 flex flex-col items-center justify-center w-1/5 pt-2 pb-1",
              isBusinessMessagesActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
            )}>
              <MessageSquare className="text-lg mb-1 h-5 w-5" />
              <span className="text-xs">{t('navigation.messages')}</span>
            </a>
          </Link>
        </div>
      </nav>
    );
  }
  
  // Default consumer navigation
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-900 dark:border-gray-800 shadow-lg border-t z-40">
      <div className="flex justify-around">
        <Link href="/">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isHomeActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <Utensils className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">{t('navigation.food')}</span>
          </a>
        </Link>
        
        <Link href="/events">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isEventsActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <Calendar className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">{t('navigation.events')}</span>
          </a>
        </Link>
        
        <Link href="/shopping">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isShoppingActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <ShoppingBag className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">{t('navigation.shopping')}</span>
          </a>
        </Link>
        
        <Link href="/services">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isServicesActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <Bell className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">{t('navigation.services')}</span>
          </a>
        </Link>
        
        <Link href="/newspaper">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isNewspaperActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <Newspaper className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">News</span>
          </a>
        </Link>

        <Link href="/chat">
          <a className={cn(
            "p-1 flex flex-col items-center justify-center w-1/6 pt-2 pb-1",
            isChatActive ? "text-primary" : "text-muted-foreground dark:text-gray-400"
          )}>
            <MessageSquare className="text-lg mb-1 h-4 w-4" />
            <span className="text-xs">Chat</span>
          </a>
        </Link>
      </div>
    </nav>
  );
}
