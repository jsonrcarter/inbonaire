import { Home, UtensilsCrossed, Calendar, ShoppingBag, Wrench, LayoutDashboard } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";
import { useState, useEffect } from "react";
import { useNotifications } from "@/hooks/use-notifications";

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
  const { isEnabled } = useNotifications();
  const [hasNotification, setHasNotification] = useState(false);

  // Listen for notifications and messages
  useEffect(() => {
    // Listen for push notifications
    if ('serviceWorker' in navigator && isEnabled) {
      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data && event.data.type === 'notification') {
          setHasNotification(true);
        }
      });
    }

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

    // Add event listener for custom notification events
    window.addEventListener('new-notification', () => {
      setHasNotification(true);
    });

    // Simulate notification for demo (remove in production)
    const demoTimer = setTimeout(() => {
      setHasNotification(true);
    }, 5000);

    return () => {
      window.removeEventListener('new-notification', () => {
        setHasNotification(true);
      });
      clearTimeout(demoTimer);
    };
  }, [isEnabled]);

  const handleDashboardClick = () => {
    setHasNotification(false); // Reset notification state when clicked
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
                  "h-5 w-5 mb-1 transition-colors duration-500",
                  item.path === "/dashboard" && hasNotification && "text-red-500 animate-slow-pulse"
                )} />
                {/* Show notification indicator on dashboard tab */}
                {item.path === "/dashboard" && hasNotification && (
                  <div className="absolute top-0 left-0 h-3 w-3 bg-red-500 rounded-full border border-background animate-slow-pulse"></div>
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