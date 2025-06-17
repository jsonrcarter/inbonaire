import { Home, UtensilsCrossed, Calendar, ShoppingBag, Wrench, LayoutDashboard } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";
import { useState, useEffect } from "react";

const navigationItems = [
  { icon: UtensilsCrossed, label: "Food", path: "/" },
  { icon: Calendar, label: "Events", path: "/events" },
  { icon: ShoppingBag, label: "Shopping", path: "/shopping" },
  { icon: Wrench, label: "Services", path: "/services" },
  { icon: LayoutDashboard, label: "Dashboard", path: "/dashboard" },
];

export function BottomNavigation() {
  const [location, navigate] = useLocation();
  const { theme } = useTheme();
  const [hasNotification, setHasNotification] = useState(false);

  // Listen for notifications and messages
  useEffect(() => {
    // Listen for custom notification events
    const handleNotification = () => {
      setHasNotification(true);
    };

    window.addEventListener('new-notification', handleNotification);

    // Listen for WebSocket messages (chat messages, etc.)
    const handleWebSocketMessage = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'new_message' || data.type === 'notification') {
          setHasNotification(true);
        }
      } catch (error) {
        // Ignore parsing errors
      }
    };

    // Listen for push notifications
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'notification') {
          setHasNotification(true);
        }
      });
    }

    // Demo notification after 5 seconds
    const demoTimer = setTimeout(() => {
      setHasNotification(true);
    }, 5000);

    return () => {
      window.removeEventListener('new-notification', handleNotification);
      clearTimeout(demoTimer);
    };
  }, []);

  // Handle dashboard click - reset notification state
  const handleDashboardClick = () => {
    setHasNotification(false);
    navigate("/dashboard");
  };

  return (
    <nav className={cn(
      "fixed bottom-0 left-0 right-0 z-50",
      "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
      "border-t border-border",
      "safe-area-inset-bottom"
    )}>
      <div className="grid grid-cols-5 h-16">
        {navigationItems.map((item) => {
          const isActive = location === item.path || 
            (item.path !== "/" && location.startsWith(item.path));

          return (
            <button
              key={item.path}
              onClick={item.path === "/dashboard" ? handleDashboardClick : () => navigate(item.path)}
              className={cn(
                "flex flex-col items-center justify-center h-full transition-colors relative",
                isActive 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <div className="relative">
                <item.icon className={cn(
                  "h-5 w-5 mb-1 transition-colors duration-300",
                  item.path === "/dashboard" && hasNotification 
                    ? "text-red-500 animate-slow-pulse" 
                    : isActive 
                      ? "text-primary" 
                      : "text-muted-foreground"
                )} />
                {/* Red notification dot indicator */}
                {item.path === "/dashboard" && hasNotification && (
                  <div className="absolute -top-1 -right-1 h-3 w-3 bg-red-500 rounded-full border-2 border-background animate-slow-pulse"></div>
                )}
              </div>
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}