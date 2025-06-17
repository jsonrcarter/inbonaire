import { Home, UtensilsCrossed, Calendar, ShoppingBag, Wrench, LayoutDashboard } from "lucide-react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useTheme } from "@/hooks/use-theme";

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
              onClick={() => navigate(item.path)}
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
                  item.path === "/dashboard" && "text-red-500 animate-pulse"
                )} />
                {/* Show notification indicator on dashboard tab */}
                {item.path === "/dashboard" && (
                  <div className="absolute top-0 left-0 h-3 w-3 bg-red-500 rounded-full border border-background animate-pulse"></div>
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